import React, { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo';

/**
 * Ultra-fast (~440ms) minimal boot sequence that runs on initial page load
 * without delaying hero interactive render.
 */
export const AppPreloader: React.FC = () => {
  const [phase, setPhase] = useState<'loading' | 'exiting' | 'done'>('loading');
  const [progress, setProgress] = useState(32);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const t = setTimeout(() => setPhase('done'), 100);
      return () => clearTimeout(t);
    }

    const t1 = setTimeout(() => setProgress(78), 80);
    const t2 = setTimeout(() => setProgress(100), 190);
    const tExit = setTimeout(() => setPhase('exiting'), 280);
    const tDone = setTimeout(() => setPhase('done'), 460);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(tExit);
      clearTimeout(tDone);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      role="status"
      aria-label="Loading DECEPTRA AI"
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#F4F4EF]/95 backdrop-blur-2xl transition-all duration-180 ease-out pointer-events-none select-none ${
        phase === 'exiting' ? 'opacity-0 scale-[1.01]' : 'opacity-100 scale-100'
      }`}
    >
      <div className="bg-grain-overlay opacity-100" />
      <div className="bg-editorial-grid opacity-55" />

      <span className="fixed top-5 left-5 sm:top-7 sm:left-8 text-[10px] font-mono tracking-[0.18em] text-[#5C5F58]">
        DECEPTRA // CORE
      </span>
      <span className="fixed top-5 right-5 sm:top-7 sm:right-8 text-[10px] font-mono tracking-[0.14em] text-[#141513] bg-[#D4FA37] px-2 py-0.5 rounded-[2px] border border-[#141513]">
        FORENSIC BOOT
      </span>

      <div className="relative z-10 flex flex-col items-center gap-4 px-6">
        <div className="preloader-reveal">
          <BrandLogo size="xl" theme="light" showTagline={true} animated={true} />
        </div>

        <div className="w-48 sm:w-56 space-y-1.5">
          <div className="h-[2.5px] w-full bg-[#D5D7D0] overflow-hidden rounded-full">
            <div
              className="h-full bg-[#141513] transition-all duration-150 ease-out relative"
              style={{ width: `${progress}%` }}
            >
              <span className="absolute right-0 top-0 bottom-0 w-6 bg-[#D4FA37]" />
            </div>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-[#5C5F58]">
            <span>READYING AGENT</span>
            <span className="text-[#141513] font-bold">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
