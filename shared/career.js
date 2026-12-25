// Career Readiness data used by both apps.
import { date, isoDate } from './format';

// Key, label and weight in percent.
export const READINESS_PARTS = [
  ['coverage', 'Required skills covered', 30],
  ['assessments', 'Assessment average', 30],
  ['projects', 'Projects', 15],
  ['certifications', 'Certifications', 10],
  ['internships', 'Internships', 15],
];

// Fields are [key, label, type, hint]; line() gives a list row's two texts.
export const EVIDENCE = {
  projects: {
    label: 'Projects',
    item: 'project',
    blank: { title: '', description: '', url: '', started_on: '', completed_on: '' },
    fields: [
      ['title', 'Title'],
      ['url', 'Link', 'url', 'Optional'],
      ['started_on', 'Started', 'date'],
      ['completed_on', 'Completed', 'date', 'Leave blank if ongoing'],
      ['description', 'What you built', 'textarea'],
    ],
    line: (p) => [p.title, p.completed_on ? `Completed ${date(p.completed_on)}` : 'In progress'],
  },
  certifications: {
    label: 'Certifications',
    item: 'certification',
    blank: { name: '', issuer: '', issued_on: '', expires_on: '', credential_url: '' },
    fields: [
      ['name', 'Name'],
      ['issuer', 'Issuer'],
      ['issued_on', 'Issued', 'date'],
      ['expires_on', 'Expires', 'date', 'Optional'],
      ['credential_url', 'Credential link', 'url', 'Optional'],
    ],
    line: (c) => [c.name, `${c.issuer}${c.issued_on ? ` · ${date(c.issued_on)}` : ''}`],
  },
  internships: {
    label: 'Internships',
    item: 'internship',
    blank: { organisation: '', role_title: '', start_date: '', end_date: '', description: '' },
    fields: [
      ['organisation', 'Organisation'],
      ['role_title', 'Role'],
      ['start_date', 'Start', 'date'],
      ['end_date', 'End', 'date', 'Leave blank if ongoing'],
      ['description', 'What you worked on', 'textarea'],
    ],
    line: (i) => [`${i.role_title}, ${i.organisation}`, `${date(i.start_date)} to ${i.end_date ? date(i.end_date) : 'present'}`],
  },
};

// Form values for a saved item, or blank ones for a new item.
export function evidenceForm(kind, item) {
  const { blank, fields } = EVIDENCE[kind];
  if (!item) return blank;
  const isDate = (k) => fields.find((f) => f[0] === k)?.[2] === 'date';
  return Object.fromEntries(Object.keys(blank).map((k) => [k, isDate(k) ? isoDate(item[k]) : item[k] ?? '']));
}
