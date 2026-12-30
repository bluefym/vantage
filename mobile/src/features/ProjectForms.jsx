import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { customProjectForm, weightOptions } from '@shared/projects';
import { customProjectSchema, evidenceLinkSchema } from '@shared/validation/schemas';
import { Checkbox, Field, FormField, Select, TextField, applyServerErrors } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Sheet } from '@/components/Sheet';
import { PROJECT_STATUS } from '@/components/status';
import { Button, ErrorNote } from '@/components/ui';

export const STATUS_OPTIONS = Object.entries(PROJECT_STATUS).map(([value, s]) => ({ value, label: s.label }));
const URL_INPUT = { keyboardType: 'url', autoCapitalize: 'none', autoCorrect: false, placeholder: 'https://' };

// Shared by both forms: saves, copies server field errors onto the form, and closes when done.
function useSave(form, onSubmit, onClose) {
  const [error, setError] = useState(null);
  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await onSubmit(values);
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
      setError(err);
    }
  });
  const note = error && !Object.keys(error.fields || {}).length ? <ErrorNote error={error} /> : null;
  return { submit, note };
}

function SkillPicker({ value, onChange, options, error }) {
  return (
    <Field label="Skills practised" error={error}>
      {options.map((s) => (
        <Checkbox key={s.skill_id} label={s.name} checked={value.includes(s.skill_id)} onChange={(on) => onChange(on ? [...value, s.skill_id] : value.filter((id) => id !== s.skill_id))} />
      ))}
    </Field>
  );
}

// Adds or edits a project of the student's own. skills: their target skills, from the catalogue.
export function CustomProjectForm({ project, skills, weightCap = 0.5, open, onSubmit, onClose }) {
  const form = useForm({ resolver: zodResolver(customProjectSchema), defaultValues: customProjectForm(project, weightCap) });
  const { submit, note } = useSave(form, (values) => onSubmit({ ...values, evidence_weight: Number(values.evidence_weight) }), onClose);
  const busy = form.formState.isSubmitting;
  // Skills already on the project stay listed after a change of career.
  const options = [...skills, ...(project?.skills || []).filter((s) => !skills.some((k) => k.skill_id === s.skill_id))];
  const weights = weightOptions(weightCap, project?.skills[0]?.evidence_weight).map(([w, label]) => ({ value: String(w), label: `${label} (${w})` }));
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={project ? 'Edit project' : 'Add custom project'}
      footer={
        <>
          {project ? (
            <HoldConfirm tone="neutral" doneLabel="Saving" busy={busy} hint="Press and hold to save your changes." onHold={submit} style={styles.flex}>
              Save changes
            </HoldConfirm>
          ) : (
            <Button onPress={submit} loading={busy} style={styles.flex}>
              Add project
            </Button>
          )}
          <Button variant="secondary" onPress={onClose} style={styles.flex}>
            Cancel
          </Button>
        </>
      }
    >
      {note}
      <TextField control={form.control} name="custom_title" label="Title" maxLength={160} />
      <TextField control={form.control} name="evidence_url" label="Project link" hint="Optional. Your repository or write-up." {...URL_INPUT} />
      <FormField control={form.control} name="skill_ids" as={SkillPicker} options={options} />
      <FormField control={form.control} name="evidence_weight" as={Select} label="How much it counts" hint={`How much of the project practised these skills, up to ${weightCap}.`} options={weights} />
      <FormField control={form.control} name="status" as={Select} label="Status" options={STATUS_OPTIONS} />
    </Sheet>
  );
}

// The student's own link for a catalogue project. The catalogue details cannot be edited.
export function EvidenceLinkForm({ item, open, onSubmit, onClose }) {
  const form = useForm({ resolver: zodResolver(evidenceLinkSchema), defaultValues: { evidence_url: item.evidence_url ?? '' } });
  const { submit, note } = useSave(form, onSubmit, onClose);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Project link"
      footer={
        <>
          <Button onPress={submit} loading={form.formState.isSubmitting} style={styles.flex}>
            Save
          </Button>
          <Button variant="secondary" onPress={onClose} style={styles.flex}>
            Cancel
          </Button>
        </>
      }
    >
      {note}
      <TextField control={form.control} name="evidence_url" label={`Your repository or write-up for ${item.title}`} hint="Leave blank to remove it." {...URL_INPUT} />
    </Sheet>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
