import { GlassBackdrop } from '@/components/app/GlassBackdrop';
import { useNavigate } from 'react-router-dom';
import { LogOut, Settings, Upload, User } from 'lucide-react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/features/auth/AuthProvider';
import { ThemeToggle } from './ThemeToggle';

const initials = (name = '') =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';

// Glass header: sidebar toggle, page title, theme toggle and account menu.
export function Header({ title }) {
  const { me, signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="glass-host sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-[var(--glass-border)] px-4">
      <GlassBackdrop refraction={false} />
      <SidebarTrigger aria-label="Toggle navigation" />
      <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />
      <p className="truncate text-sm font-medium">{title}</p>
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-9 gap-2 px-2" aria-label="Account menu">
              <Avatar className="size-7">
                <AvatarFallback className="text-xs">{initials(me?.user?.name)}</AvatarFallback>
              </Avatar>
              <span className="hidden max-w-32 truncate text-sm sm:inline">{me?.user?.name?.split(' ')[0]}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="glass-host w-52">
            <GlassBackdrop borderRadius={6} frost={0.82} refraction={false} />
            <DropdownMenuLabel className="truncate font-normal text-muted-foreground">@{me?.user?.username}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/profile')}>
              <User aria-hidden="true" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/settings')}>
              <Settings aria-hidden="true" /> Settings
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/academic/import')}>
              <Upload aria-hidden="true" /> Import records
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={async () => {
                await signOut();
                navigate('/sign-in', { replace: true });
              }}
            >
              <LogOut aria-hidden="true" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
