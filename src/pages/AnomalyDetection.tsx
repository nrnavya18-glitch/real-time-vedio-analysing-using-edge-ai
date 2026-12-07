import { useCallback, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { CapabilityBanner } from '@/components/common/CapabilityGate';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { AlertSourceBadge } from '@/components/common/SourceBadge';
import { ConfidenceBar } from '@/components/common/ConfidenceBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/common/ErrorState';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAlertStore } from '@/store/useAlertStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { acknowledgeAlert, getAlerts } from '@/services/alertService';
import { formatDateTime, formatTimestamp } from '@/utils/format';
import type { Alert } from '@/types/schemas';

export function AnomalyDetection() {
  const alerts = useAlertStore((s) => s.alerts);
  const setAlerts = useAlertStore((s) => s.setAlerts);
  const markAlertAcknowledged = useAlertStore((s) => s.markAlertAcknowledged);
  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const [selected, setSelected] = useState<Alert | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const anomalyAlerts = alerts.filter((a) => a.category === 'anomaly');

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAlerts({ category: 'anomaly' });
      const others = useAlertStore.getState().alerts.filter((a) => a.category !== 'anomaly');
      setAlerts([...res, ...others]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch anomaly events.');
    } finally {
      setLoading(false);
    }
  }, [setAlerts]);

  const handleAcknowledge = async (alert: Alert) => {
    try {
      const updated = await acknowledgeAlert(alert.id);
      markAlertAcknowledged(updated.id);
      if (selected?.id === alert.id) setSelected(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to acknowledge event.');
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
      key: 'description',
      header: 'Description',
      render: (row) => <span className="text-xs font-medium text-foreground">{row.description}</span>,
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => <SeverityBadge severity={row.severity} />,
    },
    {
      key: 'source',
      header: 'Source',
      render: (row) => <AlertSourceBadge source={row.source} />,
    },
    {
      key: 'score',
      header: 'Score',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-secondary">
          {row.score !== undefined ? row.score.toFixed(2) : '—'}
        </span>
      ),
    },
    {
      key: 'confidence',
      header: 'Confidence',
      render: (row) => <ConfidenceBar value={row.confidence} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge
          tone={row.status === 'new' ? 'warn' : 'ok'}
          label={row.status}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Unusual Movement Detection"
        description="Behavioral anomaly scoring and operator review queue."
        actions={
          <ActionTooltipButton
            type="button"
            variant="outline"
            size="sm"
            disabled={healthStatus !== 'connected' || loading}
            disabledReason="Backend must be connected to fetch GET /api/alerts?category=anomaly"
            onClick={() => void handleRefresh()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Events
          </ActionTooltipButton>
        }
      />

      <div
        role="note"
        className="flex items-center gap-2.5 rounded-lg border border-status-warn/40 bg-status-warn-bg px-4 py-2.5 text-xs text-foreground"
      >
        <AlertCircle className="h-4 w-4 shrink-0 text-status-warn" />
        <span>
          <strong>Operator Advisory:</strong> Potential event requiring review, not a confirmed threat.
        </span>
      </div>

      <CapabilityBanner capability="anomaly" label="Unusual Movement Detection" />

      {error && (
        <ErrorState
          title="Anomaly query error"
          message={error}
          onRetry={() => void handleRefresh()}
        />
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DataTable
            columns={columns}
            rows={anomalyAlerts}
            rowKey={(row) => row.id}
            onRowClick={(row) => setSelected(row)}
            emptyTitle="No unusual movement events"
            emptyDescription="Real anomaly events received from the backend will appear here for human review."
          />
        </div>

        <Card>
          <CardHeader className="py-3">
            <CardTitle>Event Detail</CardTitle>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <p className="py-8 text-center text-xs text-muted">
                Select an anomaly event from the table to inspect its score, track ID, and evidence.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <SeverityBadge severity={selected.severity} />
                  <AlertSourceBadge source={selected.source} />
                </div>
                <p className="font-medium text-foreground">{selected.description}</p>
                <div className="space-y-1 rounded-md border border-border bg-elevated/60 p-2.5 font-mono text-[11px] text-secondary">
                  <p>ID: {selected.id}</p>
                  <p>Time: {formatDateTime(selected.timestamp)}</p>
                  <p>Track ID: {selected.track_id ?? '—'}</p>
                  <p>Score: {selected.score !== undefined ? selected.score.toFixed(3) : '—'}</p>
                  <p>
                    Confidence:{' '}
                    {selected.confidence !== undefined
                      ? `${Math.round(selected.confidence * 100)}%`
                      : '—'}
                  </p>
                </div>
                {selected.evidence?.notes && (
                  <p className="text-secondary">Evidence notes: {selected.evidence.notes}</p>
                )}
                {selected.evidence?.snapshot_url && (
                  <p className="truncate font-mono text-[11px] text-accent">
                    Snapshot: {selected.evidence.snapshot_url}
                  </p>
                )}
                <ActionTooltipButton
                  type="button"
                  size="sm"
                  className="w-full"
                  disabled={selected.status === 'acknowledged' || healthStatus !== 'connected'}
                  disabledReason={
                    selected.status === 'acknowledged'
                      ? 'Already acknowledged'
                      : 'Backend must be connected to acknowledge'
                  }
                  onClick={() => void handleAcknowledge(selected)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {selected.status === 'acknowledged' ? 'Acknowledged' : 'Acknowledge Event'}
                </ActionTooltipButton>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
