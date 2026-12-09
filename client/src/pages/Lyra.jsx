import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { date, humanise, relative } from '../lib/format';
import { AlertBox, Button, Card, ConfirmModal, Empty, ErrorNote, Loading, PageHeader, Select, Spinner, Tabs, cx, useToast } from '../components/ui';
import LyraCard from '../components/LyraCard';

const SECTIONS = ['attendance', 'internal_marks', 'assignments', 'lab_performance', 'semester_results', 'skill_gap', 'assessments', 'career_readiness'];

function Message({ m }) {
  const mine = m.role === 'student';
  return (
    <li className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cx('max-w-[85%] rounded-lg px-4 py-2.5 text-sm', mine ? 'bg-[var(--primary-bg)] text-[var(--primary-fg)]' : 'border border-line bg-surface')}>
        <p className="whitespace-pre-line">{m.content}</p>
        <p className={cx('mt-1 text-[11px]', mine ? 'opacity-70' : 'text-muted')}>
          {relative(m.created_at)}
          {m.generated_offline ? ' · generated offline' : ''}
        </p>
      </div>
    </li>
  );
}

function Chat() {
  const toast = useToast();
  const chat = useApi('/lyra/chat');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [clear, setClear] = useState(false);
  const end = useRef(null);
  const messages = chat.data?.messages || [];
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  if (chat.loading && !chat.data) return <Loading label="Loading conversation" />;
  if (chat.error && !chat.data) return <ErrorNote error={chat.error} onRetry={chat.reload} />;
  const { lock, starters, warning_level: level } = chat.data;

  const send = async (msg) => {
    const body = (msg ?? text).trim();
    if (!body) return;
    setSending(true);
    const pendingMsg = { id: `p-${Date.now()}`, role: 'student', content: body, created_at: new Date().toISOString() };
    chat.setData((d) => ({ ...d, messages: [...d.messages, pendingMsg] }));
    setText('');
    try {
      const r = await api.post('/lyra/chat', { message: body });
      chat.setData((d) => ({
        ...d,
        messages: [...d.messages.filter((m) => m.id !== pendingMsg.id), ...r.messages],
        warning_level: r.warning?.level ?? d.warning_level,
        lock: r.locked ? { locked: true, restore_at: r.restore_at, restore_label: date(r.restore_at, { day: 'numeric', month: 'long', year: 'numeric' }) } : d.lock,
      }));
    } catch (err) {
      chat.setData((d) => ({ ...d, messages: d.messages.filter((m) => m.id !== pendingMsg.id) }));
      setText(body);
      if (err.status === 423) chat.reload();
      toast(err.message, { tone: 'risk' });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card
      title="Chat with Lyra"
      subtitle="Lyra reads your numbers and suggests next steps. Your records only change when you edit them."
      action={
        messages.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setClear(true)}>
            Clear chat
          </Button>
        )
      }
    >
      {lock?.locked && (
        <div className="mb-4">
          <AlertBox tone="watch" title="Chat is paused">
            Chat reopens on {lock.restore_label}. Suggestion cards and weekly summaries keep working in the meantime.
          </AlertBox>
        </div>
      )}
      {!lock?.locked && level > 0 && (
        <p className="mb-3 text-xs text-muted">
          Reminder {level} of 3 is active. Keep messages respectful to keep chat available.
        </p>
      )}
      <div className="max-h-[52vh] min-h-48 overflow-y-auto pr-1">
        {messages.length ? (
          <ul className="flex flex-col gap-3">
            {messages.map((m) => (
              <Message key={m.id} m={m} />
            ))}
            {sending && (
              <li className="flex items-center gap-2 text-sm text-muted">
                <Spinner small /> Lyra is replying
              </li>
            )}
          </ul>
        ) : (
          <div className="py-6">
            <p className="text-sm text-muted">Start with one of these, or ask your own question.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {starters.map((s) => (
                <button key={s} disabled={lock?.locked || sending} onClick={() => send(s)} className="glass rounded-full px-3 py-1.5 text-sm hover:bg-surface-2 disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        <div ref={end} />
      </div>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label htmlFor="lyra-input" className="sr-only">
          Message Lyra
        </label>
        <input
          id="lyra-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          disabled={lock?.locked}
          placeholder={lock?.locked ? 'Chat is paused' : 'Ask about your progress'}
          className="h-10 flex-1 rounded-md border border-line bg-surface px-3 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
        />
        <Button type="submit" disabled={!text.trim() || lock?.locked} loading={sending}>
          Send
        </Button>
      </form>
      <ConfirmModal
        open={clear}
        title="Clear chat history?"
        confirmLabel="Clear"
        onClose={() => setClear(false)}
        onConfirm={async () => {
          await api.post('/lyra/clear', { target: 'chat' });
          setClear(false);
          chat.reload();
        }}
      >
        This removes every message in this conversation. Suggestion cards and weekly summaries are not affected.
      </ConfirmModal>
    </Card>
  );
}

function Summaries() {
  const [section, setSection] = useState('');
  const s = useApi(`/lyra/summaries${section ? `?section=${section}` : ''}`);
  const [clear, setClear] = useState(false);
  const grouped = (s.data?.summaries || []).reduce((m, x) => ((m[x.week_start] ||= []).push(x), m), {});
  return (
    <Card
      title="Weekly summaries"
      subtitle="A short note for each section, every week."
      action={
        <div className="flex items-end gap-2">
          <Select aria-label="Section" value={section} onChange={(e) => setSection(e.target.value)} className="w-44">
            <option value="">All sections</option>
            {SECTIONS.map((x) => (
              <option key={x} value={x}>
                {humanise(x)}
              </option>
            ))}
          </Select>
          {Object.keys(grouped).length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setClear(true)}>
              Clear
            </Button>
          )}
        </div>
      }
    >
      {s.loading && !s.data ? (
        <Loading />
      ) : Object.keys(grouped).length ? (
        <div className="flex flex-col gap-6">
          {Object.entries(grouped).map(([week, items]) => (
            <section key={week}>
              <h3 className="mb-2 text-sm text-muted">Week of {date(week)}</h3>
              <ul className="flex flex-col gap-2">
                {items.map((x) => (
                  <li key={x.id} className="rounded-md border border-line p-3 text-sm">
                    <p className="mb-1 text-xs text-muted">
                      {humanise(x.section)}
                      {x.generated_offline ? ' · generated offline' : ''}
                    </p>
                    <p>{x.summary_text}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <Empty title="No summaries yet">Summaries are written at the end of each week you have data.</Empty>
      )}
      <ConfirmModal
        open={clear}
        title="Clear weekly summaries?"
        confirmLabel="Clear"
        onClose={() => setClear(false)}
        onConfirm={async () => {
          await api.post('/lyra/clear', { target: 'summaries' });
          setClear(false);
          s.reload();
        }}
      >
        Past summaries are removed. New ones start from next week.
      </ConfirmModal>
    </Card>
  );
}

export default function Lyra() {
  const [tab, setTab] = useState('chat');
  return (
    <>
      <PageHeader title="Lyra" description="Your assistant for reading the numbers. Lyra names what is going well, then the next step that helps most." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'chat', label: 'Chat' },
          { value: 'cards', label: 'Suggestions' },
          { value: 'summaries', label: 'Weekly summaries' },
        ]}
      />
      {tab === 'chat' && <Chat />}
      {tab === 'cards' && (
        <div className="grid gap-4 md:grid-cols-2">
          {SECTIONS.map((s) => (
            <div key={s}>
              <h2 className="mb-2 text-sm text-muted">{humanise(s)}</h2>
              <LyraCard section={s} compact />
            </div>
          ))}
        </div>
      )}
      {tab === 'summaries' && <Summaries />}
    </>
  );
}
