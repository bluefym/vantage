import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FileSpreadsheet, Share2 } from 'lucide-react-native';
import { RECORD_TYPES, date, humanise, num } from '@shared/format';
import { IMPORT_FIELDS, previewValue, recordTitle } from '@shared/records';
import { Select } from '@/components/form';
import { Screen } from '@/components/layout';
import { AlertBox, Button, Card, EmptyState, ErrorNote, Loading, PageIntro, Rows, Txt } from '@/components/ui';
import { pickSpreadsheet, shareDownload } from '@/lib/files';
import { ACADEMIC_SECTIONS, useApi, useDataChanged } from '@/lib/queries';
import { api } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { toast } from '@/lib/toast';

const STEPS = ['Upload', 'Map columns', 'Review and save'];
const TYPES = [{ value: '', label: 'None' }, ...Object.entries(RECORD_TYPES).map(([value, label]) => ({ value, label }))];

function Steps({ step }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`Step ${step + 1} of 3: ${STEPS[step]}`} style={styles.steps}>
      {STEPS.map((name, i) => (
        <View key={name} style={[styles.step, { borderColor: i === step ? colors.foreground : colors.border }]}>
          <Txt size="sm" medium={i === step} muted={i !== step} num>
            {i + 1} {name}
          </Txt>
        </View>
      ))}
    </View>
  );
}

// Each column with its first few values, in place of the web's wide sample table.
function Columns({ job }) {
  return (
    <View>
      <Txt size="sm" medium>
        First rows of your file
      </Txt>
      <Rows
        items={job.headers}
        keyOf={(h) => h}
        render={(h, i) => (
          <View>
            <Txt size="sm">{h}</Txt>
            <Txt size="xs" muted num numberOfLines={2}>
              {(job.sample_rows || [])
                .slice(0, 3)
                .map((row) => (row[i] == null || row[i] === '' ? '–' : String(row[i])))
                .join(', ')}
            </Txt>
          </View>
        )}
      />
    </View>
  );
}

