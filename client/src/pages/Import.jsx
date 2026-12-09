import { useState } from 'react';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { RECORD_TYPES, date, humanise, num } from '../lib/format';
import { AlertBox, Button, Card, Empty, ErrorNote, LinkButton, PageHeader, Select, useToast } from '../components/ui';

const FIELD_LABELS = {
  record_type: 'Record type',
  semester: 'Semester',
  subject: 'Subject',
  title: 'Title',
  value: 'Value or score',
  max_value: 'Maximum',
  sgpa: 'SGPA',
  cgpa: 'CGPA',
  completed: 'Submitted',
  recorded_on: 'Date',
};

function Steps({ step }) {
  const names = ['Upload', 'Map columns', 'Review and save'];
  return (
    <ol className="mb-6 flex flex-wrap gap-2 text-sm">
      {names.map((n, i) => (
        <li key={n} className={`flex items-center gap-2 rounded-full border px-3 py-1 ${i === step ? 'border-fg font-medium' : 'border-line text-muted'}`} aria-current={i === step ? 'step' : undefined}>
          <span className="num">{i + 1}</span> {n}
        </li>
      ))}
    </ol>
  );
}

export default function Import() {
  const toast = useToast();
  const history = useApi('/imports');
  const [job, setJob] = useState(null);
  const [columns, setColumns] = useState({});
  const [defaultType, setDefaultType] = useState('');
  const [mappingErrors, setMappingErrors] = useState({});
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState(null);

  const step = !job ? 0 : job.status === 'validated' || job.status === 'failed' ? 2 : 1;
  const headers = job?.headers || [];

  const upload = async (file) => {
    if (!file) return;
    setBusy('upload');
    setError(null);
    setDone(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const r = await api.upload('/imports', form);
      setJob(r.import);
      setColumns(r.import.suggested_mapping?.columns || {});
      setDefaultType('');
      setPreview(null);
      setMappingErrors({});
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  };

  const validate = async () => {
    setBusy('map');
    setError(null);
    setMappingErrors({});
    try {
      const r = await api.post(`/imports/${job.id}/mapping`, { columns, default_record_type: defaultType || null });
      setJob((j) => ({ ...j, ...r.import }));
      setPreview(r.import.preview || []);
    } catch (err) {
      setMappingErrors(err.body?.mapping_errors || err.fields || {});
      setError(err);
    } finally {
      setBusy(null);
    }
  };

  const confirm = async () => {
    setBusy('confirm');
    setError(null);
    try {
      const r = await api.post(`/imports/${job.id}/confirm`);
      setDone(r);
      toast(`${r.inserted} records saved.`, { tone: 'ok' });
      setJob(null);
      history.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (job) await api.post(`/imports/${job.id}/cancel`).catch(() => {});
    setJob(null);
    setPreview(null);
    history.reload();
  };

  return (
    <>
      <PageHeader
        title="Import academic records"
        description="Upload a CSV or Excel file, match its columns to Vantage fields, check the rows, then save. Rows with problems are listed and skipped."
        actions={
          <Button variant="secondary" onClick={() => api.download('/imports/template.csv', 'vantage-academic-template.csv')}>
            Download template
          </Button>
        }
      />
      <Steps step={step} />
      {done && (
        <div className="mb-4">
          <AlertBox tone="ok" title={`${done.inserted} records saved`} action={<LinkButton to="/academic" size="sm" variant="secondary">View academic</LinkButton>}>
            {done.skipped ? `${done.skipped} rows were skipped because of errors.` : 'Every row was saved.'}
          </AlertBox>
        </div>
      )}
      <div className="mb-4">
        <ErrorNote error={error} />
      </div>

      {step === 0 && (
        <Card title="Choose a file" subtitle="CSV or Excel (.xlsx), up to 2 MB. The first row should hold column names.">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line px-6 py-10 text-center hover:bg-surface-2">
            <span className="text-sm font-medium">{busy === 'upload' ? 'Reading file…' : 'Select a file'}</span>
            <span className="text-xs text-muted">Columns like semester, subject, marks, out of, SGPA and date are recognised automatically.</span>
            <input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} disabled={busy === 'upload'} />
          </label>
        </Card>
      )}

      {step >= 1 && job && (
        <Card
          title={`Map columns · ${job.original_name}`}
          subtitle={`${num(job.row_count)} rows found. Semester and record type are required; pick a default type if the file has no type column.`}
          action={
            <Button variant="ghost" size="sm" onClick={cancel}>
              Start over
            </Button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.keys(FIELD_LABELS).map((field) => (
              <Select key={field} label={FIELD_LABELS[field]} value={columns[field] || ''} error={mappingErrors[field]} onChange={(e) => setColumns((c) => ({ ...c, [field]: e.target.value || null }))}>
                <option value="">Not in file</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </Select>
            ))}
            <Select label="Default record type" value={defaultType} onChange={(e) => setDefaultType(e.target.value)} hint="Used for rows without a type" error={mappingErrors.default_record_type}>
              <option value="">None</option>
              {Object.entries(RECORD_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={validate} loading={busy === 'map'}>
              Check rows
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && job && (
        <Card title="Review" className="mt-4" subtitle={`${num(job.valid_count)} rows ready · ${num(job.error_count)} rows with problems`}>
          {preview?.length > 0 && (
            <div className="-mx-5 mb-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-muted">
                    <th className="px-5 py-2 font-normal">Row</th>
                    <th className="py-2 font-normal">Type</th>
                    <th className="py-2 font-normal">Sem</th>
                    <th className="py-2 font-normal">Subject or title</th>
                    <th className="px-5 py-2 font-normal">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((p) => (
                    <tr key={p.row} className="border-b border-line last:border-0">
                      <td className="num px-5 py-2">{p.row}</td>
                      <td className="py-2">{RECORD_TYPES[p.record.record_type]}</td>
                      <td className="num py-2">{p.record.semester}</td>
                      <td className="py-2">{[p.record.subject, p.record.title].filter(Boolean).join(' · ') || '–'}</td>
                      <td className="num px-5 py-2">{p.record.record_type === 'semester_result' ? `${num(p.record.sgpa, 2)} / ${num(p.record.cgpa, 2)}` : p.record.max_value ? `${num(p.record.value, 1)} / ${num(p.record.max_value, 1)}` : num(p.record.value, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {job.valid_count > preview.length && <p className="px-5 pt-2 text-xs text-muted">Showing the first {preview.length} of {num(job.valid_count)} rows.</p>}
            </div>
          )}
          {job.errors?.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-sm font-medium">Rows that will be skipped</p>
              <ul className="max-h-64 space-y-1 overflow-y-auto rounded-md border border-line p-3 text-sm">
                {job.errors.map((e, i) => (
                  <li key={i}>
                    <span className="num text-muted">Row {e.row}</span> · {FIELD_LABELS[e.field] || humanise(e.field)}: {e.message}
                    {e.value != null && e.value !== '' && <span className="text-muted"> (“{String(e.value)}”)</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setJob((j) => ({ ...j, status: 'mapped' }))}>
              Adjust mapping
            </Button>
            <Button onClick={confirm} loading={busy === 'confirm'} disabled={!job.valid_count}>
              Save {num(job.valid_count)} records
            </Button>
          </div>
        </Card>
      )}

      <Card title="Recent imports" className="mt-6">
        {history.data?.imports?.length ? (
          <ul className="divide-y divide-[var(--border)] text-sm">
            {history.data.imports.map((j) => (
              <li key={j.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{j.original_name}</span>
                <span className="num text-muted">
                  {humanise(j.status)} · {num(j.valid_count)} of {num(j.row_count)} rows · {date(j.confirmed_at || j.created_at)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No imports yet">Files you import appear here.</Empty>
        )}
      </Card>
    </>
  );
}
