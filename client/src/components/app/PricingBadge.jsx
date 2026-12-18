import { CircleCheck, CreditCard } from 'lucide-react';

// Price type as text plus an icon. Neutral on purpose: cost is not a status, so no status colour.
const KINDS = {
  free: { icon: CircleCheck, label: 'Free' },
  freemium: { icon: CircleCheck, label: 'Free to start' },
  paid: { icon: CreditCard, label: 'Paid' },
};

export function PricingBadge({ pricing }) {
  const { icon: Icon, label } = KINDS[pricing] || KINDS.paid;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-foreground">
      <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
      {label}
    </span>
  );
}
