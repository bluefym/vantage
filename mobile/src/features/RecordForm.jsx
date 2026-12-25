import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RECORD_TYPES } from '@shared/format';
import { fromRecord, newRecord, recordPayload } from '@shared/records';
import { recordSchema } from '@shared/validation/schemas';
import { Checkbox, DateInput, FormField, Select, TextField, applyServerErrors } from '@/components/form';
import { Sheet } from '@/components/Sheet';
import { Button, ErrorNote } from '@/components/ui';
import { RECORD_SECTIONS, useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';

const TYPES = Object.entries(RECORD_TYPES).map(([value, label]) => ({ value, label }));
const DECIMAL = { keyboardType: 'decimal-pad' };

// Manual entry and edit. Give it a new `key` each time it opens, so it starts from fresh values.
// Saving refreshes the section's Lyra card (debounced).
export function RecordForm({ open, onClose, record, initialType = 'attendance', defaultSemester }) {
  const [error, setError] = useState(null);
  const form = useForm({ resolver: zodResolver(recordSchema), defaultValues: record ? fromRecord(record) : newRecord(initialType, defaultSemester) });
  const c = form.control;
  const type = useWatch({ control: c, name: 'record_type' });

  const save = useApiMutation((body) => (record ? api.patch(`/academic/records/${record.id}`, body) : api.post('/academic/records', body)), {
    invalidate: ['/academic', '/dashboard', '/progress'],
    lyra: (body) => RECORD_SECTIONS[body.record_type] || [],
  });

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await save.mutateAsync(recordPayload(values));
      toast(record ? 'Record updated.' : 'Record added.', { tone: 'ok' });
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
      setError(err);
    }
  });

  const scored = ['internal_mark', 'assignment', 'lab'].includes(type);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={record ? 'Edit record' : 'Add academic record'}
      footer={
        <>
          <Button onPress={submit} loading={save.isPending} style={styles.flex}>
            {record ? 'Save changes' : 'Add record'}
          </Button>
          <Button variant="secondary" onPress={onClose} style={styles.flex}>
            Cancel
          </Button>
        </>
      }
    >
      {error && !Object.keys(error.fields || {}).length && <ErrorNote error={error} />}
      <FormField control={c} name="record_type" as={Select} label="Record type" options={TYPES} disabled={Boolean(record)} />
      <TextField control={c} name="semester" label="Semester" keyboardType="number-pad" />
      <FormField control={c} name="recorded_on" as={DateInput} label="Date" hint="Optional" maximumDate={new Date()} />
      {(scored || type === 'attendance') && <TextField control={c} name="subject" label="Subject" autoCapitalize="words" hint={type === 'attendance' ? 'Leave blank for overall attendance' : undefined} />}
      {(scored || type === 'engagement') && <TextField control={c} name="title" label="Title" hint="Optional, for example Internal 1" />}
      {(type === 'attendance' || type === 'engagement') && <TextField control={c} name="value" label={type === 'attendance' ? 'Attendance %' : 'Engagement %'} {...DECIMAL} />}
      {scored && (
        <View style={styles.pair}>
          <View style={styles.flex}>
            <TextField control={c} name="value" label="Score" {...DECIMAL} />
          </View>
          <View style={styles.flex}>
            <TextField control={c} name="max_value" label="Out of" placeholder="100" {...DECIMAL} />
          </View>
        </View>
      )}
      {type === 'assignment' && <Controller control={c} name="completed" render={({ field }) => <Checkbox label="Submitted" checked={field.value} onChange={field.onChange} />} />}
      {type === 'semester_result' && (
        <View style={styles.pair}>
          <View style={styles.flex}>
            <TextField control={c} name="sgpa" label="SGPA" {...DECIMAL} />
          </View>
          <View style={styles.flex}>
            <TextField control={c} name="cgpa" label="CGPA" {...DECIMAL} />
          </View>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
