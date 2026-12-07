import { Route } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { CapabilityBanner } from '@/components/common/CapabilityGate';
import { StatCard } from '@/components/common/StatCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { ConfidenceBar } from '@/components/common/ConfidenceBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useDetectionStore } from '@/store/useDetectionStore';
import { formatDurationSeconds, formatTimestamp } from '@/utils/format';
import type { Track } from '@/types/schemas';

export function PersonTracking() {
  const tracks = useDetectionStore((s) => s.tracks);
  const trackHistory = useDetectionStore((s) => s.trackHistory);
  const lastReceivedAtIso = useDetectionStore((s) => s.lastReceivedAtIso);

  const activeIds = new Set(tracks.map((t) => t.track_id));

  const columns: DataTableColumn<Track>[] = [
    {
      key: 'track_id',
      header: 'Track ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-accent-cyan">
          #{row.track_id}
        </span>
      ),
    },
    {
      key: 'state',
      header: 'State',
      render: (row) => (
        <StatusBadge
          tone={activeIds.has(row.track_id) ? 'ok' : 'neutral'}
          label={row.state}
        />
      ),
    },
    {
      key: 'duration',
      header: 'Duration',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-foreground">
          {formatDurationSeconds(row.first_seen_at, row.last_seen_at)}
        </span>
      ),
    },
    {
      key: 'confidence',
      header: 'Confidence',
      render: (row) => <ConfidenceBar value={row.confidence} />,
    },
    {
      key: 'trail',
      header: 'Trail Points',
      render: (row) => (
        <span className="font-mono text-xs text-secondary">{row.trail.length} pts</span>
      ),
    },
    {
      key: 'first_seen',
      header: 'First Seen',
      render: (row) => (
        <span className="font-mono text-xs text-muted">{formatTimestamp(row.first_seen_at)}</span>
      ),
    },
    {
      key: 'last_seen',
      header: 'Last Seen',
      render: (row) => (
        <span className="font-mono text-xs text-muted">{formatTimestamp(row.last_seen_at)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Person Tracking (ByteTrack)"
        description="Track IDs, lifecycle durations, and trajectory trails supplied exclusively by the backend tracker."
      />

      <CapabilityBanner capability="tracking" label="Person Tracking" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          title="Active Tracks"
          value={lastReceivedAtIso ? tracks.length : null}
          unavailableReason="No tracking frames received yet"
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          icon={<Route className="h-4 w-4" />}
        />
        <StatCard
          title="Observed Session Tracks"
          value={trackHistory.length > 0 ? trackHistory.length : null}
          unavailableReason="No tracks observed in this session"
          source="Backend"
          lastUpdated={lastReceivedAtIso}
        />
        <StatCard
          title="ID Generation Policy"
          value="Backend Only"
          subtitle="Frontend never fabricates track IDs"
          source="Backend"
        />
      </div>

      <DataTable
        columns={columns}
        rows={trackHistory}
        rowKey={(row) => String(row.track_id)}
        emptyTitle="No tracking records"
        emptyDescription="Real ByteTrack IDs and trails will appear here as FrameResult messages arrive."
      />
    </div>
  );
}
