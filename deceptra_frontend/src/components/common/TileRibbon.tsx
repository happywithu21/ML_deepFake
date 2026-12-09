import React from 'react';

interface TileRibbonProps {
  variant?: 'hero' | 'methodology' | 'reports' | 'submission';
  className?: string;
}

export const EyeLimeSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    {/* Eyelashes */}
    <line x1="20" y1="7" x2="20" y2="11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="12" y1="9" x2="14" y2="12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="28" y1="9" x2="26" y2="12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="6.5" y1="13" x2="9.5" y2="15.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="33.5" y1="13" x2="30.5" y2="15.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    {/* Eye contour */}
    <path
      d="M5 21C9.5 14 14.5 12 20 12C25.5 12 30.5 14 35 21C30.5 28 25.5 30 20 30C14.5 30 9.5 28 5 21Z"
      fill="#FFFFFF"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Acid-lime iris */}
    <circle cx="20" cy="21" r="6" fill="#D4FA37" stroke="currentColor" strokeWidth="1.5" />
    {/* Pupil */}
    <circle cx="20" cy="21" r="2.2" fill="currentColor" />
    <circle cx="21.5" cy="19.5" r="0.8" fill="#FFFFFF" />
  </svg>
);

export const GlobeLineSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <circle cx="20" cy="20" r="13" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M15 9.5C16.5 11.5 15 14 13 15.5C11 17 12.5 19.5 14.5 20.5C16.5 21.5 16 25 14 27.5"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    <path
      d="M23 8.5C21.5 12 25 14 27 16.5C29 19 26.5 22 25.5 25C24.5 28 26 30.5 27.5 31"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    <path
      d="M9 17.5C12 18.5 17 16.5 22 18.5C27 20.5 29.5 19 32.5 18"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeDasharray="2 2"
    />
  </svg>
);

export const FaceBracketSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M9 14V10C9 9.45 9.45 9 10 9H14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M26 9H30C30.55 9 31 9.45 31 10V14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M31 26V30C31 30.55 30.55 31 30 31H26" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M14 31H10C9.45 31 9 30.55 9 30V26" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    {/* Eyes & nose/mouth trace */}
    <line x1="15" y1="16" x2="15" y2="18.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <line x1="25" y1="16" x2="25" y2="18.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M20 17V21.5H18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M15.5 25C17 26.5 23 26.5 24.5 25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const FingerprintSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M20 8C13.5 8 8.5 13 8.5 19.5V22" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M31.5 22V19.5C31.5 14.5 28.2 10.3 23.5 8.7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M12 28.5V19.5C12 15.1 15.6 11.5 20 11.5C24.4 11.5 28 15.1 28 19.5V26" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M15.5 31V19.5C15.5 17 17.5 15 20 15C22.5 15 24.5 17 24.5 19.5V29.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M20 32.5V19.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const LockCheckSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M14 17V13.5C14 10.2 16.7 7.5 20 7.5C23.3 7.5 26 10.2 26 13.5V17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <rect x="11" y="17" width="18" height="14" rx="2" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="20" cy="22.5" r="2" fill="currentColor" />
    <line x1="20" y1="24" x2="20" y2="27" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="29" cy="17" r="4.5" fill="#141513" />
    <path d="M27.2 17L28.5 18.3L31 15.8" stroke="#D4FA37" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const GeometricWireSvg: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <polygon points="15,8 28,14 22,26 10,20" stroke="currentColor" strokeWidth="1.3" />
    <line x1="15" y1="8" x2="22" y2="26" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2 2" />
    <ellipse cx="14" cy="34" rx="7" ry="4.5" transform="rotate(-25 14 34)" stroke="currentColor" strokeWidth="1.3" />
    <path d="M32 28L41 38L29 42Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

export const ArrowDiagLeftSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M23 23L9 9M9 9H20M9 9V20" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ArrowUpSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M16 25V7M16 7L8 15M16 7L24 15" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ArrowDiagRightSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M9 23L23 9M23 9H12M23 9V20" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Full-width signature structural square grid strip separating sections across the UI.
 */
export const TileRibbon: React.FC<TileRibbonProps> = ({ variant = 'hero', className = '' }) => {
  // 11-column structural strip on desktop, responsive cleanly on mobile
  const getCells = () => {
    if (variant === 'methodology' || variant === 'reports' || variant === 'submission') {
      return [
        { type: 'empty' },
        { type: 'empty' },
        { type: 'face', bg: 'white' },
        { type: 'empty' },
        { type: 'arrow-nw' },
        { type: 'arrow-n' },
        { type: 'arrow-ne' },
        { type: 'empty' },
        { type: 'fingerprint', bg: 'white' },
        { type: 'empty' },
        { type: 'empty' },
      ];
    }

    // Default 'hero' variant matching Image 2 & 6
    return [
      { type: 'empty' },
      { type: 'empty' },
      { type: 'eye', bg: 'white' },
      { type: 'empty' },
      { type: 'empty' },
      { type: 'globe', bg: 'stipple' },
      { type: 'empty' },
      { type: 'empty' },
      { type: 'face', bg: 'white' },
      { type: 'empty' },
      { type: 'empty' },
    ];
  };

  const cells = getCells();

  return (
    <div className={`w-full border-y border-[#D4D6D0]/80 bg-white/35 backdrop-blur-sm overflow-hidden ${className}`}>
      <div className="max-w-[1440px] mx-auto grid grid-cols-5 sm:grid-cols-9 lg:grid-cols-11 divide-x divide-[#D4D6D0]/80">
        {cells.map((cell, idx) => {
          // Hide outer empty cells on smaller viewports to maintain square proportions
          const hideMobile = (idx < 2 || idx > 8) ? 'hidden lg:flex' : (idx === 3 || idx === 7) ? 'hidden sm:flex' : 'flex';
          const isStipple = cell.bg === 'stipple';

          return (
            <div
              key={idx}
              className={`${hideMobile} aspect-square items-center justify-center transition-colors ${
                isStipple ? 'tile-stipple-lime text-white' : 'bg-white/55 backdrop-blur-sm text-[#141513]'
              }`}
            >
              {cell.type === 'eye' && <EyeLimeSvg className="w-8 h-8 sm:w-9 sm:h-9" />}
              {cell.type === 'globe' && <GlobeLineSvg className="w-8 h-8 sm:w-9 sm:h-9 text-white" />}
              {cell.type === 'face' && <FaceBracketSvg className="w-7 h-7 sm:w-8 sm:h-8" />}
              {cell.type === 'fingerprint' && <FingerprintSvg className="w-7 h-7 sm:w-8 sm:h-8" />}
              {cell.type === 'arrow-nw' && <ArrowDiagLeftSvg className="w-6 h-6 sm:w-7 sm:h-7" />}
              {cell.type === 'arrow-n' && <ArrowUpSvg className="w-6 h-6 sm:w-7 sm:h-7" />}
              {cell.type === 'arrow-ne' && <ArrowDiagRightSvg className="w-6 h-6 sm:w-7 sm:h-7" />}
            </div>
          );
        })}
      </div>
    </div>
  );
};
