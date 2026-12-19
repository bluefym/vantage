import { BrandLoop } from '@/components/app/BrandLoop';
import { GlassBackdrop } from '@/components/app/GlassBackdrop';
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
  { to: '/academic', label: 'Academic Health', icon: BookOpen },
  { to: '/career', label: 'Career Readiness', icon: Briefcase },
  { to: '/assessments', label: 'Assessments', icon: ClipboardCheck },
  { to: '/courses', label: 'Courses', icon: GraduationCap },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/lyra', label: 'Lyra', icon: MessageSquare },
  { to: '/project-recommendations', label: 'Project recommendations', icon: FolderKanban },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const isActive = (path, to) => path === to || path.startsWith(`${to}/`);

export function Sidebar() {
  const { pathname } = useLocation();
  const { setOpenMobile, isMobile } = useSidebar();
  return (
    <UISidebar collapsible="icon" aria-label="Main">
      {isMobile && <GlassBackdrop frost={0.82} />}
      <SidebarHeader onClick={() => setOpenMobile(false)} className="h-14 justify-center px-4 group-data-[collapsible=icon]:px-2">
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
                    <SidebarMenuButton asChild isActive={active} tooltip={n.label}>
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
      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        <BrandLoop />
      </SidebarFooter>
    </UISidebar>
  );
}
