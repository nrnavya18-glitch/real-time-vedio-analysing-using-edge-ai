import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Edit3,
  MapPin,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { CapabilityBanner } from '@/components/common/CapabilityGate';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { VideoWorkspace } from '@/components/monitoring/VideoWorkspace';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useCamera } from '@/hooks/useCamera';
import type { ZoneDraftPreview } from '@/hooks/useOverlayRenderer';
import { useCameraStore } from '@/store/useCameraStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useZoneStore, type ZoneItem } from '@/store/useZoneStore';
import { useAlertStore } from '@/store/useAlertStore';
import {
  createRestrictedZone,
  deleteZone,
  getZones,
  updateZone,
} from '@/services/zoneService';
import { formatTimestamp } from '@/utils/format';
import type { NormalizedPoint } from '@/types/schemas';

export function RestrictedAreas() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draftPolygonRef = useRef<ZoneDraftPreview | null>(null);

  const { startCamera, stopCamera } = useCamera(videoRef);
  const cameraStatus = useCameraStore((s) => s.status);
  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const zones = useZoneStore((s) => s.zones);
  const loading = useZoneStore((s) => s.loading);
  const zoneError = useZoneStore((s) => s.error);
  const setBackendZones = useZoneStore((s) => s.setBackendZones);
  const addOrUpdateLocalZone = useZoneStore((s) => s.addOrUpdateLocalZone);
  const removeLocalZone = useZoneStore((s) => s.removeLocalZone);
  const markZoneSynced = useZoneStore((s) => s.markZoneSynced);
  const setLoading = useZoneStore((s) => s.setLoading);
  const setError = useZoneStore((s) => s.setError);

  const alerts = useAlertStore((s) => s.alerts);
  const intrusionAlerts = alerts.filter((a) => a.category === 'intrusion');

  const [drawingMode, setDrawingMode] = useState(false);
  const [draftPoints, setDraftPoints] = useState<NormalizedPoint[]>([]);
  const [zoneName, setZoneName] = useState('');
  const [zoneType, setZoneType] = useState('restricted');
  const [trigger, setTrigger] = useState<'enter' | 'dwell' | 'exit'>('enter');
  const [dwellSeconds, setDwellSeconds] = useState<number>(5);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadZones = useCallback(async () => {
    if (healthStatus !== 'connected') return;
    setLoading(true);
    setError(null);
    try {
      const data = await getZones();
      setBackendZones(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load zones from backend.');
    } finally {
      setLoading(false);
    }
  }, [healthStatus, setBackendZones, setError, setLoading]);

  useEffect(() => {
    if (healthStatus === 'connected') {
      void loadZones();
    }
  }, [healthStatus, loadZones]);

  const handleCanvasClickNormalized = (pt: NormalizedPoint) => {
    if (!drawingMode) return;
    setDraftPoints((prev) => {
      const next = [...prev, pt];
      draftPolygonRef.current = { points: next, cursorPoint: pt };
      return next;
    });
  };

  const handleCanvasMoveNormalized = (pt: NormalizedPoint | null) => {
    if (!drawingMode) return;
    draftPolygonRef.current = { points: draftPoints, cursorPoint: pt };
  };

  const handleStartDrawing = () => {
    setEditingZoneId(null);
    setDrawingMode(true);
    setDraftPoints([]);
    draftPolygonRef.current = { points: [], cursorPoint: null };
    setActionMessage(null);
  };

  const handleCancelDrawing = () => {
    setDrawingMode(false);
    setDraftPoints([]);
    draftPolygonRef.current = null;
  };

  const handleSavePolygon = async () => {
    if (draftPoints.length < 3 || !zoneName.trim()) return;

    const payload = {
      name: zoneName.trim(),
      type: zoneType,
      active: true,
      polygon: draftPoints,
      alert_condition: {
        trigger,
        dwell_seconds: trigger === 'dwell' ? dwellSeconds : undefined,
      },
    };

    const tempId = `draft-${Date.now()}`;
    const localDraft: ZoneItem = { id: tempId, ...payload, unsavedDraft: true };

    if (healthStatus === 'connected') {
      try {
        const saved = await createRestrictedZone(payload);
        addOrUpdateLocalZone({ ...saved, unsavedDraft: false });
        setActionMessage(`Zone "${saved.name}" saved to backend.`);
        setError(null);
      } catch (err) {
        addOrUpdateLocalZone(localDraft);
        setError(
          err instanceof Error
            ? `Backend save failed (${err.message}). Kept as local draft.`
            : 'Backend save failed. Kept as local draft.'
        );
      }
    } else {
      addOrUpdateLocalZone(localDraft);
      setActionMessage('Backend offline: saved as local unsaved draft.');
    }

    setZoneName('');
    handleCancelDrawing();
  };

  const handleToggleZoneActive = async (zone: ZoneItem, active: boolean) => {
    const updated: ZoneItem = { ...zone, active };
    addOrUpdateLocalZone(updated);

    if (healthStatus === 'connected' && !zone.unsavedDraft) {
      try {
        const saved = await updateZone(zone.id, updated);
        markZoneSynced(zone.id, saved);
      } catch (err) {
        addOrUpdateLocalZone({ ...updated, unsavedDraft: true });
        setError(err instanceof Error ? err.message : 'Failed to update zone on backend.');
      }
    }
  };

  const handleDragVertex = (vertexIdx: number, pt: NormalizedPoint) => {
    if (!editingZoneId) return;
    const target = zones.find((z) => z.id === editingZoneId);
    if (!target) return;
    const nextPoly = target.polygon.map((p, idx) => (idx === vertexIdx ? pt : p));
    addOrUpdateLocalZone({ ...target, polygon: nextPoly, unsavedDraft: true });
  };

  const handlePersistZoneEdit = async (zone: ZoneItem) => {
    if (healthStatus !== 'connected') {
      setEditingZoneId(null);
      return;
    }
    try {
      if (zone.id.startsWith('draft-')) {
        const saved = await createRestrictedZone({
          name: zone.name,
          type: zone.type,
          active: zone.active,
          polygon: zone.polygon,
          alert_condition: zone.alert_condition,
        });
        markZoneSynced(zone.id, saved);
      } else {
        const saved = await updateZone(zone.id, zone);
        markZoneSynced(zone.id, saved);
      }
      setEditingZoneId(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to persist zone changes.');
    }
  };

  const handleDeleteZone = async (zone: ZoneItem) => {
    if (editingZoneId === zone.id) setEditingZoneId(null);
    if (healthStatus === 'connected' && !zone.id.startsWith('draft-')) {
      try {
        await deleteZone(zone.id);
        removeLocalZone(zone.id);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to delete zone from backend.');
      }
    } else {
      removeLocalZone(zone.id);
    }
  };

  const hasUnsavedDrafts = zones.some((z) => z.unsavedDraft);
  const editingZone = zones.find((z) => z.id === editingZoneId) ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Restricted Areas & Zone Editor"
        description="Define normalized (0..1) polygon zones over the video canvas that preserve alignment on resize and fullscreen."
        actions={
          <>
            {cameraStatus === 'off' || cameraStatus === 'error' ? (
              <Button type="button" variant="outline" size="sm" onClick={() => void startCamera()}>
                <Camera className="h-3.5 w-3.5" />
                Preview Camera
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={stopCamera}>
                <Square className="h-3.5 w-3.5" />
                Stop Preview
              </Button>
            )}

            <ActionTooltipButton
              type="button"
              variant="outline"
              size="sm"
              disabled={healthStatus !== 'connected' || loading}
              disabledReason="Backend must be connected to refresh GET /api/zones"
              onClick={() => void loadZones()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync Zones
            </ActionTooltipButton>

            {!drawingMode ? (
              <Button type="button" size="sm" onClick={handleStartDrawing}>
                <Plus className="h-3.5 w-3.5" />
                Draw Polygon Zone
              </Button>
            ) : (
              <Button type="button" variant="destructive" size="sm" onClick={handleCancelDrawing}>
                <X className="h-3.5 w-3.5" />
                Cancel Drawing
              </Button>
            )}
          </>
        }
      />

      <CapabilityBanner capability="zones" label="Restricted Areas" />

      {hasUnsavedDrafts && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-status-warn/40 bg-status-warn-bg px-4 py-2.5 text-xs text-foreground">
          <span>
            <strong>Not saved to backend:</strong> One or more zone drafts exist only in browser memory until synced with a connected backend.
          </span>
          <StatusBadge tone="warn" label="Drafts unsaved" />
        </div>
      )}

      {zoneError && <ErrorState title="Zone operation error" message={zoneError} />}
      {actionMessage && (
        <div className="rounded-md border border-status-info/40 bg-status-info-bg px-3 py-2 text-xs text-foreground">
          {actionMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <VideoWorkspace
            videoRef={videoRef}
            canvasRef={canvasRef}
            containerRef={containerRef}
            draftPolygonRef={draftPolygonRef}
            drawingMode={drawingMode}
            onCanvasClickNormalized={handleCanvasClickNormalized}
            onCanvasMoveNormalized={handleCanvasMoveNormalized}
            editableVertices={
              editingZone
                ? {
                    zoneId: editingZone.id,
                    points: editingZone.polygon,
                    onDragVertex: handleDragVertex,
                  }
                : null
            }
          />

          {drawingMode && (
            <Card>
              <CardHeader className="py-3">
                <CardTitle>New Polygon Zone ({draftPoints.length} vertices placed)</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <label htmlFor="zone-name" className="text-xs font-medium text-secondary">
                    Zone Name
                  </label>
                  <Input
                    id="zone-name"
                    placeholder="e.g. Server Rack Bay"
                    value={zoneName}
                    onChange={(e) => setZoneName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="zone-type" className="text-xs font-medium text-secondary">
                    Zone Type
                  </label>
                  <Select
                    id="zone-type"
                    value={zoneType}
                    onChange={(e) => setZoneType(e.target.value)}
                  >
                    <option value="restricted">Restricted Entry</option>
                    <option value="perimeter">Perimeter</option>
                    <option value="loitering">Loitering Watch</option>
                    <option value="safety">Safety Exclusion</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="zone-trigger" className="text-xs font-medium text-secondary">
                    Alert Trigger
                  </label>
                  <Select
                    id="zone-trigger"
                    value={trigger}
                    onChange={(e) =>
                      setTrigger(e.target.value as 'enter' | 'dwell' | 'exit')
                    }
                  >
                    <option value="enter">On Enter</option>
                    <option value="dwell">On Dwell</option>
                    <option value="exit">On Exit</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="zone-dwell" className="text-xs font-medium text-secondary">
                    Dwell Seconds
                  </label>
                  <Input
                    id="zone-dwell"
                    type="number"
                    min={1}
                    disabled={trigger !== 'dwell'}
                    value={dwellSeconds}
                    onChange={(e) => setDwellSeconds(Math.max(1, Number(e.target.value)))}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-xs text-muted">
                    Click on the video area above to place at least 3 vertices, then close the polygon.
                  </p>
                  <ActionTooltipButton
                    type="button"
                    size="sm"
                    disabled={draftPoints.length < 3 || !zoneName.trim()}
                    disabledReason="Place at least 3 points and enter a zone name"
                    onClick={() => void handleSavePolygon()}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Close &amp; Save Polygon
                  </ActionTooltipButton>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-accent" />
                Configured Zones ({zones.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {zones.length === 0 ? (
                <EmptyState
                  title="No zones defined"
                  description="No predefined zones exist. Click 'Draw Polygon Zone' to create one."
                />
              ) : (
                zones.map((zone) => {
                  const isEditing = editingZoneId === zone.id;
                  return (
                    <div
                      key={zone.id}
                      className="rounded-md border border-border bg-elevated/60 p-3 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{zone.name}</p>
                          <p className="text-[11px] text-muted">
                            {zone.type} · {zone.alert_condition.trigger}
                            {zone.alert_condition.trigger === 'dwell' &&
                            zone.alert_condition.dwell_seconds
                              ? ` (${zone.alert_condition.dwell_seconds}s)`
                              : ''}{' '}
                            · {zone.polygon.length} pts
                          </p>
                        </div>
                        <Switch
                          checked={zone.active}
                          onCheckedChange={(v) => void handleToggleZoneActive(zone, v)}
                          aria-label={`Toggle ${zone.name} active`}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        {zone.unsavedDraft ? (
                          <StatusBadge tone="warn" label="Not saved to backend" />
                        ) : (
                          <StatusBadge tone="ok" label="Synced" />
                        )}

                        <div className="flex items-center gap-1">
                          {isEditing ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => void handlePersistZoneEdit(zone)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Done
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingZoneId(zone.id)}
                              title="Edit polygon vertices"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleDeleteZone(zone)}
                            title="Delete zone"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-status-danger" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3">
              <CardTitle>Zone Intrusion Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              {intrusionAlerts.length === 0 ? (
                <EmptyState
                  title="No intrusions reported"
                  description="Intrusion events appear only when received from real backend alerts."
                />
              ) : (
                <ul className="space-y-2">
                  {intrusionAlerts.slice(0, 10).map((alert) => (
                    <li
                      key={alert.id}
                      className="rounded-md border border-border bg-elevated/60 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <SeverityBadge severity={alert.severity} />
                        <span className="font-mono text-[11px] text-muted">
                          {formatTimestamp(alert.timestamp)}
                        </span>
                      </div>
                      <p className="text-foreground">{alert.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
