import { BookOpen, Briefcase, ClipboardCheck, FolderKanban, GraduationCap, LayoutDashboard, Menu, MessageSquare, Settings, TrendingUp, User } from 'lucide-react-native';

// Paths and names match the web sidebar (client/src/components/layout/Sidebar.jsx).
// A tab with `stack` has pages of its own, which draw their own header.
export const TABS = [
  { name: 'dashboard', label: 'Dashboard', title: 'Dashboard', icon: LayoutDashboard },
  { name: 'academic', label: 'Grades and attendance', title: 'Grades and attendance', icon: BookOpen, stack: true },
  { name: 'career', label: 'Job skills', title: 'Job skills', icon: Briefcase },
  { name: 'lyra', label: 'Lyra', title: 'Lyra', icon: MessageSquare },
  { name: '(more)', label: 'More', title: 'More', icon: Menu, stack: true },
];

export const MORE = [
  { name: 'assessments', title: 'Skill quizzes', icon: ClipboardCheck },
  { name: 'courses', title: 'Courses', icon: GraduationCap },
  { name: 'progress', title: 'My next steps', icon: TrendingUp },
  { name: 'project-recommendations', title: 'Projects to build', icon: FolderKanban },
  { name: 'profile', title: 'Profile', icon: User },
  { name: 'settings', title: 'Settings', icon: Settings },
];

export const headerOptions = ({ colors, type, font }) => ({
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.foreground,
  headerTitleStyle: { fontFamily: font.heading, fontSize: type.sm },
  headerShadowVisible: false,
});

// Links from the API are web paths. A phone page has no anchors, so /academic#attendance
// becomes a `section` the page scrolls to.
export function hrefOf(path) {
  const [rest, section] = String(path).split('#');
  return section ? `${rest}${rest.includes('?') ? '&' : '?'}section=${section}` : rest;
}
