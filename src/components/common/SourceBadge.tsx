import { Cpu, Globe, Sliders, ShieldAlert } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { AlertSource, DataSourceKind } from '@/types/schemas';

const DATA_SOURCE_STYLES: Record<DataSourceKind, { icon: typeof Globe; className: string }> = {
  Backend: {
    icon: Cpu,
    className: 'bg-accent/15 text-accent border-accent/30',
  },
  Browser: {
    icon: Globe,
    className: 'bg-accent-cyan/15 text-accent-cyan border-accent-cyan/30',
  },
  'User setting': {
    icon: Sliders,
    className: 'bg-accent-purple/15 text-accent-purple border-accent-purple/30',
  },
};

export function SourceBadge({
  source,
  className,
}: {
  source: DataSourceKind;
  className?: string;
}) {
  const { icon: Icon, className: styleClass } = DATA_SOURCE_STYLES[source];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium',
        styleClass,
        className
      )}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{source}</span>
    </span>
  );
}

const ALERT_SOURCE_LABELS: Record<AlertSource, { label: string; className: string }> = {
  rule: { label: 'Rule-based', className: 'bg-status-info-bg text-status-info border-status-info/30' },
  ml: { label: 'ML', className: 'bg-accent-purple/15 text-accent-purple border-accent-purple/30' },
  hybrid: { label: 'Hybrid', className: 'bg-accent/15 text-accent border-accent/30' },
  system: { label: 'System', className: 'bg-status-neutral-bg text-status-neutral border-status-neutral/30' },
};

export function AlertSourceBadge({ source }: { source: AlertSource }) {
  const cfg = ALERT_SOURCE_LABELS[source];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium',
        cfg.className
      )}
    >
      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
