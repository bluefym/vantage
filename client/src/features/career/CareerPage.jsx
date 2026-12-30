import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '@/lib/api/client';
import { useApi, useDataChanged, CAREER_SECTIONS } from '@/lib/api/queries';
import { useAuth } from '@/features/auth/AuthProvider';
import { LEVELS, date, humanise, num, statusOf } from '@/lib/format';
import { EVIDENCE, READINESS_PARTS, evidenceForm } from '@shared/career';
import { HoldConfirm } from '@/components/app/HoldConfirm';
import { Badge, Button, Card, Empty, ErrorNote, Input, LinkButton, Loading, Meter, Modal, PageHeader, Select, Tabs, Textarea, useToast } from '@/components/app/kit';
import { GapChart, TrendChart } from '@/components/app/charts';
import LyraCard from '@/components/app/LyraCard';
import { MetricCard } from '@/components/app/MetricCard';
import { toStatus } from '@/components/app/StatusBadge';
import { RolePicker } from '@/features/onboarding/CareerOnboarding';
import { TopFactors } from '@/features/dashboard/DashboardPage';

function SkillRow({ s, extra, onLevel, onRemove }) {
  const tone = s.met ? 'ok' : s.assessed ? 'watch' : 'neutral';
  return (
    <li className="grid grid-cols-1 items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <p className="text-sm font-medium break-words">{s.name}</p>
        <p className="text-sm text-muted-foreground">
          Target {humanise(extra ? s.target_level : s.required_level)} ({s.target_proficiency}) · {s.assessed ? `now ${humanise(s.current_level)} (${num(s.proficiency)})` : 'no quiz yet'}
        </p>
      </div>
      <div>
        <Meter value={s.proficiency} tone={tone} label={`${s.name} level`} />
      </div>
      <div className="flex flex-wrap items-center gap-2 max-sm:[&>:first-child]:mr-auto">
        {s.met ? <Badge tone="ok" label="Target met" /> : <Badge tone={s.assessed ? 'watch' : 'neutral'} label={s.assessed ? `${num(s.gap)} points to go` : 'No quiz yet'} />}
        {extra ? (
          <>
            <select aria-label={`Target level for ${s.name}`} value={s.target_level} onChange={(e) => onLevel(s, e.target.value)} className="h-8 rounded-md border border-border bg-card px-2 text-xs">
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {humanise(l)}
                </option>
              ))}
            </select>
            <HoldConfirm doneLabel="Removed" hint="Press and hold to remove this skill. Past quiz results stay in your history." onHold={() => onRemove(s)}>
              Remove
            </HoldConfirm>
          </>
        ) : (
          <LinkButton to={`/assessments?skill=${s.skill_id}`} size="sm" variant="secondary">
            {s.assessed ? 'Retake quiz' : 'Take quiz'}
          </LinkButton>
        )}
      </div>
    </li>
  );
}

export function AddExtraSkill({ open, onClose, onAdded }) {
  const toast = useToast();
  const changed = useDataChanged();
  const cat = useApi('/career/catalogue', { skip: !open });
  const [skillId, setSkillId] = useState('');
  const [level, setLevel] = useState('intermediate');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const options = (cat.data?.skills || []).filter((s) => !s.required_for_role && !s.added);
  const grouped = options.reduce((m, s) => ((m[s.category] ||= []).push(s), m), {});
  const submit = async () => {
    if (!skillId) return setError(new Error('Choose a skill from the list.'));
    setBusy(true);
    setError(null);
    try {
      await api.post('/career/extra-skills', { skill_id: Number(skillId), target_level: level });
      toast('Skill added.', { tone: 'ok' });
      changed(['/career', '/assessments', '/dashboard', '/recommendations', '/project-recommendations'], CAREER_SECTIONS);
      setSkillId('');
      onAdded();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a skill"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy}>
            Add skill
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">Pick any skill from the list. It adds a smaller part to your job readiness.</p>
        <ErrorNote error={error} />
        {cat.loading ? (
          <Loading />
        ) : (
          <Select label="Skill" value={skillId} onChange={(e) => setSkillId(e.target.value)}>
            <option value="">Choose a skill</option>
            {Object.entries(grouped).map(([g, list]) => (
              <optgroup key={g} label={humanise(g)}>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        )}
        <Select label="Target level" value={level} onChange={(e) => setLevel(e.target.value)}>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {humanise(l)}
            </option>
          ))}
        </Select>
      </div>
    </Modal>
  );
}

// ---- Evidence --------------------------------------------------------------------------------

function EvidenceForm({ kind, item, open, onClose, onSaved }) {
  const def = EVIDENCE[kind];
  const toast = useToast();
  const initial = evidenceForm(kind, item);
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (item) await api.patch(`/career/${kind}/${item.id}`, form);
      else await api.post(`/career/${kind}`, form);
      toast(`${humanise(def.item)} saved.`, { tone: 'ok' });
      onSaved();
      onClose();
    } catch (err) {
      setErrors(err.fields || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${item ? 'Edit' : 'Add'} ${def.item}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy}>
            Save
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <ErrorNote error={error} />
        {def.fields.map(([k, label, type, hint]) =>
          type === 'textarea' ? (
            <Textarea key={k} label={label} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} error={errors[k]} className="sm:col-span-2" />
          ) : (
            <Input key={k} label={label} type={type || 'text'} value={form[k]} hint={hint} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} error={errors[k]} className={type === 'url' || !type ? 'sm:col-span-2' : ''} />
          ),
        )}
      </form>
    </Modal>
  );
}

