import { cn } from '@/utils/cn';

interface ConfidenceBarProps {
  value: number | null | undefined;
  className?: string;
}

export function ConfidenceBar({ value, className }: ConfidenceBarProps) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span className="text-xs text-muted">—</span>;
  }

  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  const barColor =
    pct >= 80 ? 'bg-status-ok' : pct >= 55 ? 'bg-accent-cyan' : 'bg-status-warn';

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-elevated border border-border">
        <div
          className={cn('h-full transition-all', barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-9 text-right text-xs font-mono tabular-nums text-secondary">
        {pct}%
      </span>
    </div>
  );
}
