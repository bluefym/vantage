import { Check } from 'lucide-react';
import { useApi } from '@/lib/api/queries';
import { date } from '@/lib/format';
import { ProviderLink } from '@/components/app/RecommendationCard';
import { Button, Card, Empty, ErrorNote, LinkButton } from '@/components/app/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { useRecommendationActions } from './useRecommendationActions';

// What the student marked as enrolled or completed.
// browse: what the empty state offers; a link to the Courses page unless the caller is that page.
export function LearningCard({ className, browse }) {
  const list = useApi('/recommendations/learning');
  const { onEvent, busyId, dialog, offerToAdd } = useRecommendationActions();
  const items = list.data?.learning;
  return (
    <Card title="Learning" subtitle="Courses and certifications you marked as enrolled or completed." className={className} id="learning">
      {list.error && !items ? (
        <ErrorNote error={list.error} onRetry={list.reload} />
      ) : !items ? (
        <Skeleton className="h-16" role="status" aria-label="Loading learning" />
      ) : items.length ? (
        <ul className="divide-y divide-border">
          {items.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{x.title}</p>
                <p className="mb-1 text-xs text-muted-foreground">
                  {x.skill_name} · {x.completed_at ? `completed ${date(x.completed_at)}` : `enrolled ${date(x.enrolled_at)}`}
                </p>
                {x.is_active ? <ProviderLink item={x} onView={(i) => onEvent(i, 'viewed')} /> : <p className="text-xs text-muted-foreground">{x.provider} · no longer listed</p>}
              </div>
              {x.status === 'enrolled' ? (
                <Button size="sm" variant="secondary" loading={busyId === x.id} onClick={() => onEvent(x, 'completed')}>
                  Mark completed
                </Button>
              ) : x.in_certifications ? (
                <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Check className="size-3.5" aria-hidden="true" /> In your certifications
                </p>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => offerToAdd(x)}>
                  Add to certifications
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          title="Nothing here yet"
          action={
            browse || (
              <LinkButton to="/courses" size="sm" variant="secondary">
                Browse courses
              </LinkButton>
            )
          }
        >
          When you mark an option as enrolled on the Courses page, it appears here.
        </Empty>
      )}
      {dialog}
    </Card>
  );
}
