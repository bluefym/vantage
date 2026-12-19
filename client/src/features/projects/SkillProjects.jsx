import { useState } from 'react';
import { num } from '@/lib/format';
import { EmptyState } from '@/components/app/EmptyState';
import { BriefLink, ProjectCard } from '@/components/app/ProjectCard';
import { ProjectStatusBadge } from '@/components/app/ProjectStatusBadge';
import { Button } from '@/components/app/kit';

const PAGE_SIZE = 5;
export const sectionId = (skillId) => `projects-skill-${skillId}`;

// Reviewed projects for one skill, in the server's order, five at a time.
export function SkillProjects({ group, onStatus, onDismiss, busyId }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const { skill, projects, tracked, reviewed_count: reviewed } = group;
  const headingId = `${sectionId(skill.skill_id)}-title`;
  return (
    <section id={sectionId(skill.skill_id)} aria-labelledby={headingId} className="scroll-mt-20">
      <div className="mb-3">
        <h3 id={headingId} tabIndex={-1} className="rounded-sm text-sm font-medium">
          {skill.name}
        </h3>
        <p className="text-xs text-muted-foreground tabular-nums">
          {skill.assessed ? `Now ${skill.current_level || 'beginner'}` : 'Not assessed yet'} · {skill.gap > 0 ? `${num(skill.gap)} points to target` : 'target met'}
        </p>
      </div>
      {projects.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {projects.slice(0, shown).map((p) => (
            <ProjectCard key={p.id} project={p} onStatus={onStatus} onDismiss={onDismiss} busy={busyId === p.id} />
          ))}
        </div>
      ) : (
        <EmptyState title={reviewed ? 'No more projects to show for this skill.' : 'No reviewed projects yet for this skill.'} body="You can still add a project of your own in My projects." />
      )}
      {projects.length > shown && (
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => setShown((n) => n + PAGE_SIZE)}>
          Show more<span className="sr-only"> projects for {skill.name}</span>
        </Button>
      )}
      {tracked.length > 0 && (
        <div className="mt-4">
          <h4 className="text-xs font-medium text-muted-foreground">In progress and completed</h4>
          <ul className="mt-1 divide-y divide-border">
            {tracked.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{p.title}</p>
                  <BriefLink project={p} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ProjectStatusBadge status={p.status} />
                  {p.status === 'in_progress' && (
                    <Button size="sm" variant="secondary" loading={busyId === p.id} onClick={() => onStatus(p, 'completed')}>
                      Mark completed<span className="sr-only">: {p.title}</span>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
