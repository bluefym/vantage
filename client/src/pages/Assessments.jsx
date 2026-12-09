import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { useQuery, useRouter, Link } from '../lib/router';
import { date, humanise, num, relative } from '../lib/format';
import { AlertBox, Badge, Button, Card, ConfirmModal, Empty, ErrorNote, LinkButton, Loading, Meter, Modal, PageHeader, Spinner, Textarea, cx, useToast } from '../components/ui';
import { TrendChart } from '../components/charts';
import LyraCard from '../components/LyraCard';

const DIFFICULTY = { 1: 'Foundational', 2: 'Intermediate', 3: 'Advanced' };
const STOP_REASON = {
  stable: 'Your estimate settled, so the session ended early.',
  max_questions: 'You reached the question limit.',
  student_finished: 'You finished the session.',
  bank_exhausted: 'You answered every available question.',
};

// ---- Retake modal: shown on retakes only ----------------------------------------------------

export function RetakeModal({ skill, open, onClose, onStarted, onLater }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const decide = async (decision) => {
    setBusy(decision);
    try {
      const r = await api.post(`/assessments/skills/${skill.skill_id}/decision`, { decision });
      if (decision === 'now') onStarted(r.attempt.id);
      else {
        toast('Added to Progress. Start it whenever you are ready.', { tone: 'ok' });
        onLater?.();
        onClose();
      }
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusy(null);
    }
  };
  if (!skill) return null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Retake ${skill.name}?`}
      footer={
        <>
          <Button variant="secondary" onClick={() => decide('later')} loading={busy === 'later'}>
            Take it later
          </Button>
          <Button onClick={() => decide('now')} loading={busy === 'now'}>
            Take it now
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">
        Your last result was <span className="num font-medium text-fg">{num(skill.last_score)}</span>
        {skill.last_finished_at ? ` on ${date(skill.last_finished_at)}` : ''}. A retake adds a new result and keeps every earlier one in your history. It takes 5 to 10 questions.
      </p>
    </Modal>
  );
}

// ---- Skill list ------------------------------------------------------------------------------

function SkillCard({ s, onStart }) {
  const tone = s.last_score == null ? 'neutral' : s.last_score >= s.target_proficiency ? 'ok' : 'watch';
  return (
    <li className="flex flex-col rounded-lg border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{s.name}</p>
          <p className="text-xs text-muted">
            {s.source === 'student_added' ? 'Extra skill' : 'Required'} · target {humanise(s.target_level)} ({s.target_proficiency})
          </p>
        </div>
        {s.has_completed ? <Badge tone={tone} label={tone === 'ok' ? 'Target met' : 'Below target'} /> : <Badge tone="neutral" label="Not taken" />}
      </div>
      <div className="mt-4 flex-1">
        {s.has_completed ? (
          <>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-muted">Last score</span>
              <span className="num">{num(s.last_score)}</span>
            </div>
            <Meter value={s.last_score} tone={tone} label={`${s.name} last score`} />
            <p className="mt-2 text-xs text-muted">
              {relative(s.last_finished_at)} · {s.attempts} {s.attempts === 1 ? 'attempt' : 'attempts'}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">{s.bank_size ? 'Adaptive, 5 to 10 questions.' : 'Questions for this skill are being prepared.'}</p>
        )}
        {s.pending && <p className="mt-2 text-xs text-muted">Saved for later on {date(s.pending.created_at)}.</p>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {s.in_progress_attempt_id ? (
          <LinkButton to={`/assessments/attempts/${s.in_progress_attempt_id}`} size="sm">
            Resume
          </LinkButton>
        ) : (
          <Button size="sm" onClick={() => onStart(s)} disabled={!s.bank_size}>
            {s.has_completed ? 'Retake' : 'Start'}
          </Button>
        )}
        {s.attempts > 0 && (
          <LinkButton to={`/assessments?skill=${s.skill_id}&history=1`} size="sm" variant="ghost">
            History
          </LinkButton>
        )}
      </div>
    </li>
  );
}

function History({ skill, onClose }) {
  const h = useApi(skill ? `/assessments/skills/${skill.skill_id}/attempts` : null, { skip: !skill });
  const rows = h.data?.attempts || [];
  const chart = rows
    .filter((r) => r.status === 'completed')
    .slice()
    .reverse()
    .map((r) => ({ date: r.finished_at, score: r.score }));
  return (
    <Modal open={Boolean(skill)} onClose={onClose} title={`${skill?.name} history`} size="lg">
      {h.loading ? (
        <Loading />
      ) : (
        <>
          {chart.length > 1 && <TrendChart data={chart} xKey="date" labelFormat={(d) => date(d, { day: 'numeric', month: 'short' })} series={[{ key: 'score', name: 'Score' }]} domain={[0, 100]} height={180} ariaLabel="Score history" />}
          <ul className="mt-4 divide-y divide-[var(--border)] text-sm">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {date(r.finished_at || r.started_at)} · {r.question_count} questions
                </span>
                <span className="flex items-center gap-3">
                  {r.status === 'completed' ? <span className="num font-medium">{num(r.score)}</span> : <Badge tone="neutral" label={r.status === 'abandoned' ? 'Left early, not scored' : humanise(r.status)} />}
                  {r.status !== 'in_progress' && (
                    <Link to={`/assessments/attempts/${r.id}`} className="text-sm underline-offset-4 hover:underline">
                      Review
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

export default function Assessments() {
  const q = useQuery();
  const { navigate } = useRouter();
  const toast = useToast();
  const list = useApi('/assessments/skills');
  const [retake, setRetake] = useState(null);
  const [starting, setStarting] = useState(null);
  const skills = list.data?.skills || [];
  const historySkill = q.history && q.skill ? skills.find((s) => String(s.skill_id) === q.skill) : null;

  const start = async (s) => {
    if (s.has_completed) return setRetake(s);
    setStarting(s.skill_id);
    try {
      const r = await api.post(`/assessments/skills/${s.skill_id}/start`, {});
      navigate(`/assessments/attempts/${r.attempt.id}`);
    } catch (err) {
      if (err.body?.requires_decision) setRetake({ ...s, last_score: err.body.last_score, last_finished_at: err.body.last_finished_at });
      else toast(err.message, { tone: 'risk' });
    } finally {
      setStarting(null);
    }
  };

  // ?skill=ID from a next step: open that skill directly.
  useEffect(() => {
    if (!q.skill || q.history || !skills.length) return;
    const s = skills.find((x) => String(x.skill_id) === q.skill);
    navigate('/assessments', { replace: true });
    if (s && !s.in_progress_attempt_id) start(s);
    else if (s?.in_progress_attempt_id) navigate(`/assessments/attempts/${s.in_progress_attempt_id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.skill, skills.length]);

  if (list.loading && !list.data) return <Loading label="Loading assessments" />;
  if (list.error && !list.data) return <ErrorNote error={list.error} onRetry={list.reload} />;

  const required = skills.filter((s) => s.source === 'role_required');
  const extra = skills.filter((s) => s.source === 'student_added');

  return (
    <>
      <PageHeader title="Assessments" description="Short adaptive sessions that adjust to your answers and stop once your level is clear. Retakes add to your history and never overwrite it." />
      {list.data.needs_role && (
        <div className="mb-4">
          <AlertBox tone="neutral" title="Choose a target role" action={<LinkButton to="/career" size="sm" variant="secondary">Choose role</LinkButton>}>
            Your role decides which skills to assess.
          </AlertBox>
        </div>
      )}
      {starting && (
        <p className="mb-4 flex items-center gap-2 text-sm text-muted">
          <Spinner small /> Preparing your first question
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {required.length > 0 && (
            <>
              <h2 className="mb-3 text-base">Required for your role</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {required.map((s) => (
                  <SkillCard key={s.skill_id} s={s} onStart={start} />
                ))}
              </ul>
            </>
          )}
          <h2 className="mb-3 mt-8 text-base">Extra skills</h2>
          {extra.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {extra.map((s) => (
                <SkillCard key={s.skill_id} s={s} onStart={start} />
              ))}
            </ul>
          ) : (
            <Empty title="No extra skills" action={<LinkButton to="/career" size="sm" variant="secondary">Add extra skills</LinkButton>}>
              Add skills from the catalogue on the Career page to assess them here.
            </Empty>
          )}
        </div>
        <div>
          <LyraCard section="assessments" />
        </div>
      </div>
      <RetakeModal skill={retake} open={Boolean(retake)} onClose={() => setRetake(null)} onStarted={(id) => navigate(`/assessments/attempts/${id}`)} onLater={list.reload} />
      <History skill={historySkill} onClose={() => navigate('/assessments', { replace: true })} />
    </>
  );
}

