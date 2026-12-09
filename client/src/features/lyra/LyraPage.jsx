import { useEffect, useRef, useState } from 'react';
import { addWeeks, format, parseISO, startOfWeek } from 'date-fns';
import { Lock, Send } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useApi, useApiMutation } from '@/lib/api/queries';
import { date, humanise, relative } from '@/lib/format';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertBox, Button, Card, ErrorNote, Loading, PageHeader, Select, Spinner, Tabs, cx, useToast } from '@/components/app/kit';
import { ConfirmDialog } from '@/components/app/ConfirmDialog';
import { EmptyState } from '@/components/app/EmptyState';
import LyraCard, { LyraCardView } from '@/components/app/LyraCard';
import { LyraSettings } from './LyraSettings';

export const SECTIONS = ['attendance', 'internal_marks', 'assignments', 'lab_performance', 'semester_results', 'skill_gap', 'assessments', 'career_readiness'];

function Message({ m }) {
  const mine = m.role === 'student';
  return (
    <li className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cx('max-w-[85%] rounded-lg px-4 py-2.5 text-sm', mine ? 'bg-primary text-primary-foreground' : 'border bg-card')}>
        <p className="sr-only">{mine ? 'You said:' : 'Lyra said:'}</p>
        <p className="whitespace-pre-line">{m.content}</p>
        <p className={cx('mt-1 text-[11px]', mine ? 'opacity-80' : 'text-muted-foreground')}>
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
  const clearChat = useApiMutation(() => api.post('/lyra/clear', { target: 'chat' }), { invalidate: ['/lyra/chat'] });

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  if (chat.loading && !chat.data) return <Loading label="Loading conversation" />;
  if (chat.error && !chat.data) return <ErrorNote error={chat.error} onRetry={chat.reload} />;
  const { lock, starters = [], warning_level: level } = chat.data;
  const locked = Boolean(lock?.locked);
  const restore = lock?.restore_label || (lock?.restore_at ? date(lock.restore_at, { day: 'numeric', month: 'long', year: 'numeric' }) : null);

  const send = async (msg) => {
    const body = (msg ?? text).trim();
    if (!body || locked) return;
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
            Clear history
          </Button>
        )
      }
    >
      {locked && (
        <div className="mb-4">
          <LyraCardView state="locked" title="Lyra chat" restoreLabel={restore} />
        </div>
      )}
      {!locked && level > 0 && <p className="mb-3 text-xs text-muted-foreground">Reminder {level} of 3 is active. Keep messages respectful to keep chat available.</p>}

      <ScrollArea className="h-[min(52vh,28rem)] pr-3">
        {messages.length ? (
          <ul className="flex flex-col gap-3" aria-live="polite" aria-label="Conversation">
            {messages.map((m) => (
              <Message key={m.id} m={m} />
            ))}
            {sending && (
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <Spinner small /> Lyra is replying
              </li>
            )}
          </ul>
        ) : (
          <EmptyState title="No messages yet" body="Ask about your progress, or start with one of the prompts below." className="mt-6" />
        )}
        <div ref={end} />
      </ScrollArea>

      {starters.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Starter prompts">
          {starters.map((s) => (
            <Button key={s} size="sm" variant="secondary" className="h-auto rounded-full py-1.5 whitespace-normal" disabled={locked || sending} onClick={() => send(s)}>
              {s}
            </Button>
          ))}
        </div>
      )}

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <Label htmlFor="lyra-input" className="sr-only">
          Message Lyra
        </Label>
        <Input
          id="lyra-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          disabled={locked}
          placeholder={locked ? `Chat is paused until ${restore}` : 'Ask about your progress'}
          aria-describedby={locked ? 'lyra-locked' : undefined}
        />
        <Button type="submit" disabled={!text.trim() || locked} loading={sending} aria-label="Send message">
          {locked ? <Lock aria-hidden="true" /> : <Send aria-hidden="true" />}
          <span className="hidden sm:inline">Send</span>
        </Button>
      </form>
      {locked && (
        <p id="lyra-locked" className="mt-2 text-xs text-muted-foreground">
          Chat reopens on {restore}.
        </p>
      )}

      <ConfirmDialog
        open={clear}
        onClose={() => setClear(false)}
        title="Clear chat history?"
        description="This removes every message in this conversation. Suggestion cards and weekly summaries are not affected."
        confirmLabel="Clear history"
        busy={clearChat.isPending}
        onConfirm={async () => {
          await clearChat.mutateAsync().catch((err) => toast(err.message, { tone: 'risk' }));
          setClear(false);
        }}
      />
    </Card>
  );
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

