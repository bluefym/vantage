import * as SecureStore from 'expo-secure-store';
import NativeFormData from 'react-native/Libraries/Network/FormData';
import { convertFormDataAsync } from 'expo/src/winter/fetch/convertFormData';
import { getDocumentAsync } from 'expo-document-picker';
import { shareAsync } from 'expo-sharing';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { hrefOf } from '@/lib/navigation';
import { setServer } from '@/lib/server';
import { queryClient } from '@/lib/queries';
import { endSession, startSession } from '@/lib/session';
import { dismissToast } from '@/lib/toast';

// Jest runs on Node's FormData; the app uses React Native's, patched by Expo.
global.FormData = NativeFormData;
jest.requireActual('expo/src/winter/FormData').installFormDataPatch(NativeFormData);

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-file-system', () => {
  const written = {};
  const deleted = [];
  class File {
    constructor(...parts) {
      this.uri = parts.map((p) => p.uri || p).join('/');
    }
    bytes = async () => new Uint8Array([97, 98, 99]);
    create = () => {};
    write = async (text) => void (written[this.uri] = text);
    delete = () => void deleted.push(this.uri);
  }
  return { File, Directory: File, Paths: { cache: 'cache' }, __written: written, __deleted: deleted };
});

const reply = (status, body) => ({ ok: status < 400, status, headers: { get: () => (typeof body === 'string' ? 'text/csv' : 'application/json') }, json: async () => body, text: async () => body });
const OVERVIEW = {
  latest_semester: 5,
  attendance_target: 75,
  features: { attendance_pct: 71.5, avg_internal_pct: 62, assignment_completion_pct: 67, lab_avg_pct: null, sgpa: 7.6, cgpa: 7.9, engagement: 70 },
  semester_trend: [{ semester: 4, attendance_pct: 78, sgpa: 7.6, cgpa: 7.9 }, { semester: 5, attendance_pct: 71.5, sgpa: null, cgpa: null }],
  internals_by_subject: [{ subject: 'Networks', pct: 52 }, { subject: 'Databases', pct: 84 }],
  lowest_subject: { subject: 'Networks', pct: 52 },
  risk: { label: 'watch', trend_label: 'declining', top_features: [{ feature: 'attendance_pct', value: 71.5 }] },
};
const DASHBOARD = () => ({
  academic: { status: 'watch', trend: 'declining', attendance_pct: 71.5, attendance_target: 75, cgpa: 7.9, missing: ['lab_performance'], top_features: [], updated_at: new Date().toISOString() },
  career: { role: { id: 3, name: 'Data Scientist' }, readiness_score: 64, status: 'watch' },
  alerts: [{ id: 1, type: 'divergence', status_tone: 'divergence', title: 'Moving apart', message: 'Keep both moving.' }],
  actions: actions.filter((a) => a.status === 'open'),
  weekly: { week_start: '2026-12-21', records_added: 2, actions_done: 1, assessments_completed: [{ skill: 'SQL', score: 71 }], academic_composite: { change: -1.8 }, readiness: { change: 3 } },
});
const JOB = { id: 77, original_name: 'marks sem5.csv', status: 'uploaded', row_count: 2, headers: ['Sem', 'Marks'], sample_rows: [['5', '19'], ['13', '22']], suggested_mapping: { columns: { semester: 'Sem' } } };

let records;
let actions;
let calls;
let mapping;

