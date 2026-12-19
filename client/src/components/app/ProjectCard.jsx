import { ExternalLink } from 'lucide-react';
import { humanise } from '@/lib/format';
import { HoldConfirm } from './HoldConfirm';
import { ProjectStatusBadge } from './ProjectStatusBadge';
import { Button } from './kit';

const hoursText = (n) => `About ${n} hour${n === 1 ? '' : 's'}`;

// The address comes from the reviewed catalogue as is. It is never built or edited here.
export function BriefLink({ project }) {
  if (!project.url) return <p className="text-sm text-muted-foreground">{project.source}</p>;
  return (
    <p className="text-sm">
      <a href={project.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-sm font-medium underline underline-offset-4">
        Project brief
        <ExternalLink className="size-3.5" aria-hidden="true" />
        <span className="sr-only">for {project.title}, opens in a new tab</span>
      </a>{' '}
      <span className="text-muted-foreground">{`on ${project.source}`}</span>
    </p>
  );
}

export function SkillTags({ skills }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Skills practised">
      {skills.map((s) => (
        <li key={s.skill_id} className="rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/**
 * One reviewed project. Solid, never glass.
 * onStatus(project, status) starts or completes it; onDismiss(project) hides it from recommendations.
 */
export function ProjectCard({ project, onStatus, onDismiss, busy }) {
  const open = project.status !== 'in_progress' && project.status !== 'completed';
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-card p-4 text-card-foreground" aria-label={project.title}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-medium">{project.title}</p>
        <ProjectStatusBadge status={project.status} />
      </div>
      <p className="text-sm text-muted-foreground">{project.summary}</p>
      <p className="text-xs text-muted-foreground tabular-nums">
        {humanise(project.level)} · {hoursText(project.estimated_hours)}
      </p>
      <SkillTags skills={project.skills} />
      <BriefLink project={project} />
      {project.status !== 'completed' && (
        <div className="mt-auto flex flex-wrap items-center gap-2">
          {open && (
            <Button size="sm" variant="secondary" loading={busy} onClick={() => onStatus?.(project, 'in_progress')}>
              Start<span className="sr-only"> {project.title}</span>
            </Button>
          )}
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => onStatus?.(project, 'completed')}>
            Mark completed<span className="sr-only">: {project.title}</span>
          </Button>
          {open && onDismiss && (
            <HoldConfirm tone="neutral" doneLabel="Dismissed" busy={busy} hint="Press and hold to dismiss. This project will not be recommended again." onHold={() => onDismiss(project)}>
              Dismiss
            </HoldConfirm>
          )}
        </div>
      )}
    </article>
  );
}
