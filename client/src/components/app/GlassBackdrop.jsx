import GlassSurface from './GlassSurface';

// Fills its positioned parent with the react-bits GlassSurface. Siblings sit above it.
// refraction=false uses the component's frosted mode (GPU blur). Use it on large surfaces: the SVG
// refraction filter is redrawn on the CPU whenever anything beneath changes, which lags big dialogs.
export function GlassBackdrop({ borderRadius = 0, distortionScale, frost = 0, refraction = true }) {
  return (
    <GlassSurface
      width="100%"
      height="100%"
      borderRadius={borderRadius}
      backgroundOpacity={frost}
      refraction={refraction}
      {...(distortionScale !== undefined ? { distortionScale } : {})}
      className="glass-backdrop"
      style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}
    />
  );
}
