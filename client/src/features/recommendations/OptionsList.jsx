import { EmptyState } from '@/components/app/EmptyState';
import { RecommendationCard } from '@/components/app/RecommendationCard';
import { Skeleton } from '@/components/ui/skeleton';

export const isPaid = (item) => item.pricing === 'paid';

// Says so when only one kind of option is there to show.
export function singleKindNote(items) {
  if (!items.length) return null;
  if (items.every(isPaid)) return 'Only paid options to show for this skill right now.';
  if (!items.some(isPaid)) return 'Only free options to show for this skill right now.';
  return null;
}

export function ReviewNote() {
  return <p className="text-xs text-muted-foreground">Options are reviewed by the Vantage team. Prices and availability may change. Check the provider before enrolling.</p>;
}

// reviewedCount tells "nothing reviewed yet" apart from "you dismissed or finished everything".
export function NoOptions({ reviewedCount = 0 }) {
  return <EmptyState title={reviewedCount ? 'No more options to show for this skill.' : 'No reviewed options yet for this skill.'} body="You can still practise through the assessment." />;
}

export function OptionsSkeleton({ count = 2 }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="status" aria-label="Loading options">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-40" />
      ))}
    </div>
  );
}

export function OptionsGrid({ items, onEvent, busyId }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <RecommendationCard key={item.id} item={item} onEvent={onEvent} busy={busyId === item.id} />
      ))}
    </div>
  );
}

// Every option for a skill, split into Free and Paid. Section order follows the server's order,
// so a student who prefers paid options first sees that section first.
export function GroupedOptions({ items, reviewedCount, onEvent, busyId }) {
  if (!items.length) return <NoOptions reviewedCount={reviewedCount} />;
  const groups = [
    { label: 'Free', items: items.filter((i) => !isPaid(i)) },
    { label: 'Paid', items: items.filter(isPaid) },
  ].filter((g) => g.items.length);
  if (isPaid(items[0])) groups.reverse();
  const note = singleKindNote(items);
  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <section key={g.label} aria-label={`${g.label} options`}>
          <h3 className="mb-3 text-sm font-medium">{g.label}</h3>
          <OptionsGrid items={g.items} onEvent={onEvent} busyId={busyId} />
        </section>
      ))}
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}
