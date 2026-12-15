import GlassSurface from './GlassSurface';

// Fills its positioned parent with the react-bits GlassSurface. Siblings sit above it.
export function GlassBackdrop({ borderRadius = 0, distortionScale, frost = 0 }) {
  return (
    <GlassSurface
      width="100%"
      height="100%"
      borderRadius={borderRadius}
      backgroundOpacity={frost}
      {...(distortionScale !== undefined ? { distortionScale } : {})}
      className="glass-backdrop"
      style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}
    />
  );
}
