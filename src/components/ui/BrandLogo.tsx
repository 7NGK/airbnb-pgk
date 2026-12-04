import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * Advanced, multi-layered custom SVG vector logo for HostSmart.
 * Combines an architectural luxury villa roof, smart-lock keyhole shield,
 * and dynamic crimson-to-rose gradient.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
  subtitle,
  className = '',
}) => {
  const iconDim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  const titleCls =
    size === 'sm'
      ? 'text-sm font-extrabold'
      : size === 'lg'
      ? 'text-xl font-black'
      : 'text-base font-extrabold';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0 drop-shadow-[0_6px_14px_rgba(230,30,77,0.35)]`}
        aria-label="HostSmart Logo"
      >
        <defs>
          <linearGradient id="hsLogoBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF385C" />
            <stop offset="52%" stopColor="#E61E4D" />
            <stop offset="100%" stopColor="#9F1239" />
          </linearGradient>
          <linearGradient id="hsLogoRoof" x1="14" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#FFE4E8" />
          </linearGradient>
          <linearGradient id="hsLogoShine" x1="0" y1="0" x2="64" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Rounded Shield Container */}
        <rect x="2" y="2" width="60" height="60" rx="18" fill="url(#hsLogoBg)" />
        <rect
          x="2.75"
          y="2.75"
          width="58.5"
          height="58.5"
          rx="17.25"
          stroke="white"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
        {/* Subtle Glass Top Highlight */}
        <path
          d="M20 2.5H44C53.665 2.5 61.5 10.335 61.5 20V26C47 21 17 21 2.5 26V20C2.5 10.335 10.335 2.5 20 2.5Z"
          fill="url(#hsLogoShine)"
        />

        {/* Architectural Roof */}
        <path
          d="M32 13.5L13.5 28.5C12.5 29.3 13.05 30.9 14.35 30.9H18.5V46.5C18.5 48.16 19.84 49.5 21.5 49.5H42.5C44.16 49.5 45.5 48.16 45.5 46.5V30.9H49.65C50.95 30.9 51.5 29.3 50.5 28.5L32 13.5Z"
          fill="url(#hsLogoRoof)"
        />

        {/* Inner Smart-Lock Keyhole & Horizon Accent */}
        <circle cx="32" cy="34.5" r="4.2" fill="#E61E4D" />
        <path
          d="M30.2 37.6H33.8L34.8 44.5C34.9 45.1 34.43 45.6 33.82 45.6H30.18C29.57 45.6 29.1 45.1 29.2 44.5L30.2 37.6Z"
          fill="#E61E4D"
        />

        {/* Subtle Chimney / Architectural Peak Detail */}
        <rect x="41.5" y="16" width="4.2" height="7.5" rx="1.2" fill="#FFFFFF" fillOpacity="0.9" />
      </svg>

      {showWordmark && (
        <div className="min-w-0">
          <span className={`${titleCls} tracking-tight block leading-tight text-slate-900 dark:text-white`}>
            Host<span className="text-[#E61E4D]">Smart</span>
          </span>
          {subtitle && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
