import { useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ErrorState } from '@/components/common/ErrorState';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useAlertStore } from '@/store/useAlertStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { getAlerts } from '@/services/alertService';
import { formatDateTime } from '@/utils/format';
import { exportRowsToCsv } from '@/utils/csv';
import type { Alert } from '@/types/schemas';

export function Reports() {
  const alerts = useAlertStore((s) => s.alerts);
  const setAlerts = useAlertStore((s) => s.setAlerts);
  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (category && a.category !== category) return false;
      if (severity && a.severity !== severity) return false;
      if (status && a.status !== status) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !a.description.toLowerCase().includes(q) &&
          !a.id.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [alerts, category, search, severity, status]);

  const handleLoadRows = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAlerts();
      setAlerts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts for report.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    const rows = filtered.map((a) => ({
      id: a.id,
      timestamp: a.timestamp,
      category: a.category,
      severity: a.severity,
      source: a.source,
      description: a.description,
      evidence_snapshot: a.evidence?.snapshot_url ?? '',
      review_status: a.status,
      requires_review: a.requires_review,
    }));

    exportRowsToCsv(
      `edge-ai-events-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { key: 'id', label: 'Event ID' },
        { key: 'timestamp', label: 'Timestamp (UTC)' },
        { key: 'category', label: 'Category' },
        { key: 'severity', label: 'Severity' },
        { key: 'source', label: 'Source' },
        { key: 'description', label: 'Description' },
        { key: 'evidence_snapshot', label: 'Evidence Snapshot' },
        { key: 'review_status', label: 'Review Status' },
        { key: 'requires_review', label: 'Requires Review' },
      ],
      rows
    );
  };

  const columns: DataTableColumn<Alert>[] = [
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <span className="text-xs font-medium uppercase text-foreground">{row.category}</span>
      ),
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => (
        <span className="font-mono text-xs text-muted">{formatDateTime(row.timestamp)}</span>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => <SeverityBadge severity={row.severity} />,
    },
    {
      key: 'evidence',
      header: 'Evidence Snapshot',
      render: (row) => (
        <span className="font-mono text-xs text-secondary">
          {row.evidence?.snapshot_url ?? '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Review Status',
      render: (row) => (
        <StatusBadge
          tone={row.status === 'acknowledged' ? 'ok' : 'warn'}
          label={row.status}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & CSV Export"
        description="Export verified backend event rows to CSV. Export stays disabled until real rows are loaded."
        actions={
          <>
            <ActionTooltipButton
              type="button"
              variant="outline"
              size="sm"
              disabled={healthStatus !== 'connected' || loading}
              disabledReason="Backend must be connected to load rows from GET /api/alerts"
              onClick={() => void handleLoadRows()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Load Real Events
            </ActionTooltipButton>

            <ActionTooltipButton
              type="button"
              size="sm"
              disabled={filtered.length === 0}
              disabledReason="No real event rows loaded to export"
              onClick={handleExportCsv}
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV ({filtered.length})
            </ActionTooltipButton>
          </>
        }
      />

      {error && (
        <ErrorState
          title="Report fetch failed"
          message={error}
          onRetry={() => void handleLoadRows()}
        />
      )}

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            placeholder="Search events..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search report events"
          />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter category">
            <option value="">All categories</option>
            <option value="intrusion">Intrusion</option>
            <option value="fall">Fall</option>
            <option value="anomaly">Anomaly</option>
            <option value="crowd">Crowd</option>
          </Select>
          <Select value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Filter severity">
            <option value="">All severities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
            <option value="">All review statuses</option>
            <option value="new">New</option>
            <option value="acknowledged">Acknowledged</option>
          </Select>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(row) => row.id}
        emptyTitle="No report rows loaded"
        emptyDescription="Load events from the backend or receive live alerts before exporting a CSV report."
      />
    </div>
  );
}
