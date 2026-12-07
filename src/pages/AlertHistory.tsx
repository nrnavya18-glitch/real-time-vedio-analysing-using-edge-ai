import { useCallback, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { AlertSourceBadge } from '@/components/common/SourceBadge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/common/ErrorState';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAlertStore } from '@/store/useAlertStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { acknowledgeAlert, getAlerts } from '@/services/alertService';
import { formatDateTime } from '@/utils/format';
import type {
  Alert,
  AlertCategory,
  AlertSeverity,
  AlertStatus,
} from '@/types/schemas';

export function AlertHistory() {
  const alerts = useAlertStore((s) => s.alerts);
  const setAlerts = useAlertStore((s) => s.setAlerts);
  const markAlertAcknowledged = useAlertStore((s) => s.markAlertAcknowledged);
  const loading = useAlertStore((s) => s.loading);
  const error = useAlertStore((s) => s.error);
  const setLoading = useAlertStore((s) => s.setLoading);
  const setError = useAlertStore((s) => s.setError);
  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const [category, setCategory] = useState<string>('');
  const [severity, setSeverity] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);
  const [ackError, setAckError] = useState<string | null>(null);

  const handleFetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getAlerts({
        category: (category || undefined) as AlertCategory | undefined,
        severity: (severity || undefined) as AlertSeverity | undefined,
        status: (status || undefined) as AlertStatus | undefined,
        from: fromDate ? new Date(fromDate).toISOString() : undefined,
        to: toDate ? new Date(toDate).toISOString() : undefined,
      });
      setAlerts(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch GET /api/alerts.');
    } finally {
      setLoading(false);
    }
  }, [category, fromDate, setAlerts, setError, setLoading, severity, status, toDate]);

  const handleAcknowledge = async (alert: Alert) => {
    setAckError(null);
    try {
      const updated = await acknowledgeAlert(alert.id);
      markAlertAcknowledged(updated.id);
      setSelectedAlert(updated);
    } catch (err) {
      setAckError(err instanceof Error ? err.message : 'Failed to acknowledge alert.');
    }
  };

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (category && a.category !== category) return false;
      if (severity && a.severity !== severity) return false;
      if (status && a.status !== status) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !a.description.toLowerCase().includes(q) &&
          !a.id.toLowerCase().includes(q) &&
          !a.category.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [alerts, category, search, severity, status]);

  const columns: DataTableColumn<Alert>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => (
        <span className="font-mono text-xs text-muted">{formatDateTime(row.timestamp)}</span>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <span className="text-xs font-medium uppercase text-foreground">{row.category}</span>
      ),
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
      key: 'description',
      header: 'Description',
      render: (row) => <span className="text-xs text-secondary">{row.description}</span>,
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
        title="Alert History"
        description="Searchable audit log of backend alerts with operator acknowledgement workflow."
        actions={
          <ActionTooltipButton
            type="button"
            variant="outline"
            size="sm"
            disabled={healthStatus !== 'connected' || loading}
            disabledReason="Backend must be connected to fetch GET /api/alerts"
            onClick={() => void handleFetch()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Query Backend Alerts
          </ActionTooltipButton>
        }
      />

      {error && (
        <ErrorState
          title="Failed to load alerts"
          message={error}
          onRetry={() => void handleFetch()}
        />
      )}

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            placeholder="Search description or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search alerts"
          />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category filter">
            <option value="">All categories</option>
            <option value="intrusion">Intrusion</option>
            <option value="fall">Fall</option>
            <option value="anomaly">Anomaly</option>
            <option value="crowd">Crowd</option>
          </Select>
          <Select value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Severity filter">
            <option value="">All severities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="acknowledged">Acknowledged</option>
          </Select>
          <Input
            type="datetime-local"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
          />
          <Input
            type="datetime-local"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
          />
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(row) => row.id}
        onRowClick={(row) => {
          setAckError(null);
          setSelectedAlert(row);
        }}
        emptyTitle="No alerts loaded"
        emptyDescription="Alerts appear here only when received over /ws/monitoring or queried from GET /api/alerts."
      />

      <Dialog open={selectedAlert !== null} onOpenChange={(open) => !open && setSelectedAlert(null)}>
        <DialogContent>
          {selectedAlert && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>Alert Details — {selectedAlert.id}</DialogTitle>
              </DialogHeader>

              {ackError && <ErrorState title="Acknowledge failed" message={ackError} />}

              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={selectedAlert.severity} />
                <AlertSourceBadge source={selectedAlert.source} />
                <StatusBadge
                  tone={selectedAlert.status === 'new' ? 'warn' : 'ok'}
                  label={selectedAlert.status}
                />
              </div>

              <p className="text-sm text-foreground">{selectedAlert.description}</p>

              <div className="rounded-md border border-border bg-elevated/60 p-3 text-xs font-mono text-secondary space-y-1">
                <p>Timestamp: {formatDateTime(selectedAlert.timestamp)}</p>
                <p>Category: {selectedAlert.category}</p>
                <p>Track ID: {selectedAlert.track_id ?? '—'}</p>
                <p>Zone ID: {selectedAlert.zone_id ?? '—'}</p>
                <p>Requires Review: {selectedAlert.requires_review ? 'Yes' : 'No'}</p>
                {selectedAlert.evidence?.snapshot_url && (
                  <p>Evidence URL: {selectedAlert.evidence.snapshot_url}</p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setSelectedAlert(null)}>
                  Close
                </Button>
                <ActionTooltipButton
                  type="button"
                  size="sm"
                  disabled={
                    selectedAlert.status === 'acknowledged' || healthStatus !== 'connected'
                  }
                  disabledReason={
                    selectedAlert.status === 'acknowledged'
                      ? 'Already acknowledged'
                      : 'Backend must be connected to call POST /api/alerts/{id}/acknowledge'
                  }
                  onClick={() => void handleAcknowledge(selectedAlert)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {selectedAlert.status === 'acknowledged'
                    ? 'Acknowledged'
                    : 'Acknowledge Alert'}
                </ActionTooltipButton>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
