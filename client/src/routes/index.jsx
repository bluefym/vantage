import { Navigate, createBrowserRouter, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { OnboardingGate, Opening, PageError, PublicOnly, RequireAuth, RequireCareer, RootLayout } from './guards';
import { page } from './pages';

function NotFound() {
  return (
    <div className="py-16">
      <h1 className="text-2xl font-medium">Page not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">The page you opened does not exist. Use the navigation to continue.</p>
    </div>
  );
}

// Older links (emails, bookmarks) keep working.
function Moved({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

export const routes = [
  {
    element: <RootLayout />,
    errorElement: <PageError />,
    HydrateFallback: Opening,
    children: [
      {
        element: <PublicOnly />,
        children: [
          { path: '/sign-in', lazy: page('auth', 'SignIn'), handle: { title: 'Sign in' } },
          { path: '/sign-up', lazy: page('auth', 'SignUp'), handle: { title: 'Create account' } },
        ],
      },
      { path: '/reset-password', lazy: page('auth', 'ResetPassword'), handle: { title: 'Reset password' } },
      { path: '/signin', element: <Moved to="/sign-in" /> },
      { path: '/signup', element: <Moved to="/sign-up" /> },
      { path: '/forgot-password', element: <Moved to="/reset-password" /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <OnboardingGate />,
            children: [{ path: '/onboarding/career', lazy: page('/onboarding/career'), handle: { title: 'Pick your job goal' } }],
          },
          { path: '/onboarding', element: <Moved to="/onboarding/career" /> },
          {
            element: <RequireCareer />,
            children: [
              {
                element: <AppShell />,
                children: [
                  { path: '/', element: <Navigate to="/dashboard" replace /> },
                  { path: '/dashboard', lazy: page('/dashboard'), handle: { title: 'Dashboard' } },
                  { path: '/academic', lazy: page('/academic'), handle: { title: 'Grades and attendance' } },
                  { path: '/academic/import', lazy: page('/academic/import'), handle: { title: 'Import records' } },
                  { path: '/career', lazy: page('/career'), handle: { title: 'Job skills' } },
                  { path: '/assessments', lazy: page('/assessments'), handle: { title: 'Skill quizzes' } },
                  { path: '/assessments/session/:attemptId', lazy: page('/assessments', 'SessionPage'), handle: { title: 'Skill quiz' } },
                  { path: '/assessments/attempts/:attemptId', lazy: page('/assessments', 'SessionPage'), handle: { title: 'Skill quiz' } },
                  { path: '/courses', lazy: page('/courses'), handle: { title: 'Courses' } },
                  { path: '/progress', lazy: page('/progress'), handle: { title: 'My next steps' } },
                  { path: '/lyra', lazy: page('/lyra'), handle: { title: 'Lyra' } },
                  { path: '/project-recommendations', lazy: page('/project-recommendations'), handle: { title: 'Projects to build' } },
                  { path: '/profile', lazy: page('/profile'), handle: { title: 'Profile' } },
                  { path: '/settings', lazy: page('/settings'), handle: { title: 'Settings' } },
                  { path: '*', element: <NotFound />, handle: { title: 'Page not found' } },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
