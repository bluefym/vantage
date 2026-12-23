import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useApi, useApiMutation, RECORD_SECTIONS } from '@/lib/api/queries';
import { useIsMobile } from '@/hooks/use-mobile';
import { useRouter, useSearch } from '@/routes/hooks';
import { RECORD_TYPES, date, isoDate, num, pct, statusOf } from '@/lib/format';
import { recordSchema } from '@/lib/validation/schemas';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Checkbox as UICheckbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge, Button, Card, ErrorNote, LinkButton, Loading, Modal, PageHeader, Select, Stat, Tabs, useToast } from '@/components/app/kit';
import { TextField, applyServerErrors } from '@/components/app/FormFields';
import { HoldConfirm } from '@/components/app/HoldConfirm';
import { EmptyState } from '@/components/app/EmptyState';
import { SectionCard } from '@/components/app/SectionCard';
import { HBarChart, TrendChart } from '@/components/app/charts';
import LyraCard from '@/components/app/LyraCard';
import { TopFactors } from '@/features/dashboard/DashboardPage';

const BLANK = { semester: '', subject: '', title: '', value: '', max_value: '', sgpa: '', cgpa: '', completed: true, recorded_on: '' };

function fromRecord(r) {
  return {
    record_type: r.record_type,
    semester: String(r.semester ?? ''),
    subject: r.subject ?? '',
    title: r.title ?? '',
    value: r.value == null ? '' : String(r.value),
    max_value: r.max_value == null ? '' : String(r.max_value),
    sgpa: r.sgpa == null ? '' : String(r.sgpa),
    cgpa: r.cgpa == null ? '' : String(r.cgpa),
    completed: r.details?.completed ?? true,
    recorded_on: isoDate(r.recorded_on),
  };
}

function payload(f) {
  const type = f.record_type;
  const body = { record_type: type, semester: f.semester, recorded_on: f.recorded_on || undefined };
  if (type === 'semester_result') return { ...body, sgpa: f.sgpa, cgpa: f.cgpa };
  if (type === 'attendance') return { ...body, subject: f.subject || null, value: f.value };
  if (type === 'engagement') return { ...body, title: f.title || null, value: f.value };
  return { ...body, subject: f.subject, title: f.title || null, value: f.value, max_value: f.max_value === '' ? 100 : f.max_value, ...(type === 'assignment' ? { completed: f.completed } : {}) };
}

