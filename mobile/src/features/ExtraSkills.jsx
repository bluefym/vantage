import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { LEVELS, humanise } from '@shared/format';
import { Select } from '@/components/form';
import { Sheet } from '@/components/Sheet';
import { Button, ErrorNote, Loading } from '@/components/ui';
import { useApi, useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';

export const LEVEL_OPTIONS = LEVELS.map((value) => ({ value, label: humanise(value) }));

// Adds a skill beyond the role, from the catalogue only.
export function AddExtraSkill({ open, onClose, onAdded }) {
  const cat = useApi('/career/catalogue', { skip: !open });
  const [skillId, setSkillId] = useState('');
  const [level, setLevel] = useState('intermediate');
  const add = useApiMutation(
    async () => {
      if (!skillId) throw new Error('Choose a skill from the catalogue.');
      return api.post('/career/extra-skills', { skill_id: Number(skillId), target_level: level });
    },
    {
      onSuccess: () => {
        toast('Skill added.', { tone: 'ok' });
        setSkillId('');
        onAdded();
        onClose();
      },
    },
  );
  const groups = {};
  for (const s of cat.data?.skills || []) {
    if (!s.required_for_role && !s.added) (groups[s.category] ||= []).push({ value: s.id, label: s.name });
  }
  const close = () => {
    add.reset();
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={close}
      title="Add an extra skill"
      description="Extra skills come from the catalogue and add a smaller, separate part to your readiness score."
      footer={
        <>
          <Button onPress={() => add.mutate()} loading={add.isPending} disabled={!cat.data} style={styles.flex}>
            Add skill
          </Button>
          <Button variant="secondary" onPress={close} style={styles.flex}>
            Cancel
          </Button>
        </>
      }
    >
      <ErrorNote error={add.error} />
      {cat.data ? (
        <Select label="Skill" value={skillId} onChange={setSkillId} placeholder="Choose a skill" options={Object.entries(groups).map(([g, items]) => ({ group: humanise(g), items }))} />
      ) : cat.error && !cat.loading ? (
        <ErrorNote error={cat.error} onRetry={cat.reload} />
      ) : (
        <Loading />
      )}
      <Select label="Target level" value={level} onChange={setLevel} options={LEVEL_OPTIONS} />
    </Sheet>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
