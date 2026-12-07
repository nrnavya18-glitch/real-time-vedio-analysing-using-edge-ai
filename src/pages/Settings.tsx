import { useState } from 'react';
import { RefreshCw, Save, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge, type StatusTone } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/common/ErrorState';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  useSettingsStore,
  type FrameWidthOption,
  type PreferredResolution,
} from '@/store/useSettingsStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useCameraStore } from '@/store/useCameraStore';
import { getHealth, updateBackendSettings } from '@/services/analyticsService';
import { formatTimestamp } from '@/utils/format';

export function Settings() {
  const settings = useSettingsStore();
  const devices = useCameraStore((s) => s.devices);

  const healthStatus = useConnectionStore((s) => s.healthStatus);
  const healthData = useConnectionStore((s) => s.healthData);
  const capabilities = useConnectionStore((s) => s.capabilities);
  const healthError = useConnectionStore((s) => s.healthError);
  const endpoints = useConnectionStore((s) => s.endpoints);
  const invalidPayloadCount = useConnectionStore((s) => s.invalidPayloadCount);
  const invalidPayloads = useConnectionStore((s) => s.invalidPayloads);
  const clearInvalidPayloads = useConnectionStore((s) => s.clearInvalidPayloads);
  const setHealthSuccess = useConnectionStore((s) => s.setHealthSuccess);
  const setHealthFailure = useConnectionStore((s) => s.setHealthFailure);

  const [syncingBackend, setSyncingBackend] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [probingHealth, setProbingHealth] = useState(false);

  const handleSaveToBackend = async () => {
    setSyncingBackend(true);
    setSyncError(null);
    setSyncSuccess(null);
    try {
      await updateBackendSettings({
        confidence_threshold: settings.confidenceThreshold,
        anomaly_sensitivity: settings.anomalySensitivity,
        crowd_threshold: settings.crowdThreshold,
        loitering_seconds: settings.loiteringSeconds,
        face_blur: settings.faceBlur,
        retention_days: settings.retentionDays,
        evidence_storage_enabled: settings.evidenceStorageEnabled,
      });
      setSyncSuccess('AI and privacy preferences saved to backend via PUT /api/settings.');
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to save settings to backend.'
      );
    } finally {
      setSyncingBackend(false);
    }
  };

  const handleProbeHealth = async () => {
    setProbingHealth(true);
    try {
      const h = await getHealth();
      setHealthSuccess(h);
    } catch (err) {
      setHealthFailure(err instanceof Error ? err.message : 'Health probe failed.');
    } finally {
      setProbingHealth(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const endpointList = Object.values(endpoints);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings, Integration Status & Diagnostics"
        description="Local preferences are persisted in localStorage (no credentials stored). AI and privacy options sync via PUT /api/settings."
        actions={
          <ActionTooltipButton
            type="button"
            size="sm"
            disabled={healthStatus !== 'connected' || syncingBackend}
            disabledReason="Backend must be connected to send settings via PUT /api/settings"
            onClick={() => void handleSaveToBackend()}
          >
            <Save className="h-3.5 w-3.5" />
            {syncingBackend ? 'Saving...' : 'Sync Settings to Backend'}
          </ActionTooltipButton>
        }
      />

      {syncError && <ErrorState title="Backend settings sync failed" message={syncError} />}
      {syncSuccess && (
        <div className="rounded-md border border-status-ok/40 bg-status-ok-bg px-3 py-2 text-xs text-foreground">
          {syncSuccess}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="py-3">
            <CardTitle>Application &amp; Backend Connection</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="space-y-1">
              <label htmlFor="backend-url" className="font-medium text-secondary">
                FastAPI Backend Base URL
              </label>
              <Input
                id="backend-url"
                value={settings.backendUrl}
                onChange={(e) => settings.setBackendUrl(e.target.value)}
                placeholder="http://localhost:8000"
              />
              {healthError && (
                <p className="text-[11px] text-status-danger">{healthError}</p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="operator-name" className="font-medium text-secondary">
                Operator Display Name (Local)
              </label>
              <Input
                id="operator-name"
                value={settings.operatorName}
                onChange={(e) => settings.setOperatorName(e.target.value)}
                placeholder="Operator"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">In-App Notifications</p>
                <p className="text-muted">Triggered only by real backend alerts or crowd threshold breaches</p>
              </div>
              <Switch
                checked={settings.notificationsEnabled}
                onCheckedChange={settings.setNotificationsEnabled}
                aria-label="Enable in-app notifications"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Dark Operations Theme</p>
                <p className="text-muted">Default SOC dark palette</p>
              </div>
              <Switch
                checked={settings.theme === 'dark'}
                onCheckedChange={(checked) => settings.setTheme(checked ? 'dark' : 'light')}
                aria-label="Toggle dark theme"
              />
            </div>

            <div className="rounded-md border border-border bg-elevated/70 p-3 text-[11px] text-secondary space-y-1">
              <p className="font-semibold text-foreground">Backend CORS &amp; WebSocket Requirement</p>
              <p>
                Your FastAPI backend must enable CORS (<code className="font-mono">CORSMiddleware</code>) and accept WebSocket connections from origin{' '}
                <code className="font-mono text-accent-cyan">{origin}</code>.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3">
            <CardTitle>Camera &amp; Frame Streaming</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="space-y-1">
              <label htmlFor="pref-cam" className="font-medium text-secondary">
                Preferred Camera Device
              </label>
              <Select
                id="pref-cam"
                value={settings.selectedDeviceId ?? ''}
                onChange={(e) => settings.setSelectedDeviceId(e.target.value || null)}
              >
                <option value="">Default browser camera</option>
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <label htmlFor="pref-res" className="font-medium text-secondary">
                Capture Resolution
              </label>
              <Select
                id="pref-res"
                value={settings.preferredResolution}
                onChange={(e) =>
                  settings.setPreferredResolution(e.target.value as PreferredResolution)
                }
              >
                <option value="640x480">640 × 480</option>
                <option value="1280x720">1280 × 720</option>
                <option value="1920x1080">1920 × 1080</option>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="pref-width" className="font-medium text-secondary">
                  Downscale Max Width
                </label>
                <Select
                  id="pref-width"
                  value={String(settings.frameWidth)}
                  onChange={(e) =>
                    settings.updateAiSettings({
                      frameWidth: Number(e.target.value) as FrameWidthOption,
                    })
                  }
                >
                  <option value="320">320 px</option>
                  <option value="480">480 px</option>
                  <option value="640">640 px</option>
                  <option value="960">960 px</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label htmlFor="pref-fps" className="font-medium text-secondary">
                  Max Send FPS
                </label>
                <Input
                  id="pref-fps"
                  type="number"
                  min={1}
                  max={30}
                  value={settings.sendFps}
                  onChange={(e) =>
                    settings.updateAiSettings({
                      sendFps: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                    })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3">
            <CardTitle>AI Detection &amp; Thresholds</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="space-y-1">
              <label htmlFor="conf-thresh" className="font-medium text-secondary">
                Confidence Threshold ({Math.round(settings.confidenceThreshold * 100)}%)
              </label>
              <input
                id="conf-thresh"
                type="range"
                min={0.1}
                max={0.95}
                step={0.05}
                value={settings.confidenceThreshold}
                onChange={(e) =>
                  settings.updateAiSettings({ confidenceThreshold: Number(e.target.value) })
                }
                className="w-full accent-accent"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="anom-sens" className="font-medium text-secondary">
                Anomaly Sensitivity ({Math.round(settings.anomalySensitivity * 100)}%)
              </label>
              <input
                id="anom-sens"
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={settings.anomalySensitivity}
                onChange={(e) =>
                  settings.updateAiSettings({ anomalySensitivity: Number(e.target.value) })
                }
                className="w-full accent-accent"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="crowd-thresh-set" className="font-medium text-secondary">
                Crowd Threshold
              </label>
              <Input
                id="crowd-thresh-set"
                type="number"
                min={1}
                value={settings.crowdThreshold}
                onChange={(e) =>
                  settings.updateAiSettings({
                    crowdThreshold: Math.max(1, Number(e.target.value) || 1),
                  })
                }
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="loiter-sec" className="font-medium text-secondary">
                Loitering Duration (sec)
              </label>
              <Input
                id="loiter-sec"
                type="number"
                min={1}
                value={settings.loiteringSeconds}
                onChange={(e) =>
                  settings.updateAiSettings({
                    loiteringSeconds: Math.max(1, Number(e.target.value) || 1),
                  })
                }
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3">
            <CardTitle>Privacy &amp; Retention Preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Request Backend Face Blur</p>
                <p className="text-muted">Sent to backend via PUT /api/settings</p>
              </div>
              <Switch
                checked={settings.faceBlur}
                onCheckedChange={(v) => settings.updatePrivacySettings({ faceBlur: v })}
                aria-label="Request face blur"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Evidence Snapshot Storage</p>
                <p className="text-muted">Allow backend to store event snapshots</p>
              </div>
              <Switch
                checked={settings.evidenceStorageEnabled}
                onCheckedChange={(v) =>
                  settings.updatePrivacySettings({ evidenceStorageEnabled: v })
                }
                aria-label="Enable evidence storage"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="retention-days" className="font-medium text-secondary">
                Retention Period (Days)
              </label>
              <Input
                id="retention-days"
                type="number"
                min={1}
                max={365}
                value={settings.retentionDays}
                onChange={(e) =>
                  settings.updatePrivacySettings({
                    retentionDays: Math.max(1, Number(e.target.value) || 1),
                  })
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="py-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle>Integration Status (Real Probed Contract State)</CardTitle>
            <p className="mt-0.5 text-xs text-muted">
              Reported capabilities:{' '}
              {capabilities.length > 0 ? capabilities.join(', ') : 'None (backend disconnected)'}
              {healthData?.version ? ` · Backend v${healthData.version}` : ''}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleProbeHealth()}
            disabled={probingHealth}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${probingHealth ? 'animate-spin' : ''}`} />
            Probe /api/health
          </Button>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-border bg-elevated/80 uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5">Endpoint</th>
                <th className="px-4 py-2.5">Probed State</th>
                <th className="px-4 py-2.5">Verification Label</th>
                <th className="px-4 py-2.5">Last Checked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {endpointList.map((ep) => {
                const tone: StatusTone =
                  ep.probeState === 'Reachable'
                    ? 'ok'
                    : ep.probeState === 'Failed'
                      ? 'danger'
                      : ep.probeState === 'Capability not reported'
                        ? 'warn'
                        : 'neutral';
                return (
                  <tr key={ep.key}>
                    <td className="px-4 py-2 font-mono font-semibold text-accent-cyan">
                      {ep.method}
                    </td>
                    <td className="px-4 py-2 font-mono text-foreground">{ep.path}</td>
                    <td className="px-4 py-2">
                      <StatusBadge tone={tone} label={ep.probeState} />
                    </td>
                    <td className="px-4 py-2 text-secondary">{ep.statusLabel}</td>
                    <td className="px-4 py-2 font-mono text-muted">
                      {formatTimestamp(ep.lastCheckedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3 flex flex-row items-center justify-between">
          <CardTitle>
            Diagnostics — Discarded Invalid Payloads ({invalidPayloadCount})
          </CardTitle>
          {invalidPayloads.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={clearInvalidPayloads}>
              <Trash2 className="h-3.5 w-3.5" />
              Clear Log
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {invalidPayloads.length === 0 ? (
            <p className="text-xs text-muted">
              No malformed or schema-invalid payloads have been discarded in this session.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {invalidPayloads.map((rec) => (
                <li
                  key={rec.id}
                  className="rounded-md border border-status-danger/30 bg-status-danger-bg px-3 py-2"
                >
                  <div className="flex justify-between font-mono text-[11px] text-muted">
                    <span>{rec.channel}</span>
                    <span>{formatTimestamp(rec.timestamp)}</span>
                  </div>
                  <p className="mt-0.5 text-foreground">{rec.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
