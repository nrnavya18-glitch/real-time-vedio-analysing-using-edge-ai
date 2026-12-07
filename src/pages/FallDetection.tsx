import { useCallback, useState } from 'react';
import { CheckCircle2, PersonStanding, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { CapabilityBanner } from '@/components/common/CapabilityGate';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { ConfidenceBar } from '@/components/common/ConfidenceBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/common/ErrorState';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { useAlertStore } from '@/store/useAlertStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { acknowledgeAlert, getAlerts } from '@/services/alertService';
import { formatTimestamp } from '@/utils/format';
import type { Alert } from '@/types/schemas';

export function FallDetection() {
  const alerts = useAlertStore((s) => s.alerts);
  const setAlerts = useAlertStore((s) => s.setAlerts);
  const markAlertAcknowledged = useAlertStore((s) => s.markAlertAcknowledged);
  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fallAlerts = alerts.filter((a) => a.category === 'fall');

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAlerts({ category: 'fall' });
      const others = useAlertStore.getState().alerts.filter((a) => a.category !== 'fall');
      setAlerts([...res, ...others]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch fall detection alerts.');
    } finally {
      setLoading(false);
    }
  }, [setAlerts]);

  const handleAcknowledge = async (id: string) => {
    try {
      const updated = await acknowledgeAlert(id);
      markAlertAcknowledged(updated.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to acknowledge fall event.');
    }
  };

  const columns: DataTableColumn<Alert>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => (
        <span className="font-mono text-xs text-muted">{formatTimestamp(row.timestamp)}</span>
      ),
    },
    {
      key: 'label',
      header: 'Classification',
      render: (row) => (
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-status-warn">
            Possible fall – requires human verification
          </p>
          <p className="text-xs text-secondary">{row.description}</p>
        </div>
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
      key: 'severity',
      header: 'Severity',
      render: (row) => <SeverityBadge severity={row.severity} />,
    },
    {
      key: 'confidence',
      header: 'Confidence',
      render: (row) => <ConfidenceBar value={row.confidence} />,
    },
    {
      key: 'evidence',
      header: 'Evidence',
      render: (row) => (
        <span className="font-mono text-xs text-muted">
          {row.evidence?.snapshot_url ?? row.evidence?.notes ?? '—'}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Review',
      align: 'right',
      render: (row) =>
        row.status === 'acknowledged' ? (
          <StatusBadge tone="ok" label="Verified / Ack" />
        ) : (
          <ActionTooltipButton
            type="button"
            size="sm"
            variant="outline"
            disabled={healthStatus !== 'connected'}
            disabledReason="Backend must be connected to acknowledge"
            onClick={() => void handleAcknowledge(row.id)}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verify &amp; Ack
          </ActionTooltipButton>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fall Detection"
        description="Pose/aspect-ratio fall candidate events awaiting operator verification."
        actions={
          <ActionTooltipButton
            type="button"
            variant="outline"
            size="sm"
            disabled={healthStatus !== 'connected' || loading}
            disabledReason="Backend must be connected to fetch GET /api/alerts?category=fall"
            onClick={() => void handleRefresh()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh History
          </ActionTooltipButton>
        }
      />

      <div
        role="note"
        className="flex items-center gap-2.5 rounded-lg border border-status-warn/40 bg-status-warn-bg px-4 py-2.5 text-xs text-foreground"
      >
        <PersonStanding className="h-4 w-4 shrink-0 text-status-warn" />
        <span>
          All fall alerts are labeled <strong>Possible fall – requires human verification</strong> until acknowledged by an operator.
        </span>
      </div>

      <CapabilityBanner capability="fall" label="Fall Detection" />

      {error && (
        <ErrorState
          title="Fall detection query error"
          message={error}
          onRetry={() => void handleRefresh()}
        />
      )}

      <DataTable
        columns={columns}
        rows={fallAlerts}
        rowKey={(row) => row.id}
        emptyTitle="No fall candidates recorded"
        emptyDescription="Real fall detection events from the backend will appear here."
      />
    </div>
  );
}
