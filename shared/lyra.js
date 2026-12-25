import { addWeeks, format, parseISO, startOfWeek } from 'date-fns';

export const LYRA_SECTIONS = ['attendance', 'internal_marks', 'assignments', 'lab_performance', 'semester_results', 'skill_gap', 'assessments', 'career_readiness'];

// Derives the card state from the API response. "loading" keeps the previous text visible.
export function lyraStateOf(query) {
  const card = query.data?.suggestion;
  if (!card) return 'loading';
  if (card.status === 'regenerating' || (query.isFetching && !query.isPending)) return 'loading';
  if (card.data_missing) return 'missing-data';
  if (card.generated_offline) return 'offline';
  return 'ready';
}

// Every week from the newest summary back to the oldest, newest first. Weeks with nothing are kept
// so the timeline shows "No changes" rather than skipping.
export function weeksOf(summaries) {
  const byWeek = summaries.reduce((m, x) => ((m[x.week_start.slice(0, 10)] ||= []).push(x), m), {});
  const keys = Object.keys(byWeek).sort();
  if (!keys.length) return [];
  const out = [];
  const first = startOfWeek(parseISO(keys[0]), { weekStartsOn: 1 });
  for (let w = startOfWeek(parseISO(keys[keys.length - 1]), { weekStartsOn: 1 }); w >= first; w = addWeeks(w, -1)) {
    const k = format(w, 'yyyy-MM-dd');
    out.push({ week: k, items: byWeek[k] || [] });
  }
  // Summaries whose week_start is not a Monday still appear.
  for (const k of keys) if (!out.some((o) => o.week === k)) out.push({ week: k, items: byWeek[k] });
  return out.sort((a, b) => (a.week < b.week ? 1 : -1));
}