// Manual entry and edit, in a dialog. Saving refreshes the section's Lyra card (debounced).
export function RecordForm({ open, onClose, record, initialType = 'attendance', defaultSemester }) {
  const toast = useToast();
  const [error, setError] = useState(null);
  const initial = record ? fromRecord(record) : { ...BLANK, record_type: initialType, semester: defaultSemester ? String(defaultSemester) : '' };
  const form = useForm({ resolver: zodResolver(recordSchema), defaultValues: initial });
  const type = useWatch({ control: form.control, name: 'record_type' });

  useEffect(() => {
    if (!open) return;
    form.reset(record ? fromRecord(record) : { ...BLANK, record_type: initialType, semester: defaultSemester ? String(defaultSemester) : '' });
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record, initialType, defaultSemester]);

  const save = useApiMutation((body) => (record ? api.patch(`/academic/records/${record.id}`, body) : api.post('/academic/records', body)), {
    invalidate: ['/academic', '/dashboard', '/progress'],
    lyra: (body) => RECORD_SECTIONS[body.record_type] || [],
  });

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await save.mutateAsync(payload(values));
      toast(record ? 'Record updated.' : 'Record added.', { tone: 'ok' });
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
      setError(err);
    }
  });

  const scored = ['internal_mark', 'assignment', 'lab'].includes(type);
  const c = form.control;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={record ? 'Edit record' : 'Add academic record'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="record-form" loading={save.isPending}>
            {record ? 'Save changes' : 'Add record'}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id="record-form" onSubmit={submit} className="grid grid-cols-2 gap-4" noValidate>
          {error && !Object.keys(error.fields || {}).length && (
            <div className="col-span-2">
              <ErrorNote error={error} />
            </div>
          )}
          <FormField
            control={c}
            name="record_type"
            render={({ field }) => (
              <Select label="Record type" value={field.value} onChange={(e) => field.onChange(e.target.value)} disabled={Boolean(record)} className="col-span-2">
                {Object.entries(RECORD_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            )}
          />
          <TextField control={c} name="semester" label="Semester" className="max-sm:col-span-2" type="number" min="1" max="12" inputMode="numeric" />
          <TextField control={c} name="recorded_on" label="Date" className="max-sm:col-span-2" type="date" description="Optional" />
          {(scored || type === 'attendance') && (
            <TextField control={c} name="subject" label="Subject" className="col-span-2" description={type === 'attendance' ? 'Leave blank for overall attendance' : undefined} />
          )}
          {(scored || type === 'engagement') && <TextField control={c} name="title" label="Title" className="col-span-2" description="Optional, for example Internal 1" />}
          {(type === 'attendance' || type === 'engagement') && (
            <TextField control={c} name="value" label={type === 'attendance' ? 'Attendance %' : 'Engagement %'} className="max-sm:col-span-2" inputMode="decimal" type="number" min="0" max="100" step="0.1" />
          )}
          {scored && (
            <>
              <TextField control={c} name="value" label="Score" inputMode="decimal" type="number" min="0" step="0.1" />
              <TextField control={c} name="max_value" label="Out of" inputMode="decimal" type="number" min="0" step="0.1" placeholder="100" />
            </>
          )}
          {type === 'assignment' && (
            <FormField
              control={c}
              name="completed"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2 col-span-2">
                  <FormControl>
                    <UICheckbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
                  </FormControl>
                  <FormLabel className="font-normal">Submitted</FormLabel>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          {type === 'semester_result' && (
            <>
              <TextField control={c} name="sgpa" label="SGPA" inputMode="decimal" type="number" min="0" max="10" step="0.01" />
              <TextField control={c} name="cgpa" label="CGPA" inputMode="decimal" type="number" min="0" max="10" step="0.01" />
            </>
          )}
        </form>
      </Form>
    </Modal>
  );
}

function describe(r) {
  if (r.record_type === 'semester_result') return `SGPA ${num(r.sgpa, 2)} · CGPA ${num(r.cgpa, 2)}`;
  if (r.record_type === 'attendance' || r.record_type === 'engagement') return pct(r.value, 1);
  const extra = r.record_type === 'assignment' && r.details?.completed === false ? ' · not submitted' : '';
  return `${num(r.value, 1)} / ${num(r.max_value, 1)}${extra}`;
}

const recordName = (r) => `${RECORD_TYPES[r.record_type]}, semester ${r.semester}${r.subject ? `, ${r.subject}` : ''}`;
const recordTitle = (r) => [r.subject, r.title].filter(Boolean).join(' · ');

function RecordActions({ r, onEdit, onDelete }) {
  const name = recordName(r);
  return (
    <>
      <Button size="icon" variant="ghost" onClick={() => onEdit(r)} aria-label={`Edit ${name}`}>
        <Pencil aria-hidden="true" />
      </Button>
      <HoldConfirm icon doneLabel={<Check aria-hidden="true" />} onHold={() => onDelete(r)} hint="Press and hold to delete this record.">
        <Trash2 aria-hidden="true" />
        <span className="sr-only">Delete {name}</span>
      </HoldConfirm>
    </>
  );
}

// On phones each record is a stacked row, so its value and actions stay on screen.
function RecordsList({ records, onEdit, onDelete, showType }) {
  return (
    <ul className="divide-y divide-border">
      {records.map((r) => {
        const title = recordTitle(r);
        const type = RECORD_TYPES[r.record_type];
        return (
          <li key={r.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium break-words">{title || type}</p>
              <p className="tabular-nums">{describe(r)}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {showType && title ? `${type} · ` : ''}Sem {r.semester} · {date(r.recorded_on || r.created_at)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <RecordActions r={r} onEdit={onEdit} onDelete={onDelete} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function RecordsTable({ records, onEdit, onDelete, showType = true, empty, compact = false }) {
  const isMobile = useIsMobile();
  if (!records.length) return empty || <EmptyState title="No records match" body="Add a record or change the filter." />;
  if (isMobile) return <RecordsList records={records} onEdit={onEdit} onDelete={onDelete} showType={showType} />;
  return (
    <Table className={compact ? undefined : 'min-w-[560px]'}>
      <TableHeader>
        <TableRow>
          {showType && <TableHead>Type</TableHead>}
          <TableHead>Sem</TableHead>
          <TableHead>Subject or title</TableHead>
          <TableHead>Value</TableHead>
          <TableHead>Date</TableHead>
          <TableHead className="text-right">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {records.map((r) => {
          const title = recordTitle(r);
          return (
            <TableRow key={r.id}>
              {showType && <TableCell>{RECORD_TYPES[r.record_type]}</TableCell>}
              <TableCell className="tabular-nums">{r.semester}</TableCell>
              <TableCell className="max-w-40 truncate sm:max-w-56" title={title || undefined}>{title || '–'}</TableCell>
              <TableCell className="tabular-nums">{describe(r)}</TableCell>
              <TableCell className="text-muted-foreground tabular-nums">{date(r.recorded_on || r.created_at)}</TableCell>
              <TableCell className="text-right whitespace-nowrap">
                <RecordActions r={r} onEdit={onEdit} onDelete={onDelete} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

const semTick = (s) => `Sem ${s}`;
const lastOf = (rows, k) => [...rows].reverse().find((t) => t[k] != null);

export default function AcademicPage() {
  const q = useSearch();
  const { navigate, path } = useRouter();
  const toast = useToast();
  const ov = useApi('/academic/overview');
  const recs = useApi('/academic/records');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({ open: false, record: null, type: 'attendance' });

  // ?form=attendance (from next steps and Lyra) opens the entry dialog for that type.
  useEffect(() => {
    if (q.form && RECORD_TYPES[q.form]) {
      setForm({ open: true, record: null, type: q.form });
      navigate(path, { replace: true });
    }
  }, [q.form, navigate, path]);

  const remove = useApiMutation((r) => api.del(`/academic/records/${r.id}`), {
    invalidate: ['/academic', '/dashboard', '/progress'],
    lyra: (r) => RECORD_SECTIONS[r.record_type] || [],
  });
  const deleteRecord = async (r) => {
    try {
      await remove.mutateAsync(r);
      toast('Record deleted.', { tone: 'ok' });
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    }
  };

  const all = useMemo(() => recs.data?.records || [], [recs.data]);
  const byType = (t) => all.filter((r) => r.record_type === t);
  const filtered = filter === 'all' ? all : all.filter((r) => r.record_type === filter);

  if (ov.loading && !ov.data) return <Loading label="Loading academic records" />;
  if (ov.error && !ov.data) return <ErrorNote error={ov.error} onRetry={ov.reload} />;
  const o = ov.data;
  const f = o.features || {};
  const target = o.attendance_target;
  const trend = o.semester_trend || [];

  const add = (type) => setForm({ open: true, record: null, type });
  const edit = (r) => setForm({ open: true, record: r, type: r.record_type });
  const addButton = (type, label = 'Add') => (
    <Button size="sm" variant="secondary" onClick={() => add(type)}>
      {label}
    </Button>
  );
  const missing = (type, what) => <EmptyState title="Data missing" body={`Add ${what} to see this section.`} action={addButton(type, `Add ${what}`)} />;
  const sectionTable = (type) => (
    <div className="overflow-x-auto">
      <RecordsTable compact records={byType(type).slice(0, 6)} showType={false} onEdit={edit} onDelete={deleteRecord} empty={<span />} />
    </div>
  );

  const att = lastOf(trend, 'attendance_pct');
  const sem = lastOf(trend, 'sgpa');

  return (
    <>
      <PageHeader
        title="Academic Health"
        description={o.latest_semester ? `Semester ${o.latest_semester} is your latest semester on record.` : 'Add your records to see attendance, marks and results over time.'}
        actions={
          <>
            <LinkButton to="/academic/import" variant="secondary">
              Import file
            </LinkButton>
            <Button onClick={() => add('attendance')}>Add record</Button>
          </>
        }
      />

      <Card title="Overall status" action={<Badge status={o.risk?.label} />} className="mb-6">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Attendance" value={pct(f.attendance_pct, 1)} hint={`Target ${pct(target)}`} />
          <Stat label="Internal marks" value={pct(f.avg_internal_pct, 1)} />
          <Stat label="Assignments" value={pct(f.assignment_completion_pct)} hint="Submitted" />
          <Stat label="Lab" value={pct(f.lab_avg_pct, 1)} />
          <Stat label="CGPA" value={num(f.cgpa, 2)} />
          <Stat label="Engagement" value={pct(f.engagement, 0)} />
        </div>
        {o.risk && (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <TopFactors items={o.risk.top_features} limit={4} />
            <p className="text-xs text-muted-foreground">Trend: {statusOf(o.risk.trend_label).label}</p>
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          id="attendance"
          title="Attendance"
          action={addButton('attendance')}
          metric={<Stat label="Current attendance" value={pct(f.attendance_pct, 1)} hint={`Target ${pct(target)}`} />}
          lyra={<LyraCard section="attendance" />}
        >
          {att ? (
            <TrendChart
              data={trend}
              xKey="semester"
              labelFormat={semTick}
              series={[{ key: 'attendance_pct', name: 'Attendance' }]}
              domain={[0, 100]}
              unit="%"
              reference={{ value: target, label: 'Target' }}
              ariaLabel="Attendance by semester"
              summary={`Attendance was ${pct(att.attendance_pct, 1)} in semester ${att.semester}, against a ${pct(target)} target.`}
            />
          ) : (
            missing('attendance', 'attendance')
          )}
        </SectionCard>

        <SectionCard
          id="internal-marks"
          title={`Internal marks${o.latest_semester ? `, semester ${o.latest_semester}` : ''}`}
          action={addButton('internal_mark')}
          metric={<Stat label="Average internal mark" value={pct(f.avg_internal_pct, 1)} />}
          lyra={<LyraCard section="internal_marks" />}
        >
          {o.internals_by_subject?.length ? (
            <>
              <HBarChart
                data={o.internals_by_subject}
                labelKey="subject"
                valueKey="pct"
                valueLabel="Average"
                unit="%"
                toneOf={(d) => (d.pct < 50 ? 'risk' : d.pct < 60 ? 'watch' : null)}
                ariaLabel="Internal marks by subject"
                summary={`${o.internals_by_subject.length} subjects. ${o.lowest_subject ? `${o.lowest_subject.subject} is lowest at ${pct(o.lowest_subject.pct)}.` : ''}`}
              />
              {o.lowest_subject && o.internals_by_subject.length > 1 && (
                <p className="text-sm text-muted-foreground">
                  {o.lowest_subject.subject} is your lowest subject this semester at <span className="num">{pct(o.lowest_subject.pct)}</span>.
                </p>
              )}
            </>
          ) : (
            missing('internal_mark', 'internal marks')
          )}
        </SectionCard>

        <SectionCard
          id="assignments"
          title="Assignments"
          action={addButton('assignment')}
          metric={<Stat label="Submitted" value={pct(f.assignment_completion_pct)} />}
          lyra={<LyraCard section="assignments" />}
        >
          {byType('assignment').length ? sectionTable('assignment') : missing('assignment', 'assignments')}
        </SectionCard>

        <SectionCard
          id="lab-performance"
          title="Lab performance"
          action={addButton('lab')}
          metric={<Stat label="Lab average" value={pct(f.lab_avg_pct, 1)} />}
          lyra={<LyraCard section="lab_performance" />}
        >
          {byType('lab').length ? sectionTable('lab') : missing('lab', 'lab results')}
        </SectionCard>

        <SectionCard
          id="semester-results"
          title="Semester results"
          action={addButton('semester_result')}
          metric={
            <div className="flex gap-8">
              <Stat label="SGPA" value={num(f.sgpa, 2)} />
              <Stat label="CGPA" value={num(f.cgpa, 2)} />
            </div>
          }
          lyra={<LyraCard section="semester_results" />}
        >
          {sem ? (
            <TrendChart
              data={trend}
              xKey="semester"
              labelFormat={semTick}
              series={[
                { key: 'sgpa', name: 'SGPA' },
                { key: 'cgpa', name: 'CGPA' },
              ]}
              domain={[0, 10]}
              ariaLabel="SGPA and CGPA by semester"
              summary={`In semester ${sem.semester}, SGPA was ${num(sem.sgpa, 2)} and CGPA ${num(sem.cgpa, 2)}.`}
            />
          ) : (
            missing('semester_result', 'a semester result')
          )}
        </SectionCard>

        <SectionCard
          id="engagement"
          title="Engagement"
          description="Participation in classes, clubs and events. Counts toward your overall status."
          action={addButton('engagement')}
          metric={<Stat label="Engagement" value={pct(f.engagement, 0)} />}
        >
          {byType('engagement').length ? sectionTable('engagement') : missing('engagement', 'engagement')}
        </SectionCard>
      </div>

      <Card title="All records" className="mt-6" id="records">
        <Tabs
          label="Filter records"
          value={filter}
          onChange={setFilter}
          tabs={[{ value: 'all', label: 'All' }, ...Object.entries(RECORD_TYPES).map(([value, label]) => ({ value, label }))]}
        />
        {recs.loading && !recs.data ? (
          <Loading />
        ) : (
          <div className="overflow-x-auto">
            <RecordsTable records={filtered} onEdit={edit} onDelete={deleteRecord} />
          </div>
        )}
      </Card>

      <RecordForm open={form.open} record={form.record} initialType={form.type} defaultSemester={o.latest_semester} onClose={() => setForm((x) => ({ ...x, open: false }))} />
    </>
  );
}
