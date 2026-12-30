import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pencil, Trash2 } from 'lucide-react-native';
import { humanise } from '@shared/format';
import { EVIDENCE, evidenceForm } from '@shared/career';
import { DateInput, Input, Tabs } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Sheet } from '@/components/Sheet';
import { Button, Card, EmptyState, ErrorNote, IconButton, Loading, Rows, Txt } from '@/components/ui';
import { useApi, useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';

const TABS = Object.entries(EVIDENCE).map(([value, d]) => ({ value, label: d.label }));

function EvidenceForm({ kind, item, open, onClose, onSaved }) {
  const def = EVIDENCE[kind];
  const [form, setForm] = useState(() => evidenceForm(kind, item));
  const save = useApiMutation((body) => (item ? api.patch(`/career/${kind}/${item.id}`, body) : api.post(`/career/${kind}`, body)), {
    onSuccess: () => {
      toast(`${humanise(def.item)} saved.`, { tone: 'ok' });
      onSaved();
      onClose();
    },
  });
  const errors = save.error?.fields || {};
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`${item ? 'Edit' : 'Add'} ${def.item}`}
      footer={
        <>
          <Button onPress={() => save.mutate(form)} loading={save.isPending} style={styles.flex}>
            Save
          </Button>
          <Button variant="secondary" onPress={onClose} style={styles.flex}>
            Cancel
          </Button>
        </>
      }
    >
      <ErrorNote error={save.error} />
      {def.fields.map(([k, label, type, hint]) => {
        const props = { label, hint, value: form[k], error: errors[k] };
        const set = (v) => setForm((f) => ({ ...f, [k]: v }));
        if (type === 'date') return <DateInput key={k} {...props} onChange={set} />;
        return <Input key={k} {...props} onChangeText={set} multiline={type === 'textarea'} {...(type === 'url' ? { keyboardType: 'url', autoCapitalize: 'none', autoCorrect: false } : {})} />;
      })}
    </Sheet>
  );
}

// Projects, certifications and internships. The page holds `kind`, because links can open a tab.
export function Evidence({ kind, onKind, onChange }) {
  const def = EVIDENCE[kind];
  const list = useApi(`/career/${kind}`, { placeholderData: undefined });
  const [edit, setEdit] = useState({ key: 0, open: false, item: null });
  const openForm = (item) => setEdit((e) => ({ key: e.key + 1, open: true, item }));
  const remove = useApiMutation((it) => api.del(`/career/${kind}/${it.id}`), {
    onSuccess: onChange,
    onError: (err) => toast(err.message, { tone: 'risk' }),
  });
  const items = list.data?.[kind];
  return (
    <Card
      title="Experience"
      subtitle="Projects, certifications and internships count toward your job readiness."
      action={
        <Button variant="secondary" onPress={() => openForm(null)}>
          {`Add ${def.item}`}
        </Button>
      }
    >
      <Tabs label="Experience" value={kind} onChange={onKind} tabs={TABS} />
      {!items ? (
        list.error && !list.loading ? (
          <ErrorNote error={list.error} onRetry={list.reload} />
        ) : (
          <Loading />
        )
      ) : items.length ? (
        <Rows
          key={kind}
          items={items}
          render={(it) => {
            const [main, sub] = def.line(it);
            return (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Txt size="sm" medium>
                    {main}
                  </Txt>
                  <Txt size="sm" muted>
                    {sub}
                  </Txt>
                </View>
                <IconButton icon={Pencil} label={`Edit ${main}`} onPress={() => openForm(it)} />
                <HoldConfirm icon={Trash2} accessibilityLabel={`Delete ${main}`} hint={`Press and hold to delete this ${def.item}. It will no longer count toward your job readiness.`} onHold={() => remove.mutate(it)} style={styles.delete} />
              </View>
            );
          }}
        />
      ) : (
        <EmptyState title={`No ${def.label.toLowerCase()} yet`}>{`Add your first ${def.item} to raise your job readiness.`}</EmptyState>
      )}
      <EvidenceForm key={edit.key} kind={kind} item={edit.item} open={edit.open} onClose={() => setEdit((e) => ({ ...e, open: false }))} onSaved={onChange} />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  delete: { width: 48, paddingHorizontal: 0 },
});
