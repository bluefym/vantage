import { BookOpen, Briefcase, ClipboardCheck, FolderKanban, GraduationCap, LayoutDashboard, Menu, MessageSquare, Settings, TrendingUp, User } from 'lucide-react-native';

// Paths and names match the web sidebar (client/src/components/layout/Sidebar.jsx).
export const TABS = [
  { name: 'dashboard', label: 'Dashboard', title: 'Dashboard', icon: LayoutDashboard },
  { name: 'academic', label: 'Academic', title: 'Academic Health', icon: BookOpen },
  { name: 'career', label: 'Career', title: 'Career Readiness', icon: Briefcase },
  { name: 'lyra', label: 'Lyra', title: 'Lyra', icon: MessageSquare },
  { name: '(more)', label: 'More', title: 'More', icon: Menu },
];

export const MORE = [
  { name: 'assessments', title: 'Assessments', icon: ClipboardCheck },
  { name: 'courses', title: 'Courses', icon: GraduationCap },
  { name: 'progress', title: 'Progress', icon: TrendingUp },
  { name: 'project-recommendations', title: 'Project recommendations', icon: FolderKanban },
  { name: 'profile', title: 'Profile', icon: User },
  { name: 'settings', title: 'Settings', icon: Settings },
];

export const headerOptions = (colors) => ({
  headerStyle: { backgroundColor: colors.glassSolid },
  headerTintColor: colors.foreground,
  headerTitleStyle: { fontFamily: 'Inter_500Medium', fontSize: 16 },
  headerShadowVisible: false,
});
