import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { EVIDENCE, READINESS_PARTS } from '@shared/career';
import { date, humanise, num, statusOf, toStatus } from '@shared/format';
import { GapChart, TrendChart } from '@/components/charts';
import { Select } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Screen } from '@/components/layout';
import { LyraCard } from '@/components/LyraCard';
import { Sheet } from '@/components/Sheet';
import { MetricCard, StatusBadge } from '@/components/status';
import { TopFactors } from '@/components/TopFactors';
import { Button, Card, EmptyState, ErrorNote, Loading, Meter, PageIntro, Rows, TextLink, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { CAREER_SECTIONS, useApi, useApiMutation, useDataChanged } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';
import { useSectionScroll } from '@/lib/useSectionScroll';
import { RolePicker } from './CareerOnboarding';
import { Evidence } from './Evidence';
import { AddExtraSkill, LEVEL_OPTIONS } from './ExtraSkills';

const shortDate = (d) => date(d, { day: 'numeric', month: 'short' });

function SkillRow({ s, target, children }) {
  const label = s.met ? 'Met' : s.assessed ? `Gap ${num(s.gap)}` : 'Not assessed';
  const status = s.met ? 'on-track' : s.assessed ? 'watch' : 'neutral';
  return (
    <View style={styles.skill}>
      <View style={styles.between}>
        <Txt size="sm" medium style={styles.flex}>
          {s.name}
        </Txt>
        <StatusBadge status={status} label={label} />
      </View>
      <Txt size="xs" muted num>
        Target {humanise(target)} ({s.target_proficiency}) · {s.assessed ? `now ${humanise(s.current_level)} (${num(s.proficiency)})` : 'not assessed yet'}
      </Txt>
      <Meter value={s.proficiency} tone={s.met ? 'ok' : s.assessed ? 'watch' : 'neutral'} label={`${s.name} proficiency`} />
      <View style={styles.actions}>{children}</View>
    </View>
  );
}

function ScoreParts({ r, hasExtras }) {
  const router = useRouter();
  const evidence = r.project_evidence;
  return (
    <Card title="What makes up your score">
      {READINESS_PARTS.map(([k, label, weight]) => (
        <View key={k} style={styles.part}>
          <View style={styles.between}>
            <Txt size="xs" style={styles.flex}>
              {label}
              <Txt size="xs" muted>
                {' '}
                · weight {weight}%
              </Txt>
            </Txt>
            <Txt size="xs" muted num>
              {num(r.components?.[k])}%
            </Txt>
          </View>
          <Meter value={r.components?.[k]} label={label} />
        </View>
      ))}
      {evidence?.points > 0 && (
        <View>
          <Txt size="xs" muted num>
            Project evidence adds {num(evidence.points, 1)} of up to {num(evidence.max_points)} points, from completed projects.
          </Txt>
          <TextLink onPress={() => router.navigate('/project-recommendations')}>Project recommendations</TextLink>
        </View>
      )}
      {hasExtras && (
        <Txt size="xs" muted num>
          Extra skills add {num(r.extra_component, 1)} of up to 5 points.
        </Txt>
      )}
      <TopFactors items={r.top_features} />
    </Card>
  );
}

function HistoryCard({ history }) {
  const first = history[0];
  const last = history[history.length - 1];
  return (
    <Card title="Readiness over time">
      {history.length > 1 ? (
        <TrendChart
          data={history}
          xKey="taken_at"
          labelFormat={shortDate}
          series={[{ key: 'readiness_score', name: 'Readiness' }]}
          domain={[0, 100]}
          reference={{ value: 70, label: 'On track' }}
          ariaLabel="Readiness score over time"
          summary={`Readiness moved from ${num(first.readiness_score)} to ${num(last.readiness_score)} between ${date(first.taken_at)} and ${date(last.taken_at)}.`}
        />
      ) : (
        <EmptyState title="Not enough history yet">Your readiness is recorded each day something changes. Check back after your next update.</EmptyState>
      )}
    </Card>
  );
}

export function CareerScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams();
  const { me, reloadMe } = useAuth();
  const changed = useDataChanged();
  const ov = useApi('/career/overview');
  const [kind, setKind] = useState('projects');
  const [changeRole, setChangeRole] = useState(false);
  const [addExtra, setAddExtra] = useState(false);

  // /career#certifications opens that tab of the Experience card.
  const wanted = EVIDENCE[params.section] ? params.section : null;
  useEffect(() => {
    if (wanted) setKind(wanted);
  }, [wanted]);
  const sectionDone = useCallback(() => navigation.setParams({ section: undefined }), [navigation]);
  const { placeOf, scrollProps } = useSectionScroll(wanted ? 'evidence' : params.section, sectionDone);

  // Any change here refreshes career data and queues the career Lyra cards (debounced).
  const reload = () => changed(['/career', '/assessments', '/dashboard', '/progress', '/recommendations', '/project-recommendations'], CAREER_SECTIONS);
  const outcome = { onSuccess: reload, onError: (err) => toast(err.message, { tone: 'risk' }) };
  const setLevel = useApiMutation(({ s, level }) => api.patch(`/career/extra-skills/${s.skill_id}`, { target_level: level }), outcome);
  const removeExtra = useApiMutation((s) => api.del(`/career/extra-skills/${s.skill_id}`), outcome);

  const o = ov.data;
  if (!o) return <Screen>{ov.error && !ov.loading ? <ErrorNote error={ov.error} onRetry={ov.reload} /> : <Loading label="Loading career readiness" />}</Screen>;
  if (o.needs_role) {
    return (
      <Screen>
        <PageIntro description="Choose a target role to see your readiness and skill gaps." />
        <RolePicker onDone={reloadMe} />
      </Screen>
    );
  }

  const { role, required, extra_skills: extras, readiness: r } = o;
  const met = required.filter((s) => s.met).length;
  const largest = required.find((s) => !s.met);

  return (
    <>
      <Screen onRefresh={ov.reload} {...scrollProps}>
        <PageIntro
          description={`Readiness for ${role.name}, based on assessed skills, projects, certifications and internships.`}
          actions={
            <Button variant="secondary" onPress={() => setChangeRole(true)}>
              Change career
            </Button>
          }
        />
        <MetricCard label={`Readiness for ${role.name}`} value={num(r.score)} unit="of 100" status={toStatus(r.label)} statusLabel={statusOf(r.label).label} hint={`${met} of ${required.length} required skills met`}>
          <Txt size="xs" muted>
            Combines required skills covered, assessment average, projects, certifications and internships
            {extras.length > 0 ? ', plus a smaller separate part for extra skills.' : '.'}
          </Txt>
        </MetricCard>
        <ScoreParts r={r} hasExtras={extras.length > 0} />
        <LyraCard section="career_readiness" />
        <HistoryCard history={o.readiness_history || []} />

        <View style={styles.section} onLayout={placeOf('skills')}>
          <Card
            title="Required skills"
            subtitle={`Set by the ${role.name} role: current level, target level and gap. Largest gaps first.`}
            action={
              <>
                <Button variant="secondary" onPress={() => router.navigate('/courses')}>
                  Find courses
                </Button>
                <Button variant="secondary" onPress={() => router.navigate('/project-recommendations')}>
                  Find projects
                </Button>
              </>
            }
          >
            <GapChart
              data={required}
              ariaLabel="Target and current proficiency for each required skill"
              summary={`${met} of ${required.length} required skills meet their target.${largest ? ` The largest gap is ${largest.name}, ${num(largest.gap)} points below target.` : ''}`}
            />
            <Rows
              items={required}
              keyOf={(s) => s.skill_id}
              render={(s) => (
                <SkillRow s={s} target={s.required_level}>
                  <Button variant="secondary" accessibilityLabel={`${s.assessed ? 'Retake' : 'Assess'} ${s.name}`} onPress={() => router.navigate(`/assessments?skill=${s.skill_id}`)}>
                    {s.assessed ? 'Retake' : 'Assess'}
                  </Button>
                </SkillRow>
              )}
            />
          </Card>
          <LyraCard section="skill_gap" />
        </View>

        <Card
          title="Extra skills"
          subtitle="Beyond your role, from the catalogue. Counted separately as a smaller part of readiness."
          action={
            <Button variant="secondary" onPress={() => setAddExtra(true)}>
              Add skill
            </Button>
          }
        >
          {extras.length ? (
            <Rows
              items={extras}
              keyOf={(s) => s.skill_id}
              render={(s) => (
                <SkillRow s={{ ...s, met: s.proficiency >= s.target_proficiency }} target={s.target_level}>
                  <View style={styles.level}>
                    <Select accessibilityLabel={`Target level for ${s.name}`} value={s.target_level} onChange={(level) => level !== s.target_level && setLevel.mutate({ s, level })} options={LEVEL_OPTIONS} />
                  </View>
                  <HoldConfirm accessibilityLabel={`Remove ${s.name}`} doneLabel="Removed" hint="Press and hold to remove this skill. Past assessment results stay in your history." onHold={() => removeExtra.mutate(s)}>
                    Remove
                  </HoldConfirm>
                </SkillRow>
              )}
            />
          ) : (
            <EmptyState title="No extra skills">Add skills you are building beyond your role. They form a smaller, separate part of readiness.</EmptyState>
          )}
        </Card>

        <View onLayout={placeOf('evidence')}>
          <Evidence kind={kind} onKind={setKind} onChange={reload} />
        </View>
      </Screen>

      <Sheet open={changeRole} onClose={() => setChangeRole(false)} title="Change target career" description="Assessment scores carry over for shared skills. Your readiness history for each role is kept.">
        <RolePicker
          currentId={me?.student?.target_role?.id}
          submitLabel="Switch career"
          onDone={async () => {
            await reloadMe();
            setChangeRole(false);
            toast('Target career updated.', { tone: 'ok' });
          }}
        />
      </Sheet>
      <AddExtraSkill open={addExtra} onClose={() => setAddExtra(false)} onAdded={reload} />
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  flex: { flex: 1 },
  part: { gap: 6 },
  skill: { gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  level: { flexGrow: 1, minWidth: 160 },
});