beforeEach(async () => {
  records = [
    { id: 1, record_type: 'assignment', semester: 5, subject: 'Databases', title: 'ER design', value: 9, max_value: 10, details: { completed: true }, recorded_on: '2026-12-01T00:00:00.000Z' },
    { id: 2, record_type: 'attendance', semester: 5, value: 71.5, max_value: 100, recorded_on: '2026-12-02T00:00:00.000Z' },
  ];
  actions = [{ id: 9, title: 'Lift Networks marks', detail: 'At 52%.', link_path: '/academic#internal-marks', status: 'open' }];
  calls = [];
  mapping = null;
  SecureStore.__store.clear();
  setServer('10.0.0.5');
  global.fetch = jest.fn(async (url, init) => {
    const path = url.split('/api')[1];
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    if (init.method !== 'GET') calls.push([init.method, path, body]);
    if (path === '/auth/refresh' || path === '/auth/signin') return reply(200, { access_token: 'a', refresh_token: 'r2' });
    if (path === '/me') return reply(200, { user: { name: 'Asha Rao', username: 'asha' }, student: { needs_career: false, theme: 'light', lyra_cards_expanded: true } });
    if (path === '/dashboard') return reply(200, DASHBOARD());
    if (path === '/academic/overview') return reply(200, OVERVIEW);
    if (path === '/academic/records' && init.method === 'GET') return reply(200, { records });
    if (path === '/academic/records') {
      if (body.value === '99') return reply(400, { error: 'Check the form.', fields: { value: 'The server refused this value.' } });
      records = [...records, { id: 3, max_value: 100, ...body }];
      return reply(201, {});
    }
    if (path.startsWith('/academic/records/')) {
      const id = Number(path.split('/').pop());
      records = init.method === 'DELETE' ? records.filter((r) => r.id !== id) : records.map((r) => (r.id === id ? { ...r, ...body } : r));
      return reply(200, {});
    }
    if (path.startsWith('/lyra/suggestion')) return reply(200, { suggestion: { text: `Card for ${path.split('=')[1]}`, status: 'fresh', generated_offline: true, next_step: { label: 'Log attendance', path: '/academic?form=attendance' } } });
    if (path.startsWith('/actions/')) {
      actions[0].status = path.endsWith('/done') ? 'done' : 'open';
      return reply(200, {});
    }
    if (path === '/imports/template.csv') return reply(200, 'record_type,semester');
    if (path === '/imports') return init.method === 'GET' ? reply(200, { imports: [] }) : reply(201, { import: JOB });
    if (path === '/imports/77/mapping') return mapping(body);
    if (path === '/imports/77/confirm') return reply(200, { inserted: 2, skipped: 0 });
    return reply(204);
  });
  await startSession('/auth/signin', {});
});
afterEach(async () => {
  await act(async () => {
    dismissToast();
    await endSession({ revoke: false });
    queryClient.clear();
  });
});

const open = (initialUrl) => renderRouter('./src/app', { initialUrl });
const press = async (role, name) => fireEvent.press(await screen.findByRole(role, { name }));

test('links from the API become app routes', () => {
  expect(hrefOf('/academic#internal-marks')).toBe('/academic?section=internal-marks');
  expect(hrefOf('/academic?form=lab')).toBe('/academic?form=lab');
});

test('dashboard: figures, finishing and undoing a step, and opening its page', async () => {
  await open('/dashboard');
  await screen.findByText('Hello, Asha');
  expect(screen.getByText('Moving apart')).toBeTruthy();
  expect(screen.getByText('Adding lab results will make this status more accurate.')).toBeTruthy();
  expect(screen.getByText('+3.0 points this week')).toBeTruthy();
  await screen.findByText('Card for career_readiness');
  expect(screen.getByText('Generated offline')).toBeTruthy();

  await press('button', 'Mark "Lift Networks marks" as done');
  await screen.findByText('You are up to date');
  await press('button', 'Undo');
  await fireEvent.press(await screen.findByText('Lift Networks marks'));
  await waitFor(() => expect(screen).toHavePathname('/academic'));
  await waitFor(() => expect(screen.getSearchParams().section).toBeUndefined());

  // The same link works every time, also when Grades and attendance is already open behind it.
  for (let i = 0; i < 2; i += 1) {
    await fireEvent.press(screen.getAllByText('Dashboard').at(-1));
    await waitFor(() => expect(screen).toHavePathname('/dashboard'));
    await press('button', 'Add record');
    await screen.findByText('Add academic record');
    await press('button', 'Cancel');
    await waitFor(() => expect(screen.queryByText('Add academic record')).toBeNull());
  }
});

