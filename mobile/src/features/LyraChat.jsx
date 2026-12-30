import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Lock, Send } from 'lucide-react-native';
import { date, relative } from '@shared/format';
import { Input } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Button, Card, EmptyState, Loading, QueryState, Txt } from '@/components/ui';
import { useApi, useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { toast } from '@/lib/toast';

const longDate = (d) => date(d, { day: 'numeric', month: 'long', year: 'numeric' });

function Message({ m }) {
  const { colors, radius } = useTheme();
  const mine = m.role === 'student';
  const color = mine ? colors.background : colors.foreground;
  const when = `${relative(m.created_at)}${m.generated_offline ? ' · generated offline' : ''}`;
  return (
    <View
      accessible
      accessibilityLabel={`${mine ? 'You said:' : 'Lyra said:'} ${m.content}. ${when}`}
      style={[styles.message, { borderRadius: radius.box }, mine ? { alignSelf: 'flex-end', backgroundColor: colors.foreground, borderColor: colors.foreground } : { alignSelf: 'flex-start', backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <Txt size="sm" color={color}>
        {m.content}
      </Txt>
      <Txt size="xs" color={mine ? color : colors.mutedForeground} style={mine && styles.faint}>
        {when}
      </Txt>
    </View>
  );
}

function LockNotice({ restore }) {
  const { colors } = useTheme();
  return (
    <Card>
      <View style={styles.lock}>
        <Lock size={16} color={colors.mutedForeground} />
        <View style={styles.flex}>
          <Txt size="sm" medium>
            Lyra chat
          </Txt>
          <Txt size="sm" muted>
            Chat is paused until {restore}. Suggestions and weekly summaries keep working.
          </Txt>
        </View>
      </View>
    </Card>
  );
}

// The conversation scrolls between the page's tabs and the message box.
export function LyraChat() {
  const { colors } = useTheme();
  const chat = useApi('/lyra/chat');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const view = useRef(null);
  // Follows the newest message until the student scrolls up to read an older one.
  const atEnd = useRef(true);
  const follow = () => atEnd.current && view.current?.scrollToEnd({ animated: false });
  const clearChat = useApiMutation(() => api.post('/lyra/clear', { target: 'chat' }), { invalidate: ['/lyra/chat'], onError: (err) => toast(err.message, { tone: 'risk' }) });

  if (!chat.data) {
    return (
      <View style={styles.waiting}>
        <QueryState query={chat} label="Loading conversation" />
      </View>
    );
  }
  const { messages, lock, starters = [], warning_level: level } = chat.data;
  const locked = Boolean(lock?.locked);
  const restore = lock?.restore_label || (lock?.restore_at ? longDate(lock.restore_at) : null);

  const send = async (msg) => {
    const body = (msg ?? text).trim();
    if (!body || locked || sending) return;
    setSending(true);
    atEnd.current = true;
    const pending = { id: `p-${Date.now()}`, role: 'student', content: body, created_at: new Date().toISOString() };
    chat.setData((d) => ({ ...d, messages: [...d.messages, pending] }));
    if (msg === undefined) setText('');
    try {
      const r = await api.post('/lyra/chat', { message: body });
      chat.setData((d) => ({
        ...d,
        messages: [...d.messages.filter((m) => m.id !== pending.id), ...r.messages],
        warning_level: r.warning?.level ?? d.warning_level,
        lock: r.locked ? { locked: true, restore_at: r.restore_at, restore_label: longDate(r.restore_at) } : d.lock,
      }));
    } catch (err) {
      chat.setData((d) => ({ ...d, messages: d.messages.filter((m) => m.id !== pending.id) }));
      // The unsent message goes back in the box, unless something new was typed meanwhile.
      setText((t) => t || body);
      if (err.status === 423) chat.reload();
      toast(err.message, { tone: 'risk' });
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <ScrollView
        ref={view}
        style={styles.flex}
        contentContainerStyle={styles.conversation}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={100}
        onScroll={({ nativeEvent: e }) => {
          atEnd.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 40;
        }}
        onContentSizeChange={follow}
        onLayout={follow}
      >
        <Txt size="sm" muted>
          Lyra reads your numbers and suggests next steps. Your records only change when you edit them.
        </Txt>
        {messages.length > 0 && (
          <HoldConfirm doneLabel="Cleared" busy={clearChat.isPending || sending} hint="Press and hold to clear every message. Suggestion cards and weekly summaries are not affected." onHold={() => clearChat.mutate()} style={styles.start}>
            Clear history
          </HoldConfirm>
        )}
        {messages.length ? (
          <View accessibilityLiveRegion="polite" style={styles.messages}>
            {messages.map((m) => (
              <Message key={m.id} m={m} />
            ))}
            {sending && (
              <View style={styles.start}>
                <Loading label="Lyra is replying" />
              </View>
            )}
          </View>
        ) : (
          <EmptyState title="No messages yet">Ask about your progress, or start with one of the prompts below.</EmptyState>
        )}
        {locked && <LockNotice restore={restore} />}
        {!locked && level > 0 && (
          <Txt size="sm" muted>
            Reminder {level} of 3 is active. Keep messages respectful to keep chat available.
          </Txt>
        )}
        {starters.length > 0 && (
          <View accessibilityLabel="Starter prompts" style={styles.starters}>
            {starters.map((s) => (
              <Button key={s} variant="secondary" disabled={locked || sending} onPress={() => send(s)}>
                {s}
              </Button>
            ))}
          </View>
        )}
      </ScrollView>
      <View style={[styles.composer, { borderTopColor: colors.border }]}>
        <View style={styles.flex}>
          <Input
            accessibilityLabel="Message Lyra"
            value={text}
            onChangeText={setText}
            maxLength={1000}
            autoComplete="off"
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={() => send()}
            editable={!locked}
            placeholder={locked ? `Chat is paused until ${restore}` : 'Ask about your progress'}
          />
        </View>
        <Button icon={locked ? Lock : Send} accessibilityLabel="Send message" disabled={!text.trim() || locked} loading={sending} onPress={() => send()}>
          Send
        </Button>
      </View>
    </>
  );
}

const width = { width: '100%', maxWidth: 640, alignSelf: 'center' };
const styles = StyleSheet.create({
  flex: { flex: 1 },
  waiting: { padding: 16 },
  conversation: { ...width, flexGrow: 1, padding: 16, gap: 16 },
  messages: { gap: 12 },
  message: { maxWidth: '85%', borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  faint: { opacity: 0.8 },
  start: { alignSelf: 'flex-start' },
  lock: { flexDirection: 'row', gap: 8 },
  starters: { gap: 8 },
  composer: { ...width, flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, borderTopWidth: StyleSheet.hairlineWidth },
});
