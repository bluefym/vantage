import { AlertTriangle, CheckCircle2, Circle, Eye, GitCompareArrows } from 'lucide-react';
import { cn } from '@/lib/utils';

// Status is never colour-only: every badge has a text label and an icon. Solid, never glass.
// The label stays in the foreground colour for AA contrast; the icon and border carry the status.
const STYLES = {
  clear: { icon: CheckCircle2, cls: 'border-status-on-track/60 [&_svg]:text-status-on-track', label: 'Clear' },
  'on-track': { icon: CheckCircle2, cls: 'border-status-on-track/60 [&_svg]:text-status-on-track', label: 'On track' },
  watch: { icon: Eye, cls: 'border-status-watch/70 [&_svg]:text-status-watch', label: 'Watch' },
  risk: { icon: AlertTriangle, cls: 'border-status-risk/60 [&_svg]:text-status-risk', label: 'At risk' },
  divergence: { icon: GitCompareArrows, cls: 'border-status-divergence/60 [&_svg]:text-status-divergence', label: 'Divergence' },
  neutral: { icon: Circle, cls: 'border-border [&_svg]:text-muted-foreground', label: 'No data yet' },
};

export const STATUS_KEYS = Object.keys(STYLES);

// Server vocabulary (risk, watch, clear, on_track, improving, declining, ...) onto badge statuses.
const FROM_SERVER = {
  risk: 'risk',
  watch: 'watch',
  declining: 'watch',
  clear: 'on-track',
  on_track: 'on-track',
  'on-track': 'on-track',
  ok: 'on-track',
  improving: 'on-track',
  divergence: 'divergence',
};
export const toStatus = (key) => FROM_SERVER[key] || (STYLES[key] ? key : 'neutral');

export function StatusBadge({ status = 'neutral', label, className }) {
  const s = STYLES[status] || STYLES.neutral;
  const Icon = s.icon;
  return (
    <span
      data-status={status}
      className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-foreground', s.cls, className)}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {label || s.label}
    </span>
  );
}
