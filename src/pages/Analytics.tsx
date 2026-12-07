import { useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useMetricsStore } from '@/store/useMetricsStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { getAnalytics } from '@/services/analyticsService';
import { formatTimestamp } from '@/utils/format';

export function Analytics() {
  const activitySeries = useMetricsStore((s) => s.activitySeries);
  const systemSeries = useMetricsStore((s) => s.systemSeries);
  const backendAnalytics = useMetricsStore((s) => s.backendAnalytics);
  const analyticsLoading = useMetricsStore((s) => s.analyticsLoading);
  const analyticsError = useMetricsStore((s) => s.analyticsError);
  const setBackendAnalytics = useMetricsStore((s) => s.setBackendAnalytics);
  const setAnalyticsLoading = useMetricsStore((s) => s.setAnalyticsLoading);
  const setAnalyticsError = useMetricsStore((s) => s.setAnalyticsError);
  const clearSeries = useMetricsStore((s) => s.clearSeries);

  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const [source, setSource] = useState<'live' | 'backend'>('live');
  const [fromIso, setFromIso] = useState('');
  const [toIso, setToIso] = useState('');

  const handleLoadBackendAnalytics = async () => {
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      const resp = await getAnalytics({
        from: fromIso ? new Date(fromIso).toISOString() : undefined,
        to: toIso ? new Date(toIso).toISOString() : undefined,
      });
      setBackendAnalytics(resp.points);
      setSource('backend');
    } catch (err) {
      setAnalyticsError(
        err instanceof Error ? err.message : 'Failed to load GET /api/analytics.'
      );
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const detectionRows =
    source === 'backend'
      ? backendAnalytics.map((p) => ({
          time: formatTimestamp(p.timestamp),
          people: p.human_count ?? null,
          objects: p.object_count ?? null,
          crowd: p.crowd_count ?? null,
          anomalies: p.anomaly_count ?? null,
        }))
      : activitySeries.slice(-120).map((p) => ({
          time: formatTimestamp(p.timestamp),
          people: p.people,
          objects: p.objects,
          crowd: p.crowd,
          anomalies: p.anomalies,
        }));

  const perfRows =
    source === 'backend'
      ? backendAnalytics.map((p) => ({
          time: formatTimestamp(p.timestamp),
          backendFps: p.backend_fps ?? null,
          latencyMs: p.avg_latency_ms ?? null,
          cpuPercent: p.cpu_percent ?? null,
          ramPercent: p.ram_percent ?? null,
        }))
      : systemSeries.slice(-120).map((p) => ({
          time: formatTimestamp(p.timestamp),
          backendFps: p.backendFps,
          latencyMs: p.latencyMs,
          cpuPercent: p.cpuPercent,
          ramPercent: p.ramPercent,
        }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics & Telemetry"
        description="Time-series charts fed strictly from real in-memory ring buffers or GET /api/analytics history."
        actions={
          <>
            <Button type="button" variant="outline" size="sm" onClick={clearSeries}>
              <Trash2 className="h-3.5 w-3.5" />
              Clear Buffers
            </Button>
            <ActionTooltipButton
              type="button"
              size="sm"
              disabled={healthStatus !== 'connected' || analyticsLoading}
              disabledReason="Backend must be connected to load GET /api/analytics"
              onClick={() => void handleLoadBackendAnalytics()}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${analyticsLoading ? 'animate-spin' : ''}`}
              />
              Fetch Backend History
            </ActionTooltipButton>
          </>
        }
      />

      {analyticsError && (
        <ErrorState
          title="Analytics fetch error"
          message={analyticsError}
          onRetry={() => void handleLoadBackendAnalytics()}
        />
      )}

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          <Select
            value={source}
            onChange={(e) => setSource(e.target.value as 'live' | 'backend')}
            aria-label="Analytics data source"
          >
            <option value="live">Live Ring Buffer ({activitySeries.length} pts)</option>
            <option value="backend">Backend History ({backendAnalytics.length} pts)</option>
          </Select>
          <Input
            type="datetime-local"
            value={fromIso}
            onChange={(e) => setFromIso(e.target.value)}
            aria-label="From date"
          />
          <Input
            type="datetime-local"
            value={toIso}
            onChange={(e) => setToIso(e.target.value)}
            aria-label="To date"
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="py-3">
            <CardTitle>Human, Object &amp; Crowd Counts</CardTitle>
          </CardHeader>
          <CardContent>
            {detectionRows.length === 0 ? (
              <EmptyState
                title="No detection series data"
                description="Real detection points appear here only after backend FrameResult, /ws/analytics, or /api/analytics responses."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={detectionRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="var(--text-muted)" fontSize={11} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="people" name="Humans" stroke="#3b82f6" dot={false} />
                    <Line type="monotone" dataKey="objects" name="Objects" stroke="#8b5cf6" dot={false} />
                    <Line type="monotone" dataKey="crowd" name="Crowd" stroke="#06b6d4" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3">
            <CardTitle>Anomaly Frequency</CardTitle>
          </CardHeader>
          <CardContent>
            {detectionRows.length === 0 ? (
              <EmptyState
                title="No anomaly series data"
                description="Anomaly frequency populates only from real backend analytics."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={detectionRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="var(--text-muted)" fontSize={11} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="anomalies" name="Anomalies" stroke="#f59e0b" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3">
            <CardTitle>Backend FPS &amp; Latency</CardTitle>
          </CardHeader>
          <CardContent>
            {perfRows.length === 0 ? (
              <EmptyState
                title="No FPS / latency telemetry"
                description="Metrics populate only when backend reports FPS and latency via /ws/monitoring or /api/analytics."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={perfRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis stroke="var(--text-muted)" fontSize={11} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="backendFps" name="Backend FPS" stroke="#22c55e" dot={false} />
                    <Line type="monotone" dataKey="latencyMs" name="Latency (ms)" stroke="#38bdf8" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3">
            <CardTitle>Backend CPU &amp; RAM (%)</CardTitle>
          </CardHeader>
          <CardContent>
            {perfRows.length === 0 ? (
              <EmptyState
                title="No backend resource telemetry"
                description="Browser cannot measure CPU or RAM. Backend-reported values appear here when connected."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={perfRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={11} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="cpuPercent" name="CPU %" stroke="#ef4444" dot={false} />
                    <Line type="monotone" dataKey="ramPercent" name="RAM %" stroke="#8b5cf6" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
