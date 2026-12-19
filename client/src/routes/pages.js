// Each page is its own download. A page is fetched when it is opened, or a moment earlier when its
// sidebar link is hovered, focused or touched.
const PAGES = {
  '/dashboard': () => import('@/features/dashboard/DashboardPage'),
  '/academic': () => import('@/features/academic/AcademicPage'),
  '/academic/import': () => import('@/features/academic/ImportPage'),
  '/career': () => import('@/features/career/CareerPage'),
  '/assessments': () => import('@/features/assessments/AssessmentsPage'),
  '/courses': () => import('@/features/recommendations/CoursesPage'),
  '/progress': () => import('@/features/progress/ProgressPage'),
  '/lyra': () => import('@/features/lyra/LyraPage'),
  '/project-recommendations': () => import('@/features/projects/ProjectsPage'),
  '/profile': () => import('@/features/profile/ProfilePage'),
  '/settings': () => import('@/features/settings/SettingsPage'),
  '/onboarding/career': () => import('@/features/onboarding/CareerOnboarding'),
  auth: () => import('@/features/auth/AuthPages'),
};

// Route `lazy` function for a page. name: the export to use.
export const page = (key, name = 'default') => async () => ({ Component: (await PAGES[key]())[name] });

// A failed early fetch is ignored: opening the page tries again and reports the problem.
export const preload = (key) => PAGES[key]?.().catch(() => {});

// Fetches the remaining pages one at a time while the browser is idle.
export function preloadWhenIdle(keys) {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 500));
  const cancel = window.cancelIdleCallback || clearTimeout;
  const queue = [...keys];
  let stopped = false;
  let handle;
  const next = () => {
    if (stopped || !queue.length) return;
    handle = idle(async () => {
      await preload(queue.shift());
      next();
    });
  };
  const start = setTimeout(next, 2000);
  return () => {
    stopped = true;
    clearTimeout(start);
    cancel(handle);
  };
}
