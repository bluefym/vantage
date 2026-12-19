import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import { LITE } from '@/lib/device';
import { queryClient } from '@/lib/api/queries';
import { ThemeProvider, useTheme } from '@/lib/theme/ThemeProvider';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { router } from '@/routes';

const TargetCursor = lazy(() => import('@/components/app/TargetCursor'));
// A mouse or trackpad on a device with power to spare. Everyone else keeps the system cursor.
const CUSTOM_CURSOR = !LITE && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Interactive elements the cursor locks onto, across every page.
const CURSOR_TARGETS =
  'a[href], button:not(:disabled), [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="combobox"], input:not([type="hidden"]), textarea, select, .cursor-target';

// Normal blend in the theme's text colour: a difference blend over the glass surfaces forced a
// full recomposite every frame. No parallax lean, so the brackets stay square on the target.
function ThemedCursor() {
  const { theme } = useTheme();
  return (
    <TargetCursor
      targetSelector={CURSOR_TARGETS}
      showLabel={false}
      hoverDuration={0.12}
      spinDuration={0}
      blendMode="normal"
      parallaxOn={false}
      cursorColor={theme === 'dark' ? '#f2f2f2' : '#111111'}
    />
  );
}

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-right" />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <TooltipProvider delayDuration={300}>
            <RouterProvider router={router} />
            <ThemedToaster />
            {CUSTOM_CURSOR && (
              <Suspense fallback={null}>
                <ThemedCursor />
              </Suspense>
            )}
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
