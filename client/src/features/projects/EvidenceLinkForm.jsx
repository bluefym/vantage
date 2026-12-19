import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { evidenceLinkSchema } from '@/lib/validation/schemas';
import { TextField, applyServerErrors } from '@/components/app/FormFields';
import { Button, ErrorNote, Modal } from '@/components/app/kit';
import { Form } from '@/components/ui/form';

// The student's own link for a catalogue project. The catalogue details cannot be edited.
export function EvidenceLinkForm({ item, onSubmit, onClose }) {
  const [error, setError] = useState(null);
  const form = useForm({ resolver: zodResolver(evidenceLinkSchema), defaultValues: { evidence_url: item.evidence_url ?? '' } });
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
  return (
    <Modal
      open
      onClose={onClose}
      title="Evidence link"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="evidence-form" loading={form.formState.isSubmitting}>
            Save
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id="evidence-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error && !Object.keys(error.fields || {}).length && <ErrorNote error={error} />}
          <TextField control={form.control} name="evidence_url" label={`Your repository or write-up for ${item.title}`} type="url" placeholder="https://" description="Leave blank to remove it." />
        </form>
      </Form>
    </Modal>
  );
}
