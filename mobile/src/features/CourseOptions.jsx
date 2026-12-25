import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { EVENT_MESSAGE, REVIEW_NOTE, groupOptions, optionFacts, priceOf, singleKindNote } from '@shared/courses';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Sheet } from '@/components/Sheet';
import { PricingBadge } from '@/components/status';
import { Button, Card, EmptyState, ExternalLink, IconButton, Skeleton, Txt } from '@/components/ui';
import { CAREER_SECTIONS, useApi, useDataChanged } from '@/lib/queries';
import { api } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { toast } from '@/lib/toast';

/**
 * Records what the student does with an option, and offers to add a finished one to their
 * certifications. Nothing is added unless they press Add in the sheet.
 * Render `dialog` once wherever the hook is used.
 */
export function useRecommendationActions() {
  const changed = useDataChanged();
  const [busyId, setBusyId] = useState(null);
  const [offer, setOffer] = useState({ open: false, item: null });
  const [adding, setAdding] = useState(false);
  const offerToAdd = (item) => setOffer({ open: true, item });
  const close = () => setOffer((o) => ({ ...o, open: false }));

  const onEvent = async (item, event) => {
    if (event === 'viewed') return void api.post(`/recommendations/${item.id}/events`, { event }).catch(() => {});
    setBusyId(item.id);
    try {
      const r = await api.post(`/recommendations/${item.id}/events`, { event });
      if (r.offer_certification) offerToAdd(item);
      else toast(EVENT_MESSAGE[event], { tone: 'ok' });
      changed(['/recommendations']);
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusyId(null);
    }
  };

  const add = async () => {
    setAdding(true);
    try {
      await api.post(`/certifications/from-recommendation/${offer.item.id}`, {});
      close();
      toast('Added to your certifications.', { tone: 'ok' });
      changed(['/recommendations', '/career', '/dashboard', '/progress'], CAREER_SECTIONS);
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setAdding(false);
    }
  };

  const { item } = offer;
  const dialog = item && (
    <Sheet
      open={offer.open}
      onClose={close}
      title="Add this to your certifications?"
      footer={
        <>
          <Button onPress={add} loading={adding} style={styles.flex}>
            Add
          </Button>
          <Button variant="secondary" onPress={close} disabled={adding} style={styles.flex}>
            Not now
          </Button>
        </>
      }
    >
      <Txt size="sm">
        <Txt size="sm" medium>
          {item.title}
        </Txt>{' '}
        from {item.provider} is marked as completed.
      </Txt>
      {item.certificate_type === 'none' && (
        <Txt size="sm" muted>
          This option does not issue a certificate.
        </Txt>
      )}
      <Txt size="sm" muted>
        If you add it, you can fill in the issue date and credential link on Career Readiness.
      </Txt>
    </Sheet>
  );

  return { onEvent, busyId, dialog, offerToAdd };
}

export function Done({ children }) {
  const { colors } = useTheme();
  return (
    <View style={styles.done}>
      <Check size={14} color={colors.mutedForeground} />
      <Txt size="xs" muted>
        {children}
      </Txt>
    </View>
  );
}

// One reviewed course or certification. The address comes from the reviewed catalogue as is.
export function RecommendationCard({ item, onEvent, busy }) {
  const price = priceOf(item);
  return (
    <Card>
      <View style={styles.top}>
        <View style={styles.name}>
          <Txt size="sm" medium>
            {item.title}
          </Txt>
          <Txt size="xs" muted>
            {item.provider}
          </Txt>
        </View>
        <PricingBadge pricing={item.pricing} />
      </View>
      <View>
        <Txt size="xs" muted num>
          {optionFacts(item)}
        </Txt>
        {price && (
          <Txt size="xs" muted num>
            {price}
          </Txt>
        )}
      </View>
      <ExternalLink url={item.url} about={item.title} onOpen={() => onEvent(item, 'viewed')}>
        View details
      </ExternalLink>
      {item.status === 'completed' ? (
        <Done>Completed</Done>
      ) : item.status === 'enrolled' ? (
        <Button variant="secondary" loading={busy} accessibilityLabel={`Mark completed: ${item.title}`} onPress={() => onEvent(item, 'completed')}>
          Mark completed
        </Button>
      ) : (
        <View style={styles.actions}>
          <Button variant="secondary" loading={busy} accessibilityLabel={`Mark enrolled: ${item.title}`} onPress={() => onEvent(item, 'enrolled')}>
            Mark enrolled
          </Button>
          <HoldConfirm tone="neutral" doneLabel="Dismissed" busy={busy} accessibilityLabel={`Dismiss ${item.title}`} hint="Press and hold to dismiss. This option will not be shown again." onHold={() => onEvent(item, 'dismissed')}>
            Dismiss
          </HoldConfirm>
        </View>
      )}
    </Card>
  );
}

export const ReviewNote = () => (
  <Txt size="xs" muted>
    {REVIEW_NOTE}
  </Txt>
);

// reviewedCount tells "nothing reviewed yet" apart from "you dismissed or finished everything".
export const NoOptions = ({ reviewedCount = 0 }) => (
  <EmptyState title={reviewedCount ? 'No more options to show for this skill.' : 'No reviewed options yet for this skill.'}>You can still practise through the assessment.</EmptyState>
);

export function CardsSkeleton({ label = 'Loading options', count = 2, height = 160 }) {
  return (
    <View accessible accessibilityLabel={label} style={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} height={height} />
      ))}
    </View>
  );
}

export const OptionList = ({ items, onEvent, busyId }) => items.map((item) => <RecommendationCard key={item.id} item={item} onEvent={onEvent} busy={busyId === item.id} />);

// Every option for a skill, split into Free and Paid.
export function GroupedOptions({ items, reviewedCount, ...actions }) {
  if (!items.length) return <NoOptions reviewedCount={reviewedCount} />;
  const note = singleKindNote(items);
  return (
    <>
      {groupOptions(items).map((g) => (
        <View key={g.label} style={styles.list}>
          <Txt size="sm" medium accessibilityRole="header">
            {g.label}
          </Txt>
          <OptionList items={g.items} {...actions} />
        </View>
      ))}
      {note && (
        <Txt size="sm" muted>
          {note}
        </Txt>
      )}
    </>
  );
}

// Attempts whose panel was closed. The result is only shown right after finishing (reopening an
// attempt shows the review), so this does not need to outlive the app.
const closed = new Set();

// Optional options under a saved result. It stays away when there is nothing reviewed to show.
export function PracticePanel({ attemptId, skillId }) {
  const [hidden, setHidden] = useState(() => closed.has(attemptId));
  const list = useApi(`/recommendations?skillId=${skillId}`, { skip: hidden });
  const { onEvent, busyId, dialog } = useRecommendationActions();
  const top = (list.data?.top_ids || []).map((id) => list.data.recommendations.find((r) => r.id === id)).filter(Boolean);
  if (hidden || !top.length) return dialog;
  const close = () => {
    closed.add(attemptId);
    setHidden(true);
  };
  return (
    <>
      <View style={styles.list}>
        <View style={styles.top}>
          <Txt medium accessibilityRole="header" style={styles.flex}>
            Want to practise this skill? Here are some options.
          </Txt>
          <IconButton icon={X} label="Close practice options" onPress={close} />
        </View>
        <OptionList items={top} onEvent={onEvent} busyId={busyId} />
        <ReviewNote />
      </View>
      {dialog}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 12 },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
