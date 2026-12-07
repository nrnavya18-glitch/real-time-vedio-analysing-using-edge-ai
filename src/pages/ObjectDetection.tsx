import { useMemo, useState } from 'react';
import { Box, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { CapabilityBanner } from '@/components/common/CapabilityGate';
import { StatCard } from '@/components/common/StatCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { ConfidenceBar } from '@/components/common/ConfidenceBar';
import { ErrorState } from '@/components/common/ErrorState';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { Input, Select } from '@/components/ui/input';
import { useDetectionStore } from '@/store/useDetectionStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { getDetections } from '@/services/detectionService';
import { formatTimestamp } from '@/utils/format';
import type { Detection } from '@/types/schemas';

export function ObjectDetection() {
  const detections = useDetectionStore((s) => s.detections);
  const lastReceivedAtIso = useDetectionStore((s) => s.lastReceivedAtIso);
  const setHistoricalDetections = useDetectionStore((s) => s.setHistoricalDetections);
  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const [labelFilter, setLabelFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'object' | 'all'>('object');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const base =
      categoryFilter === 'all'
        ? detections
        : detections.filter((d) => d.category === 'object');
    const q = labelFilter.trim().toLowerCase();
    if (!q) return base;
    return base.filter((d) => d.label.toLowerCase().includes(q));
  }, [categoryFilter, detections, labelFilter]);

  const classCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of filtered) {
      map.set(d.label, (map.get(d.label) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleFetch = async () => {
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
      header: 'Label',
      render: (row) => (
        <span className="font-medium text-foreground">
          {row.label} <span className="text-xs text-muted">(class {row.class_id})</span>
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => <span className="text-xs uppercase text-secondary">{row.category}</span>,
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
        <span className="font-mono text-xs text-muted">{formatTimestamp(lastReceivedAtIso)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Object Detection"
        description="Multi-class object detections from backend YOLO inference. Supports any class returned by the model."
        actions={
          <ActionTooltipButton
            type="button"
            variant="outline"
            size="sm"
            disabled={healthStatus !== 'connected' || loading}
            disabledReason="Backend must be connected to fetch GET /api/detections"
            onClick={() => void handleFetch()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Fetch Snapshot
          </ActionTooltipButton>
        }
      />

      <CapabilityBanner capability="object_detection" label="Object Detection" />

      {error && (
        <ErrorState
          title="Failed to load object detections"
          message={error}
          onRetry={() => void handleFetch()}
        />
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          title="Filtered Object Count"
          value={lastReceivedAtIso ? filtered.length : null}
          unavailableReason="No detections received yet"
          source="Backend"
          lastUpdated={lastReceivedAtIso}
          icon={<Box className="h-4 w-4" />}
        />
        <StatCard
          title="Distinct Classes"
          value={lastReceivedAtIso ? classCounts.length : null}
          unavailableReason="No detections received yet"
          source="Backend"
          lastUpdated={lastReceivedAtIso}
        />
        <div className="rounded-lg border border-border bg-surface p-4 flex flex-col justify-center gap-2">
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="Filter label..."
              value={labelFilter}
              onChange={(e) => setLabelFilter(e.target.value)}
              aria-label="Filter detections by label"
            />
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'object' | 'all')}
              aria-label="Filter category"
            >
              <option value="object">Objects only</option>
              <option value="all">All categories</option>
            </Select>
          </div>
        </div>
      </div>

      {classCounts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {classCounts.map(([label, count]) => (
            <span
              key={label}
              className="rounded-md border border-border bg-elevated px-2.5 py-1 text-xs text-foreground"
            >
              {label}: <strong className="font-mono tabular-nums">{count}</strong>
            </span>
          ))}
        </div>
      )}

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(row, i) => `${row.class_id}-${row.label}-${i}`}
        emptyTitle="No object detections"
        emptyDescription="Objects detected in live frames or fetched snapshots will populate this table."
      />
    </div>
  );
}
