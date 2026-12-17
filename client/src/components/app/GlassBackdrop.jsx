// A simple frosted layer that fills its positioned parent; siblings sit above it (see .glass-host).
// frost raises the fill's opacity (0 uses the standard glass fill) for surfaces that carry text,
// such as dialogs and menus.
export function GlassBackdrop({ borderRadius = 0, frost = 0 }) {
  return (
    <div
      aria-hidden="true"
      className="glass-backdrop"
      style={{
        borderRadius,
        ...(frost > 0 ? { '--frost-fill': `color-mix(in srgb, var(--glass-solid) ${Math.round(frost * 100)}%, transparent)` } : {}),
      }}
    />
  );
}
