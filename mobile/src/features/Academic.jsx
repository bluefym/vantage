import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import { RECORD_TYPES, date, num, pct, statusOf } from '@shared/format';
import { describeRecord, recordName, recordTitle } from '@shared/records';
import { HBarChart, TrendChart } from '@/components/charts';
import { Select } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Screen } from '@/components/layout';
import { LyraCard } from '@/components/LyraCard';
import { Badge } from '@/components/status';
import { TopFactors } from '@/components/TopFactors';
import { Button, Card, EmptyState, ErrorNote, Grid, IconButton, Loading, PageIntro, Rows, Stat, Txt } from '@/components/ui';
import { RECORD_SECTIONS, useApi, useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';
import { RecordForm } from './RecordForm';

const FILTERS = [{ value: 'all', label: 'All' }, ...Object.entries(RECORD_TYPES).map(([value, label]) => ({ value, label }))];
const semTick = (s) => `Sem ${s}`;
const lastOf = (rows, k) => [...rows].reverse().find((t) => t[k] != null);

function RecordRow({ r, showType, onEdit, onDelete }) {
  const title = recordTitle(r);
  const type = RECORD_TYPES[r.record_type];
  const name = recordName(r);
  return (
    <View style={styles.record}>
      <View style={styles.flex}>
        <Txt size="sm" medium>
          {title || type}
        </Txt>
        <Txt size="sm" num>
          {describeRecord(r)}
        </Txt>
        <Txt size="xs" muted num>
          {showType && title ? `${type} · ` : ''}Sem {r.semester} · {date(r.recorded_on || r.created_at)}
        </Txt>
      </View>
      <IconButton icon={Pencil} label={`Edit ${name}`} onPress={() => onEdit(r)} />
      <HoldConfirm icon={Trash2} accessibilityLabel={`Delete ${name}`} onHold={() => onDelete(r)} hint="Press and hold to delete this record." style={styles.delete} />
    </View>
  );
}

// Scrolls to the section a link asked for. Charts and cards above it are still settling when the
// page opens, so it follows the section until the student scrolls.
function useSectionScroll(section, onHandled) {
  const scrollRef = useRef(null);
  const places = useRef({});
  const target = useRef(null);
  const go = useCallback((id) => {
    if (places.current[id] != null) scrollRef.current?.scrollTo({ y: Math.max(0, places.current[id] - 12), animated: false });
  }, []);
  useEffect(() => {
    if (!section) return;
    target.current = section;
    go(section);
    onHandled();
  }, [section, go, onHandled]);
  const placeOf = (id) => (e) => {
    places.current[id] = e.nativeEvent.layout.y;
    if (target.current === id) go(id);
  };
  return { placeOf, scrollProps: { scrollRef, onScrollBeginDrag: () => (target.current = null) } };
}

export function AcademicScreen() {
  const router = useRouter();
  const navigation = useNavigation(); // clears this page's own params, even while it is still opening
  const params = useLocalSearchParams();
  const ov = useApi('/academic/overview');
  const recs = useApi('/academic/records');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({ key: 0, open: false, record: null, type: 'attendance' });
  const openForm = useCallback((type, record = null) => setForm((f) => ({ key: f.key + 1, open: true, record, type })), []);

  // ?form=attendance (from next steps and Lyra) opens the entry form for that type.
  useEffect(() => {
    if (!params.form) return;
    if (RECORD_TYPES[params.form]) openForm(params.form);
    navigation.setParams({ form: undefined });
  }, [params.form, openForm, navigation]);
  const sectionDone = useCallback(() => navigation.setParams({ section: undefined }), [navigation]);
  const { placeOf, scrollProps } = useSectionScroll(params.section, sectionDone);

  const remove = useApiMutation((r) => api.del(`/academic/records/${r.id}`), {
    invalidate: ['/academic', '/dashboard', '/progress'],
    lyra: (r) => RECORD_SECTIONS[r.record_type] || [],
    onSuccess: () => toast('Record deleted.', { tone: 'ok' }),
    onError: (err) => toast(err.message, { tone: 'risk' }),
  });

  const o = ov.data;
  if (!o) return <Screen>{ov.error && !ov.loading ? <ErrorNote error={ov.error} onRetry={ov.reload} /> : <Loading label="Loading academic records" />}</Screen>;

  const all = recs.data?.records || [];
  const byType = (t) => all.filter((r) => r.record_type === t);
  const filtered = filter === 'all' ? all : byType(filter);
  const f = o.features || {};
  const target = o.attendance_target;
  const trend = o.semester_trend || [];
  const att = lastOf(trend, 'attendance_pct');
  const sem = lastOf(trend, 'sgpa');

  const addButton = (type, label = 'Add') => (
    <Button variant="secondary" onPress={() => openForm(type)} accessibilityLabel={label === 'Add' ? `Add ${RECORD_TYPES[type].toLowerCase()}` : label}>
      {label}
    </Button>
  );
  const missing = (type, what) => (
    <EmptyState title="Data missing" action={addButton(type, `Add ${what}`)}>
      {`Add ${what} to see this section.`}
    </EmptyState>
  );
  const list = (items, showType) => <Rows items={items} render={(r) => <RecordRow r={r} showType={showType} onEdit={(x) => openForm(x.record_type, x)} onDelete={(x) => remove.mutate(x)} />} />;
  const section = (type, what) => (!recs.data && !recs.error ? <Loading /> : byType(type).length ? list(byType(type).slice(0, 6), false) : missing(type, what));

  return (
    <>
      <Screen onRefresh={() => Promise.all([ov.reload(), recs.reload()])} {...scrollProps}>
        <PageIntro
          description={o.latest_semester ? `Semester ${o.latest_semester} is your latest semester on record.` : 'Add your records to see attendance, marks and results over time.'}
          actions={
            <>
              <Button onPress={() => openForm('attendance')}>Add record</Button>
              <Button variant="secondary" onPress={() => router.navigate('/academic/import')}>
                Import file
              </Button>
            </>
          }
        />

        <Card title="Overall status" action={<Badge status={o.risk?.label} />}>
          <Grid>
            <Stat label="Attendance" value={pct(f.attendance_pct, 1)} hint={`Target ${pct(target)}`} />
            <Stat label="Internal marks" value={pct(f.avg_internal_pct, 1)} />
            <Stat label="Assignments" value={pct(f.assignment_completion_pct)} hint="Submitted" />
            <Stat label="Lab" value={pct(f.lab_avg_pct, 1)} />
            <Stat label="CGPA" value={num(f.cgpa, 2)} />
            <Stat label="Engagement" value={pct(f.engagement, 0)} />
          </Grid>
          {o.risk && (
            <>
              <TopFactors items={o.risk.top_features} limit={4} />
              <Txt size="xs" muted>
                Trend: {statusOf(o.risk.trend_label).label}
              </Txt>
            </>
          )}
        </Card>

        <View style={styles.section} onLayout={placeOf('attendance')}>
          <Card title="Attendance" action={addButton('attendance')}>
            <Stat label="Current attendance" value={pct(f.attendance_pct, 1)} hint={`Target ${pct(target)}`} />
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
          </Card>
          <LyraCard section="attendance" />
        </View>

        <View style={styles.section} onLayout={placeOf('internal-marks')}>
          <Card title={`Internal marks${o.latest_semester ? `, semester ${o.latest_semester}` : ''}`} action={addButton('internal_mark')}>
            <Stat label="Average internal mark" value={pct(f.avg_internal_pct, 1)} />
            {o.internals_by_subject?.length ? (
              <>
                <HBarChart
                  data={o.internals_by_subject}
                  labelKey="subject"
                  valueKey="pct"
                  unit="%"
                  toneOf={(d) => (d.pct < 50 ? 'risk' : d.pct < 60 ? 'watch' : null)}
                  ariaLabel="Internal marks by subject"
                  summary={`${o.internals_by_subject.length} subjects. ${o.lowest_subject ? `${o.lowest_subject.subject} is lowest at ${pct(o.lowest_subject.pct)}.` : ''}`}
                />
                {o.lowest_subject && o.internals_by_subject.length > 1 && (
                  <Txt size="sm" muted num>
                    {o.lowest_subject.subject} is your lowest subject this semester at {pct(o.lowest_subject.pct)}.
                  </Txt>
                )}
              </>
            ) : (
              missing('internal_mark', 'internal marks')
            )}
          </Card>
          <LyraCard section="internal_marks" />
        </View>

        <View style={styles.section} onLayout={placeOf('assignments')}>
          <Card title="Assignments" action={addButton('assignment')}>
            <Stat label="Submitted" value={pct(f.assignment_completion_pct)} />
            {section('assignment', 'assignments')}
          </Card>
          <LyraCard section="assignments" />
        </View>

        <View style={styles.section} onLayout={placeOf('lab-performance')}>
          <Card title="Lab performance" action={addButton('lab')}>
            <Stat label="Lab average" value={pct(f.lab_avg_pct, 1)} />
            {section('lab', 'lab results')}
          </Card>
          <LyraCard section="lab_performance" />
        </View>

        <View style={styles.section} onLayout={placeOf('semester-results')}>
          <Card title="Semester results" action={addButton('semester_result')}>
            <Grid>
              <Stat label="SGPA" value={num(f.sgpa, 2)} />
              <Stat label="CGPA" value={num(f.cgpa, 2)} />
            </Grid>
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
          </Card>
          <LyraCard section="semester_results" />
        </View>

        <View onLayout={placeOf('engagement')}>
          <Card title="Engagement" subtitle="Participation in classes, clubs and events. Counts toward your overall status." action={addButton('engagement')}>
            <Stat label="Engagement" value={pct(f.engagement, 0)} />
            {section('engagement', 'engagement')}
          </Card>
        </View>

        <View onLayout={placeOf('records')}>
          <Card title="All records">
            <Select label="Filter records" value={filter} onChange={setFilter} options={FILTERS} />
            {recs.data ? (
              filtered.length ? (
                <View key={filter}>{list(filtered, true)}</View>
              ) : (
                <EmptyState title="No records match">Add a record or change the filter.</EmptyState>
              )
            ) : recs.error && !recs.loading ? (
              <ErrorNote error={recs.error} onRetry={recs.reload} />
            ) : (
              <Loading />
            )}
          </Card>
        </View>
      </Screen>
      <RecordForm key={form.key} open={form.open} record={form.record} initialType={form.type} defaultSemester={o.latest_semester} onClose={() => setForm((x) => ({ ...x, open: false }))} />
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  record: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
  delete: { width: 48, paddingHorizontal: 0 },
});
