import { type ReactNode } from 'react'
// Full-viewport backdrop: layered paper-grain texture (two SVG turbulence passes at different scales)
// on a warm parchment base, plus a static radial vignette for elegant depth without pointer lag.
export default function GradientField({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative min-h-screen ${className}`}>
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
        {/* Warm paper base — a very subtle vignette darkens the edges like aged stock */}
        <div className="grain-vignette" />
        {/* Soft static ambient glow */}
        <div className="grain-spot" />
        {/* Layer 1 — coarse paper grain (low frequency, high contrast) */}
        <svg aria-hidden className="grain-noise grain-coarse">
          <filter id="grain-c" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="4" stitchTiles="stitch" result="noise" />
            <feColorMatrix type="saturate" values="0" in="noise" result="grey" />
            <feComponentTransfer in="grey">
              <feFuncR type="linear" slope="1.6" intercept="-0.28" />
              <feFuncG type="linear" slope="1.6" intercept="-0.28" />
              <feFuncB type="linear" slope="1.6" intercept="-0.28" />
            </feComponentTransfer>
          </filter>
          <rect width="100%" height="100%" filter="url(#grain-c)" />
        </svg>
        {/* Layer 2 — fine film grain overlay (high frequency, very soft) */}
        <svg aria-hidden className="grain-noise grain-fine">
          <filter id="grain-f">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#grain-f)" />
        </svg>
      </div>
      <div className="relative z-10">{children}</div>
    </div>)
}