// ---- Session and review ---------------------------------------------------------------------

function Question({ q, onSubmit, busy }) {
  const [choice, setChoice] = useState(null);
  const [text, setText] = useState('');
  useEffect(() => {
    setChoice(null);
    setText('');
  }, [q.id]);
  const ready = q.type === 'mcq' ? choice != null : text.trim().split(/\s+/).filter(Boolean).length >= 2;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSubmit(q.type === 'mcq' ? choice : text);
      }}
    >
      <p className="text-xs text-muted">
        Question {q.sequence_no} · {DIFFICULTY[q.difficulty]}
      </p>
      <h2 className="mt-2 text-lg leading-snug">{q.question}</h2>
      {q.type === 'mcq' ? (
        <fieldset className="mt-5 grid gap-2">
          <legend className="sr-only">Options</legend>
          {q.options.map((o) => (
            <label key={o.id} className={cx('flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 text-sm', choice === o.id ? 'border-fg' : 'border-line hover:border-muted')}>
              <input type="radio" name="option" value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} className="mt-1 accent-[var(--fg)]" />
              <span>{o.text}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <div className="mt-5">
          <Textarea label="Your answer" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} hint="One or two sentences in your own words." autoFocus />
        </div>
      )}
      <div className="mt-5 flex justify-end">
        <Button type="submit" disabled={!ready} loading={busy}>
          Submit answer
        </Button>
      </div>
    </form>
  );
}

