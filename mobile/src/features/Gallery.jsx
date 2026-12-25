import { useState } from 'react';
import { View } from 'react-native';
import { Pencil, Trash2 } from 'lucide-react-native';
import { date } from '@shared/format';
import { useSaveState } from '@shared/useSaveState';
import { GapChart, HBarChart, TrendChart } from '@/components/charts';
import { Checkbox, DateInput, Input, RadioGroup, Select, Switch, Tabs } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Screen } from '@/components/layout';
import { Sheet } from '@/components/Sheet';
import { Badge, MetricCard, PricingBadge, ProjectStatusBadge } from '@/components/status';
import { AlertBox, Button, Card, EmptyState, ExternalLink, Grid, IconButton, Meter, Rows, SaveStatus, Skeleton, Stat, TextLink } from '@/components/ui';
import { toast } from '@/lib/toast';

// Every kit piece on one page, for checking on a phone. Development builds only.
const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 };
const TREND = [1, 2, 3, 4, 5].map((semester, i) => ({ semester, attendance: [82, 78, 71, null, 76][i], sgpa: [7.8, 7.4, 7.1, 7.6, 8][i], cgpa: [7.8, 7.6, 7.4, 7.5, 7.6][i] }));

export function Gallery() {
  const [tab, setTab] = useState('controls');
  const [sheet, setSheet] = useState(false);
  const [v, setV] = useState({ level: 'beginner', on: true, box: false, pick: 'short', day: '2026-12-01' });
  const set = (k) => (value) => setV((o) => ({ ...o, [k]: value }));
  const save = useSaveState();
  return (
    <Screen>
      <Tabs label="Gallery" value={tab} onChange={setTab} tabs={[{ value: 'controls', label: 'Controls' }, { value: 'status', label: 'Status' }, { value: 'charts', label: 'Charts' }]} />
      {tab === 'controls' && (
        <>
          <Card title="Buttons" subtitle="Tap the hold buttons once to see the hint.">
            <View style={row}>
              <Button onPress={() => toast('Saved', { tone: 'ok' })}>Primary</Button>
              <Button variant="secondary" onPress={() => setSheet(true)}>
                Open sheet
              </Button>
              <Button variant="ghost" onPress={() => toast('Record deleted', { action: { label: 'Undo', onClick: () => toast('Restored') } })}>
                Ghost
              </Button>
              <Button loading>Loading</Button>
              <HoldConfirm doneLabel="Deleted" onHold={() => {}}>
                Hold to delete
              </HoldConfirm>
              <HoldConfirm tone="neutral" doneLabel="Saved" onHold={() => {}}>
                Leave
              </HoldConfirm>
              <IconButton icon={Pencil} label="Edit" onPress={() => toast('Edit')} />
              <HoldConfirm icon={Trash2} accessibilityLabel="Delete" onHold={() => {}} />
              <TextLink onPress={() => toast('Link')}>Text link</TextLink>
              <ExternalLink url="https://expo.dev" about="Expo">
                External link
              </ExternalLink>
            </View>
          </Card>
          <Card title="Sliding tabs">
            <Tabs scroll label="Sliding tabs" value={v.pick} onChange={set('pick')} tabs={[{ value: 'short', label: 'Suggestions' }, { value: 'detailed', label: 'Weekly summaries' }, { value: 'other', label: 'A third choice' }, { value: 'last', label: 'Settings' }]} />
          </Card>
          <Card title="Fields">
            <Input label="Title" placeholder="Unit test 1" hint="Shown in your records." />
            <Input label="Score" error="Score cannot be above the maximum." keyboardType="numeric" />
            <Input label="Notes" multiline />
            <Select label="Level" value={v.level} onChange={set('level')} options={[{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'advanced', label: 'Advanced' }]} />
            <DateInput label="Date" value={v.day} onChange={set('day')} maximumDate={new Date()} />
            <Checkbox label="Completed" checked={v.box} onChange={set('box')} />
            <RadioGroup label="Length" value={v.pick} onChange={set('pick')} options={[{ value: 'short', label: 'Short' }, { value: 'detailed', label: 'Detailed', hint: 'More context in each card.' }]} />
            <Switch label="Weekly summary" hint="Written every Monday." checked={v.on} onChange={set('on')} />
            <View style={row}>
              <Button onPress={() => save.run(async () => {})} loading={save.saving}>
                Save
              </Button>
              <SaveStatus state={save.state} error={save.error} />
            </View>
          </Card>
          <Sheet
            open={sheet}
            title="Take it now or later?"
            description="Your earlier attempts stay in your history."
            onClose={() => setSheet(false)}
            footer={
              <>
                <Button onPress={() => setSheet(false)}>Take it now</Button>
                <Button variant="secondary" onPress={() => toast('Added to your list')}>
                  Take it later
                </Button>
              </>
            }
          >
            <Input label="Note" />
          </Sheet>
        </>
      )}
      {tab === 'status' && (
        <>
          <View style={row}>
            {['risk', 'watch', 'on_track', 'divergence', 'improving', 'none'].map((s) => (
              <Badge key={s} status={s} label={s === 'none' ? 'No data yet' : undefined} />
            ))}
            <PricingBadge pricing="free" />
            <ProjectStatusBadge status="in_progress" />
          </View>
          <MetricCard label="Career readiness" value="64" unit="of 100" status="watch" trend="up" hint="4 points since last week" />
          <Card title="Figures">
            <Grid>
              <Stat label="Attendance" value="76%" hint="Target 75%" />
              <Stat label="CGPA" value="7.90" />
            </Grid>
            <Meter label="Attendance" value={76} />
            <Meter label="Internal marks" value={48} tone="risk" />
            <Skeleton height={20} width="60%" />
          </Card>
          {['neutral', 'ok', 'watch', 'risk', 'divergence'].map((t) => (
            <AlertBox key={t} tone={t} title={`Alert: ${t}`}>
              A short explanation with a next step.
            </AlertBox>
          ))}
          <Card title="Long list">
            <Rows items={Array.from({ length: 12 }, (_, i) => `Row ${i + 1}`)} keyOf={(x) => x} step={5} render={(x) => <Button variant="link">{x}</Button>} />
          </Card>
          <EmptyState title="Choose a career to begin" action={<Button>Choose a career</Button>}>
            Your target career sets the skills you see here.
          </EmptyState>
        </>
      )}
      {tab === 'charts' && (
        <>
          <Card title="Attendance" subtitle="Touch the chart to read a point.">
            <TrendChart data={TREND} xKey="semester" labelFormat={(s) => `Sem ${s}`} series={[{ key: 'attendance', name: 'Attendance' }]} domain={[0, 100]} unit="%" reference={{ value: 75, label: 'Target' }} ariaLabel="Attendance by semester" summary="Attendance was 76% in semester 5." />
          </Card>
          <Card title="Semester results">
            <TrendChart data={TREND} xKey="semester" labelFormat={(s) => `Sem ${s}`} series={[{ key: 'sgpa', name: 'SGPA' }, { key: 'cgpa', name: 'CGPA' }]} domain={[0, 10]} ariaLabel="SGPA and CGPA by semester" />
          </Card>
          <Card title="Internal marks">
            <HBarChart data={[{ s: 'Operating systems', p: 72.5 }, { s: 'Discrete mathematics', p: 46 }, { s: 'Networks', p: 57 }]} labelKey="s" valueKey="p" unit="%" toneOf={(d) => (d.p < 50 ? 'risk' : d.p < 60 ? 'watch' : null)} ariaLabel="Internal marks by subject" />
          </Card>
          <Card title="Skill gaps" subtitle={`Measured ${date('2026-12-20')}`}>
            <GapChart data={[{ name: 'Python', proficiency: 58, target_proficiency: 85 }, { name: 'Statistics', proficiency: 70, target_proficiency: 65 }, { name: 'Machine learning', proficiency: 0, target_proficiency: 65 }]} ariaLabel="Target and current proficiency" />
          </Card>
        </>
      )}
    </Screen>
  );
}
