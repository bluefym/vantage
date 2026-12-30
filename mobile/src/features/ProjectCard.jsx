import { StyleSheet, View } from 'react-native';
import { humanise } from '@shared/format';
import { projectHours } from '@shared/projects';
import { HoldConfirm } from '@/components/HoldConfirm';
import { ProjectStatusBadge } from '@/components/status';
import { Button, Card, ExternalLink, Txt } from '@/components/ui';
import { useTheme } from '@/lib/theme';

// The address comes from the reviewed catalogue as is. It is never built or edited here.
export function BriefLink({ project }) {
  return (
    <View>
      <Txt size="sm" muted>
        {project.source}
      </Txt>
      {project.url && (
        <ExternalLink url={project.url} about={project.title}>
          Project brief
        </ExternalLink>
      )}
    </View>
  );
}

export function SkillTags({ skills }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`Skills practised: ${skills.map((s) => s.name).join(', ')}`} style={styles.row}>
      {skills.map((s) => (
        <View key={s.skill_id} style={[styles.tag, { borderColor: colors.border }]}>
          <Txt size="sm" muted>
            {s.name}
          </Txt>
        </View>
      ))}
    </View>
  );
}

// One reviewed project. onStatus starts or completes it; onDismiss hides it from recommendations.
export function ProjectCard({ project, onStatus, onDismiss, busy }) {
  const open = project.status !== 'in_progress' && project.status !== 'completed';
  return (
    <Card>
      <View style={styles.top}>
        <Txt size="sm" medium style={styles.title}>
          {project.title}
        </Txt>
        <ProjectStatusBadge status={project.status} />
      </View>
      <Txt size="sm" muted>
        {project.summary}
      </Txt>
      <Txt size="sm" muted num>
        {humanise(project.level)} · {projectHours(project.estimated_hours)}
      </Txt>
      <SkillTags skills={project.skills} />
      <BriefLink project={project} />
      {project.status !== 'completed' && (
        <View style={styles.row}>
          {open && (
            <Button variant="secondary" loading={busy} accessibilityLabel={`Start ${project.title}`} onPress={() => onStatus(project, 'in_progress')}>
              Start
            </Button>
          )}
          <Button variant="secondary" disabled={busy} accessibilityLabel={`Mark completed: ${project.title}`} onPress={() => onStatus(project, 'completed')}>
            Mark completed
          </Button>
          {open && (
            <HoldConfirm tone="neutral" doneLabel="Dismissed" busy={busy} accessibilityLabel={`Dismiss ${project.title}`} hint="Press and hold to dismiss. This project will not be recommended again." onHold={() => onDismiss(project)}>
              Dismiss
            </HoldConfirm>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  title: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
});
