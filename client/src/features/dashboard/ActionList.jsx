import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useApiMutation } from '@/lib/api/queries';
import { Button, useToast } from '@/components/app/kit';
import { EmptyState } from '@/components/app/EmptyState';

const REFRESH = ['/dashboard', '/actions', '/progress'];

// Prioritised next steps. Marking one done can be undone from the toast.
export default function ActionList({ actions, emptyText = 'Nothing waiting. Add records or take an assessment to get fresh next steps.' }) {
  const toast = useToast();
  const undo = useApiMutation((a) => api.post(`/actions/${a.id}/undo`), { invalidate: REFRESH });
  const done = useApiMutation((a) => api.post(`/actions/${a.id}/done`), {
    invalidate: REFRESH,
    onSuccess: (_d, a) => toast('Marked as done.', { tone: 'ok', action: { label: 'Undo', onClick: () => undo.mutate(a) } }),
    onError: (err) => toast(err.message, { tone: 'risk' }),
  });
  if (!actions?.length) return <EmptyState title="You are up to date" body={emptyText} />;

  return (
    <ol className="divide-y divide-border">
      {actions.map((a, i) => (
        <li key={a.id} className="flex items-start gap-4 py-3 first:pt-0 last:pb-0">
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs text-muted-foreground tabular-nums" aria-hidden="true">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {a.link_path ? (
                <Link to={a.link_path} className="underline-offset-4 hover:underline focus-visible:underline">
                  {a.title}
                </Link>
              ) : (
                a.title
              )}
            </p>
            {a.detail && <p className="mt-0.5 text-sm text-muted-foreground">{a.detail}</p>}
          </div>
          {a.status === 'open' && (
            <Button size="sm" variant="secondary" loading={done.isPending && done.variables?.id === a.id} onClick={() => done.mutate(a)} aria-label={`Mark "${a.title}" as done`}>
              <Check aria-hidden="true" /> Done
            </Button>
          )}
        </li>
      ))}
    </ol>
  );
}
