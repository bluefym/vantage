import { useApi } from '@/lib/api/queries';
import { useAuth } from '@/features/auth/AuthProvider';
import { Link } from 'react-router-dom';
import { attendanceLine, date, MISSING_SECTIONS, featureLabel, num, pct, relative, signed, statusLine, statusOf } from '@/lib/format';
import { StatusBadge } from '@/components/app/StatusBadge';
import { AlertBox, Badge, LinkButton, Card, Empty, ErrorNote, Loading, Meter, PageHeader, Stat } from '@/components/app/kit';
import ActionList from '@/features/dashboard/ActionList';
import LyraCard from '@/components/app/LyraCard';

export function TopFactors({ items, limit = 3 }) {
  const list = (items || []).filter((f) => f.feature !== 'points').slice(0, limit);
  if (!list.length) return null;
  return (
    <div className="mt-4">
      <p className="text-sm text-muted-foreground">Main factors</p>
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
        description="Your grades, attendance and job skills side by side, with what to do next."
        actions={
          <>
            <LinkButton to="/academic?form=attendance" variant="secondary">
              Add record
            </LinkButton>
            <LinkButton to="/assessments">Take a skill quiz</LinkButton>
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
        <Card title="Grades and attendance" action={<Badge status={a.status} />} subtitle={a.updated_at ? `Updated ${relative(a.updated_at)}` : 'Add records to see your status'}>
          {a.status ? (
            <>
              <p className="mb-4 text-sm">{statusLine(a.status, a.top_features)}</p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Stat label="Attendance" value={pct(a.attendance_pct)} hint={`Target ${pct(a.attendance_target)}`} />
                <Stat label="CGPA" value={num(a.cgpa, 2)} hint="All semesters, out of 10" />
                <Stat label="Trend" value={statusOf(a.trend).label} hint="Your recent results" />
              </div>
              {a.attendance_pct != null && <p className="mt-3 text-sm text-muted-foreground">{attendanceLine(a.attendance_pct, a.attendance_target)}</p>}
              <TopFactors items={a.top_features} />
            </>
          ) : (
            <Empty title="No records yet" action={<Link to="/academic?form=attendance" className="text-sm font-medium underline-offset-4 hover:underline">Add your first record</Link>}>
              Attendance, internal marks and semester results give the clearest picture.
            </Empty>
          )}
          {a.status && a.missing?.length > 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              Adding {a.missing.map((m) => MISSING_SECTIONS[m] || m).join(', ')} will make this status more accurate.
            </p>
          )}
          <Link to="/academic" className="mt-4 inline-block text-sm font-medium underline-offset-4 hover:underline">
            Open Grades and attendance →
          </Link>
        </Card>

        <Card title="Job skills" action={c.role ? <Badge status={c.status} /> : null} subtitle={c.role ? `Job goal: ${c.role.name}` : 'No job goal yet'}>
          {c.role ? (
            <>
              <div className="flex items-end gap-3">
                <p className="num text-4xl font-medium">{num(c.readiness_score)}</p>
                <p className="pb-1 text-sm text-muted-foreground">of 100</p>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">Job readiness: how ready you are for this job today.</p>
              <div className="mt-3">
                <Meter value={c.readiness_score} tone={cStatus.tone === 'neutral' ? 'neutral' : cStatus.tone} label="Job readiness" />
              </div>
              {w.readiness.change != null && <p className="num mt-3 text-sm text-muted-foreground">{signed(w.readiness.change)} points this week</p>}
            </>
          ) : (
            <Empty title="Pick a job goal" action={<Link to="/career" className="text-sm font-medium underline-offset-4 hover:underline">Pick a job goal</Link>}>
              Pick a job goal to see the skills it needs.
            </Empty>
          )}
          <Link to="/career" className="mt-4 inline-block text-sm font-medium underline-offset-4 hover:underline">
            Open Job skills →
          </Link>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Do these next" subtitle="The step that helps most comes first" className="lg:col-span-2">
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
                <dt className="text-muted-foreground">Skill quizzes</dt>
                <dd className="num mt-0.5 text-lg font-medium">{w.assessments_completed.length}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Study score</dt>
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
        <section className="mt-6" aria-label="Things to check">
          <h2 className="mb-3 text-base font-medium">Things to check</h2>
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
