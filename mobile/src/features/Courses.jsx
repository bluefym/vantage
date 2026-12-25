import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { num } from '@shared/format';
import { singleKindNote } from '@shared/courses';
import { Tabs } from '@/components/form';
import { Screen } from '@/components/layout';
import { Sheet } from '@/components/Sheet';
import { Button, EmptyState, ErrorNote, PageIntro, Txt } from '@/components/ui';
import { useApi, useDataChanged } from '@/lib/queries';
import { CardsSkeleton, GroupedOptions, NoOptions, OptionList, ReviewNote, useRecommendationActions } from './CourseOptions';
import { LearningCard } from './Learning';

const TABS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'learning', label: 'My learning' },
];

function AllOptions({ skill, open, onClose, ...actions }) {
  const list = useApi(`/recommendations?skillId=${skill.skill_id}`, { placeholderData: undefined });
  return (
    <Sheet open={open} onClose={onClose} title={`Options for ${skill.name}`}>
      {list.data ? (
        <GroupedOptions items={list.data.recommendations} reviewedCount={list.data.reviewed_count} {...actions} />
      ) : list.error && !list.loading ? (
        <ErrorNote error={list.error} onRetry={list.reload} />
      ) : (
        <CardsSkeleton count={4} />
      )}
      <ReviewNote />
    </Sheet>
  );
}

function SkillOptions({ group, onSeeAll, ...actions }) {
  const { skill, recommendations, reviewed_count: reviewed } = group;
  const note = singleKindNote(recommendations);
  return (
    <View style={styles.group}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <Txt medium accessibilityRole="header">
            {skill.name}
          </Txt>
          <Txt size="xs" muted num>
            {skill.assessed ? `Now ${skill.current_level || 'beginner'}` : 'Not assessed yet'} · {num(skill.gap)} points to target
          </Txt>
        </View>
        {reviewed > 0 && (
          <Button variant="ghost" accessibilityLabel={`See all options for ${skill.name}`} onPress={() => onSeeAll(skill)}>
            See all options
          </Button>
        )}
      </View>
      {recommendations.length ? <OptionList items={recommendations} {...actions} /> : <NoOptions reviewedCount={reviewed} />}
      {note && (
        <Txt size="xs" muted>
          {note}
        </Txt>
      )}
    </View>
  );
}

// Reviewed free and paid options for every target skill with a gap. Optional reading, not an alert.
function BuildSkills({ gaps }) {
  const { onEvent, busyId, dialog } = useRecommendationActions();
  const [all, setAll] = useState({ open: false, skill: null });
  const skills = gaps.data?.skills;
  return (
    <>
      <View>
        <Txt medium accessibilityRole="header">
          Build these skills
        </Txt>
        <Txt size="sm" muted>
          Ways to practise the skills below their target, largest gap first. Explore them whenever it suits you.
        </Txt>
      </View>
      {!skills ? (
        gaps.error && !gaps.loading ? (
          <ErrorNote error={gaps.error} onRetry={gaps.reload} />
        ) : (
          <CardsSkeleton />
        )
      ) : skills.length ? (
        <>
          {skills.map((g) => (
            <SkillOptions key={g.skill.skill_id} group={g} onEvent={onEvent} busyId={busyId} onSeeAll={(skill) => setAll({ open: true, skill })} />
          ))}
          <ReviewNote />
        </>
      ) : (
        <EmptyState title="Every skill meets its target">Options appear here when a skill in your role or extra skills is below its target.</EmptyState>
      )}
      {all.skill && <AllOptions key={all.skill.skill_id} skill={all.skill} open={all.open} onClose={() => setAll((a) => ({ ...a, open: false }))} onEvent={onEvent} busyId={busyId} />}
      {dialog}
    </>
  );
}

export function CoursesScreen() {
  const changed = useDataChanged();
  const gaps = useApi('/recommendations/for-gaps');
  const [tab, setTab] = useState('recommended');
  const refresh = () => {
    changed(['/recommendations']);
    return gaps.reload();
  };
  return (
    <Screen onRefresh={refresh}>
      <PageIntro description="Free and paid courses and certifications for the skills you are building." />
      <Tabs label="Courses" value={tab} onChange={setTab} tabs={TABS} />
      {tab === 'recommended' ? <BuildSkills gaps={gaps} /> : <LearningCard onBrowse={() => setTab('recommended')} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
