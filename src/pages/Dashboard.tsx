import {
  Activity,
  AlertTriangle,
  Box,
  Camera,
  Cpu,
  Gauge,
  MemoryStick,
  Server,
  Users,
} from 'lucide-react';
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
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/EmptyState';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useCameraStore } from '@/store/useCameraStore';
import { useDetectionStore } from '@/store/useDetectionStore';
import { useAlertStore } from '@/store/useAlertStore';
import { useMetricsStore } from '@/store/useMetricsStore';
import { formatNullableNumber, formatTimestamp } from '@/utils/format';

export function Dashboard() {
  const healthStatus = useConnectionStore((s) => s.healthStatus);
  const lastHealthCheckAt = useConnectionStore((s) => s.lastHealthCheckAt);
  const wsStates = useConnectionStore((s) => s.wsStates);
  const wsVideoRtt = useConnectionStore((s) => s.wsRttMs.video);

  const cameraStatus = useCameraStore((s) => s.status);
  const renderFps = useCameraStore((s) => s.renderFps);

  const detections = useDetectionStore((s) => s.detections);
  const lastReceivedAtIso = useDetectionStore((s) => s.lastReceivedAtIso);
  const crowdCount = useDetectionStore((s) => s.crowdCount);
  const aiActive = useDetectionStore((s) => s.aiActive);

  const alerts = useAlertStore((s) => s.alerts);
  const alertsUpdatedAt = useAlertStore((s) => s.lastUpdatedAt);

  const latestMetrics = useMetricsStore((s) => s.latestMetrics);
  const metricsUpdatedAt = useMetricsStore((s) => s.lastUpdatedAt);
  const activitySeries = useMetricsStore((s) => s.activitySeries);

  const backendConnected = healthStatus === 'connected';
  const hasFrameResults = lastReceivedAtIso !== null;

  const peopleCount = hasFrameResults
    ? detections.filter((d) => d.category === 'person').length
    : null;
  const objectCount = hasFrameResults
    ? detections.filter((d) => d.category === 'object').length
    : null;

  const activeAlertsCount =
    backendConnected || alerts.length > 0
      ? alerts.filter((a) => a.status === 'new').length
      : null;

  const backendDisconnectedReason = 'Backend not connected';
  const metricNotReportedReason = backendConnected
    ? 'Metric not reported by backend'
    : backendDisconnectedReason;

  const effectiveLatency =
    latestMetrics?.avg_latency_ms ?? wsVideoRtt ?? null;

  const chartData = activitySeries.slice(-60).map((pt) => ({
    time: formatTimestamp(pt.timestamp),
    people: pt.people,
    objects: pt.objects,
  }));

  const recentAlerts = alerts.slice(0, 6);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations Dashboard"
        description="Real-time surveillance overview driven strictly by browser telemetry and validated backend responses."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Backend Status"
          value={
            healthStatus === 'connected'
              ? 'Connected'
              : healthStatus === 'checking'
                ? 'Checking'
                : 'Disconnected'
          }
          subtitle={`WS video:${wsStates.video} · mon:${wsStates.monitoring}`}
          source="Backend"
          lastUpdated={lastHealthCheckAt}
          tone={healthStatus === 'connected' ? 'ok' : 'warn'}
          icon={<Server className="h-4 w-4" />}
        />

        <StatCard
          title="Camera Stream"
          value={cameraStatus.toUpperCase()}
          subtitle={
            cameraStatus === 'active'
              ? 'Browser MediaStream active'
              : 'User click required to start'
          }
          source="Browser"
          tone={cameraStatus === 'active' ? 'ok' : 'default'}
          icon={<Camera className="h-4 w-4" />}
        />

        <StatCard
          title="AI Processing"
          value={aiActive ? 'Active' : 'Idle'}
          subtitle={
            aiActive
              ? 'FrameResult received ≤ 3s ago'
              : 'No recent FrameResult'
          }
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          tone={aiActive ? 'ok' : 'default'}
          icon={<Activity className="h-4 w-4" />}
        />

        <StatCard
          title="Browser Render FPS"
          value={renderFps !== null ? renderFps : null}
          unit="fps"
          unavailableReason="Camera stream is off"
          source="Browser"
          subtitle="Measured via requestAnimationFrame"
          icon={<Gauge className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="People Detected"
          value={peopleCount}
          unavailableReason={
            backendConnected ? 'No FrameResult received yet' : backendDisconnectedReason
          }
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          icon={<Users className="h-4 w-4" />}
        />

        <StatCard
          title="Objects Detected"
          value={objectCount}
          unavailableReason={
            backendConnected ? 'No FrameResult received yet' : backendDisconnectedReason
          }
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          icon={<Box className="h-4 w-4" />}
        />

        <StatCard
          title="Active Alerts"
          value={activeAlertsCount}
          unavailableReason={backendDisconnectedReason}
          source="Backend"
          lastUpdated={alertsUpdatedAt}
          tone={activeAlertsCount && activeAlertsCount > 0 ? 'danger' : 'default'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />

        <StatCard
          title="Crowd Level"
          value={crowdCount}
          unavailableReason={metricNotReportedReason}
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Backend FPS"
          value={
            latestMetrics?.backend_fps !== undefined
              ? formatNullableNumber(latestMetrics.backend_fps, 1)
              : null
          }
          unit="fps"
          unavailableReason={metricNotReportedReason}
          source="Backend"
          lastUpdated={metricsUpdatedAt}
          icon={<Gauge className="h-4 w-4" />}
        />

        <StatCard
          title="Avg Latency / RTT"
          value={effectiveLatency !== null ? Math.round(effectiveLatency) : null}
          unit="ms"
          unavailableReason={metricNotReportedReason}
          source={latestMetrics?.avg_latency_ms !== undefined ? 'Backend' : 'Browser'}
          lastUpdated={metricsUpdatedAt}
          icon={<Activity className="h-4 w-4" />}
        />

        <StatCard
          title="Backend CPU Usage"
          value={
            latestMetrics?.cpu_percent !== undefined
              ? formatNullableNumber(latestMetrics.cpu_percent, 1)
              : null
          }
          unit="%"
          unavailableReason={metricNotReportedReason}
          source="Backend"
          lastUpdated={metricsUpdatedAt}
          icon={<Cpu className="h-4 w-4" />}
        />

        <StatCard
          title="Backend RAM Usage"
          value={
            latestMetrics?.ram_percent !== undefined
              ? formatNullableNumber(latestMetrics.ram_percent, 1)
              : null
          }
          unit="%"
          subtitle={
            latestMetrics?.ram_used_mb !== undefined
              ? `${Math.round(latestMetrics.ram_used_mb)} MB used`
              : undefined
          }
          unavailableReason={metricNotReportedReason}
          source="Backend"
          lastUpdated={metricsUpdatedAt}
          icon={<MemoryStick className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="py-3">
            <CardTitle>Detection Activity (In-Memory Ring Buffer)</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <EmptyState
                title="No detection activity recorded"
                description="Activity points appear here only when real FrameResult or /ws/analytics messages arrive from the backend."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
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
                    <Line
                      type="monotone"
                      dataKey="people"
                      name="People"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="objects"
                      name="Objects"
                      stroke="#8b5cf6"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3">
            <CardTitle>Recent Backend Events</CardTitle>
          </CardHeader>
          <CardContent>
            {recentAlerts.length === 0 ? (
              <EmptyState
                title="No alerts received"
                description="Real backend alerts from /api/alerts or /ws/monitoring will appear here."
              />
            ) : (
              <ul className="space-y-2">
                {recentAlerts.map((alert) => (
                  <li
                    key={alert.id}
                    className="rounded-md border border-border bg-elevated/60 p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={alert.severity} />
                      <StatusBadge
                        tone={alert.status === 'new' ? 'danger' : 'neutral'}
                        label={alert.status}
                        dot={false}
                      />
                    </div>
                    <p className="font-medium text-foreground">{alert.description}</p>
                    <p className="font-mono text-[11px] text-muted">
                      {alert.category} · {formatTimestamp(alert.timestamp)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
