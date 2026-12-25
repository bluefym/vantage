import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { humanise, num } from '@shared/format';
import { Tabs } from '@/components/form';
import { Screen } from '@/components/layout';
import { ProjectStatusBadge } from '@/components/status';
import { Button, Card, EmptyState, ErrorNote, PageIntro, QueryState, Rows, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useApi, useDataChanged } from '@/lib/queries';
import { useSectionScroll } from '@/lib/useSectionScroll';
import { CardsSkeleton } from './CourseOptions';
import { MyProjects } from './MyProjects';
import { BriefLink, ProjectCard } from './ProjectCard';
import { useProjectActions } from './projectActions';

const TABS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'mine', label: 'My projects' },
];
// Every target skill has a list here, so each one opens small and older phones stay smooth.
const FIRST = 2;
const MORE = 5;
const sectionId = (skillId) => `skill-${skillId}`;
const INTRO = 'Hands-on projects to practise your skills and build evidence for your profile.';

// The skills with the largest gaps. Each gap is stated in words, never by colour alone.
function FocusSkills({ focus, onSee }) {
  const skills = focus.data?.skills;
  return (
    <Card title="Focus skills" subtitle="The skills with the most room to grow for your target role and extra skills.">
      {!skills ? (
        <QueryState query={focus} label="Loading focus skills" />
      ) : skills.length ? (
        <Rows
          items={skills}
          keyOf={(s) => s.skill_id}
          render={(s) => (
            <View style={styles.focus}>
              <Txt size="sm" medium>
                {s.name}
              </Txt>
              <Txt size="xs" muted num>
                Current level: {s.assessed ? `${humanise(s.current_level || 'beginner')} (${num(s.proficiency)})` : 'Not assessed yet'}
              </Txt>
              <Txt size="xs" muted num>
                Target level: {humanise(s.target_level)} ({num(s.target_proficiency)})
              </Txt>
              <Txt size="xs" num>
                {num(s.gap)} points to target
              </Txt>
              <Button variant="secondary" accessibilityLabel={`See projects for ${s.name}`} onPress={() => onSee(s)} style={styles.start}>
                See projects
              </Button>
            </View>
          )}
        />
      ) : (
        <EmptyState title="No gaps to close right now.">Projects here are still available if you want to practise.</EmptyState>
      )}
    </Card>
  );
}

// Reviewed projects for one skill, in the server's order.
function SkillProjects({ group, actions, headingRef, onLayout }) {
  const [shown, setShown] = useState(FIRST);
  const { skill, projects, tracked, reviewed_count: reviewed } = group;
  return (
    <View onLayout={onLayout} style={styles.group}>
      <View>
        <Txt ref={headingRef} medium accessibilityRole="header">
          {skill.name}
        </Txt>
        <Txt size="xs" muted num>
          {skill.assessed ? `Now ${skill.current_level || 'beginner'}` : 'Not assessed yet'} · {skill.gap > 0 ? `${num(skill.gap)} points to target` : 'target met'}
        </Txt>
      </View>
      {projects.length ? (
        projects.slice(0, shown).map((p) => <ProjectCard key={p.id} project={p} onStatus={actions.setRecommended} onDismiss={actions.dismiss} busy={actions.busyId === p.id} />)
      ) : (
        <EmptyState title={reviewed ? 'No more projects to show for this skill.' : 'No reviewed projects yet for this skill.'}>You can still add a project of your own in My projects.</EmptyState>
      )}
      {projects.length > shown && (
        <Button variant="secondary" accessibilityLabel={`Show more projects for ${skill.name}`} onPress={() => setShown(shown + MORE)}>
          Show more
        </Button>
      )}
      {tracked.length > 0 && (
        <Card>
          <Txt size="xs" medium muted accessibilityRole="header">
            In progress and completed
          </Txt>
          <Rows
            items={tracked}
            render={(p) => (
              <View style={styles.focus}>
                <Txt size="sm" medium>
                  {p.title}
                </Txt>
                <ProjectStatusBadge status={p.status} />
                <BriefLink project={p} />
                {p.status === 'in_progress' && (
                  <Button variant="secondary" loading={actions.busyId === p.id} accessibilityLabel={`Mark completed: ${p.title}`} onPress={() => actions.setRecommended(p, 'completed')} style={styles.start}>
                    Mark completed
                  </Button>
                )}
              </View>
            )}
          />
        </Card>
      )}
    </View>
  );
}

function Projects() {
  const changed = useDataChanged();
  const [tab, setTab] = useState('recommended');
  const groups = useApi('/project-recommendations');
  const focus = useApi('/project-recommendations/focus');
  const actions = useProjectActions();
  const [jump, setJump] = useState(null);
  const jumped = useCallback(() => setJump(null), []);
  const { placeOf, scrollProps } = useSectionScroll(jump, jumped);
  const headings = useRef({});
  const skills = groups.data?.skills;

  // TalkBack's focus moves with the scroll, so reading continues from that skill's projects.
  const see = (skill) => {
    setJump(sectionId(skill.skill_id));
    const heading = headings.current[skill.skill_id];
    if (heading) AccessibilityInfo.sendAccessibilityEvent(heading, 'focus');
  };
  const refresh = () => {
    changed(['/student-projects']);
    return Promise.all([groups.reload(), focus.reload()]);
  };

  return (
    <Screen onRefresh={refresh} {...scrollProps}>
      <PageIntro description={INTRO} />
      <Tabs label="Project recommendations" value={tab} onChange={setTab} tabs={TABS} />
      {tab === 'mine' ? (
        <MyProjects skills={(skills || []).map((g) => g.skill)} actions={actions} onBrowse={() => setTab('recommended')} />
      ) : (
        <>
          <FocusSkills focus={focus} onSee={see} />
          <View>
            <Txt medium accessibilityRole="header">
              Recommended projects
            </Txt>
            <Txt size="sm" muted>
              For each skill in your target role and extra skills, largest gap first. Start one whenever it suits you.
            </Txt>
          </View>
          {!skills ? (
            groups.error && !groups.loading ? (
              <ErrorNote error={groups.error} onRetry={groups.reload} />
            ) : (
              <CardsSkeleton count={3} height={208} label="Loading projects" />
            )
          ) : (
            <>
              {skills.map((g) => (
                <SkillProjects key={g.skill.skill_id} group={g} actions={actions} headingRef={(el) => (headings.current[g.skill.skill_id] = el)} onLayout={placeOf(sectionId(g.skill.skill_id))} />
              ))}
              <Txt size="xs" muted>
                Projects are reviewed by the Vantage team. Hours are estimates, and each brief belongs to the source named beside its link.
              </Txt>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

export function ProjectsScreen() {
  const router = useRouter();
  const { me } = useAuth();
  if (!me?.student?.needs_career) return <Projects />;
  return (
    <Screen>
      <PageIntro description={INTRO} />
      <EmptyState title="Choose a career to begin" action={<Button onPress={() => router.navigate('/onboarding/career')}>Choose a career</Button>}>
        Projects are matched to the skills your target role needs.
      </EmptyState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  focus: { gap: 6 },
  start: { alignSelf: 'flex-start' },
});
