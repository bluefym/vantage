import { useEffect } from 'react';
import { Outlet, useMatches, useNavigation } from 'react-router-dom';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { LITE } from '@/lib/device';
import { preloadWhenIdle } from '@/routes/pages';
import { NAV, Sidebar } from './Sidebar';
import { Header } from './Header';

// Signed-in layout: sidebar (a sheet on mobile), solid header, page content.
export function AppShell() {
  const matches = useMatches();
  const title = [...matches].reverse().find((m) => m.handle?.title)?.handle.title || 'Vantage';
  const opening = useNavigation().state !== 'idle';
  useEffect(() => (LITE ? undefined : preloadWhenIdle(NAV.map((n) => n.to))), []);
  return (
    <SidebarProvider style={{ '--sidebar-width': 'var(--nav-width)' }}>
      <a href="#main" className="sr-only rounded-md bg-card px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">
        Skip to content
      </a>
      <Sidebar />
      <SidebarInset className="min-w-0">
        <Header title={title} />
        {opening && <div className="nav-progress" role="status" aria-label="Opening page" />}
        <main id="main" tabIndex={-1} aria-busy={opening || undefined} className="mx-auto w-full max-w-6xl min-w-0 px-4 py-5 outline-none sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

export default AppShell;
