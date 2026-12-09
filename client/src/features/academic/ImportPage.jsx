import { useState } from 'react';
import { api } from '@/lib/api/client';
import { useApi, useDataChanged, ACADEMIC_SECTIONS } from '@/lib/api/queries';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input as FileInput } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RECORD_TYPES, date, humanise, num } from '@/lib/format';
import { AlertBox, Button, Card, Empty, ErrorNote, LinkButton, PageHeader, Select, useToast } from '@/components/app/kit';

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
        <li key={n} className={`flex items-center gap-2 rounded-full border px-3 py-1 ${i === step ? 'border-foreground font-medium' : 'border-border text-muted-foreground'}`} aria-current={i === step ? 'step' : undefined}>
          {i < step && <span className="sr-only">Done: </span>}
          <span className="num">{i + 1}</span> {n}
        </li>
      ))}
    </ol>
  );
}

export default function Import() {
  const toast = useToast();
  const changed = useDataChanged();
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
      changed(['/academic', '/dashboard', '/progress'], ACADEMIC_SECTIONS);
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
        description="Upload a CSV or Excel file, match its columns to Vantage fields, check the rows, then save. Rows with problems are listed so you can fix them before saving."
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
          <div className="flex flex-col gap-2 rounded-md border border-dashed px-6 py-8">
            <Label htmlFor="import-file">File</Label>
            <FileInput
              id="import-file"
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => upload(e.target.files?.[0])}
              disabled={busy === 'upload'}
              aria-describedby="import-file-hint"
            />
            <p id="import-file-hint" className="text-xs text-muted-foreground">
              {busy === 'upload' ? 'Reading file…' : 'Columns like semester, subject, marks, out of, SGPA and date are recognised automatically.'}
            </p>
          </div>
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
          {job.sample_rows?.length > 0 && (
            <div className="mb-6">
              <p className="mb-2 text-sm font-medium">First rows of your file</p>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {headers.map((h) => (
                        <TableHead key={h}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {job.sample_rows.slice(0, 5).map((row, i) => (
                      <TableRow key={i}>
                        {row.map((cell, j) => (
                          <TableCell key={j} className="max-w-48 truncate tabular-nums">
                            {cell === '' ? '–' : String(cell)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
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
            <div className="mb-4 overflow-x-auto">
              <Table className="min-w-[560px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Row</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Sem</TableHead>
                    <TableHead>Subject or title</TableHead>
                    <TableHead>Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.map((p) => (
                    <TableRow key={p.row}>
                      <TableCell className="tabular-nums">{p.row}</TableCell>
                      <TableCell>{RECORD_TYPES[p.record.record_type]}</TableCell>
                      <TableCell className="tabular-nums">{p.record.semester}</TableCell>
                      <TableCell>{[p.record.subject, p.record.title].filter(Boolean).join(' · ') || '–'}</TableCell>
                      <TableCell className="tabular-nums">{p.record.record_type === 'semester_result' ? `${num(p.record.sgpa, 2)} / ${num(p.record.cgpa, 2)}` : p.record.max_value ? `${num(p.record.value, 1)} / ${num(p.record.max_value, 1)}` : num(p.record.value, 1)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {job.valid_count > preview.length && <p className="pt-2 text-xs text-muted-foreground">Showing the first {preview.length} of {num(job.valid_count)} rows.</p>}
            </div>
          )}
          {job.errors?.length > 0 && (
            <div className="mb-4">
              <AlertBox tone="watch" title={`${num(job.error_count)} rows need fixing before you can save`}>
                Correct these rows in your file and upload it again, or adjust the column mapping.
              </AlertBox>
              <div className="mt-3 max-h-72 overflow-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Field</TableHead>
                      <TableHead>Problem</TableHead>
                      <TableHead>Value in file</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {job.errors.map((e, i) => (
                      <TableRow key={i}>
                        <TableCell className="tabular-nums">{e.row}</TableCell>
                        <TableCell>{FIELD_LABELS[e.field] || humanise(e.field)}</TableCell>
                        <TableCell className="whitespace-normal">{e.message}</TableCell>
                        <TableCell className="max-w-40 truncate text-muted-foreground">{e.value != null && e.value !== '' ? String(e.value) : '–'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setJob((j) => ({ ...j, status: 'mapped' }))}>
              Adjust mapping
            </Button>
            <Button onClick={confirm} loading={busy === 'confirm'} disabled={!job.valid_count || job.error_count > 0}>
              Save {num(job.valid_count)} records
            </Button>
          </div>
        </Card>
      )}

      <Card title="Recent imports" className="mt-6">
        {history.data?.imports?.length ? (
          <ul className="divide-y divide-border text-sm">
            {history.data.imports.map((j) => (
              <li key={j.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{j.original_name}</span>
                <span className="num text-muted-foreground">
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
