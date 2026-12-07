import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { SourceBadge } from './SourceBadge';
import { formatTimestamp } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { DataSourceKind } from '@/types/schemas';

interface StatCardProps {
  title: string;
  value: string | number | null | undefined;
  unavailableReason?: string;
  unit?: string;
  source: DataSourceKind;
  lastUpdated?: string | null;
  subtitle?: string;
  icon?: ReactNode;
  tone?: 'default' | 'ok' | 'warn' | 'danger' | 'info';
  className?: string;
}

const VALUE_TONE_CLASSES: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'text-foreground',
  ok: 'text-status-ok',
  warn: 'text-status-warn',
  danger: 'text-status-danger',
  info: 'text-status-info',
};

export function StatCard({
  title,
  value,
  unavailableReason = 'Unavailable',
  unit,
  source,
  lastUpdated,
  subtitle,
  icon,
  tone = 'default',
  className,
}: StatCardProps) {
  const isMissing = value === null || value === undefined || value === '';

  return (
    <Card className={cn('flex flex-col justify-between', className)}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium text-secondary">{title}</span>
          <SourceBadge source={source} />
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span
              className={cn(
                'text-2xl font-semibold tracking-tight tabular-nums',
                isMissing ? 'text-muted' : VALUE_TONE_CLASSES[tone]
              )}
            >
              {isMissing ? '—' : value}
            </span>
            {!isMissing && unit && (
              <span className="text-xs font-medium text-muted">{unit}</span>
            )}
          </div>
          {icon && <div className="text-muted">{icon}</div>}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
          <span className="truncate">
            {isMissing ? unavailableReason : subtitle ?? 'Measured'}
          </span>
          {lastUpdated !== undefined && (
            <span className="shrink-0 font-mono tabular-nums">
              {lastUpdated ? `Updated ${formatTimestamp(lastUpdated)}` : 'Never updated'}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
