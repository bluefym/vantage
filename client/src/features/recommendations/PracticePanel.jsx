import { useState } from 'react';
import { X } from 'lucide-react';
import { useApi } from '@/lib/api/queries';
import { Button, Card } from '@/components/app/kit';
import { OptionsGrid, ReviewNote } from './OptionsList';
import { useRecommendationActions } from './useRecommendationActions';

// Attempts whose panel was closed. The result view is only shown right after finishing
// (reopening an attempt shows the answer review), so this does not need to outlive the page.
const closed = new Set();

// Optional panel under a saved result. It stays away when there is nothing reviewed to show.
export function PracticePanel({ attemptId, skillId }) {
  const [hidden, setHidden] = useState(() => closed.has(attemptId));
  const list = useApi(`/recommendations?skillId=${skillId}`, { skip: hidden });
  const { onEvent, busyId, dialog } = useRecommendationActions();

  const top = (list.data?.top_ids || []).map((id) => list.data.recommendations.find((r) => r.id === id)).filter(Boolean);
  if (hidden || !top.length) return dialog;

  const close = () => {
    closed.add(attemptId);
    setHidden(true);
  };
  return (
    <>
      <Card
        title="Want to practise this skill? Here are some options."
        className="mt-4"
        action={
          <Button size="icon" variant="ghost" onClick={close} aria-label="Close practice options">
            <X aria-hidden="true" />
          </Button>
        }
        contentClassName="flex flex-col gap-3"
      >
        <OptionsGrid items={top} onEvent={onEvent} busyId={busyId} />
        <ReviewNote />
      </Card>
      {dialog}
    </>
  );
}
