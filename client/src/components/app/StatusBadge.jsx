import { AlertTriangle, CheckCircle2, Circle, Eye, GitCompareArrows } from 'lucide-react';
import { toStatus } from '@/lib/format';
import { STATUS_LABELS } from '@shared/labels';
import { cn } from '@/lib/utils';

// Status is never colour-only: every badge has a text label and an icon. Solid, never glass.
// The label stays in the foreground colour for AA contrast; the icon and border carry the status.
const STYLES = {
  clear: { icon: CheckCircle2, cls: 'border-status-on-track/60 [&_svg]:text-status-on-track', label: STATUS_LABELS.onTrack },
  'on-track': { icon: CheckCircle2, cls: 'border-status-on-track/60 [&_svg]:text-status-on-track', label: STATUS_LABELS.onTrack },
  watch: { icon: Eye, cls: 'border-status-watch/70 [&_svg]:text-status-watch', label: STATUS_LABELS.watch },
  risk: { icon: AlertTriangle, cls: 'border-status-risk/60 [&_svg]:text-status-risk', label: STATUS_LABELS.risk },
  divergence: { icon: GitCompareArrows, cls: 'border-status-divergence/60 [&_svg]:text-status-divergence', label: STATUS_LABELS.divergence },
  neutral: { icon: Circle, cls: 'border-border [&_svg]:text-muted-foreground', label: STATUS_LABELS.none },
};

export const STATUS_KEYS = Object.keys(STYLES);

export { toStatus };

export function StatusBadge({ status = 'neutral', label, className }) {
  const s = STYLES[status] || STYLES.neutral;
  const Icon = s.icon;
  return (
    <span
      data-status={status}
      className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs font-medium text-foreground', s.cls, className)}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {label || s.label}
    </span>
  );
}
