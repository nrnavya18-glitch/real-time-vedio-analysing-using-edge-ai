import { cn } from '@/utils/cn';

export type StatusTone = 'ok' | 'warn' | 'danger' | 'info' | 'neutral';

const TONE_CLASSES: Record<StatusTone, string> = {
  ok: 'bg-status-ok-bg text-status-ok border-status-ok/30',
  warn: 'bg-status-warn-bg text-status-warn border-status-warn/30',
  danger: 'bg-status-danger-bg text-status-danger border-status-danger/30',
  info: 'bg-status-info-bg text-status-info border-status-info/30',
  neutral: 'bg-status-neutral-bg text-status-neutral border-status-neutral/30',
};

const DOT_CLASSES: Record<StatusTone, string> = {
  ok: 'bg-status-ok',
  warn: 'bg-status-warn',
  danger: 'bg-status-danger',
  info: 'bg-status-info',
  neutral: 'bg-status-neutral',
};

interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  dot?: boolean;
  className?: string;
}

export function StatusBadge({ tone, label, dot = true, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium',
        TONE_CLASSES[tone],
        className
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[tone])} aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
