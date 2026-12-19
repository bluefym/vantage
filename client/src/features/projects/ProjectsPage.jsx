import { useState } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { useApi } from '@/lib/api/queries';
import { EmptyState } from '@/components/app/EmptyState';
import { FocusSkillCard } from '@/components/app/FocusSkillCard';
import { Card, ErrorNote, LinkButton, PageHeader, Tabs } from '@/components/app/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { MyProjects } from './MyProjects';
import { SkillProjects, sectionId } from './SkillProjects';
import { useProjectActions } from './useProjectActions';

const TABS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'mine', label: 'My projects' },
];

function CardsSkeleton({ count, label, className = 'h-40' }) {
  return (
    <div role="status" aria-label={label} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={className} />
      ))}
    </div>
  );
}

function FocusSkills({ onSee }) {
  const focus = useApi('/project-recommendations/focus');
  const skills = focus.data?.skills;
  return (
    <Card title="Focus skills" subtitle="The skills with the most room to grow for your target role and extra skills." id="focus-skills">
      {focus.error && !skills ? (
        <ErrorNote error={focus.error} onRetry={focus.reload} />
      ) : !skills ? (
        <CardsSkeleton count={3} label="Loading focus skills" />
      ) : skills.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {skills.map((s) => (
            <FocusSkillCard key={s.skill_id} skill={s} onSee={onSee} />
          ))}
        </div>
      ) : (
        <EmptyState title="No gaps to close right now." body="Projects here are still available if you want to practise." />
      )}
    </Card>
  );
}

function Projects() {
  const [tab, setTab] = useState('recommended');
  const groups = useApi('/project-recommendations');
  const actions = useProjectActions();
  const skills = groups.data?.skills;

  // Moves keyboard focus with the scroll, so the next Tab lands on that skill's projects.
  const see = (skill) => {
    const id = sectionId(skill.skill_id);
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
    document.getElementById(`${id}-title`)?.focus({ preventScroll: true });
  };

  return (
    <>
      <Tabs label="Project recommendations" value={tab} onChange={setTab} tabs={TABS} />
      {tab === 'recommended' ? (
        <div className="flex flex-col gap-4">
          <FocusSkills onSee={see} />
          <Card title="Recommended projects" subtitle="For each skill in your target role and extra skills, largest gap first. Start one whenever it suits you." id="recommended-projects">
            {groups.error && !skills ? (
              <ErrorNote error={groups.error} onRetry={groups.reload} />
            ) : !skills ? (
              <CardsSkeleton count={4} label="Loading projects" className="h-52" />
            ) : (
              <div className="flex flex-col gap-8">
                {skills.map((g) => (
                  <SkillProjects key={g.skill.skill_id} group={g} onStatus={actions.setRecommended} onDismiss={actions.dismiss} busyId={actions.busyId} />
                ))}
                <p className="text-xs text-muted-foreground">Projects are reviewed by the Vantage team. Hours are estimates, and each brief belongs to the source named beside its link.</p>
              </div>
            )}
          </Card>
        </div>
      ) : (
        <MyProjects skills={(skills || []).map((g) => g.skill)} actions={actions} onBrowse={() => setTab('recommended')} />
      )}
    </>
  );
}

export default function ProjectsPage() {
  const { me } = useAuth();
  return (
    <>
      <PageHeader title="Project recommendations" description="Hands-on projects to practise your skills and build evidence for your profile." />
      {me?.student?.needs_career ? (
        <EmptyState
          title="Choose a career to begin"
          body="Projects are matched to the skills your target role needs."
          action={
            <LinkButton to="/onboarding/career" size="sm">
              Choose a career
            </LinkButton>
          }
        />
      ) : (
        <Projects />
      )}
    </>
  );
}
