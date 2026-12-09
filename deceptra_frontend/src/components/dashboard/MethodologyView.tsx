import React from 'react';
import { BookOpen } from 'lucide-react';

export const MethodologyView: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in font-sans">
      <div>
        <div className="inline-flex items-center gap-2 mb-2 text-xs font-mono font-bold text-[#141513]">
          <BookOpen className="w-4 h-4" />
          <span>FORENSIC METHODOLOGY &amp; FOUNDATIONS</span>
        </div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141513] tracking-tight">
          Scientific Principles &amp; <span className="lime-highlight">Detection Mechanics</span>
        </h1>
        <p className="text-xs font-mono text-[#5C5F58] mt-1 tracking-wider uppercase">
          SIGNAL PROCESSING &amp; BIOMECHANICAL GROUND TRUTH
        </p>
      </div>

      <div className="rounded-[6px] surface-glass-grain border border-[#D4D6D0]/90 p-6 lg:p-8 space-y-3">
        <h2 className="font-editorial text-2xl font-semibold text-[#141513]">
          Why DECEPTRA AI Does Not Rely on Black-Box Classification Alone
        </h2>
        <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed">
          Standard classifiers trained on fixed datasets degrade rapidly against new diffusion generators and vocoders. DECEPTRA AI anchors verification in physical camera sensor science, optical geometry, and human biomechanical vocal acoustics.
        </p>
      </div>

      <div className="space-y-5">
        <div className="rounded-[6px] surface-glass-grain border border-[#D4D6D0]/90 p-6 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E6E8E2] pb-3">
            <div className="flex items-center gap-2.5">
              <span className="px-2 py-0.5 rounded-[2px] text-xs font-mono font-bold bg-[#D4FA37] text-[#141513] border border-[#141513]">
                METHOD 01
              </span>
              <h3 className="text-base font-bold text-[#141513]">
                Photo Response Non-Uniformity (PRNU) Silicon Fingerprinting
              </h3>
            </div>
            <span className="text-xs font-mono text-[#6E716A]">SENSOR PHYSICS</span>
          </div>
          <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed">
            Every physical CMOS/CCD camera sensor imparts a deterministic microscopic silicon noise pattern known as PRNU. Diffusion generators synthesize pixels from mathematical Gaussian noise and fail to produce authentic hardware PRNU signatures.
          </p>
          <div className="p-3 rounded-[4px] bg-[#141513] text-[#D4FA37] text-xs font-mono">
            CORRELATION: ρ = Corr(W, K) where W = I − F(I) [Extracted Residual] &amp; K = Sensor Fingerprint.
          </div>
        </div>

        <div className="rounded-[6px] bg-white border border-[#D4D6D0] p-6 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E6E8E2] pb-3">
            <div className="flex items-center gap-2.5">
              <span className="px-2 py-0.5 rounded-[2px] text-xs font-mono font-bold bg-[#D4FA37] text-[#141513] border border-[#141513]">
                METHOD 02
              </span>
              <h3 className="text-base font-bold text-[#141513]">
                2D Fast Fourier Transform (FFT) Power Spectral Density
              </h3>
            </div>
            <span className="text-xs font-mono text-[#6E716A]">FREQUENCY DOMAIN</span>
          </div>
          <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed">
            Transposed convolutions and neural upsamplers introduce periodic grid artifacts (&quot;checkerboard peaks&quot;) visible in 2D spatial frequency space, distinct from organic lens optics.
          </p>
        </div>

        <div className="rounded-[6px] bg-white border border-[#D4D6D0] p-6 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E6E8E2] pb-3">
            <div className="flex items-center gap-2.5">
              <span className="px-2 py-0.5 rounded-[2px] text-xs font-mono font-bold bg-[#D4FA37] text-[#141513] border border-[#141513]">
                METHOD 03
              </span>
              <h3 className="text-base font-bold text-[#141513]">
                Biomechanical Vocal Tract &amp; Laryngeal Micro-Jitter
              </h3>
            </div>
            <span className="text-xs font-mono text-[#6E716A]">ACOUSTIC BIOMETRICS</span>
          </div>
          <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed">
            Natural human vocal folds exhibit cycle-to-cycle fundamental frequency variations (jitter 0.5%–1.2%). Neural vocoders frequently lock fundamental frequencies with unnaturally flat micro-jitter (&lt; 0.005%).
          </p>
        </div>
      </div>
    </div>
  );
};
