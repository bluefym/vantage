import { humanise } from './format.js';

// Wording and grouping for reviewed courses and certifications. Order always comes from the server.
export const CERTIFICATE = {
  none: 'No certificate',
  completion: 'Completion certificate',
  verified: 'Verified certificate',
  accredited: 'Accredited certificate',
};

export const EVENT_MESSAGE = { enrolled: 'Added to your learning list.', completed: 'Marked as completed.', dismissed: 'Dismissed. It will not be shown again.' };

export const REVIEW_NOTE = 'Options are reviewed by the Vantage team. Prices and availability may change. Check the provider before enrolling.';

const hours = (n) => (n ? `About ${n} hour${n === 1 ? '' : 's'}` : null);

export const optionFacts = (item) => [humanise(item.level), hours(item.estimated_hours), CERTIFICATE[item.certificate_type]].filter(Boolean).join(' · ');

// "Free" beside a Free badge says nothing new; anything else about cost is always shown.
export const priceOf = (item) => (item.price_text?.trim().toLowerCase() === 'free' ? null : item.price_text);

export const isPaid = (item) => item.pricing === 'paid';

// Says so when only one kind of option is there to show.
export function singleKindNote(items) {
  if (!items.length) return null;
  if (items.every(isPaid)) return 'Only paid options to show for this skill right now.';
  if (!items.some(isPaid)) return 'Only free options to show for this skill right now.';
  return null;
}

// Free and Paid groups. Group order follows the server's order, so a student who prefers paid
// options first sees that group first.
export function groupOptions(items) {
  const groups = [
    { label: 'Free', items: items.filter((i) => !isPaid(i)) },
    { label: 'Paid', items: items.filter(isPaid) },
  ].filter((g) => g.items.length);
  return items.length && isPaid(items[0]) ? groups.reverse() : groups;
}
