import { useState } from 'react';
import { api } from '@/lib/api/client';
import { useApi } from '@/lib/api/queries';
import { useRouter } from '@/routes/hooks';
import { date, humanise, num, statusOf } from '@/lib/format';
import { AlertBox, Badge, Button, Card, Empty, ErrorNote, Loading, Meter, PageHeader, Tabs, useToast } from '@/components/app/kit';
import ActionList from '@/features/dashboard/ActionList';
import { RetakeModal } from '@/features/assessments/AssessmentsPage';
import { LearningCard } from '@/features/recommendations/LearningCard';
import { TopFactors } from '@/features/dashboard/DashboardPage';

function Milestones({ items }) {
  if (!items.length) return <Empty title="No milestones yet">Milestones appear as you set a role, add records and take assessments.</Empty>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((m) => {
        const done = m.status === 'done' || m.status === 'completed';
        const share = m.target_value ? Math.min(100, ((m.current_value ?? 0) / m.target_value) * 100) : done ? 100 : 0;
        return (
          <li key={m.id} className="rounded-md border border-border p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium">{m.title}</p>
              {done ? <Badge tone="ok" label="Reached" /> : <Badge tone="neutral" label={humanise(m.kind)} />}
            </div>
            {m.target_value != null && (
              <>
                <div className="num mt-3 mb-1 flex justify-between text-xs text-muted-foreground">
                  <span>{num(m.current_value)}</span>
                  <span>Target {num(m.target_value)}</span>
                </div>
                <Meter value={share} tone={done ? 'ok' : 'neutral'} label={m.title} />
              </>
            )}
            {done && m.completed_at && <p className="mt-2 text-xs text-muted-foreground">Reached {date(m.completed_at)}</p>}
          </li>
        );
      })}
    </ul>
  );
}

export default function Progress() {
  const { navigate } = useRouter();
  const toast = useToast();
  const p = useApi('/progress');
  const acts = useApi('/actions');
  const [tab, setTab] = useState('open');
  const [retake, setRetake] = useState(null);

  if (p.loading && !p.data) return <Loading label="Loading progress" />;
  if (p.error && !p.data) return <ErrorNote error={p.error} onRetry={p.reload} />;

  const { milestones, pending_assessments: pending, signals } = p.data;
  const actions = (acts.data?.actions || []).filter((a) => (tab === 'open' ? a.status === 'open' : a.status === 'done'));
  const reloadAll = () => {
    p.reload();
    acts.reload();
  };

  const cancelPending = async (item) => {
    try {
      await api.del(`/assessments/pending/${item.id}`);
      p.reload();
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    }
  };

  return (
    <>
      <PageHeader title="Progress" description="Milestones, the assessments you saved for later, and every next step in one list." />

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Academic signal" action={<Badge status={signals.academic.status} />}>
          <p className="text-sm text-muted-foreground">Trend: {statusOf(signals.academic.trend).label}</p>
          <TopFactors items={signals.academic.top_features} />
        </Card>
        <Card title="Career signal" action={signals.career.needs_role ? null : <Badge status={signals.career.status} />}>
          {signals.career.needs_role ? (
            <p className="text-sm text-muted-foreground">Choose a target role to track readiness.</p>
          ) : (
            <>
              <p className="num text-sm">
                Readiness {num(signals.career.readiness_score)} · {signals.career.required - signals.career.gaps_open} of {signals.career.required} required skills met
              </p>
              <p className="mt-1 text-sm text-muted-foreground">Trend: {statusOf(signals.career.trend).label}</p>
            </>
          )}
        </Card>
      </div>

      {signals.alerts.length > 0 && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {signals.alerts.map((a) => (
            <AlertBox key={a.id} tone={a.status_tone} title={a.title} action={<Badge tone={a.status_tone} label={a.status_label} />}>
              {a.message}
            </AlertBox>
          ))}
        </div>
      )}

      <Card title="Pending assessments" subtitle="Retakes you chose to take later." className="mt-4" id="pending">
        {pending.length ? (
          <ul className="divide-y divide-border">
            {pending.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium">{x.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Saved {date(x.created_at)}
                    {x.last_score != null && ` · last score ${num(x.last_score)}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setRetake({ skill_id: x.skill_id, name: x.name, last_score: x.last_score, last_finished_at: x.last_finished_at })}>
                    Start now
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => cancelPending(x)}>
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nothing saved for later">When you choose “Take it later” on a retake, it waits here.</Empty>
        )}
      </Card>

      <LearningCard className="mt-4" />

      <Card title="Milestones" className="mt-4">
        <Milestones items={milestones} />
      </Card>

      <Card title="Next steps" className="mt-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'open', label: 'Open' },
            { value: 'done', label: 'Done' },
          ]}
        />
        {acts.loading && !acts.data ? <Loading /> : <ActionList actions={actions} emptyText={tab === 'done' ? 'Steps you finish appear here.' : undefined} />}
      </Card>

      <RetakeModal skill={retake} open={Boolean(retake)} onClose={() => setRetake(null)} onStarted={(id) => navigate(`/assessments/session/${id}`)} onLater={p.reload} />
    </>
  );
}
