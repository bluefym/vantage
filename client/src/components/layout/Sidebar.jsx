import { BrandLoop } from '@/components/app/BrandLoop';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Briefcase, ClipboardCheck, FolderKanban, GraduationCap, LayoutDashboard, MessageSquare, Settings, TrendingUp, User } from 'lucide-react';
import {
  Sidebar as UISidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { preload } from '@/routes/pages';
import { Logo } from './Logo';

export const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/academic', label: 'Grades and attendance', icon: BookOpen },
  { to: '/career', label: 'Job skills', icon: Briefcase },
  { to: '/assessments', label: 'Skill quizzes', icon: ClipboardCheck },
  { to: '/courses', label: 'Courses', icon: GraduationCap },
  { to: '/progress', label: 'My next steps', icon: TrendingUp },
  { to: '/lyra', label: 'Lyra', icon: MessageSquare },
  { to: '/project-recommendations', label: 'Projects to build', icon: FolderKanban },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const isActive = (path, to) => path === to || path.startsWith(`${to}/`);

// Always open with labels from the md breakpoint up; a sheet below it.
export function Sidebar() {
  const { pathname } = useLocation();
  const { setOpenMobile, isMobile } = useSidebar();
  return (
    <UISidebar collapsible={isMobile ? 'offcanvas' : 'none'} aria-label="Main" className={isMobile ? undefined : 'sticky top-0 hidden h-svh shrink-0 border-r md:flex'}>
      <SidebarHeader onClick={() => setOpenMobile(false)} className="h-14 justify-center px-4">
        <Logo />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((n) => {
                const active = isActive(pathname, n.to);
                return (
                  <SidebarMenuItem key={n.to}>
                    <SidebarMenuButton asChild isActive={active}>
                      <Link to={n.to} aria-current={active ? 'page' : undefined} onClick={() => setOpenMobile(false)} onPointerEnter={() => preload(n.to)} onFocus={() => preload(n.to)}>
                        <n.icon aria-hidden="true" />
                        <span>{n.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <BrandLoop />
      </SidebarFooter>
    </UISidebar>
  );
}
