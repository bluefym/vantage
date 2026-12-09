import { Outlet, useMatches } from 'react-router-dom';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

// Signed-in layout: sidebar (a sheet on mobile), glass header, page content.
export function AppShell() {
  const matches = useMatches();
  const title = [...matches].reverse().find((m) => m.handle?.title)?.handle.title || 'Vantage';
  return (
    <SidebarProvider>
      <a href="#main" className="sr-only rounded-md bg-card px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">
        Skip to content
      </a>
      <Sidebar />
      <SidebarInset className="min-w-0">
        <Header title={title} />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 outline-none sm:px-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

export default AppShell;
