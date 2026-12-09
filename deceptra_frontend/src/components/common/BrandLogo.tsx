import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  theme?: 'light' | 'dark';
  showTagline?: boolean;
  iconOnly?: boolean;
  animated?: boolean;
  className?: string;
}

/**
 * Bespoke architectural Deceptra AI emblem:
 * Chamfered verification aperture "D" housing a split-prism scan diagonal
 * and Acid-Lime focal iris pupil.
 */
export const BrandMarkSvg: React.FC<{
  className?: string;
  animated?: boolean;
}> = ({ className = 'w-5 h-5', animated = false }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {/* Chamfered Structural "D" Outer Frame */}
    <path
      d="M7 6H19.5C25.5 6 30 10.6 30 18C30 25.4 25.5 30 19.5 30H7V6Z"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
      className={animated ? 'logo-draw-frame' : ''}
    />
    {/* Left Optical Pillars / Calibration spine */}
    <line x1="11.5" y1="10.5" x2="11.5" y2="25.5" stroke="#D4FA37" strokeWidth="1.9" strokeLinecap="round" />
    {/* Split Prism Scan Diagonal */}
    <path
      d="M14.5 23.5L24.5 12.5"
      stroke="#D4FA37"
      strokeWidth="1.7"
      strokeLinecap="round"
      className={animated ? 'logo-draw-beam' : ''}
    />
    {/* Precision Iris Ring + Acid-Lime Pupil */}
    <circle
      cx="19.5"
      cy="18"
      r="4.2"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeOpacity="0.85"
    />
    <circle
      cx="19.5"
      cy="18"
      r="2.1"
      fill="#D4FA37"
      className={animated ? 'logo-pulse-pupil' : ''}
    />
    {/* Micro Corner Verification Reticle */}
    <circle cx="27.2" cy="8.8" r="1.4" fill="#D4FA37" />
  </svg>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  theme = 'light',
  showTagline = false,
  iconOnly = false,
  animated = false,
  className = ''
}) => {
  const sizes = {
    sm: { box: 'w-7 h-7', svg: 'w-5 h-5', title: 'text-base', pill: 'text-[9.5px]' },
    md: { box: 'w-8.5 h-8.5', svg: 'w-5.5 h-5.5', title: 'text-[19px]', pill: 'text-[10px]' },
    lg: { box: 'w-11 h-11', svg: 'w-7 h-7', title: 'text-2xl', pill: 'text-[11px]' },
    xl: { box: 'w-16 h-16', svg: 'w-10 h-10', title: 'text-3xl', pill: 'text-xs' }
  };

  const s = sizes[size];
  const isDark = theme === 'dark';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${s.box} flex items-center justify-center rounded-[5px] rounded-tr-[11px] border shrink-0 transition-transform duration-300 group-hover:scale-105 ${
          isDark
            ? 'bg-[#1D1E1B] border-[#D4FA37]/55 text-white shadow-[0_0_20px_rgba(212,250,55,0.12)]'
            : 'bg-[#141513] border-[#141513] text-white shadow-[2px_2px_0px_#D4FA37]'
        }`}
      >
        <BrandMarkSvg className={s.svg} animated={animated} />
      </div>

      {!iconOnly && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-editorial font-semibold tracking-tight ${s.title} ${
                isDark ? 'text-white' : 'text-[#141513]'
              }`}
            >
              Deceptra
            </span>
            <span
              className={`inline-block bg-[#D4FA37] text-[#141513] px-1.5 py-[2.5px] rounded-[2px] border border-[#141513]/20 font-mono font-bold leading-none ${s.pill}`}
            >
              AI
            </span>
          </div>
          {showTagline && (
            <span
              className={`font-mono uppercase tracking-[0.16em] mt-1 text-[8.5px] ${
                isDark ? 'text-[#9DA097]' : 'text-[#5C5F58]'
              }`}
            >
              Multimodal Forensics
            </span>
          )}
        </div>
      )}
    </div>
  );
};