test('academic: add, correct, edit and delete a record', async () => {
  await open('/academic?form=attendance');
  await screen.findByText('Add academic record');
  expect(screen.getByLabelText('Semester').props.value).toBe('5');

  // The phone catches this before the server does.
  const save = () => fireEvent.press(screen.getAllByRole('button', { name: 'Add record' }).at(-1));
  await save();
  await screen.findByText('Enter a value between 0 and 100.');
  expect(calls.some(([, p]) => p === '/academic/records')).toBe(false);

  await fireEvent.changeText(screen.getByLabelText('Attendance %'), '99');
  await save();
  await screen.findByText('The server refused this value.');
  await fireEvent.changeText(screen.getByLabelText('Attendance %'), '82');
  await save();
  await screen.findByText('Record added.');
  expect(calls.at(-1)).toEqual(['POST', '/academic/records', { record_type: 'attendance', semester: '5', subject: null, value: '82' }]);
  await waitFor(() => expect(screen.getByText('82.0%')).toBeTruthy());

  await fireEvent.press(screen.getAllByRole('button', { name: 'Edit Assignment, semester 5, Databases' })[0]);
  await screen.findByText('Edit record');
  expect(screen.getByLabelText('Score').props.value).toBe('9');
  await fireEvent.changeText(screen.getByLabelText('Score'), '7');
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Submitted' }));
  await press('button', 'Save changes');
  await screen.findByText('Record updated.');
  expect(calls.at(-1)).toEqual(['PATCH', '/academic/records/1', expect.objectContaining({ value: '7', max_value: '10', completed: false, recorded_on: '2026-12-01' })]);

  const del = screen.getAllByRole('button', { name: 'Delete Assignment, semester 5, Databases' })[0];
  await fireEvent(del, 'accessibilityAction', { nativeEvent: { actionName: 'confirm' } });
  await screen.findByText('Record deleted.');
  await waitFor(() => expect(screen.queryByText('Databases · ER design')).toBeNull());
});

test("a Lyra link opens the form again from the same page", async () => {
  await open('/academic');
  await screen.findByText('Card for attendance');
  for (let i = 0; i < 2; i += 1) {
    await fireEvent.press(screen.getAllByRole('link', { name: 'Log attendance' })[0]);
    await screen.findByText('Add academic record');
    await press('button', 'Cancel');
    await waitFor(() => expect(screen.queryByText('Add academic record')).toBeNull());
  }
});

test('import: choose, fix the mapping, review and save', async () => {
  const errors = [{ row: 3, field: 'semester', message: 'Semester must be from 1 to 12.', value: '13' }];
  const preview = [{ row: 2, record: { record_type: 'lab', semester: 5, subject: 'OS Lab', value: 19, max_value: 25 } }];
  getDocumentAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'cache/x1.csv', name: 'marks sem5.csv', size: 40 }] });
  await open('/academic/import');
  await press('button', 'Choose a file');
  await screen.findByText('Match columns · marks sem5.csv');
  expect(screen.getByText('5, 13')).toBeTruthy();
  const form = calls.find(([, p]) => p === '/imports')[2];
  // Encoded by Expo's own code, as on a phone.
  const { body, boundary } = await convertFormDataAsync(form);
  expect(Buffer.from(body).toString()).toBe(`--${boundary}\r\ncontent-disposition: form-data; name="file"; filename="marks%20sem5.csv"\r\ncontent-type: text/csv\r\n\r\nabc\r\n--${boundary}--\r\n`);
  expect(require('expo-file-system').__deleted).toContain('cache/x1.csv');

  mapping = () => reply(400, { error: 'Fix the column matching before validating.', mapping_errors: { record_type: 'Choose a type.' } });
  await press('button', 'Check rows');
  await screen.findByText('Choose a type.');

  mapping = (body) => {
    expect(body).toEqual({ columns: { semester: 'Sem', value: 'Marks' }, default_record_type: 'lab' });
    return reply(200, { import: { status: 'validated', valid_count: 1, error_count: 1, errors, preview } });
  };
  await press('combobox', 'Value or score');
  await press('radio', 'Marks');
  await press('combobox', 'Default record type');
  await press('radio', 'Lab');
  await press('button', 'Check rows');
  await screen.findByText('Row 3 · Semester');
  expect(screen.getByRole('button', { name: 'Save 1 records' })).toBeDisabled();

  mapping = () => reply(200, { import: { status: 'validated', valid_count: 2, error_count: 0, errors: [], preview } });
  await press('button', 'Change column matching');
  await press('button', 'Check rows');
  await press('button', 'Save 2 records');
  await screen.findByText('Every row was saved.');
});

test('import refuses other files, and the template goes to the share sheet', async () => {
  getDocumentAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'cache/x2.pdf', name: 'marks.pdf', size: 40 }] });
  await open('/academic/import');
  await press('button', 'Choose a file');
  await screen.findByText('Upload a .csv or .xlsx file.');
  expect(calls.some(([, p]) => p === '/imports')).toBe(false);
  await press('button', 'Get template');
  await waitFor(() => expect(shareAsync).toHaveBeenCalledWith('cache/exports/vantage-academic-template.csv', expect.objectContaining({ mimeType: 'text/csv' })));
  expect(require('expo-file-system').__written['cache/exports/vantage-academic-template.csv']).toBe('record_type,semester');
});