function Feedback({ fb, question, onNext, finished }) {
  const opt = (id) => question?.options?.find((o) => o.id === id)?.text;
  return (
    <div>
      <AlertBox tone={fb.correct ? 'ok' : 'watch'} title={fb.correct ? 'Correct' : fb.score_fraction > 0 ? 'Partly there' : 'Not quite'}>
        {fb.expected?.option_id && !fb.correct && <p>The answer is: {opt(fb.expected.option_id)}</p>}
        {fb.expected?.key_points && (
          <p>
            Key points: {fb.expected.key_points.join(', ')}
            {fb.matched?.length ? `. You covered ${fb.matched.join(', ')}.` : '.'}
          </p>
        )}
        {fb.explanation && <p className="mt-1">{fb.explanation}</p>}
      </AlertBox>
      <div className="mt-5 flex justify-end">
        <Button onClick={onNext} autoFocus>
          {finished ? 'See result' : 'Next question'}
        </Button>
      </div>
    </div>
  );
}

function Result({ attempt, onReview }) {
  return (
    <Card>
      <p className="text-sm text-muted">{attempt.skill_name}</p>
      <div className="mt-2 flex items-end gap-3">
        <p className="num text-5xl font-medium">{num(attempt.score)}</p>
        <p className="pb-1.5 text-sm text-muted">of 100</p>
      </div>
      <p className="mt-3 text-sm text-muted">
        {STOP_REASON[attempt.stop_reason] || 'Session complete.'} {attempt.question_count} questions answered. Your skill gap and readiness are updating.
      </p>
      {attempt.estimates?.length > 1 && (
        <div className="mt-4">
          <TrendChart data={attempt.estimates.map((v, i) => ({ q: i + 1, estimate: v }))} xKey="q" labelFormat={(n) => `Q${n}`} series={[{ key: 'estimate', name: 'Estimate' }]} domain={[0, 100]} height={160} ariaLabel="How the estimate moved with each answer" />
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={onReview}>Review answers</Button>
        <LinkButton to="/career" variant="secondary">
          See skill gaps
        </LinkButton>
        <LinkButton to="/assessments" variant="ghost">
          All assessments
        </LinkButton>
      </div>
    </Card>
  );
}

function Explain({ attemptId, answerId }) {
  const [state, setState] = useState(null);
  const load = async () => {
    setState({ loading: true });
    try {
      setState({ data: await api.post(`/assessments/attempts/${attemptId}/answers/${answerId}/explain`) });
    } catch (error) {
      setState({ error });
    }
  };
  if (!state)
    return (
      <Button size="sm" variant="secondary" onClick={load}>
        Ask Lyra to explain
      </Button>
    );
  if (state.loading)
    return (
      <p className="flex items-center gap-2 text-sm text-muted">
        <Spinner small /> Lyra is writing an explanation
      </p>
    );
  if (state.error) return <p className="text-sm text-muted">{state.error.message}</p>;
  return (
    <div className="rounded-md border border-line bg-surface-2 p-3 text-sm">
      <p className="mb-1 text-xs text-muted">Lyra{state.data.generated_offline ? ' · generated offline' : ''}</p>
      <p className="whitespace-pre-line">{state.data.text || state.data.explanation}</p>
    </div>
  );
}

function Review({ data }) {
  const { attempt, answers } = data;
  return (
    <>
      <PageHeader
        title={`${attempt.skill_name} review`}
        description={`${date(attempt.finished_at)} · ${attempt.question_count} questions${attempt.status === 'completed' ? ` · score ${num(attempt.score)}` : ' · left early, not scored'}`}
        actions={
          <LinkButton to="/assessments" variant="secondary">
            All assessments
          </LinkButton>
        }
      />
      <ol className="flex flex-col gap-3">
        {answers.map((a) => (
          <li key={a.id}>
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-xs text-muted">
                  Question {a.sequence_no} · {DIFFICULTY[a.difficulty]}
                </p>
                <Badge tone={a.correct ? 'ok' : 'watch'} label={a.correct ? 'Correct' : a.score_fraction > 0 ? 'Partly correct' : 'Not correct'} />
              </div>
              <p className="mt-2 font-medium">{a.question}</p>
              {a.type === 'mcq' ? (
                <ul className="mt-3 grid gap-1.5 text-sm">
                  {a.options.map((o) => (
                    <li key={o.id} className={cx('rounded-md border px-3 py-2', o.id === a.expected.option_id ? 'border-ok' : o.id === a.response ? 'border-watch' : 'border-line')}>
                      {o.text}
                      {o.id === a.expected.option_id && <span className="ml-2 text-xs text-ok">✓ answer</span>}
                      {o.id === a.response && o.id !== a.expected.option_id && <span className="ml-2 text-xs text-watch">your choice</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-3 text-sm">
                  <p className="text-muted">Your answer</p>
                  <p className="mt-1 whitespace-pre-line">{a.response || '–'}</p>
                  <p className="mt-2 text-muted">Key points: {a.expected.key_points.join(', ')}</p>
                </div>
              )}
              {a.explanation && <p className="mt-3 text-sm text-muted">{a.explanation}</p>}
              {!a.correct && (
                <div className="mt-3">
                  <Explain attemptId={attempt.id} answerId={a.id} />
                </div>
              )}
            </Card>
          </li>
        ))}
      </ol>
    </>
  );
}

export function AttemptPage({ params }) {
  const { navigate } = useRouter();
  const toast = useToast();
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const [leave, setLeave] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);

  const load = async () => {
    setError(null);
    try {
      const d = await api.get(`/assessments/attempts/${params.id}`);
      setState(d);
      setReviewMode(Boolean(d.answers));
    } catch (err) {
      setError(err);
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  if (error) return <ErrorNote error={error} onRetry={load} />;
  if (!state) return <Loading label="Loading assessment" />;
  if (reviewMode && state.answers) return <Review data={state} />;

  const { attempt, question } = state;
  const inProgress = attempt.status === 'in_progress';

  const submit = async (response) => {
    setBusy(true);
    try {
      const r = await api.post(`/assessments/attempts/${attempt.id}/answers`, { question_id: question.id, response });
      setFeedback({ fb: r.feedback, question, next: r });
    } catch (err) {
      toast(err.message, { tone: 'risk' });
      if (err.status === 409) load();
    } finally {
      setBusy(false);
    }
  };

  const finishEarly = async () => {
    setBusy(true);
    try {
      setState(await api.post(`/assessments/attempts/${attempt.id}/finish`));
      setFeedback(null);
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusy(false);
    }
  };

  const abandon = async () => {
    await api.post(`/assessments/attempts/${attempt.id}/abandon`);
    toast('Session saved. It will not affect your scores.', { tone: 'neutral' });
    navigate('/assessments');
  };

  const openReview = async () => {
    const d = await api.get(`/assessments/attempts/${attempt.id}`);
    setState(d);
    setReviewMode(true);
  };

  const progress = Math.min(100, (attempt.question_count / attempt.max_questions) * 100);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Assessment</p>
          <h1 className="text-xl">{attempt.skill_name}</h1>
        </div>
        {inProgress && (
          <div className="flex gap-2">
            {attempt.question_count >= attempt.min_questions && !feedback && (
              <Button variant="secondary" size="sm" onClick={finishEarly} loading={busy}>
                Finish now
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => setLeave(true)}>
              Leave
            </Button>
          </div>
        )}
      </div>
      {inProgress && (
        <div className="mb-6">
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span className="num">{attempt.question_count} answered</span>
            <span>
              {attempt.min_questions} to {attempt.max_questions} questions
            </span>
          </div>
          <Meter value={progress} label="Session progress" />
        </div>
      )}

      {feedback ? (
        <Card>
          <Feedback
            fb={feedback.fb}
            question={feedback.question}
            finished={feedback.next.finished}
            onNext={() => {
              setState({ attempt: feedback.next.attempt, question: feedback.next.question });
              setFeedback(null);
            }}
          />
        </Card>
      ) : inProgress && question ? (
        <Card>
          <Question q={question} onSubmit={submit} busy={busy} />
        </Card>
      ) : attempt.status === 'completed' ? (
        <>
          <Result attempt={attempt} onReview={openReview} />
          <div className="mt-4">
            <LyraCard section="assessments" />
          </div>
        </>
      ) : (
        <Empty title="This session has ended" action={<LinkButton to="/assessments" size="sm">All assessments</LinkButton>}>
          It was saved without a score.
        </Empty>
      )}

      <ConfirmModal open={leave} title="Leave this assessment?" confirmLabel="Leave and save" onClose={() => setLeave(false)} onConfirm={abandon}>
        Your answers so far are saved in your history. A session you leave is never scored and does not change your skill levels.
      </ConfirmModal>
    </div>
  );
}
