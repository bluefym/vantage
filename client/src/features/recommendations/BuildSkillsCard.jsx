import { useState } from 'react';
import { useApi } from '@/lib/api/queries';
import { num } from '@/lib/format';
import { Button, Card, ErrorNote, Modal } from '@/components/app/kit';
import { GroupedOptions, NoOptions, OptionsGrid, OptionsSkeleton, ReviewNote, singleKindNote } from './OptionsList';
import { useRecommendationActions } from './useRecommendationActions';

const FIRST = 3;

function AllOptions({ skill, onClose, onEvent, busyId }) {
  const list = useApi(`/recommendations?skillId=${skill.skill_id}`);
  return (
    <Modal open onClose={onClose} title={`Options for ${skill.name}`} size="lg">
      {list.error && !list.data ? (
        <ErrorNote error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <OptionsSkeleton count={4} />
      ) : (
        <GroupedOptions items={list.data.recommendations} reviewedCount={list.data.reviewed_count} onEvent={onEvent} busyId={busyId} />
      )}
      <ReviewNote />
    </Modal>
  );
}

// Reviewed free and paid options for the skills with the largest gaps. Optional reading, not an alert.
export function BuildSkillsCard() {
  const gaps = useApi('/recommendations/for-gaps');
  const { onEvent, busyId, dialog } = useRecommendationActions();
  const [showAll, setShowAll] = useState(false);
  const [openSkill, setOpenSkill] = useState(null);

  const skills = gaps.data?.skills;
  if (skills && !skills.length) return null; // no gaps, nothing to suggest

  const shown = showAll ? skills : skills?.slice(0, FIRST);
  return (
    <Card title="Build these skills" subtitle="Ways to practise the skills with the largest gaps. Explore them whenever it suits you." className="mt-4" id="build-skills">
      {gaps.error && !skills ? (
        <ErrorNote error={gaps.error} onRetry={gaps.reload} />
      ) : !skills ? (
        <OptionsSkeleton />
      ) : (
        <div className="flex flex-col gap-6">
          {shown.map(({ skill, recommendations, reviewed_count: reviewed }) => (
            <section key={skill.skill_id} aria-label={skill.name}>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div>
                  <h3 className="text-sm font-medium">{skill.name}</h3>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {skill.assessed ? `Now ${skill.current_level || 'beginner'}` : 'Not assessed yet'} · {num(skill.gap)} points to target
                  </p>
                </div>
                {reviewed > 0 && (
                  <Button variant="quiet" size="sm" onClick={() => setOpenSkill(skill)}>
                    See all options<span className="sr-only"> for {skill.name}</span>
                  </Button>
                )}
              </div>
              {recommendations.length ? <OptionsGrid items={recommendations} onEvent={onEvent} busyId={busyId} /> : <NoOptions reviewedCount={reviewed} />}
              {singleKindNote(recommendations) && <p className="mt-2 text-xs text-muted-foreground">{singleKindNote(recommendations)}</p>}
            </section>
          ))}
          {skills.length > FIRST && (
            <div>
              <Button size="sm" variant="secondary" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
                {showAll ? 'Show fewer skills' : `Show ${skills.length - FIRST} more skill${skills.length - FIRST === 1 ? '' : 's'}`}
              </Button>
            </div>
          )}
          <ReviewNote />
        </div>
      )}
      {openSkill && <AllOptions key={openSkill.skill_id} skill={openSkill} onClose={() => setOpenSkill(null)} onEvent={onEvent} busyId={busyId} />}
      {dialog}
    </Card>
  );
}
