import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { StatusBadge } from './StatusBadge';

const TREND = {
  up: { icon: ArrowUpRight, label: 'Rising' },
  down: { icon: ArrowDownRight, label: 'Falling' },
  flat: { icon: ArrowRight, label: 'Steady' },
};

// A single figure: label, value, unit, optional status and trend. Solid card.
export function MetricCard({ label, value, unit, status, statusLabel, trend, trendLabel, hint, className, children }) {
  const t = TREND[trend];
  return (
    <Card className={cn('gap-2 py-5', className)}>
      <CardContent className="px-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-muted-foreground">{label}</p>
          {status && <StatusBadge status={status} label={statusLabel} />}
        </div>
        <p className="mt-2 flex items-baseline gap-1.5">
          <span className="text-4xl font-medium tabular-nums">{value}</span>
          {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
        </p>
        {(t || hint) && (
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            {t && <t.icon className="size-3.5" aria-hidden="true" />}
            {t && <span>{trendLabel || t.label}</span>}
            {t && hint && <span aria-hidden="true">·</span>}
            {hint && <span className="tabular-nums">{hint}</span>}
          </p>
        )}
        {children}
      </CardContent>
    </Card>
  );
}
