import { Navigate, createBrowserRouter, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { OnboardingGate, PublicOnly, RequireAuth, RequireCareer, RootLayout } from './guards';
import { ResetPassword, SignIn, SignUp } from '@/features/auth/AuthPages';
import CareerOnboarding from '@/features/onboarding/CareerOnboarding';
import DashboardPage from '@/features/dashboard/DashboardPage';
import AcademicPage from '@/features/academic/AcademicPage';
import ImportPage from '@/features/academic/ImportPage';
import CareerPage from '@/features/career/CareerPage';
import AssessmentsPage, { SessionPage } from '@/features/assessments/AssessmentsPage';
import CoursesPage from '@/features/recommendations/CoursesPage';
import ProjectsPage from '@/features/projects/ProjectsPage';
import ProgressPage from '@/features/progress/ProgressPage';
import LyraPage from '@/features/lyra/LyraPage';
import ProfilePage from '@/features/profile/ProfilePage';
import SettingsPage from '@/features/settings/SettingsPage';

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
    children: [
      {
        element: <PublicOnly />,
        children: [
          { path: '/sign-in', element: <SignIn />, handle: { title: 'Sign in' } },
          { path: '/sign-up', element: <SignUp />, handle: { title: 'Create account' } },
        ],
      },
      { path: '/reset-password', element: <ResetPassword />, handle: { title: 'Reset password' } },
      { path: '/signin', element: <Moved to="/sign-in" /> },
      { path: '/signup', element: <Moved to="/sign-up" /> },
      { path: '/forgot-password', element: <Moved to="/reset-password" /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <OnboardingGate />,
            children: [{ path: '/onboarding/career', element: <CareerOnboarding />, handle: { title: 'Choose your career' } }],
          },
          { path: '/onboarding', element: <Moved to="/onboarding/career" /> },
          {
            element: <RequireCareer />,
            children: [
              {
                element: <AppShell />,
                children: [
                  { path: '/', element: <Navigate to="/dashboard" replace /> },
                  { path: '/dashboard', element: <DashboardPage />, handle: { title: 'Dashboard' } },
                  { path: '/academic', element: <AcademicPage />, handle: { title: 'Academic Health' } },
                  { path: '/academic/import', element: <ImportPage />, handle: { title: 'Import records' } },
                  { path: '/career', element: <CareerPage />, handle: { title: 'Career Readiness' } },
                  { path: '/assessments', element: <AssessmentsPage />, handle: { title: 'Assessments' } },
                  { path: '/assessments/session/:attemptId', element: <SessionPage />, handle: { title: 'Assessment' } },
                  { path: '/assessments/attempts/:attemptId', element: <SessionPage />, handle: { title: 'Assessment' } },
                  { path: '/courses', element: <CoursesPage />, handle: { title: 'Courses' } },
                  { path: '/progress', element: <ProgressPage />, handle: { title: 'Progress' } },
                  { path: '/lyra', element: <LyraPage />, handle: { title: 'Lyra' } },
                  { path: '/project-recommendations', element: <ProjectsPage />, handle: { title: 'Project recommendations' } },
                  { path: '/profile', element: <ProfilePage />, handle: { title: 'Profile' } },
                  { path: '/settings', element: <SettingsPage />, handle: { title: 'Settings' } },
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