export function ImportScreen() {
  const router = useRouter();
  const scroll = useRef(null);
  const changed = useDataChanged();
  const history = useApi('/imports');
  const [job, setJob] = useState(null);
  const [columns, setColumns] = useState({});
  const [defaultType, setDefaultType] = useState('');
  const [mappingErrors, setMappingErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState(null);

  const step = !job ? 0 : job.status === 'validated' || job.status === 'failed' ? 2 : 1;
  const columnOptions = [{ value: '', label: 'Not in file' }, ...(job?.headers || []).map((h) => ({ value: h, label: h }))];

  // Runs one request at a time. Results and errors appear at the top of the page.
  const run = async (name, fn) => {
    setBusy(name);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
      scroll.current?.scrollTo({ y: 0, animated: false });
    }
  };

  const upload = () =>
    run('upload', async () => {
      const form = await pickSpreadsheet();
      if (!form) return;
      setDone(null);
      const r = await api.upload('/imports', form);
      setJob(r.import);
      setColumns(r.import.suggested_mapping?.columns || {});
      setDefaultType('');
      setMappingErrors({});
    });

  const validate = () =>
    run('map', async () => {
      setMappingErrors({});
      try {
        const r = await api.post(`/imports/${job.id}/mapping`, { columns, default_record_type: defaultType || null });
        setJob((j) => ({ ...j, ...r.import }));
      } catch (err) {
        setMappingErrors(err.body?.mapping_errors || err.fields || {});
        throw err;
      }
    });

  const confirm = () =>
    run('confirm', async () => {
      const r = await api.post(`/imports/${job.id}/confirm`);
      setDone(r);
      toast(`${r.inserted} records saved.`, { tone: 'ok' });
      setJob(null);
      changed(['/imports', '/academic', '/dashboard', '/progress'], ACADEMIC_SECTIONS);
    });

  const startOver = () =>
    run('cancel', async () => {
      await api.post(`/imports/${job.id}/cancel`).catch(() => {});
      setJob(null);
      history.reload();
    });

  const template = () => run('template', () => shareDownload('/imports/template.csv', 'vantage-academic-template.csv'));

  const startOverButton = (
    <Button variant="ghost" onPress={startOver} disabled={Boolean(busy)}>
      Start over
    </Button>
  );

  return (
    <Screen scrollRef={scroll}>
      <PageIntro
        description="Upload a CSV or Excel file, match its columns to Vantage fields, check the rows, then save. Rows with problems are listed so you can fix them before saving."
        actions={
          <Button variant="secondary" icon={Share2} onPress={template} loading={busy === 'template'}>
            Get template
          </Button>
        }
      />
      <Steps step={step} />
      {done && (
        <AlertBox
          tone="ok"
          title={`${done.inserted} records saved`}
          action={
            <Button variant="secondary" onPress={() => router.dismissTo('/academic')}>
              View academic
            </Button>
          }
        >
          {done.skipped ? `${done.skipped} rows were skipped because of errors.` : 'Every row was saved.'}
        </AlertBox>
      )}
      <ErrorNote error={error} />

      {step === 0 && (
        <Card title="Choose a file" subtitle="CSV or Excel (.xlsx), up to 2 MB. The first row should hold column names.">
          <Button icon={FileSpreadsheet} onPress={upload} loading={busy === 'upload'}>
            {busy === 'upload' ? 'Reading file…' : 'Choose a file'}
          </Button>
          <Txt size="xs" muted>
            Columns like semester, subject, marks, out of, SGPA and date are recognised automatically.
          </Txt>
        </Card>
      )}

      {step === 1 && (
        <Card
          title={`Map columns · ${job.original_name}`}
          subtitle={`${num(job.row_count)} rows found. Semester and record type are required; pick a default type if the file has no type column.`}
          action={startOverButton}
        >
          <Columns job={job} />
          {Object.entries(IMPORT_FIELDS).map(([field, label]) => (
            <Select key={field} label={label} value={columns[field] || ''} error={mappingErrors[field]} onChange={(v) => setColumns((c) => ({ ...c, [field]: v || null }))} options={columnOptions} />
          ))}
          <Select label="Default record type" value={defaultType} onChange={setDefaultType} hint="Used for rows without a type" error={mappingErrors.default_record_type} options={TYPES} />
          <Button onPress={validate} loading={busy === 'map'}>
            Check rows
          </Button>
        </Card>
      )}

      {step === 2 && (
        <Card title={`Review · ${job.original_name}`} subtitle={`${num(job.valid_count)} rows ready · ${num(job.error_count)} rows with problems`} action={startOverButton}>
          {job.errors?.length > 0 && (
            <>
              <AlertBox tone="watch" title={`${num(job.error_count)} rows need fixing before you can save`}>
                Correct these rows in your file and upload it again, or adjust the column mapping.
              </AlertBox>
              <Rows
                items={job.errors}
                keyOf={(e, i) => i}
                render={(e) => (
                  <View>
                    <Txt size="sm" medium num>
                      Row {e.row} · {IMPORT_FIELDS[e.field] || humanise(e.field)}
                    </Txt>
                    <Txt size="sm">{e.message}</Txt>
                    <Txt size="xs" muted numberOfLines={2}>
                      Value in file: {e.value != null && e.value !== '' ? String(e.value) : '–'}
                    </Txt>
                  </View>
                )}
              />
            </>
          )}
          {job.preview?.length > 0 && (
            <View>
              <Txt size="sm" medium>
                Rows ready to save
              </Txt>
              <Rows
                items={job.preview}
                keyOf={(p) => p.row}
                render={({ row, record }) => (
                  <View style={styles.between}>
                    <View style={styles.flex}>
                      <Txt size="sm" medium>
                        {recordTitle(record) || RECORD_TYPES[record.record_type]}
                      </Txt>
                      <Txt size="xs" muted num>
                        Row {row} · {RECORD_TYPES[record.record_type]} · Sem {record.semester}
                      </Txt>
                    </View>
                    <Txt size="sm" num>
                      {previewValue(record)}
                    </Txt>
                  </View>
                )}
              />
              {job.valid_count > job.preview.length && (
                <Txt size="xs" muted num>
                  Showing the first {job.preview.length} of {num(job.valid_count)} rows.
                </Txt>
              )}
            </View>
          )}
          <Button onPress={confirm} loading={busy === 'confirm'} disabled={!job.valid_count || job.error_count > 0}>
            {`Save ${num(job.valid_count)} records`}
          </Button>
          <Button variant="secondary" disabled={Boolean(busy)} onPress={() => setJob((j) => ({ ...j, status: 'mapped' }))}>
            Adjust mapping
          </Button>
        </Card>
      )}

      <Card title="Recent imports">
        {history.data?.imports?.length ? (
          <Rows
            items={history.data.imports}
            render={(j) => (
              <View>
                <Txt size="sm">{j.original_name}</Txt>
                <Txt size="xs" muted num>
                  {humanise(j.status)} · {num(j.valid_count)} of {num(j.row_count)} rows · {date(j.confirmed_at || j.created_at)}
                </Txt>
              </View>
            )}
          />
        ) : history.data ? (
          <EmptyState title="No imports yet">Files you import appear here.</EmptyState>
        ) : history.error && !history.loading ? (
          <ErrorNote error={history.error} onRetry={history.reload} />
        ) : (
          <Loading />
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  step: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
});
