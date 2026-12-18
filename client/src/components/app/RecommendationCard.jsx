import { Check, ExternalLink } from 'lucide-react';
import { humanise } from '@/lib/format';
import { HoldConfirm } from './HoldConfirm';
import { PricingBadge } from './PricingBadge';
import { Button } from './kit';

const CERTIFICATE = {
  none: 'No certificate',
  completion: 'Completion certificate',
  verified: 'Verified certificate',
  accredited: 'Accredited certificate',
};

const hours = (n) => (n ? `About ${n} hour${n === 1 ? '' : 's'}` : null);

// The address comes from the reviewed catalogue as is. It is never built or edited here.
export function ProviderLink({ item, onView, label = 'View details' }) {
  return (
    <p className="text-sm">
      <a href={item.url} target="_blank" rel="noopener noreferrer" onClick={() => onView?.(item)} className="inline-flex items-center gap-1 font-medium underline underline-offset-4">
        {label}
        <ExternalLink className="size-3.5" aria-hidden="true" />
        <span className="sr-only">for {item.title}, opens in a new tab</span>
      </a>{' '}
      <span className="text-muted-foreground">{`on ${item.provider}`}</span>
    </p>
  );
}

/**
 * One reviewed course or certification. Solid, never glass.
 * onEvent(item, event) records viewed, enrolled, completed or dismissed.
 */
export function RecommendationCard({ item, onEvent, busy }) {
  const facts = [humanise(item.level), hours(item.estimated_hours), CERTIFICATE[item.certificate_type]].filter(Boolean);
  // "Free" beside a Free badge says nothing new; anything else about cost is always shown.
  const price = item.price_text?.trim().toLowerCase() === 'free' ? null : item.price_text;
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-card p-4 text-card-foreground" aria-label={item.title}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{item.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{item.provider}</p>
        </div>
        <PricingBadge pricing={item.pricing} />
      </div>
      <div className="text-xs text-muted-foreground">
        <p className="tabular-nums">{facts.join(' · ')}</p>
        {price && <p className="mt-1 tabular-nums">{price}</p>}
      </div>
      <ProviderLink item={item} onView={(i) => onEvent?.(i, 'viewed')} />
      <div className="mt-auto flex flex-wrap items-center gap-2">
        {item.status === 'completed' ? (
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Check className="size-3.5" aria-hidden="true" /> Completed
          </p>
        ) : item.status === 'enrolled' ? (
          <Button size="sm" variant="secondary" loading={busy} onClick={() => onEvent?.(item, 'completed')}>
            Mark completed
          </Button>
        ) : (
          <>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => onEvent?.(item, 'enrolled')}>
              Mark enrolled
            </Button>
            <HoldConfirm tone="neutral" doneLabel="Dismissed" busy={busy} hint="Press and hold to dismiss. This option will not be shown again." onHold={() => onEvent?.(item, 'dismissed')}>
              Dismiss
            </HoldConfirm>
          </>
        )}
      </div>
    </article>
  );
}
