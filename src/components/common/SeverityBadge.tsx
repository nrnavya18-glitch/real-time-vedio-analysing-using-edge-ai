import { StatusBadge, type StatusTone } from './StatusBadge';
import type { AlertSeverity } from '@/types/schemas';

const SEVERITY_MAP: Record<AlertSeverity, { tone: StatusTone; label: string }> = {
  low: { tone: 'info', label: 'Low' },
  medium: { tone: 'warn', label: 'Medium' },
  high: { tone: 'danger', label: 'High' },
  critical: { tone: 'danger', label: 'Critical' },
};

export function SeverityBadge({ severity }: { severity: AlertSeverity }) {
  const entry = SEVERITY_MAP[severity];
  return <StatusBadge tone={entry.tone} label={entry.label} />;
}
