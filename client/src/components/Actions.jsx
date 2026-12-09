import { useState } from 'react';
import { api } from '../lib/api';
import { Link } from '../lib/router';
import { Button, Empty, useToast } from './ui';

// Prioritised next steps. Marking one done can be undone from the toast.
export default function ActionList({ actions, onChange, emptyText = 'Nothing waiting. Add records or take an assessment to get fresh next steps.' }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  if (!actions?.length) return <Empty title="You are up to date">{emptyText}</Empty>;

  const done = async (a) => {
    setBusy(a.id);
    try {
      await api.post(`/actions/${a.id}/done`);
      onChange?.();
      toast('Marked as done.', {
        tone: 'ok',
        action: {
          label: 'Undo',
          onClick: async () => {
            await api.post(`/actions/${a.id}/undo`);
            onChange?.();
          },
        },
      });
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <ol className="divide-y divide-[var(--border)]">
      {actions.map((a, i) => (
        <li key={a.id} className="flex items-start gap-4 py-3 first:pt-0 last:pb-0">
          <span className="num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-xs text-muted">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{a.link_path ? <Link to={a.link_path} className="underline-offset-4 hover:underline">{a.title}</Link> : a.title}</p>
            {a.detail && <p className="mt-0.5 text-sm text-muted">{a.detail}</p>}
          </div>
          {a.status === 'open' && (
            <Button size="sm" variant="secondary" loading={busy === a.id} onClick={() => done(a)}>
              Done
            </Button>
          )}
        </li>
      ))}
    </ol>
  );
}
