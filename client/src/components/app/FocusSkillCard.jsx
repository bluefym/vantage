import { humanise, num } from '@/lib/format';
import { Button } from './kit';

// One of the student's largest gaps. The gap is stated in words, never by colour alone.
export function FocusSkillCard({ skill, onSee }) {
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-card p-4 text-card-foreground" aria-label={skill.name}>
      <p className="text-sm font-medium">{skill.name}</p>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <dt className="text-muted-foreground">Current level</dt>
          <dd className="mt-0.5 tabular-nums">{skill.assessed ? `${humanise(skill.current_level || 'beginner')} (${num(skill.proficiency)})` : 'Not assessed yet'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Target level</dt>
          <dd className="mt-0.5 tabular-nums">
            {humanise(skill.target_level)} ({num(skill.target_proficiency)})
          </dd>
        </div>
      </dl>
      <p className="text-xs tabular-nums">{num(skill.gap)} points to target</p>
      <Button size="sm" variant="secondary" className="mt-auto self-start" onClick={() => onSee(skill)}>
        See projects<span className="sr-only"> for {skill.name}</span>
      </Button>
    </article>
  );
}
