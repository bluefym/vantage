import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { date } from '@shared/format';
import { Select } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { PROJECT_STATUS, ProjectStatusBadge } from '@/components/status';
import { Button, Card, EmptyState, ExternalLink, QueryState, Rows, Txt } from '@/components/ui';
import { useApi } from '@/lib/queries';
import { BriefLink, SkillTags } from './ProjectCard';
import { CustomProjectForm, EvidenceLinkForm, STATUS_OPTIONS } from './ProjectForms';

function ProjectRow({ item, onStatus, onEdit, onRemove, busy }) {
  const edit = item.custom ? 'Edit' : item.evidence_url ? 'Edit evidence link' : 'Add evidence link';
  return (
    <View style={styles.item}>
      <View style={styles.top}>
        <View style={styles.name}>
          <Txt size="sm" medium>
            {item.title}
          </Txt>
          <Txt size="xs" muted>
            {item.custom ? 'Your own project' : 'From the catalogue'}
            {item.completed_at ? ` · completed ${date(item.completed_at)}` : ''}
          </Txt>
        </View>
        <ProjectStatusBadge status={item.status} />
      </View>
      <SkillTags skills={item.skills} />
      {!item.custom &&
        (item.is_active ? (
          <BriefLink project={item} />
        ) : (
          <Txt size="xs" muted>
            {item.source} · no longer listed
          </Txt>
        ))}
      {item.evidence_url && (
        <View>
          <Txt size="xs" muted numberOfLines={1}>
            {item.evidence_url}
          </Txt>
          <ExternalLink url={item.evidence_url} about={item.title}>
            Your evidence
          </ExternalLink>
        </View>
      )}
      <Select accessibilityLabel={`Status of ${item.title}`} value={item.status} onChange={(status) => status !== item.status && onStatus(item, status)} disabled={busy} options={STATUS_OPTIONS} />
      <View style={styles.actions}>
        <Button variant="secondary" accessibilityLabel={`${edit} for ${item.title}`} onPress={() => onEdit(item)}>
          {edit}
        </Button>
        <HoldConfirm doneLabel="Deleted" busy={busy} accessibilityLabel={`Delete ${item.title}`} hint="Press and hold to delete this project. Its evidence is removed and nothing else changes." onHold={() => onRemove(item)}>
          Delete
        </HoldConfirm>
      </View>
    </View>
  );
}

// skills: the student's target skills, for the custom project form.
export function MyProjects({ skills, actions, onBrowse }) {
  const list = useApi('/student-projects');
  const [edit, setEdit] = useState({ key: 0, open: false, item: null });
  const items = list.data?.projects;
  const openForm = (item) => setEdit((e) => ({ key: e.key + 1, open: true, item }));
  const form = { open: edit.open, onClose: () => setEdit((e) => ({ ...e, open: false })), onSubmit: (values) => actions.save(edit.item, values) };
  const groups = STATUS_OPTIONS.map((o) => ({ ...o, rows: (items || []).filter((i) => i.status === o.value) })).filter((g) => g.rows.length);
  return (
    <Card
      title="My projects"
      subtitle="Projects you plan, work on or have completed. Completed ones add evidence to your readiness, less than an assessment does."
      action={
        <Button variant="secondary" onPress={() => openForm(null)} disabled={!skills.length || !items}>
          Add custom project
        </Button>
      }
    >
      {!items ? (
        <QueryState query={list} label="Loading projects" />
      ) : items.length ? (
        groups.map((g) => (
          <View key={g.value}>
            <Txt size="sm" medium accessibilityRole="header">
              {PROJECT_STATUS[g.value].label}
            </Txt>
            <Rows items={g.rows} render={(i) => <ProjectRow item={i} onStatus={actions.setStatus} onEdit={openForm} onRemove={actions.remove} busy={actions.busyId === i.id} />} />
          </View>
        ))
      ) : (
        <EmptyState
          title="No projects yet"
          action={
            <Button variant="secondary" onPress={onBrowse}>
              See recommended projects
            </Button>
          }
        >
          Start a recommended project, or add one you have built yourself.
        </EmptyState>
      )}
      {edit.key > 0 &&
        (!edit.item || edit.item.custom ? (
          <CustomProjectForm key={edit.key} project={edit.item} skills={skills} weightCap={list.data?.custom_weight_cap} {...form} />
        ) : (
          <EvidenceLinkForm key={edit.key} item={edit.item} {...form} />
        ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  item: { gap: 10, paddingVertical: 4 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 160, gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
