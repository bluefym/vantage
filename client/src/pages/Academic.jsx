import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { useQuery, useRouter } from '../lib/router';
import { RECORD_TYPES, date, isoDate, num, pct, statusOf } from '../lib/format';
import { recordErrors } from '../lib/rules';
import { Badge, Button, Card, Checkbox, ConfirmModal, Empty, ErrorNote, Input, LinkButton, Loading, Modal, PageHeader, Select, Stat, Tabs, useToast } from '../components/ui';
import { HBarChart, TrendChart } from '../components/charts';
import LyraCard from '../components/LyraCard';
import { TopFactors } from './Dashboard';

const BLANK = { semester: '', subject: '', title: '', value: '', max_value: '', sgpa: '', cgpa: '', completed: true, recorded_on: '' };

function fromRecord(r) {
  return {
    semester: r.semester ?? '',
    subject: r.subject ?? '',
    title: r.title ?? '',
    value: r.value ?? '',
    max_value: r.max_value ?? '',
    sgpa: r.sgpa ?? '',
    cgpa: r.cgpa ?? '',
    completed: r.details?.completed ?? true,
    recorded_on: isoDate(r.recorded_on),
  };
}

function payload(type, f) {
  const body = { record_type: type, semester: f.semester, recorded_on: f.recorded_on || undefined };
  if (type === 'semester_result') return { ...body, sgpa: f.sgpa, cgpa: f.cgpa };
  if (type === 'attendance') return { ...body, subject: f.subject || null, value: f.value };
  if (type === 'engagement') return { ...body, title: f.title || null, value: f.value };
  return { ...body, subject: f.subject, title: f.title || null, value: f.value, max_value: f.max_value === '' ? 100 : f.max_value, ...(type === 'assignment' ? { completed: f.completed } : {}) };
}

