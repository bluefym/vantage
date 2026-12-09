import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { relative } from '../lib/format';
import { Link } from '../lib/router';
import { useAuth } from '../lib/auth';
import { Spinner, cx } from './ui';

// One Lyra suggestion card for a section. Cards are never empty: the server returns a
// rule-based card when the model is unavailable, flagged generated_offline.
export default function LyraCard({ section, version = 0, compact = false }) {
  const { me } = useAuth();
  const [state, setState] = useState({ loading: true, card: null, error: null });
  const [expanded, setExpanded] = useState(me?.student?.lyra_cards_expanded ?? true);

  useEffect(() => {
    let alive = true;
    let timer;
    const load = async (attempt = 0) => {
      try {
        const r = await api.get(`/lyra/suggestion?section=${section}`);
        if (!alive) return;
        setState({ loading: false, card: r.suggestion, error: null });
        // A refresh is queued after a data change: check back shortly.
        if (r.suggestion?.status === 'regenerating' && attempt < 5) timer = setTimeout(() => load(attempt + 1), 3000);
      } catch (error) {
        if (alive) setState({ loading: false, card: null, error });
      }
    };
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [section, version]);

  const { loading, card, error } = state;
  return (
    <aside className={cx('rounded-lg border border-line bg-surface', compact ? 'p-4' : 'p-5')} aria-label="Lyra suggestion">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full border border-line text-[10px]">
            L
          </span>
          Lyra
        </p>
        <div className="flex items-center gap-3 text-xs text-muted">
          {card?.status === 'regenerating' && (
            <span className="flex items-center gap-1.5">
              <Spinner small /> Updating
            </span>
          )}
          {card?.generated_offline && <span title="Lyra wrote this card from your numbers using built-in guidance.">Generated offline</span>}
          {card?.generated_at && <span>{relative(card.generated_at)}</span>}
          <button className="hover:text-fg" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}>
            {expanded ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-3">
          {loading && (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Spinner small /> Reading your latest numbers
            </p>
          )}
          {error && <p className="text-sm text-muted">Suggestions are unavailable right now. Your data is safe; try again shortly.</p>}
          {card && (
            <>
              <p className="whitespace-pre-line text-sm leading-relaxed">{card.text}</p>
              {card.next_step?.path && (
                <Link to={card.next_step.path} className="mt-3 inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline">
                  {card.next_step.label} <span aria-hidden="true">→</span>
                </Link>
              )}
            </>
          )}
        </div>
      )}
    </aside>
  );
}
