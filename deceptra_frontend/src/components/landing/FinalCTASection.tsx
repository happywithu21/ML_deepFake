import React from 'react';
import { ArrowUpRight, Scan } from 'lucide-react';
import { AuthProtectedLink } from '../common/AuthProtectedLink';
import {
  EyeLimeSvg,
  GlobeLineSvg,
  FaceBracketSvg,
  FingerprintSvg,
  LockCheckSvg,
  GeometricWireSvg,
  ArrowDiagLeftSvg,
  ArrowUpSvg,
  ArrowDiagRightSvg
} from '../common/TileRibbon';

/**
 * Framed Pre-Footer CTA Section matching Images 1 & 9 pixel-for-pixel:
 * Top, Left, Right, and Bottom border frame composed of crisp 1px square tiles
 * with stippled black+lime noise gradients, Eye, Face Bracket, Globe, Fingerprint, Padlock,
 * Arrows (↖ ↑ ↗), and 3D wireframe shapes!
 */
export const FinalCTASection: React.FC = () => {
  return (
    <section className="bg-white/52 backdrop-blur-sm border-t border-[#D4D6D0]/85 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Border Frame Row */}
        <div className="grid grid-cols-5 sm:grid-cols-9 lg:grid-cols-11 divide-x divide-[#D4D6D0]/85 border-b border-[#D4D6D0]/85">
          <div className="hidden lg:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="hidden lg:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="aspect-square bg-white/65 flex items-center justify-center">
            <EyeLimeSvg className="w-8 h-8" />
          </div>
          <div className="hidden sm:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="aspect-square bg-[#EFEFE9]/55" />
          <div className="aspect-square tile-stipple-lime text-white flex items-center justify-center">
            <GlobeLineSvg className="w-8 h-8" />
          </div>
          <div className="aspect-square bg-[#EFEFE9]/55" />
          <div className="hidden sm:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="aspect-square bg-white/65 flex items-center justify-center">
            <FingerprintSvg className="w-8 h-8" />
          </div>
          <div className="hidden lg:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="hidden lg:flex aspect-square bg-[#EFEFE9]/55" />
        </div>

        {/* Middle Row: Left Side Tiles + Centered Editorial CTA + Right Side Tiles */}
        <div className="grid grid-cols-1 lg:grid-cols-11 border-b border-[#D4D6D0]/85">
          {/* Left Vertical Column of Tiles (Desktop) */}
          <div className="hidden lg:flex flex-col divide-y divide-[#D4D6D0]/85 border-r border-[#D4D6D0]/85">
            <div className="flex-1 tile-stipple-lime text-white flex items-center justify-center p-3">
              <FaceBracketSvg className="w-8 h-8" />
            </div>
            <div className="flex-1 tile-soft-lime-glow flex items-center justify-center p-3">
              <FingerprintSvg className="w-8 h-8 text-[#141513]" />
            </div>
          </div>

          {/* Center Editorial CTA Area */}
          <div className="lg:col-span-9 bg-[#F7F7F4]/55 backdrop-blur-md py-16 sm:py-24 px-6 text-center flex flex-col items-center justify-center relative">
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#141513] leading-tight mb-4 max-w-2xl">
              Don&apos;t Trust the Appearance.
              <br />
              <span className="lime-highlight mt-1">Verify the Evidence.</span>
            </h2>

            <p className="text-sm sm:text-base text-[#4A4D46] max-w-xl mx-auto mb-8">
              Explore a unified approach to detecting synthetic media and digital deception.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <a
                href="#capabilities"
                onClick={(e) => {
                  e.preventDefault();
                  document.querySelector('#capabilities')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-[4px] bg-white hover:bg-[#EFEFE9] text-[#141513] border border-[#141513] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Scan className="w-3.5 h-3.5" />
                <span>Explore DECEPTRA AI</span>
              </a>

              <AuthProtectedLink
                to="/dashboard"
                className="min-h-[44px] px-6 py-2.5 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Open Dashboard</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#D4FA37]" />
              </AuthProtectedLink>
            </div>
          </div>

          {/* Right Vertical Column of Tiles (Desktop) */}
          <div className="hidden lg:flex flex-col divide-y divide-[#D4D6D0]/85 border-l border-[#D4D6D0]/85">
            <div className="flex-1 bg-white/65 flex items-center justify-center p-3">
              <LockCheckSvg className="w-8 h-8 text-[#141513]" />
            </div>
            <div className="flex-1 tile-stipple-lime text-white flex items-center justify-center p-3">
              <FaceBracketSvg className="w-8 h-8" />
            </div>
          </div>
        </div>

        {/* Bottom Border Frame Row */}
        <div className="grid grid-cols-5 sm:grid-cols-9 lg:grid-cols-11 divide-x divide-[#D4D6D0]/85">
          <div className="aspect-square bg-white/65 flex items-center justify-center">
            <EyeLimeSvg className="w-8 h-8" />
          </div>
          <div className="hidden lg:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="hidden sm:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="aspect-square tile-soft-lime-glow flex items-center justify-center">
            <FaceBracketSvg className="w-8 h-8 text-[#141513]" />
          </div>
          <div className="hidden lg:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="aspect-square bg-white/65 flex items-center justify-center">
            <ArrowDiagLeftSvg className="w-7 h-7" />
          </div>
          <div className="aspect-square bg-white/65 flex items-center justify-center">
            <ArrowUpSvg className="w-7 h-7" />
          </div>
          <div className="aspect-square bg-white/65 flex items-center justify-center">
            <ArrowDiagRightSvg className="w-7 h-7" />
          </div>
          <div className="hidden sm:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="hidden lg:flex aspect-square bg-[#EFEFE9]/55" />
          <div className="aspect-square tile-stipple-lime-corner text-white flex items-center justify-center">
            <GeometricWireSvg className="w-10 h-10" />
          </div>
        </div>
      </div>
    </section>
  );
};
