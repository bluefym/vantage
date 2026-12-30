import { useAuth } from '@/features/auth/AuthProvider';
import { useApi } from '@/lib/api/queries';
import { date, num } from '@/lib/format';
import { Card, LinkButton, PageHeader, Stat } from '@/components/app/kit';

export default function Profile() {
  const { me } = useAuth();
  const roles = useApi('/career/role-history');
  if (!me) return null;
  const { user, student, counts } = me;
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  return (
    <>
      <PageHeader
        title="Profile"
        actions={
          <LinkButton to="/settings" variant="secondary">
            Edit in settings
          </LinkButton>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-border text-xl font-medium" aria-hidden="true">
            {initials}
          </div>
          <div>
            <p className="text-lg font-medium">{user.name}</p>
            <p className="text-sm text-muted-foreground">
              @{user.username} · {user.email}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">Member since {date(user.created_at, { month: 'long', year: 'numeric' })}</p>
          </div>
        </div>
      </Card>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card title="At a glance">
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Academic records" value={num(counts.academic_records)} />
            <Stat label="Skill quizzes" value={num(counts.completed_assessments)} />
            <Stat label="Projects" value={num(counts.projects)} />
          </div>
        </Card>
        <Card title="Job goal" action={<LinkButton to="/career" size="sm" variant="secondary">Open Job skills</LinkButton>}>
          <p className="font-medium">{student.target_role?.name || 'Not chosen yet'}</p>
          {roles.data?.history?.length > 1 && (
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              {roles.data.history.map((h, i) => (
                <li key={i}>
                  {h.role_name || h.name} · from {date(h.selected_at)}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
