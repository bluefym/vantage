// Academic record and import helpers used by both apps.
import { RECORD_TYPES, isoDate, num, pct } from './format';

export const BLANK_RECORD = { semester: '', subject: '', title: '', value: '', max_value: '', sgpa: '', cgpa: '', completed: true, recorded_on: '' };

export const newRecord = (type, semester) => ({ ...BLANK_RECORD, record_type: type, semester: semester ? String(semester) : '' });

// API record to form values, and back.
export function fromRecord(r) {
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

export function recordPayload(f) {
  const type = f.record_type;
  const body = { record_type: type, semester: f.semester, recorded_on: f.recorded_on || undefined };
  if (type === 'semester_result') return { ...body, sgpa: f.sgpa, cgpa: f.cgpa };
  if (type === 'attendance') return { ...body, subject: f.subject || null, value: f.value };
  if (type === 'engagement') return { ...body, title: f.title || null, value: f.value };
  return { ...body, subject: f.subject, title: f.title || null, value: f.value, max_value: f.max_value === '' ? 100 : f.max_value, ...(type === 'assignment' ? { completed: f.completed } : {}) };
}

export function describeRecord(r) {
  if (r.record_type === 'semester_result') return `SGPA ${num(r.sgpa, 2)} · CGPA ${num(r.cgpa, 2)}`;
  if (r.record_type === 'attendance' || r.record_type === 'engagement') return pct(r.value, 1);
  const extra = r.record_type === 'assignment' && r.details?.completed === false ? ' · not submitted' : '';
  return `${num(r.value, 1)} / ${num(r.max_value, 1)}${extra}`;
}

export const recordName = (r) => `${RECORD_TYPES[r.record_type]}, semester ${r.semester}${r.subject ? `, ${r.subject}` : ''}`;
export const recordTitle = (r) => [r.subject, r.title].filter(Boolean).join(' · ');

export const IMPORT_FIELDS = {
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

// The value of one row in the import preview.
export function previewValue(r) {
  if (r.record_type === 'semester_result') return `${num(r.sgpa, 2)} / ${num(r.cgpa, 2)}`;
  return r.max_value ? `${num(r.value, 1)} / ${num(r.max_value, 1)}` : num(r.value, 1);
}