export function RecordForm({ open, onClose, onSaved, record, initialType = 'attendance', defaultSemester }) {
  const toast = useToast();
  const [type, setType] = useState(record?.record_type || initialType);
  const [form, setForm] = useState(record ? fromRecord(record) : { ...BLANK, semester: defaultSemester ?? '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType(record?.record_type || initialType);
    setForm(record ? fromRecord(record) : { ...BLANK, semester: defaultSemester ?? '' });
    setErrors({});
    setError(null);
  }, [open, record, initialType, defaultSemester]);

  const on = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const fe = recordErrors(type, form);
    setErrors(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    setError(null);
    try {
      const body = payload(type, form);
      if (record) await api.patch(`/academic/records/${record.id}`, body);
      else await api.post('/academic/records', body);
      toast(record ? 'Record updated.' : 'Record added.', { tone: 'ok' });
      onSaved?.();
      onClose();
    } catch (err) {
      setErrors(err.fields || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const scored = ['internal_mark', 'assignment', 'lab'].includes(type);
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
          <Button onClick={submit} loading={busy}>
            {record ? 'Save changes' : 'Add record'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <ErrorNote error={error} />
        <Select label="Record type" value={type} onChange={(e) => setType(e.target.value)} disabled={Boolean(record)} className="sm:col-span-2">
          {Object.entries(RECORD_TYPES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Input label="Semester" type="number" min="1" max="12" inputMode="numeric" value={form.semester} onChange={on('semester')} error={errors.semester} />
        <Input label="Date" type="date" value={form.recorded_on} onChange={on('recorded_on')} error={errors.recorded_on} hint="Optional" />
        {(scored || type === 'attendance') && (
          <Input label="Subject" value={form.subject} onChange={on('subject')} error={errors.subject} hint={type === 'attendance' ? 'Leave blank for overall attendance' : undefined} className="sm:col-span-2" />
        )}
        {(scored || type === 'engagement') && <Input label="Title" value={form.title} onChange={on('title')} error={errors.title} hint="Optional, for example Internal 1" className="sm:col-span-2" />}
        {(type === 'attendance' || type === 'engagement') && <Input label={type === 'attendance' ? 'Attendance %' : 'Engagement %'} type="number" min="0" max="100" step="0.1" value={form.value} onChange={on('value')} error={errors.value} />}
        {scored && (
          <>
            <Input label="Score" type="number" min="0" step="0.1" value={form.value} onChange={on('value')} error={errors.value} />
            <Input label="Out of" type="number" min="0" step="0.1" value={form.max_value} onChange={on('max_value')} error={errors.max_value} placeholder="100" />
          </>
        )}
        {type === 'assignment' && <Checkbox label="Submitted" checked={form.completed} onChange={on('completed')} />}
        {type === 'semester_result' && (
          <>
            <Input label="SGPA" type="number" min="0" max="10" step="0.01" value={form.sgpa} onChange={on('sgpa')} error={errors.sgpa} />
            <Input label="CGPA" type="number" min="0" max="10" step="0.01" value={form.cgpa} onChange={on('cgpa')} error={errors.cgpa} />
          </>
        )}
      </form>
    </Modal>
  );
}

function describe(r) {
  if (r.record_type === 'semester_result') return `SGPA ${num(r.sgpa, 2)} · CGPA ${num(r.cgpa, 2)}`;
  if (r.record_type === 'attendance' || r.record_type === 'engagement') return pct(r.value, 1);
  const extra = r.record_type === 'assignment' && r.details?.completed === false ? ' · not submitted' : '';
  return `${num(r.value, 1)} / ${num(r.max_value, 1)}${extra}`;
}

function RecordsTable({ records, onEdit, onDelete }) {
  if (!records.length) return <Empty title="No records match">Add a record or change the filter.</Empty>;
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-muted">
            <th className="px-5 py-2 font-normal">Type</th>
            <th className="py-2 font-normal">Sem</th>
            <th className="py-2 font-normal">Subject or title</th>
            <th className="py-2 font-normal">Value</th>
            <th className="py-2 font-normal">Date</th>
            <th className="px-5 py-2 text-right font-normal">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id} className="border-b border-line last:border-0">
              <td className="px-5 py-2.5">{RECORD_TYPES[r.record_type]}</td>
              <td className="num py-2.5">{r.semester}</td>
              <td className="py-2.5">{[r.subject, r.title].filter(Boolean).join(' · ') || '–'}</td>
              <td className="num py-2.5">{describe(r)}</td>
              <td className="num py-2.5 text-muted">{date(r.recorded_on || r.created_at)}</td>
              <td className="px-5 py-2.5 text-right">
                <Button size="sm" variant="ghost" onClick={() => onEdit(r)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onDelete(r)}>
                  Delete
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Academic() {
  const q = useQuery();
  const { navigate, path } = useRouter();
  const toast = useToast();
  const ov = useApi('/academic/overview');
  const recs = useApi('/academic/records');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({ open: false, record: null, type: 'attendance' });
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [cardVersion, setCardVersion] = useState(0);

  useEffect(() => {
    if (q.form && RECORD_TYPES[q.form]) {
      setForm({ open: true, record: null, type: q.form });
      navigate(path, { replace: true });
    }
  }, [q.form, navigate, path]);

  const reloadAll = () => {
    ov.reload();
    recs.reload();
    setCardVersion((v) => v + 1);
  };

  const records = useMemo(() => {
    const all = recs.data?.records || [];
    return filter === 'all' ? all : all.filter((r) => r.record_type === filter);
  }, [recs.data, filter]);

  if (ov.loading && !ov.data) return <Loading label="Loading academic records" />;
  if (ov.error && !ov.data) return <ErrorNote error={ov.error} onRetry={ov.reload} />;
  const o = ov.data;
  const f = o.features || {};
  const target = o.attendance_target;
  const trend = o.semester_trend || [];

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.del(`/academic/records/${del.id}`);
      toast('Record deleted.', { tone: 'ok' });
      setDel(null);
      reloadAll();
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Academic"
        description={o.latest_semester ? `Semester ${o.latest_semester} is your latest semester on record.` : 'Add your records to see attendance, marks and results over time.'}
        actions={
          <>
            <LinkButton to="/academic/import" variant="secondary">
              Import file
            </LinkButton>
            <Button onClick={() => setForm({ open: true, record: null, type: 'attendance' })}>Add record</Button>
          </>
        }
      />

      <Card title="Status" action={<Badge status={o.risk?.label} />} className="mb-4">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Attendance" value={pct(f.attendance_pct, 1)} hint={`Target ${pct(target)}`} />
          <Stat label="Internal marks" value={pct(f.avg_internal_pct, 1)} />
          <Stat label="Assignments" value={pct(f.assignment_completion_pct)} hint="Submitted" />
          <Stat label="Lab" value={pct(f.lab_avg_pct, 1)} />
          <Stat label="SGPA" value={num(f.sgpa, 2)} />
          <Stat label="CGPA" value={num(f.cgpa, 2)} />
        </div>
        {o.risk && (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <TopFactors items={o.risk.top_features} limit={4} />
            <p className="text-xs text-muted">Trend: {statusOf(o.risk.trend_label).label}</p>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card id="attendance" title="Attendance by semester" subtitle={`Dashed line marks your ${pct(target)} target`}>
            {trend.some((t) => t.attendance_pct != null) ? (
              <TrendChart data={trend} xKey="semester" labelFormat={(s) => `Sem ${s}`} series={[{ key: 'attendance_pct', name: 'Attendance' }]} domain={[0, 100]} unit="%" reference={{ value: target, label: 'Target' }} ariaLabel="Attendance by semester" />
            ) : (
              <Empty title="No attendance yet">Add attendance to track it against your target.</Empty>
            )}
          </Card>
          <Card id="semester-results" title="SGPA and CGPA">
            {trend.some((t) => t.sgpa != null) ? (
              <TrendChart data={trend} xKey="semester" labelFormat={(s) => `Sem ${s}`} series={[{ key: 'sgpa', name: 'SGPA' }, { key: 'cgpa', name: 'CGPA' }]} domain={[0, 10]} ariaLabel="SGPA and CGPA by semester" />
            ) : (
              <Empty title="No semester results yet">Add a semester result to see your SGPA and CGPA trend.</Empty>
            )}
          </Card>
          <Card id="internal-marks" title={`Internal marks${o.latest_semester ? `, semester ${o.latest_semester}` : ''}`} subtitle="Average per subject, as a percentage">
            {o.internals_by_subject?.length ? (
              <HBarChart data={o.internals_by_subject} labelKey="subject" valueKey="pct" unit="%" toneOf={(d) => (d.pct < 50 ? 'risk' : d.pct < 60 ? 'watch' : null)} ariaLabel="Internal marks by subject" />
            ) : (
              <Empty title="No internal marks yet">Add internal marks to compare subjects.</Empty>
            )}
            {o.lowest_subject && o.internals_by_subject.length > 1 && (
              <p className="mt-3 text-sm text-muted">
                {o.lowest_subject.subject} is your lowest subject this semester at <span className="num">{pct(o.lowest_subject.pct)}</span>.
              </p>
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-4">
          <LyraCard section="attendance" version={cardVersion} compact />
          <LyraCard section="internal_marks" version={cardVersion} compact />
          <LyraCard section="assignments" version={cardVersion} compact />
          <LyraCard section="lab_performance" version={cardVersion} compact />
          <LyraCard section="semester_results" version={cardVersion} compact />
        </div>
      </div>

      <Card title="Records" className="mt-4" id="records">
        <Tabs
          value={filter}
          onChange={setFilter}
          tabs={[{ value: 'all', label: 'All' }, ...Object.entries(RECORD_TYPES).map(([value, label]) => ({ value, label }))]}
        />
        {recs.loading && !recs.data ? <Loading /> : <RecordsTable records={records} onEdit={(r) => setForm({ open: true, record: r, type: r.record_type })} onDelete={setDel} />}
      </Card>

      <RecordForm open={form.open} record={form.record} initialType={form.type} defaultSemester={o.latest_semester} onClose={() => setForm((x) => ({ ...x, open: false }))} onSaved={reloadAll} />
      <ConfirmModal open={Boolean(del)} title="Delete this record?" confirmLabel="Delete" busy={deleting} onClose={() => setDel(null)} onConfirm={confirmDelete}>
        {del && `${RECORD_TYPES[del.record_type]}, semester ${del.semester}${del.subject ? `, ${del.subject}` : ''}. Your status and suggestions will update.`}
      </ConfirmModal>
    </>
  );
}
