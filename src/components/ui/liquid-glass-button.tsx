import React from 'react';

/**
 * Shared SVG Optical Refraction Filter from liquid-glass-button.tsx.
 * Rendered ONCE per page so `#container-glass` stays a unique valid SVG filter ID
 * for Chromium/WebKit `backdrop-filter: url("#container-glass")`.
 */
export const GlassFilter: React.FC = () => (
  <svg
    aria-hidden="true"
    className="pointer-events-none fixed h-0 w-0 overflow-hidden"
  >
    <defs>
      <filter
        id="container-glass"
        x="0%"
        y="0%"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.05 0.05"
          numOctaves="1"
          seed="1"
          result="turbulence"
        />
        <feGaussianBlur in="turbulence" stdDeviation="2" result="blurredNoise" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="blurredNoise"
          scale="70"
          xChannelSelector="R"
          yChannelSelector="B"
          result="displaced"
        />
        <feGaussianBlur in="displaced" stdDeviation="4" result="finalBlur" />
        <feComposite in="finalBlur" in2="finalBlur" operator="over" />
      </filter>
    </defs>
  </svg>
);

interface LiquidGlassOrbProps {
  diameter: number;
  isActive: boolean;
}

const DARK_LIQUID_GLASS_SHADOW =
  '0 0 8px rgba(0,0,0,0.03), 0 2px 6px rgba(0,0,0,0.08), inset 3px 3px 0.5px -3.5px rgba(255,255,255,0.09), inset -3px -3px 0.5px -3.5px rgba(255,255,255,0.85), inset 1px 1px 1px -0.5px rgba(255,255,255,0.6), inset -1px -1px 1px -0.5px rgba(255,255,255,0.6), inset 0 0 6px 6px rgba(255,255,255,0.12), inset 0 0 2px 2px rgba(255,255,255,0.06), 0 0 12px rgba(0,0,0,0.15)';

const ACTIVE_LIQUID_GLASS_SHADOW =
  '0 0 28px rgba(255,77,0,0.28), 0 2px 10px rgba(0,0,0,0.28), inset 3px 3px 0.5px -3.5px rgba(255,140,82,0.45), inset -3px -3px 0.5px -3.5px rgba(255,255,255,0.92), inset 1px 1px 1px -0.5px rgba(255,160,110,0.75), inset -1px -1px 1px -0.5px rgba(255,255,255,0.7), inset 0 0 8px 6px rgba(255,77,0,0.16), inset 0 0 2px 2px rgba(255,255,255,0.09)';

/**
 * Pure Crystal Liquid Glass Orb adapted directly from `LiquidButton` (`liquid-glass-button.tsx`):
 * - Real SVG `#container-glass` optical displacement backdrop-filter refracting the dot-lattice behind it
 * - Exact multi-layered white specular bezel inset shadows for authentic Apple Liquid Glass rim thickness
 */
export const LiquidGlassOrb: React.FC<LiquidGlassOrbProps> = ({
  diameter,
  isActive,
}) => {
  return (
    <div
      style={{ width: diameter, height: diameter }}
      className="relative flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.08]"
    >
      {/* SVG Displacement Refraction Backdrop Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 isolate overflow-hidden rounded-full"
        style={{
          backdropFilter: 'url("#container-glass")',
          WebkitBackdropFilter: 'blur(3px)',
        }}
      />

      {/* Exact LiquidButton Multi-Layered Crystal Specular Inset Shadow Layer */}
      <div
        aria-hidden="true"
        style={{
          boxShadow: isActive ? ACTIVE_LIQUID_GLASS_SHADOW : DARK_LIQUID_GLASS_SHADOW,
        }}
        className="pointer-events-none absolute inset-0 z-10 rounded-full transition-shadow duration-300 group-hover:shadow-[0_0_24px_rgba(255,255,255,0.16),0_2px_10px_rgba(0,0,0,0.22),inset_3px_3px_0.5px_-3.5px_rgba(255,255,255,0.24),inset_-3px_-3px_0.5px_-3.5px_rgba(255,255,255,0.95),inset_1px_1px_1px_-0.5px_rgba(255,255,255,0.8),inset_-1px_-1px_1px_-0.5px_rgba(255,255,255,0.8),inset_0_0_8px_6px_rgba(255,255,255,0.18),inset_0_0_2px_2px_rgba(255,255,255,0.1)]"
      />
    </div>
  );
};
