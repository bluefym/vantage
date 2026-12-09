import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import { toast } from '@/components/app/kit';

// Header icon button. Signed in, the choice is saved to the account through the settings API.
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { me, reloadMe } = useAuth() || {};
  const dark = theme === 'dark';
  const toggle = async () => {
    const ok = await setTheme(dark ? 'light' : 'dark', { persist: Boolean(me) });
    if (me && ok) reloadMe();
    if (me && !ok) toast('Theme changed here, but it could not be saved to your account.', { tone: 'risk' });
  };
  return (
    <Button variant="outline" size="icon" onClick={toggle} className="glass glass-flat dark:bg-transparent" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}
