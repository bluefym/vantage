import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { customProjectSchema } from '@/lib/validation/schemas';
import { Form, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Checkbox } from '@/components/ui/checkbox';
import { TextField, applyServerErrors } from './FormFields';
import { HoldConfirm } from './HoldConfirm';
import { PROJECT_STATUS } from './ProjectStatusBadge';
import { Button, ErrorNote, Modal, Select } from './kit';

const WEIGHTS = [
  [0.1, 'A small part'],
  [0.3, 'A regular part'],
  [0.5, 'A main focus'],
];

// Never offers a weight above the cap the API sends, and keeps a saved one selectable.
function weightOptions(cap, current) {
  const values = new Map(WEIGHTS.filter(([w]) => w <= cap));
  if (!values.has(cap)) values.set(cap, 'The most it can count');
  if (current && !values.has(current)) values.set(current, 'Current');
  return [...values].sort((a, b) => a[0] - b[0]);
}

/**
 * Add or edit a project of the student's own. skills: their target skills, from the catalogue.
 * onSubmit(values) saves and may throw an ApiError with field messages.
 */
export function CustomProjectForm({ project, skills, weightCap = 0.5, onSubmit, onClose }) {
  const [error, setError] = useState(null);
  const savedWeight = project?.skills[0]?.evidence_weight;
  const form = useForm({
    resolver: zodResolver(customProjectSchema),
    defaultValues: {
      custom_title: project?.title ?? '',
      evidence_url: project?.evidence_url ?? '',
      skill_ids: project?.skills.map((s) => s.skill_id) ?? [],
      evidence_weight: String(savedWeight ?? Math.min(0.3, weightCap)),
      status: project?.status ?? 'planned',
    },
  });
  // Skills already on the project stay listed after a change of career.
  const options = [...skills, ...(project?.skills || []).filter((s) => !skills.some((k) => k.skill_id === s.skill_id))];

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await onSubmit({ ...values, evidence_weight: Number(values.evidence_weight) });
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
      setError(err);
    }
  });
  const busy = form.formState.isSubmitting;

  return (
    <Modal
      open
      onClose={onClose}
      title={project ? 'Edit project' : 'Add custom project'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {project ? (
            <HoldConfirm tone="neutral" doneLabel="Saving" busy={busy} hint="Press and hold to save your changes." onHold={() => submit()}>
              Save changes
            </HoldConfirm>
          ) : (
            <Button type="submit" form="custom-project-form" loading={busy}>
              Add project
            </Button>
          )}
        </>
      }
    >
      <Form {...form}>
        <form id="custom-project-form" onSubmit={project ? (e) => e.preventDefault() : submit} className="flex flex-col gap-4" noValidate>
          {error && !Object.keys(error.fields || {}).length && <ErrorNote error={error} />}
          <TextField control={form.control} name="custom_title" label="Title" maxLength={160} />
          <TextField control={form.control} name="evidence_url" label="Evidence link" type="url" placeholder="https://" description="Optional. Your repository or write-up." />
          <FormField
            control={form.control}
            name="skill_ids"
            render={({ field }) => (
              <FormItem role="group" aria-labelledby="custom-skills-label">
                <p id="custom-skills-label" className="text-sm font-medium">
                  Skills practised
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {options.map((s) => (
                    <div key={s.skill_id} className="flex items-center gap-2">
                      <Checkbox
                        id={`custom-skill-${s.skill_id}`}
                        checked={field.value.includes(s.skill_id)}
                        onCheckedChange={(on) => field.onChange(on === true ? [...field.value, s.skill_id] : field.value.filter((id) => id !== s.skill_id))}
                      />
                      <label htmlFor={`custom-skill-${s.skill_id}`} className="text-sm">
                        {s.name}
                      </label>
                    </div>
                  ))}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="evidence_weight"
            render={({ field, fieldState }) => (
              <Select label="Evidence weight" hint={`How much of the project practised these skills, up to ${weightCap}.`} error={fieldState.error?.message} value={field.value} onChange={(e) => field.onChange(e.target.value)}>
                {weightOptions(weightCap, savedWeight).map(([w, label]) => (
                  <option key={w} value={String(w)}>{`${label} (${w})`}</option>
                ))}
              </Select>
            )}
          />
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <Select label="Status" value={field.value} onChange={(e) => field.onChange(e.target.value)}>
                {Object.entries(PROJECT_STATUS).map(([k, s]) => (
                  <option key={k} value={k}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          />
        </form>
      </Form>
    </Modal>
  );
}
