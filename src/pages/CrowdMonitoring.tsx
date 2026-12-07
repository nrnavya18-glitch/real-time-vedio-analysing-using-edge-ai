import { Users } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '@/components/common/PageHeader';
import { CapabilityBanner } from '@/components/common/CapabilityGate';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useDetectionStore } from '@/store/useDetectionStore';
import { useMetricsStore } from '@/store/useMetricsStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { formatTimestamp } from '@/utils/format';

export function CrowdMonitoring() {
  const crowdCount = useDetectionStore((s) => s.crowdCount);
  const lastReceivedAtIso = useDetectionStore((s) => s.lastReceivedAtIso);
  const activitySeries = useMetricsStore((s) => s.activitySeries);

  const crowdThreshold = useSettingsStore((s) => s.crowdThreshold);
  const updateAiSettings = useSettingsStore((s) => s.updateAiSettings);

  let statusLabel: string | null = null;
  let statusTone: 'default' | 'ok' | 'warn' | 'danger' = 'default';

  if (crowdCount !== null) {
    if (crowdCount > crowdThreshold) {
      statusLabel = 'Threshold Exceeded';
      statusTone = 'danger';
    } else if (crowdCount >= Math.ceil(crowdThreshold * 0.75)) {
      statusLabel = 'Elevated';
      statusTone = 'warn';
    } else {
      statusLabel = 'Normal';
      statusTone = 'ok';
    }
  }

  const ratioPct =
    crowdCount !== null && crowdThreshold > 0
      ? Math.min(100, Math.round((crowdCount / crowdThreshold) * 100))
      : null;

  const chartData = activitySeries
    .filter((p) => p.crowd !== null)
    .slice(-120)
    .map((p) => ({
      time: formatTimestamp(p.timestamp),
      crowd: p.crowd,
      threshold: crowdThreshold,
    }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Crowd Monitoring"
        description="Real-time occupancy evaluation against user-configured threshold with in-app alerting."
        badge={
          statusLabel ? (
            <StatusBadge
              tone={statusTone === 'default' ? 'neutral' : statusTone}
              label={statusLabel}
            />
          ) : undefined
        }
      />

      <CapabilityBanner capability="crowd" label="Crowd Monitoring" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          title="Received Crowd Count"
          value={crowdCount}
          unavailableReason="No crowd count reported by backend"
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          tone={statusTone}
          icon={<Users className="h-4 w-4" />}
        />

        <StatCard
          title="Crowd Status"
          value={statusLabel}
          unavailableReason="Waiting for backend count"
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          tone={statusTone}
        />

        <Card>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="crowd-threshold" className="text-xs font-medium text-secondary">
                Alert Threshold (Persisted)
              </label>
              <span className="text-[11px] text-accent-purple font-medium">User setting</span>
            </div>
            <Input
              id="crowd-threshold"
              type="number"
              min={1}
              max={1000}
              value={crowdThreshold}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val >= 1) {
                  updateAiSettings({ crowdThreshold: Math.round(val) });
                }
              }}
            />
            <p className="text-[11px] text-muted">
              Triggers an in-app notification when a real received count exceeds {crowdThreshold}.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="py-3">
          <CardTitle>Density Gauge vs Threshold</CardTitle>
        </CardHeader>
        <CardContent>
          {ratioPct === null ? (
            <EmptyState
              title="No crowd count available"
              description="Density ratio is computed only from real backend crowd counts."
            />
          ) : (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-secondary">
                <span>
                  Current count: <strong className="text-foreground">{crowdCount}</strong>
                </span>
                <span className="font-mono tabular-nums">
                  {ratioPct}% of threshold ({crowdThreshold})
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full border border-border bg-elevated">
                <div
                  className={`h-full transition-all ${
                    crowdCount! > crowdThreshold
                      ? 'bg-status-danger'
                      : ratioPct >= 75
                        ? 'bg-status-warn'
                        : 'bg-status-ok'
                  }`}
                  style={{ width: `${ratioPct}%` }}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3">
          <CardTitle>Population History (Ring Buffer)</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <EmptyState
              title="No crowd history recorded"
              description="Points appear here only when backend FrameResult or /ws/analytics messages report crowd_count."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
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
                  <Area
                    type="monotone"
                    dataKey="crowd"
                    name="Crowd Count"
                    stroke="#06b6d4"
                    fill="rgba(6, 182, 212, 0.2)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
