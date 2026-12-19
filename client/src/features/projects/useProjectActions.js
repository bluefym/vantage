import { useState } from 'react';
import { api } from '@/lib/api/client';
import { CAREER_SECTIONS, useDataChanged } from '@/lib/api/queries';
import { useToast } from '@/components/app/kit';

const MESSAGE = { planned: 'Moved to planned.', in_progress: 'Started. You can find it in My projects.', completed: 'Marked as completed. It now counts as project evidence.' };

// Everything a student can do with a project. Completed projects feed readiness, so that refreshes too.
export function useProjectActions() {
  const toast = useToast();
  const changed = useDataChanged();
  const [busyId, setBusyId] = useState(null);

  const refresh = () => changed(['/project-recommendations', '/student-projects', '/career', '/dashboard', '/progress'], CAREER_SECTIONS);
  const run = async (key, fn, message) => {
    setBusyId(key);
    try {
      await fn();
      toast(message, { tone: 'ok' });
      refresh();
    } catch (err) {
      toast(err.message, { tone: 'risk' });
    } finally {
      setBusyId(null);
    }
  };

  return {
    busyId,
    // project: a recommended project, which may or may not be in the student's list yet.
    setRecommended: (project, status) =>
      run(
        project.id,
        () => (project.student_project_id ? api.patch(`/student-projects/${project.student_project_id}`, { status }) : api.post('/student-projects', { project_id: project.id, status })),
        MESSAGE[status],
      ),
    dismiss: (project) => run(project.id, () => api.post(`/project-recommendations/${project.id}/dismiss`, {}), 'Dismissed. It will not be recommended again.'),
    // item: a row from the student's own list.
    setStatus: (item, status) => run(item.id, () => api.patch(`/student-projects/${item.id}`, { status }), MESSAGE[status]),
    remove: (item) => run(item.id, () => api.del(`/student-projects/${item.id}`), 'Project deleted from your list.'),
    // Throws, so the form can show field errors.
    save: async (item, values) => {
      if (item) await api.patch(`/student-projects/${item.id}`, values);
      else await api.post('/student-projects', values);
      toast(item ? 'Project updated.' : 'Project added.', { tone: 'ok' });
      refresh();
    },
  };
}
