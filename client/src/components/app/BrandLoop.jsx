import TextLoop from './TextLoop';
import { LITE } from '@/lib/device';
import { useTheme } from '@/lib/theme/ThemeProvider';

// The react-bits TextLoop in black and white: a black ribbon with white text in light mode,
// a white ribbon with black text in dark mode. Decorative; the logo carries the name for screen readers.
export function BrandLoop() {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  return (
    <div aria-hidden="true" className="pointer-events-none select-none">
      <TextLoop
        text="vantage"
        separator="·"
        uppercase={false}
        fontSize={56}
        fontWeight={500}
        letterSpacing={3}
        ribbonWidth={96}
        curviness={60}
        speed={LITE ? 0 : 70}
        ribbonColor={dark ? '#f2f2f2' : '#111111'}
        color={dark ? '#0a0a0a' : '#ffffff'}
        pauseOnHover={false}
      />
    </div>
  );
}