function Summaries() {
  const toast = useToast();
  const [section, setSection] = useState('');
  const s = useApi(`/lyra/summaries${section ? `?section=${section}` : ''}`);
  const [clear, setClear] = useState(false);
  const clearSummaries = useApiMutation(() => api.post('/lyra/clear', { target: 'summaries' }), { invalidate: ['/lyra/summaries'] });
  const weeks = weeksOf(s.data?.summaries || []);
  return (
    <Card
      title="Weekly summaries"
      subtitle="A short note for each section, every week. Newest first."
      action={
        <div className="flex items-end gap-2">
          <Select aria-label="Section" value={section} onChange={(e) => setSection(e.target.value)} triggerClassName="w-44">
            <option value="">All sections</option>
            {SECTIONS.map((x) => (
              <option key={x} value={x}>
                {humanise(x)}
              </option>
            ))}
          </Select>
          {weeks.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setClear(true)}>
              Clear history
            </Button>
          )}
        </div>
      }
    >
      {s.loading && !s.data ? (
        <Loading />
      ) : weeks.length ? (
        <ol className="flex flex-col gap-6">
          {weeks.map(({ week, items }) => (
            <li key={week}>
              <h3 className="mb-2 text-sm text-muted-foreground">Week of {date(week)}</h3>
              {items.length ? (
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader className="sr-only">
                      <TableRow>
                        <TableHead>Section</TableHead>
                        <TableHead>Summary</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((x) => (
                        <TableRow key={x.id}>
                          <TableCell className="w-28 align-top whitespace-normal text-muted-foreground sm:w-40">
                            {humanise(x.section)}
                            {x.generated_offline && <span className="block text-xs">Generated offline</span>}
                          </TableCell>
                          <TableCell className="whitespace-normal">{x.summary_text}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="rounded-md border border-dashed px-4 py-3 text-sm text-muted-foreground">No changes</p>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState title="No summaries yet" body="Summaries are written at the end of each week you have data." />
      )}
      <ConfirmDialog
        open={clear}
        onClose={() => setClear(false)}
        title="Clear weekly summaries?"
        description="Past summaries are removed. New ones start from next week."
        confirmLabel="Clear history"
        busy={clearSummaries.isPending}
        onConfirm={async () => {
          await clearSummaries.mutateAsync().catch((err) => toast(err.message, { tone: 'risk' }));
          setClear(false);
        }}
      />
    </Card>
  );
}

function Settings() {
  const s = useApi('/settings');
  if (s.loading && !s.data) return <Loading />;
  if (s.error && !s.data) return <ErrorNote error={s.error} onRetry={s.reload} />;
  return (
    <Card title="Lyra settings">
      <LyraSettings settings={s.data} />
    </Card>
  );
}

export default function LyraPage() {
  const [tab, setTab] = useState('chat');
  return (
    <>
      <PageHeader title="Lyra" description="Your assistant for reading the numbers. Lyra names what is going well, then the next step that helps most." />
      <Tabs
        label="Lyra"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'chat', label: 'Chat' },
          { value: 'cards', label: 'Suggestions' },
          { value: 'summaries', label: 'Weekly summaries' },
          { value: 'settings', label: 'Settings' },
        ]}
      />
      {tab === 'chat' && <Chat />}
      {tab === 'cards' && (
        <div className="grid gap-4 md:grid-cols-2">
          {SECTIONS.map((s) => (
            <LyraCard key={s} section={s} title={humanise(s)} />
          ))}
        </div>
      )}
      {tab === 'summaries' && <Summaries />}
      {tab === 'settings' && <Settings />}
    </>
  );
}
