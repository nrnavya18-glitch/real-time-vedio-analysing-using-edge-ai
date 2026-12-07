import { useState } from 'react';
import { RefreshCw, Users } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { CapabilityBanner } from '@/components/common/CapabilityGate';
import { StatCard } from '@/components/common/StatCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { ConfidenceBar } from '@/components/common/ConfidenceBar';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { useDetectionStore } from '@/store/useDetectionStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { getDetections } from '@/services/detectionService';
import { formatTimestamp } from '@/utils/format';
import type { Detection } from '@/types/schemas';

export function HumanDetection() {
  const detections = useDetectionStore((s) => s.detections);
  const lastReceivedAtIso = useDetectionStore((s) => s.lastReceivedAtIso);
  const aiActive = useDetectionStore((s) => s.aiActive);
  const setHistoricalDetections = useDetectionStore((s) => s.setHistoricalDetections);
  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const people = detections.filter((d) => d.category === 'person');

  const handleFetchDetections = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getDetections();
      setHistoricalDetections(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch /api/detections.');
    } finally {
      setLoading(false);
    }
  };

  const columns: DataTableColumn<Detection>[] = [
    {
      key: 'label',
      header: 'Class / Label',
      render: (row) => (
        <span className="font-medium text-foreground">
          {row.label} <span className="text-xs text-muted">(id {row.class_id})</span>
        </span>
      ),
    },
    {
      key: 'track_id',
      header: 'Track ID',
      render: (row) => (
        <span className="font-mono text-xs text-secondary">
          {row.track_id !== null && row.track_id !== undefined ? `#${row.track_id}` : '—'}
        </span>
      ),
    },
    {
      key: 'bbox',
      header: 'Bounding Box (px)',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-secondary">
          x:{Math.round(row.bbox.x)} y:{Math.round(row.bbox.y)} w:{Math.round(row.bbox.w)} h:
          {Math.round(row.bbox.h)}
        </span>
      ),
    },
    {
      key: 'confidence',
      header: 'Confidence',
      render: (row) => <ConfidenceBar value={row.confidence} />,
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: () => (
        <span className="font-mono text-xs text-muted">
          {formatTimestamp(lastReceivedAtIso)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Human Detection"
        description="Real-time person detections returned by the Edge AI backend."
        badge={
          <StatusBadge
            tone={aiActive ? 'ok' : 'neutral'}
            label={aiActive ? 'Live Detections' : 'Idle'}
          />
        }
        actions={
          <ActionTooltipButton
            type="button"
            variant="outline"
            size="sm"
            disabled={healthStatus !== 'connected' || loading}
            disabledReason="Backend must be connected to query GET /api/detections"
            onClick={() => void handleFetchDetections()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Fetch Snapshot
          </ActionTooltipButton>
        }
      />

      <CapabilityBanner capability="person_detection" label="Human Detection" />

      {error && (
        <ErrorState
          title="Failed to fetch detections"
          message={error}
          onRetry={() => void handleFetchDetections()}
        />
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          title="Current People Count"
          value={lastReceivedAtIso ? people.length : null}
          unavailableReason="No backend detections received yet"
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          title="Detector Status"
          value={aiActive ? 'Receiving' : healthStatus === 'connected' ? 'Standby' : 'Offline'}
          source="Backend"
          lastUpdated={lastReceivedAtIso}
        />
        <StatCard
          title="Mean Confidence"
          value={
            people.length > 0
              ? `${Math.round(
                  (people.reduce((acc, p) => acc + p.confidence, 0) / people.length) * 100
                )}%`
              : null
          }
          unavailableReason="No person detections in latest frame"
          source="Backend"
          lastUpdated={lastReceivedAtIso}
        />
      </div>

      <DataTable
        columns={columns}
        rows={people}
        rowKey={(row, i) => `${row.class_id}-${row.track_id ?? i}-${i}`}
        emptyTitle="No human detections"
        emptyDescription="Start camera analysis on Live Camera or fetch snapshot detections when the backend is connected."
      />
    </div>
  );
}
