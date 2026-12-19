import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useApi } from '@/lib/api/queries';
import { date } from '@/lib/format';
import { CustomProjectForm } from '@/components/app/CustomProjectForm';
import { EmptyState } from '@/components/app/EmptyState';
import { HoldConfirm } from '@/components/app/HoldConfirm';
import { BriefLink, SkillTags } from '@/components/app/ProjectCard';
import { PROJECT_STATUS, ProjectStatusBadge } from '@/components/app/ProjectStatusBadge';
import { Button, Card, ErrorNote, Select } from '@/components/app/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { EvidenceLinkForm } from './EvidenceLinkForm';

const GROUPS = Object.keys(PROJECT_STATUS);

function ProjectRow({ item, onStatus, onEdit, onRemove, busy }) {
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{item.title}</p>
          <p className="text-xs text-muted-foreground">
            {item.custom ? 'Your own project' : 'From the catalogue'}
            {item.completed_at ? ` · completed ${date(item.completed_at)}` : ''}
          </p>
        </div>
        <ProjectStatusBadge status={item.status} />
      </div>
      <SkillTags skills={item.skills} />
      {!item.custom && (item.is_active ? <BriefLink project={item} /> : <p className="text-xs text-muted-foreground">{item.source} · no longer listed</p>)}
      {item.evidence_url && (
        <p className="text-sm">
          <a href={item.evidence_url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 rounded-sm font-medium break-all underline underline-offset-4">
            {item.evidence_url}
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">your evidence for {item.title}, opens in a new tab</span>
          </a>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label={`Status of ${item.title}`} value={item.status} onChange={(e) => e.target.value !== item.status && onStatus(item, e.target.value)} disabled={busy} className="w-40">
          {GROUPS.map((k) => (
            <option key={k} value={k}>
              {PROJECT_STATUS[k].label}
            </option>
          ))}
        </Select>
        <Button size="sm" variant="ghost" onClick={() => onEdit(item)}>
          {item.custom ? 'Edit' : item.evidence_url ? 'Edit evidence link' : 'Add evidence link'}
          <span className="sr-only"> for {item.title}</span>
        </Button>
        <HoldConfirm doneLabel="Deleted" busy={busy} hint="Press and hold to delete this project. Its evidence is removed and nothing else changes." onHold={() => onRemove(item)}>
          Delete
        </HoldConfirm>
      </div>
    </li>
  );
}

// skills: the student's target skills, for the custom project form.
export function MyProjects({ skills, actions, onBrowse }) {
  const list = useApi('/student-projects');
  const [edit, setEdit] = useState(null);
  const items = list.data?.projects;
  const close = () => setEdit(null);
  const save = (values) => actions.save(edit.item, values);
  return (
    <Card
      title="My projects"
      subtitle="Projects you plan, work on or have completed. Completed ones add evidence to your readiness, less than an assessment does."
      id="my-projects"
      action={
        <Button size="sm" variant="secondary" onClick={() => setEdit({ item: null })} disabled={!skills.length || !items}>
          Add custom project
        </Button>
      }
    >
      {list.error && !items ? (
        <ErrorNote error={list.error} onRetry={list.reload} />
      ) : !items ? (
        <div role="status" aria-label="Loading projects" className="flex flex-col gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : !items.length ? (
        <EmptyState
          title="No projects yet"
          body="Start a recommended project, or add one you have built yourself."
          action={
            <Button size="sm" variant="secondary" onClick={onBrowse}>
              See recommended projects
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          {GROUPS.map((status) => ({ status, rows: items.filter((i) => i.status === status) }))
            .filter((g) => g.rows.length)
            .map((g) => (
              <section key={g.status} aria-label={PROJECT_STATUS[g.status].label}>
                <h3 className="text-sm font-medium">{PROJECT_STATUS[g.status].label}</h3>
                <ul className="divide-y divide-border">
                  {g.rows.map((i) => (
                    <ProjectRow key={i.id} item={i} onStatus={actions.setStatus} onEdit={(item) => setEdit({ item })} onRemove={actions.remove} busy={actions.busyId === i.id} />
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
      {edit &&
        (!edit.item || edit.item.custom ? (
          <CustomProjectForm project={edit.item} skills={skills} weightCap={list.data?.custom_weight_cap} onSubmit={save} onClose={close} />
        ) : (
          <EvidenceLinkForm item={edit.item} onSubmit={save} onClose={close} />
        ))}
    </Card>
  );
}
