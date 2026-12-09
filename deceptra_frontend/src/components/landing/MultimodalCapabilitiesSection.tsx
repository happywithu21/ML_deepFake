import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Video,
  Mic,
  MessageSquareWarning,
  CheckCircle2,
  ArrowRight,
  Search,
  Fingerprint,
  X
} from 'lucide-react';
import { MetricBadge } from '../common/MetricBadge';
import { AuthProtectedLink } from '../common/AuthProtectedLink';

export const MultimodalCapabilitiesSection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<number>(0);
  const [learnMoreModal, setLearnMoreModal] = useState<number | null>(null);

  const capabilities = [
    {
      id: '01',
      title: 'Image Intelligence',
      badge: 'Visual & Optical Layer',
      shortDesc: 'Analyse images for synthetic generation and visual manipulation indicators.',
      detailedDesc:
        'Evaluates physical optical consistency, 2D Fast Fourier Transform (FFT) high-frequency checkerboard artifacts, and camera sensor Photo Response Non-Uniformity (PRNU) to uncover diffusion-based synthesis.',
      forensicMethods: [
        'Raytraced Corneal Specular Reflection Analysis',
        '2D-FFT Spatial Power Spectrum Checkerboard Inspection',
        'Hardware CMOS Sensor PRNU Fingerprinting',
        'Micro-pore Epidermal & Auricular Boundary Integrity'
      ],
      icon: ImageIcon
    },
    {
      id: '02',
      title: 'Video Forensics',
      badge: 'Temporal & Motion Layer',
      shortDesc: 'Inspect video frames and temporal inconsistencies to identify potential manipulation.',
      detailedDesc:
        'Monitors frame-to-frame optical flow vectors, facial landmark bounding continuity, involuntary biological eye blink kinematics, and micro-temporal audio-visual lip sync (AV-Sync) alignment.',
      forensicMethods: [
        'Inter-frame Motion Vector Optical Flow Warping',
        'Audio-Visual Phoneme-to-Viseme Delay Tracking (+/- 15ms)',
        'Involuntary Micro-Saccade & Eyelid Blink Kinematics',
        'MPEG Re-encoding Residue & Quantization Analysis'
      ],
      icon: Video
    },
    {
      id: '03',
      title: 'Audio Intelligence',
      badge: 'Acoustic & Biometric Layer',
      shortDesc: 'Analyse voice recordings, synthetic speech, and potential voice cloning indicators.',
      detailedDesc:
        'Dissects acoustic micro-pitch jitter, formant dispersion transitions, neural vocoder harmonic cutoffs, and the presence of natural human respiratory inhalations.',
      forensicMethods: [
        'Neural Vocoder Harmonic Spectrum Discontinuity',
        'Vocal Fold Micro-Tremor & Acoustic Jitter (< 0.001%)',
        'Zero-Shot Voice Cloner Formant Step Residuals',
        'Aerodynamic Lung Flow & Subconscious Micro-Breaths'
      ],
      icon: Mic
    },
    {
      id: '04',
      title: 'Scam Intelligence',
      badge: 'Linguistic & Cognitive Layer',
      shortDesc: 'Identify phishing, impersonation, fraudulent messages, and social-engineering patterns.',
      detailedDesc:
        'Detects psychological coercion tactics, artificial deadline compression, channel isolation attempts, and malicious domain homoglyphs across SMS, email, chats, and URLs.',
      forensicMethods: [
        'Psychological Coercion & Urgency Vector Scoring',
        'Out-of-Band Channel Blockade Identification',
        'Homoglyph & Punycode Typosquatting Decomposition',
        'Brand Authority Impersonation Cues & Synthetic Pretexts'
      ],
      icon: MessageSquareWarning
    }
  ];

  const currentCap = capabilities[activeTab];

  return (
    <section id="capabilities" className="py-20 sm:py-24 bg-[#EFEFE9]/60 backdrop-blur-sm border-b border-[#D4D6D0]/85">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Editorial Heading */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#141513] leading-tight mb-3">
            One Intelligence Layer. <span className="lime-highlight">Multiple Vectors.</span>
          </h2>
          <p className="text-sm text-[#5C5F58]">
            DECEPTRA AI analyzes four primary modalities through a unified cross-modal forensic pipeline.
          </p>
        </div>

        {/* 4 Square-Bordered Interactive Selector Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#D4D6D0] surface-glass-grain rounded-[6px] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[#D4D6D0] mb-8">
          {capabilities.map((cap, index) => {
            const Icon = cap.icon;
            const isActive = activeTab === index;
            return (
              <button
                key={cap.id}
                onClick={() => setActiveTab(index)}
                className={`p-5 text-left transition-all flex flex-col justify-between ${
                  isActive
                    ? 'bg-[#141513] text-white'
                    : 'bg-transparent text-[#141513] hover:bg-white/50'
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div
                    className={`w-8 h-8 rounded-[4px] flex items-center justify-center border ${
                      isActive
                        ? 'bg-[#D4FA37] text-[#141513] border-[#D4FA37]'
                        : 'bg-[#F7F7F4] text-[#141513] border-[#D4D6D0]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className={`text-xs font-mono font-bold ${
                      isActive ? 'text-[#D4FA37]' : 'text-[#82857D]'
                    }`}
                  >
                    {cap.id}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold mb-1">{cap.title}</h3>
                  <p className={`text-[11px] font-mono ${isActive ? 'text-[#D4FA37]' : 'text-[#5C5F58]'}`}>
                    {cap.badge}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Capability Glass Panel */}
        <div className="surface-glass-grain border border-[#D4D6D0]/90 rounded-[6px] p-6 sm:p-8 shadow-[0_6px_24px_rgba(20,21,19,0.05)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Info */}
            <div className="lg:col-span-6 space-y-5">
              <div className="flex items-center gap-3">
                <MetricBadge label={currentCap.badge} variant="lime" size="sm" />
                <span className="text-xs font-mono text-[#6E716A]">VECTOR {currentCap.id}</span>
              </div>

              <div>
                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#141513] mb-2">
                  {currentCap.title}
                </h3>
                <p className="text-sm font-semibold text-[#141513] mb-2">
                  {currentCap.shortDesc}
                </p>
                <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed">
                  {currentCap.detailedDesc}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {currentCap.forensicMethods.map((method, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#141513] shrink-0 mt-0.5" />
                    <span className="text-[11px] text-[#141513] font-medium leading-snug">
                      {method}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => setLearnMoreModal(activeTab)}
                  className="min-h-[42px] px-4 py-2 rounded-[4px] text-xs font-semibold bg-white hover:bg-[#EFEFE9] text-[#141513] border border-[#141513] inline-flex items-center gap-2 transition-colors"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Technical Deep Dive</span>
                </button>

                <AuthProtectedLink
                  to={activeTab === 3 ? '/dashboard/scam' : '/dashboard/media'}
                  className="min-h-[42px] px-4 py-2 rounded-[4px] text-xs font-semibold bg-[#141513] hover:bg-[#292B27] text-white inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Launch In Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#D4FA37]" />
                </AuthProtectedLink>
              </div>
            </div>

            {/* Right Interactive Forensic Telemetry Card */}
            <div className="lg:col-span-6">
              <div className="rounded-[10px] glass-dark text-white p-5 border border-white/20">
                <div className="flex items-center justify-between border-b border-white/15 pb-3 mb-4 text-xs font-mono">
                  <div className="flex items-center gap-2 text-[#D4FA37]">
                    <Fingerprint className="w-4 h-4" />
                    <span>FORENSIC TELEMETRY FEED</span>
                  </div>
                  <span className="text-[10px] text-[#9DA097]">SAMPLE_0{activeTab + 1}</span>
                </div>

                {activeTab === 0 && (
                  <div className="space-y-4">
                    <div className="h-48 rounded-[6px] bg-black/35 border border-white/10 p-4 flex flex-col justify-between">
                      <div className="flex justify-between text-[11px] font-mono text-[#B0B3AA]">
                        <span>2D-FFT Radial Spectral Power</span>
                        <span className="text-[#D4FA37] font-bold">PEAK: 0.42 kHz</span>
                      </div>
                      <svg viewBox="0 0 360 95" className="w-full h-24 overflow-visible">
                        <defs>
                          <linearGradient id="fftCurveGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#D4FA37" stopOpacity="0.48" />
                            <stop offset="100%" stopColor="#D4FA37" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>
                        <line x1="0" y1="80" x2="360" y2="80" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
                        <line x1="0" y1="45" x2="360" y2="45" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                        <path
                          d="M0 78 C 35 76, 65 68, 95 62 C 120 58, 138 14, 155 12 C 172 10, 188 64, 218 68 C 245 72, 260 28, 275 26 C 292 24, 315 72, 360 76 L 360 88 L 0 88 Z"
                          fill="url(#fftCurveGrad)"
                        />
                        <path
                          d="M0 78 C 35 76, 65 68, 95 62 C 120 58, 138 14, 155 12 C 172 10, 188 64, 218 68 C 245 72, 260 28, 275 26 C 292 24, 315 72, 360 76"
                          fill="none"
                          stroke="#D4FA37"
                          strokeWidth="2.2"
                        />
                        <circle cx="155" cy="12" r="4.5" fill="#F08A24" stroke="#FFFFFF" strokeWidth="1.4" />
                        <circle cx="275" cy="26" r="4" fill="#D4FA37" stroke="#141513" strokeWidth="1.2" />
                      </svg>
                      <div className="flex justify-between text-[10px] font-mono text-[#D4FA37]">
                        <span>PRNU SILICON: ABSENT</span>
                        <span>CHECKERBOARD: FLAGGED</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 1 && (
                  <div className="space-y-4">
                    <div className="h-48 rounded-[6px] bg-black/35 border border-white/10 p-4 flex flex-col justify-between">
                      <div className="flex justify-between text-[11px] font-mono text-[#B0B3AA]">
                        <span>Inter-Frame Optical Flow Delta</span>
                        <span className="text-[#D4FA37] font-bold">Δ 3.42 MSE (WARPED)</span>
                      </div>
                      <svg viewBox="0 0 360 95" className="w-full h-24 overflow-visible">
                        <rect x="92" y="8" width="150" height="76" fill="rgba(212,250,55,0.12)" stroke="#D4FA37" strokeOpacity="0.45" strokeDasharray="3 3" rx="4" />
                        <path
                          d="M0 74 L 40 72 L 75 70 L 105 32 L 135 16 L 168 24 L 198 14 L 235 42 L 265 69 L 315 72 L 360 74"
                          fill="none"
                          stroke="#D4FA37"
                          strokeWidth="2.3"
                          strokeLinejoin="round"
                        />
                        <text x="167" y="6" textAnchor="middle" className="fill-[#D4FA37] text-[9px] font-mono font-bold">
                          FACE SWAP ANOMALY (FR 42–118)
                        </text>
                      </svg>
                      <div className="flex justify-between text-[10px] font-mono text-[#D4FA37]">
                        <span>AV LIP-SYNC: +140ms</span>
                        <span>BLINK RATE: 2.7 / MIN</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 2 && (
                  <div className="space-y-4">
                    <div className="h-48 rounded-[6px] bg-black/35 border border-white/10 p-4 flex flex-col justify-between">
                      <div className="flex justify-between text-[11px] font-mono text-[#B0B3AA]">
                        <span>Acoustic Harmonic Formant Decay</span>
                        <span className="text-[#D4FA37] font-bold">0.002% JITTER (CLONE)</span>
                      </div>
                      <svg viewBox="0 0 360 95" className="w-full h-24 overflow-visible">
                        <defs>
                          <linearGradient id="audioSpecGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#F08A24" stopOpacity="0.55" />
                            <stop offset="100%" stopColor="#D4FA37" stopOpacity="0.05" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M0 82 Q 30 34, 65 28 T 135 20 T 205 18 T 255 78 L 360 80 L 360 88 L 0 88 Z"
                          fill="url(#audioSpecGrad)"
                        />
                        <path
                          d="M0 82 Q 30 34, 65 28 T 135 20 T 205 18 T 255 78 L 360 80"
                          fill="none"
                          stroke="#D4FA37"
                          strokeWidth="2.2"
                        />
                        <line x1="255" y1="10" x2="255" y2="85" stroke="#F08A24" strokeDasharray="3 3" strokeWidth="1.5" />
                        <text x="260" y="22" className="fill-[#F08A24] text-[9px] font-mono font-bold">16 kHz CUTOFF</text>
                      </svg>
                      <div className="flex justify-between text-[10px] font-mono text-[#D4FA37]">
                        <span>FORMANTS: STEP ARTIFACT</span>
                        <span>BREATH: ABSENT</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 3 && (
                  <div className="space-y-4">
                    <div className="h-48 rounded-[6px] bg-black/35 border border-white/10 p-4 flex flex-col justify-between">
                      <div className="flex justify-between text-[11px] font-mono text-[#B0B3AA]">
                        <span>Linguistic Coercion Parser</span>
                        <span className="text-[#D4FA37] font-bold">THREAT SCORE: 98/100</span>
                      </div>
                      <div className="p-3 rounded bg-black/50 border border-white/15 text-xs text-white my-auto space-y-1.5">
                        <p>
                          <span className="bg-[#D4FA37] text-[#141513] px-1 font-mono font-bold text-[11px]">
                            &quot;Urgent wire transfer&quot;
                          </span>{' '}
                          before 2PM today.{' '}
                          <span className="bg-[#EF4444] text-white px-1 font-mono text-[11px]">
                            &quot;Unable to take phone calls&quot;
                          </span>
                        </p>
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-[#D4FA37]">
                        <span>HOMOGLYPH: DETECTED</span>
                        <span>BEC PATTERN: CONFIRMED</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Learn More Technical Deep Dive Modal */}
      {learnMoreModal !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="max-w-lg w-full rounded-[6px] bg-white border border-[#141513] p-6 shadow-2xl relative">
            <button
              onClick={() => setLearnMoreModal(null)}
              className="absolute top-4 right-4 text-[#5C5F58] hover:text-[#141513] p-1"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-4">
              <MetricBadge label={capabilities[learnMoreModal].badge} variant="lime" size="sm" />
              <h4 className="font-editorial text-2xl font-semibold text-[#141513] mt-2">
                {capabilities[learnMoreModal].title}
              </h4>
            </div>

            <p className="text-sm text-[#4A4D46] leading-relaxed mb-4">
              {capabilities[learnMoreModal].detailedDesc}
            </p>

            <div className="space-y-2 mb-6 p-4 bg-[#F7F7F4] border border-[#D4D6D0] rounded-[4px]">
              <span className="text-[11px] font-mono font-bold text-[#141513] uppercase block mb-2">
                Analytical Pipeline Criteria:
              </span>
              {capabilities[learnMoreModal].forensicMethods.map((m, i) => (
                <div key={i} className="text-xs text-[#141513] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#141513]" />
                  <span>{m}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setLearnMoreModal(null)}
                className="px-4 py-2 rounded-[4px] text-xs font-semibold border border-[#D4D6D0] text-[#141513] hover:bg-[#F3F4F0]"
              >
                Close
              </button>
              <AuthProtectedLink
                to={learnMoreModal === 3 ? '/dashboard/scam' : '/dashboard/media'}
                onClick={() => setLearnMoreModal(null)}
                className="px-4 py-2 rounded-[4px] text-xs font-semibold bg-[#141513] text-white hover:bg-[#292B27]"
              >
                Open In Dashboard →
              </AuthProtectedLink>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
