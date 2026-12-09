import { useApi } from '@/lib/api/queries';
import { useAuth } from '@/features/auth/AuthProvider';
import { Link } from 'react-router-dom';
import { date, featureLabel, num, pct, relative, statusOf } from '@/lib/format';
import { StatusBadge } from '@/components/app/StatusBadge';
import { AlertBox, Badge, LinkButton, Card, Empty, ErrorNote, Loading, Meter, PageHeader, Stat } from '@/components/app/kit';
import ActionList from '@/features/dashboard/ActionList';
import LyraCard from '@/components/app/LyraCard';

const MISSING = {
  attendance: 'attendance',
  internal_marks: 'internal marks',
  assignments: 'assignments',
  lab_performance: 'lab results',
  semester_results: 'semester results',
};

function signed(v, unit = '') {
  if (v == null) return '–';
  const n = Number(v);
  return `${n > 0 ? '+' : ''}${num(n, 1)}${unit}`;
}

export function TopFactors({ items, limit = 3 }) {
  const list = (items || []).filter((f) => f.feature !== 'points').slice(0, limit);
  if (!list.length) return null;
  return (
    <div className="mt-4">
      <p className="text-xs text-muted-foreground">Main factors</p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {list.map((f) => (
          <li key={f.feature} className="rounded-full border border-border px-2.5 py-0.5 text-xs">
            {featureLabel(f.feature)}
            {f.value != null && typeof f.value === 'number' && <span className="num ml-1 text-muted-foreground">{num(f.value, 1)}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { me } = useAuth();
  const { data, error, loading, reload } = useApi('/dashboard');
  const first = me?.user?.name?.split(' ')[0];

  if (loading && !data) return <Loading label="Loading your dashboard" />;
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />;

  const { academic: a, career: c, alerts, actions, weekly: w } = data;
  const aStatus = statusOf(a.status);
  const cStatus = statusOf(c.status);
  const divergence = alerts.find((x) => x.type === 'divergence');
  const otherAlerts = alerts.filter((x) => x.type !== 'divergence');

  return (
    <>
      <PageHeader
        title={first ? `Hello, ${first}` : 'Dashboard'}
        description="Your academic health and career readiness side by side, with the next steps that move them most."
        actions={
          <>
            <LinkButton to="/academic?form=attendance" variant="secondary">
              Add record
            </LinkButton>
            <LinkButton to="/assessments">Take an assessment</LinkButton>
          </>
        }
      />

      {divergence && (
        <div className="mb-6">
          <AlertBox tone="divergence" title={divergence.title} action={<StatusBadge status="divergence" />}>
            {divergence.message}
          </AlertBox>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Academic health" action={<Badge status={a.status} />} subtitle={a.updated_at ? `Updated ${relative(a.updated_at)}` : 'Add records to see your status'}>
          {a.status ? (
            <>
              <div className="grid grid-cols-3 gap-4">
                <Stat label="Attendance" value={pct(a.attendance_pct)} hint={`Target ${pct(a.attendance_target)}`} />
                <Stat label="CGPA" value={num(a.cgpa, 2)} />
                <Stat label="Trend" value={statusOf(a.trend).label} />
              </div>
              <TopFactors items={a.top_features} />
            </>
          ) : (
            <Empty title="No academic records yet" action={<Link to="/academic?form=attendance" className="text-sm font-medium underline-offset-4 hover:underline">Add your first record</Link>}>
              Attendance, internal marks and semester results give the clearest picture.
            </Empty>
          )}
          {a.status && a.missing?.length > 0 && (
            <p className="mt-4 text-xs text-muted-foreground">
              Adding {a.missing.map((m) => MISSING[m] || m).join(', ')} will sharpen this status.
            </p>
          )}
          <Link to="/academic" className="mt-4 inline-block text-sm font-medium underline-offset-4 hover:underline">
            Open Academic Health →
          </Link>
        </Card>

        <Card title="Career readiness" action={c.role ? <Badge status={c.status} /> : null} subtitle={c.role ? `Target role: ${c.role.name}` : 'No target role yet'}>
          {c.role ? (
            <>
              <div className="flex items-end gap-3">
                <p className="num text-4xl font-medium">{num(c.readiness_score)}</p>
                <p className="pb-1 text-sm text-muted-foreground">of 100</p>
              </div>
              <div className="mt-3">
                <Meter value={c.readiness_score} tone={cStatus.tone === 'neutral' ? 'neutral' : cStatus.tone} label="Readiness score" />
              </div>
              {w.readiness.change != null && <p className="num mt-3 text-sm text-muted-foreground">{signed(w.readiness.change)} points this week</p>}
            </>
          ) : (
            <Empty title="Choose a target role" action={<Link to="/career" className="text-sm font-medium underline-offset-4 hover:underline">Choose a role</Link>}>
              Readiness is measured against the skills your role needs.
            </Empty>
          )}
          <Link to="/career" className="mt-4 inline-block text-sm font-medium underline-offset-4 hover:underline">
            Open Career Readiness →
          </Link>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Priority actions" subtitle="Ordered by expected impact" className="lg:col-span-2">
          <ActionList actions={actions} />
        </Card>
        <div className="flex flex-col gap-4">
          <Card title="This week" subtitle={`From ${date(w.week_start, { day: 'numeric', month: 'short' })}`}>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Records added</dt>
                <dd className="num mt-0.5 text-lg font-medium">{w.records_added}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Steps done</dt>
                <dd className="num mt-0.5 text-lg font-medium">{w.actions_done}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Assessments</dt>
                <dd className="num mt-0.5 text-lg font-medium">{w.assessments_completed.length}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Academic composite</dt>
                <dd className="num mt-0.5 text-lg font-medium">{signed(w.academic_composite.change)}</dd>
              </div>
            </dl>
            {w.assessments_completed.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm">
                {w.assessments_completed.map((x, i) => (
                  <li key={i} className="flex justify-between">
                    <span>{x.skill}</span>
                    <span className="num text-muted-foreground">{num(x.score)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {c.role && <LyraCard section="career_readiness" compact />}
        </div>
      </div>

      {otherAlerts.length > 0 && (
        <section className="mt-6" aria-label="Alerts">
          <h2 className="mb-3 text-base font-medium">Alerts</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {otherAlerts.map((x) => (
              <AlertBox key={x.id} tone={x.status_tone} title={x.title} action={<Badge tone={x.status_tone} label={x.status_label} />}>
                {x.message}
              </AlertBox>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
