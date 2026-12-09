import { useId } from 'react';
import { BRAND } from '../config/brand';

const SIZE_PX = {
  sm: 28,
  md: 36,
  lg: 46,
  xl: 60,
};

export default function Logo({
  size = 'md',
  variant = 'full',
  showTagline = false,
  animated = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const px = typeof size === 'number' ? size : SIZE_PX[size] || SIZE_PX.md;
  const trailGradId = `cb-trail-${uid}`;
  const bgGradId = `cb-bg-${uid}`;
  const glowId = `cb-glow-${uid}`;

  const textSizeClass =
    px >= 52 ? 'text-2xl' : px >= 42 ? 'text-xl' : px >= 32 ? 'text-lg' : 'text-base';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={`${BRAND.name} logo`}
        className="shrink-0"
      >
        <defs>
          <linearGradient
            id={bgGradId}
            x1="8"
            y1="6"
            x2="58"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#1A1527" />
            <stop offset="100%" stopColor="#0B0912" />
          </linearGradient>
          <linearGradient
            id={trailGradId}
            x1="14"
            y1="14"
            x2="50"
            y2="50"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#C084FC" />
            <stop offset="55%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#C084FC" />
          </linearGradient>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill={`url(#${bgGradId})`}
          stroke="rgba(168, 85, 247, 0.42)"
          strokeWidth="2"
        />

        <circle cx="32" cy="32" r="24" fill={`url(#${glowId})`} />

        {/* Subtle inner transit guide arc */}
        <path
          d="M 43 21 A 15.5 15.5 0 1 0 43 43"
          stroke="rgba(192, 132, 252, 0.24)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="3 5"
        />

        {/* Primary glowing "C" transit route-loop */}
        <path
          d="M 44 20 C 39 14.5 29.5 13.5 22.5 18 C 15.5 22.5 13.5 32 16.5 39.5 C 19.5 47 28 50.5 36.5 48 C 40 47 42.5 45 44.5 42.5"
          stroke={`url(#${trailGradId})`}
          strokeWidth="5.5"
          strokeLinecap="round"
        />

        {/* Origin transit stop node */}
        <circle cx="44" cy="20" r="4" fill="#120F1C" stroke="#C084FC" strokeWidth="2.5" />

        {/* Live arriving beacon node */}
        <circle
          cx="44.5"
          cy="42.5"
          r="7.5"
          fill="rgba(168, 85, 247, 0.32)"
          className={animated ? 'cb-beacon-dot' : undefined}
          style={{ transformOrigin: '44.5px 42.5px' }}
        />
        <circle cx="44.5" cy="42.5" r="4.5" fill="#C084FC" />
        <circle cx="44.5" cy="42.5" r="2" fill="#F5F0FF" />
      </svg>

      {variant !== 'icon-only' && (
        <span className="flex flex-col leading-tight">
          <span
            className={`font-display font-extrabold tracking-tight text-[#F5F0FF] ${textSizeClass}`}
          >
            {BRAND.name}
          </span>
          {showTagline && (
            <span className="text-[11px] font-medium text-[#C084FC]/90 tracking-wide">
              {BRAND.tagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