function Evidence({ onChange }) {
  const toast = useToast();
  const { hash } = useLocation();
  const fromHash = hash.slice(1);
  const [kind, setKind] = useState(EVIDENCE[fromHash] ? fromHash : 'projects');
  const list = useApi(`/career/${kind}`);
  const [edit, setEdit] = useState(null);
  const deleteItem = async (it) => {
    try {
      await api.del(`/career/${kind}/${it.id}`);
      changed();
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    }
  };
  const def = EVIDENCE[kind];
  const items = list.data?.[kind] || [];
  const changed = () => {
    list.reload();
    onChange();
  };
  return (
    <Card
      title="Experience"
      subtitle="Projects, certifications and internships count toward your job readiness."
      action={
        <Button size="sm" variant="secondary" onClick={() => setEdit({ item: null })}>
          Add {def.item}
        </Button>
      }
      id="evidence"
    >
      <span id="projects" className="block scroll-mt-20" aria-hidden="true" />
      <span id="certifications" className="block scroll-mt-20" aria-hidden="true" />
      <span id="internships" className="block scroll-mt-20" aria-hidden="true" />
      <Tabs value={kind} onChange={setKind} tabs={Object.entries(EVIDENCE).map(([value, d]) => ({ value, label: d.label }))} />
      {list.loading && !list.data ? (
        <Loading />
      ) : items.length ? (
        <ul className="divide-y divide-border">
          {items.map((it) => {
            const [main, sub] = def.line(it);
            return (
              <li key={it.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="text-sm font-medium">{main}</p>
                  <p className="text-sm text-muted-foreground">{sub}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEdit({ item: it })}>
                    Edit
                  </Button>
                  <HoldConfirm doneLabel="Deleted" hint={`Press and hold to delete this ${def.item}. It will no longer count toward your job readiness.`} onHold={() => deleteItem(it)}>
                    Delete
                  </HoldConfirm>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title={`No ${def.label.toLowerCase()} yet`}>Add your first {def.item} to raise your job readiness.</Empty>
      )}
      {edit && <EvidenceForm key={`${kind}-${edit.item?.id || 'new'}`} kind={kind} item={edit.item} open onClose={() => setEdit(null)} onSaved={changed} />}
    </Card>
  );
}

// ---- Page ------------------------------------------------------------------------------------

export default function Career() {
  const { me, reloadMe } = useAuth();
  const toast = useToast();
  const changed = useDataChanged();
  const ov = useApi('/career/overview');
  const [changeRole, setChangeRole] = useState(false);
  const [addExtra, setAddExtra] = useState(false);
  const removeExtra = async (sk) => {
    try {
      await api.del(`/career/extra-skills/${sk.skill_id}`);
      reload();
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    }
  };

  // Any change here refreshes career data and queues the career Lyra cards (debounced).
  const reload = () => changed(['/career', '/assessments', '/dashboard', '/progress', '/recommendations', '/project-recommendations'], CAREER_SECTIONS);

  const history = useMemo(
    () => (ov.data?.readiness_history || []).map((h) => ({ date: h.taken_at, score: h.readiness_score })),
    [ov.data],
  );

  if (ov.loading && !ov.data) return <Loading label="Loading job skills" />;
  if (ov.error && !ov.data) return <ErrorNote error={ov.error} onRetry={ov.reload} />;

  if (ov.data.needs_role) {
    return (
      <>
        <PageHeader title="Job skills" description="Pick a job goal to see the skills it needs." />
        <RolePicker
          onDone={async () => {
            await reloadMe();
            reload();
          }}
        />
      </>
    );
  }

  const { role, required, extra_skills: extras, readiness: r } = ov.data;
  const st = statusOf(r.label);
  const met = required.filter((s) => s.met).length;

  const setLevel = async (s, level) => {
    try {
      await api.patch(`/career/extra-skills/${s.skill_id}`, { target_level: level });
      reload();
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    }
  };

  return (
    <>
      <PageHeader
        title="Job skills"
        description={`Your job goal is ${role.name}. See the skills it needs and how far along you are.`}
        actions={
          <Button variant="secondary" onClick={() => setChangeRole(true)}>
            Change job goal
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <MetricCard label="Job readiness" value={num(r.score)} unit="of 100" status={toStatus(r.label)} statusLabel={st.label} hint={`${met} of ${required.length} needed skills at target`}>
            <p className="mt-3 text-sm text-muted-foreground">
              How ready you are for this job today. It comes from your skills, quizzes and experience.
            </p>
          </MetricCard>
          <Card title="What makes up your score">
            <ul className="grid gap-3">
              {READINESS_PARTS.map(([k, label, weight]) => (
                <li key={k}>
                  <div className="mb-1 flex justify-between gap-3 text-sm">
                    <span>
                      {label} <span className="text-muted-foreground">· counts for {weight}%</span>
                    </span>
                    <span className="num text-muted-foreground">{num(r.components?.[k])}%</span>
                  </div>
                  <Meter value={r.components?.[k]} label={label} />
                </li>
              ))}
              {r.project_evidence?.points > 0 && (
                <li className="text-sm text-muted-foreground">
                  Completed projects add <span className="num">{num(r.project_evidence.points, 1)}</span> of up to {num(r.project_evidence.max_points)} points, from{' '}
                  <Link to="/project-recommendations" className="underline underline-offset-4">
                    Projects to build
                  </Link>
                  .
                </li>
              )}
              {extras.length > 0 && (
                <li className="text-sm text-muted-foreground">
                  Skills you added give <span className="num">{num(r.extra_component, 1)}</span> of up to 5 points.
                </li>
              )}
            </ul>
            <TopFactors items={r.top_features} />
          </Card>
        </div>
        <LyraCard section="career_readiness" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Job readiness over time" className="lg:col-span-2">
          {history.length > 1 ? (
            <TrendChart data={history} xKey="date" labelFormat={(d) => date(d, { day: 'numeric', month: 'short' })} series={[{ key: 'score', name: 'Job readiness' }]} domain={[0, 100]} reference={{ value: 70, label: 'On track' }} ariaLabel="Job readiness over time" summary={`Job readiness moved from ${num(history[0].score)} to ${num(history[history.length - 1].score)} between ${date(history[0].date)} and ${date(history[history.length - 1].date)}.`} />
          ) : (
            <Empty title="Not enough history yet">Your job readiness is saved each day something changes. Check back after your next update.</Empty>
          )}
        </Card>
        <LyraCard section="skill_gap" />
      </div>

      <Card
        title="Skills you need"
        subtitle={`The skills your ${role.name} goal needs. The ones with the most room to grow come first.`}
        className="mt-4"
        id="skills"
        action={
          <>
            <LinkButton to="/courses" size="sm" variant="secondary">
              Find courses
            </LinkButton>
            <LinkButton to="/project-recommendations" size="sm" variant="secondary">
              Find projects
            </LinkButton>
          </>
        }
      >
        <GapChart data={required} ariaLabel="Target and current level for each skill you need" summary={`${met} of ${required.length} skills you need meet their target.${required.find((x) => !x.met) ? ` ${required.find((x) => !x.met).name} has the most room to grow, ${num(required.find((x) => !x.met).gap)} points below its target.` : ''}`} />
        <ul className="mt-4 divide-y divide-border">
          {required.map((s) => (
            <SkillRow key={s.skill_id} s={s} />
          ))}
        </ul>
      </Card>

      <Card
        title="Skills you added"
        subtitle="Skills beyond your job goal. They add a smaller part to your job readiness."
        className="mt-4"
        action={
          <Button size="sm" variant="secondary" onClick={() => setAddExtra(true)}>
            Add skill
          </Button>
        }
      >
        {extras.length ? (
          <ul className="divide-y divide-border">
            {extras.map((s) => (
              <SkillRow key={s.skill_id} s={{ ...s, met: s.proficiency >= s.target_proficiency }} extra onLevel={setLevel} onRemove={removeExtra} />
            ))}
          </ul>
        ) : (
          <Empty title="No skills added yet">Add skills you are building beyond your job goal.</Empty>
        )}
      </Card>

      <div className="mt-4">
        <Evidence onChange={reload} />
      </div>

      <Modal open={changeRole} onClose={() => setChangeRole(false)} title="Change job goal" size="lg">
        <p className="mb-4 text-sm text-muted-foreground">Your quiz scores carry over for shared skills. Your history for each job goal is kept.</p>
        <RolePicker
          currentId={me?.student?.target_role?.id}
          submitLabel="Switch job goal"
          onDone={async () => {
            setChangeRole(false);
            await reloadMe();
            reload();
            toast('Job goal updated.', { tone: 'ok' });
          }}
        />
      </Modal>
      <AddExtraSkill open={addExtra} onClose={() => setAddExtra(false)} onAdded={reload} />
    </>
  );
}


