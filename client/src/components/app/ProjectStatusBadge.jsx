import { CheckCircle2, CircleDashed, CirclePlay } from 'lucide-react';

// Project status as text plus an icon. Neutral on purpose: status colours are for risk and progress.
export const PROJECT_STATUS = {
  planned: { icon: CircleDashed, label: 'Planned' },
  in_progress: { icon: CirclePlay, label: 'In progress' },
  completed: { icon: CheckCircle2, label: 'Completed' },
};

export function ProjectStatusBadge({ status }) {
  const s = PROJECT_STATUS[status];
  if (!s) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-foreground">
      <s.icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
      {s.label}
    </span>
  );
}
