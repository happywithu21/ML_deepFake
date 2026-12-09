import React from 'react';
import { Eye } from 'lucide-react';
import heroPortrait from '../../assets/hero-portrait.jpg';
import repoExec from '../../assets/repo-exec.jpg';
import repoBriefing from '../../assets/repo-briefing.jpg';
import repoVoice from '../../assets/repo-voice.jpg';
import repoIdentity from '../../assets/repo-identity.jpg';

interface HeroScannerIllustrationProps {
  activeLayer?: 'image' | 'audio' | 'scam';
}

export const HeroScannerIllustration: React.FC<HeroScannerIllustrationProps> = ({
  activeLayer = 'image'
}) => {
  return (
    <div className="relative w-full max-w-[440px] mx-auto select-none">
      <div className="relative bg-[#141513] border-[1.8px] border-[#141513] rounded-2xl rounded-tr-[72px] overflow-hidden shadow-[8px_8px_0px_rgba(20,21,19,0.12)]">
        {/* Top Forensic Telemetry Strip (padded right clear of 72px corner curve) */}
        <div className="pl-4 pr-14 py-2.5 bg-[#1C1D1A] border-b border-white/10 flex items-center justify-between text-[10px] font-mono text-[#D4D6D0]">
          <span className="inline-flex items-center gap-1.5 text-[#D4FA37] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D4FA37] animate-pulse" />
            BIOMETRIC FACIAL SCAN
          </span>
          <span className="text-[#9DA097]">
            {activeLayer === 'image'
              ? '68-PT MESH // PRNU'
              : activeLayer === 'audio'
              ? 'VOICE // AV-SYNC'
              : 'IDENTITY // SPOOF'}
          </span>
        </div>

        {/* Studio Portrait + Precision SVG Facial Landmark Wireframe Overlay */}
        <div className="relative w-full aspect-[4/4.3] bg-[#141513] overflow-hidden">
          <img
            src={heroPortrait}
            alt="Biometric facial deepfake verification scan"
            decoding="sync"
            fetchPriority="high"
            className="w-full h-full object-cover object-top brightness-110 contrast-110"
          />

          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#141513] to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#D4FA37]/90 to-transparent pointer-events-none animate-scanline" />

          <svg
            viewBox="0 0 360 390"
            fill="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="180" cy="196" r="146" stroke="#D4FA37" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="6 4" />
            <circle cx="180" cy="196" r="126" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="0.9" />
            <circle cx="294" cy="100" r="3.5" fill="#D4FA37" />
            <circle cx="52" cy="266" r="3" fill="#D4FA37" fillOpacity="0.7" />

            <g stroke="#D4FA37" strokeWidth="0.95" strokeOpacity="0.9">
              <polygon points="180,116 134,136 180,148 226,136" fill="none" />
              <line x1="180" y1="116" x2="180" y2="148" />
              <polyline points="114,164 134,136 154,158 180,148 206,158 226,136 246,164" />
              <polyline points="122,163 144,156 165,162" stroke="#FFFFFF" strokeOpacity="0.88" />
              <polyline points="195,162 216,156 238,163" stroke="#FFFFFF" strokeOpacity="0.88" />
              <polygon points="125,180 143,173 161,180 143,186" fill="none" stroke="#D4FA37" strokeWidth="1.25" />
              <polygon points="199,180 217,173 235,180 217,186" fill="none" stroke="#D4FA37" strokeWidth="1.25" />
              <line x1="180" y1="148" x2="180" y2="214" />
              <polygon points="165,162 180,214 195,162" fill="none" />
              <polygon points="160,218 180,211 200,218 180,226" fill="none" />
              <line x1="114" y1="164" x2="112" y2="208" />
              <line x1="246" y1="164" x2="248" y2="208" />
              <line x1="112" y1="208" x2="160" y2="218" />
              <line x1="248" y1="208" x2="200" y2="218" />
              <line x1="125" y1="180" x2="112" y2="208" />
              <line x1="235" y1="180" x2="248" y2="208" />
              <line x1="143" y1="186" x2="160" y2="218" />
              <line x1="217" y1="186" x2="200" y2="218" />
              <polygon points="148,251 180,244 212,251 180,262" fill="none" stroke="#D4FA37" strokeWidth="1.15" />
              <line x1="160" y1="218" x2="148" y2="251" />
              <line x1="200" y1="218" x2="212" y2="251" />
              <line x1="180" y1="226" x2="180" y2="244" />
              <polyline points="112,208 124,250 148,278 180,292 212,278 236,250 248,208" stroke="#FFFFFF" strokeOpacity="0.85" />
              <line x1="124" y1="250" x2="148" y2="251" />
              <line x1="236" y1="250" x2="212" y2="251" />
              <line x1="148" y1="278" x2="180" y2="262" />
              <line x1="212" y1="278" x2="180" y2="262" />
            </g>

            <g fill="#D4FA37">
              {[
                [180, 116], [134, 136], [180, 148], [226, 136],
                [114, 164], [144, 156], [165, 162], [195, 162], [216, 156], [246, 164],
                [143, 180], [217, 180],
                [112, 208], [160, 218], [180, 214], [200, 218], [248, 208],
                [148, 251], [180, 244], [212, 251], [180, 262],
                [124, 250], [148, 278], [180, 292], [212, 278], [236, 250]
              ].map(([cx, cy], idx) => (
                <circle key={idx} cx={cx} cy={cy} r="2.2" />
              ))}
            </g>
          </svg>

          <div className="absolute bottom-3 inset-x-3 flex items-center justify-between text-[10px] font-mono bg-[#141513]/85 backdrop-blur-xs border border-white/15 px-3 py-1.5 rounded-[4px] text-white">
            <span>CORNEAL REFLECTION: ALIGNED</span>
            <span className="text-[#D4FA37] font-bold">LIVENESS: VERIFIED</span>
          </div>
        </div>
      </div>

      <div className="absolute -left-2 sm:-left-5 bottom-16 bg-white border border-[#141513] shadow-[3px_3px_0px_#141513] rounded-full px-3.5 py-1.5 flex items-center gap-2 text-xs font-semibold text-[#141513] z-10">
        <Eye className="w-3.5 h-3.5 text-[#141513]" />
        <span>Vigilance</span>
      </div>

      <div className="absolute -right-2 sm:-right-4 top-16 bg-white border border-[#141513] shadow-[3px_3px_0px_#141513] rounded-full px-3.5 py-1.5 flex items-center gap-2 text-xs font-semibold text-[#141513] z-10">
        <span className="w-2 h-2 rounded-full bg-[#B5EB16] ring-2 ring-[#D4FA37] animate-pulse" />
        <span>Monitoring</span>
      </div>
    </div>
  );
};

export const MappingBinocularsIllustration: React.FC = () => (
  <div className="w-full max-w-[360px] mx-auto select-none">
    <svg viewBox="0 0 320 200" fill="none" className="w-full h-auto text-[#141513]" xmlns="http://www.w3.org/2000/svg">
      <rect x="35" y="18" width="210" height="125" rx="4" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.6" />
      <rect x="35" y="18" width="210" height="22" rx="4" fill="#D4FA37" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="50" cy="29" r="3" fill="currentColor" />
      <circle cx="62" cy="29" r="3" fill="currentColor" />

      <rect x="75" y="38" width="210" height="125" rx="4" fill="#141513" stroke="currentColor" strokeWidth="1.6" />
      <rect x="75" y="38" width="210" height="22" rx="4" fill="#D4FA37" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="90" cy="49" r="3" fill="currentColor" />
      <circle cx="102" cy="49" r="3" fill="currentColor" />

      <path d="M115 80L118 87L125 90L118 93L115 100L112 93L105 90L112 87Z" stroke="#D4FA37" strokeWidth="1.2" />
      <path d="M250 110L252 115L257 117L252 119L250 124L248 119L243 117L248 115Z" stroke="#FFFFFF" strokeWidth="1.2" />

      <circle cx="155" cy="115" r="24" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="155" cy="115" r="15" fill="#D4FA37" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="205" cy="115" r="24" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="205" cy="115" r="15" fill="#D4FA37" stroke="currentColor" strokeWidth="1.8" />
      <rect x="173" y="109" width="14" height="12" fill="#FFFFFF" stroke="currentColor" strokeWidth="2" />

      <path d="M126 115C120 128 122 162 132 182H165C165 162 162 145 155 138" fill="#FFFFFF" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M234 115C240 128 238 162 228 182H195C195 162 198 145 205 138" fill="#FFFFFF" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  </div>
);

export const IsometricMonitorIllustration: React.FC = () => (
  <div className="w-full max-w-[300px] mx-auto select-none">
    <svg viewBox="0 0 260 210" fill="none" className="w-full h-auto text-[#141513]" xmlns="http://www.w3.org/2000/svg">
      <path d="M95 25L205 70V145L95 100V25Z" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M104 38L196 76V134L104 96V38Z" fill="#F7F7F4" stroke="currentColor" strokeWidth="1.2" />
      <path d="M120 73C135 62 162 72 178 96C162 106 135 96 120 73Z" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="149" cy="84" r="9" fill="#D4FA37" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="149" cy="84" r="3.5" fill="currentColor" />

      <path d="M95 100L205 145L140 185L30 140L95 100Z" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M88 142L122 156L106 167L72 153L88 142Z" fill="#D4FA37" stroke="currentColor" strokeWidth="1.3" />
      <path d="M55 128L125 157" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
    </svg>
  </div>
);

export type PhotoVariant = 'exec' | 'briefing' | 'voice' | 'identity' | 'hero';

const PHOTO_MAP: Record<PhotoVariant, string> = {
  exec: repoExec,
  briefing: repoBriefing,
  voice: repoVoice,
  identity: repoIdentity,
  hero: heroPortrait
};

/**
 * Real Human Photography Thumbnails matching Reference Screenshots 2 & 6:
 * Displays actual human portraits/scenes overlaid with forensic bounding boxes,
 * facial arrows, waveform bars, or diagonal DEEPFAKE // SYNTHETIC caution tape.
 */
export const CaseThumbnailArtwork: React.FC<{
  type: 'image' | 'video' | 'audio' | 'scam';
  riskLevel: string;
  photoVariant?: PhotoVariant;
  tapeLabel?: string;
}> = ({ type, riskLevel, photoVariant = 'exec', tapeLabel = 'DEEPFAKE // SYNTHETIC' }) => {
  const isDanger = riskLevel === 'critical' || riskLevel === 'high';
  const imgSrc = PHOTO_MAP[photoVariant] || repoExec;

  return (
    <div className="relative w-full h-44 bg-[#1B1D19] overflow-hidden border-t border-[#D4D6D0] select-none">
      {/* Real Human Photography Backdrop */}
      <img
        src={imgSrc}
        alt="Forensic case human subject thumbnail"
        className="w-full h-full object-cover object-[50%_26%] filter contrast-105"
      />

      {/* Subtle top-bottom darkening gradient for telemetry contrast */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/30 pointer-events-none" />

      {/* Modality-Specific Forensic Overlay */}
      {type === 'video' && (
        <svg viewBox="0 0 240 130" className="absolute inset-0 w-full h-full pointer-events-none">
          <rect x="86" y="18" width="68" height="70" fill="none" stroke="#D4FA37" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M56 44H80M80 44L75 40M80 44L75 48" stroke="#D4FA37" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M56 60H80M80 60L75 56M80 60L75 64" stroke="#D4FA37" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}

      {type === 'image' && (
        <svg viewBox="0 0 240 130" className="absolute inset-0 w-full h-full pointer-events-none">
          <circle cx="120" cy="54" r="34" fill="none" stroke="#D4FA37" strokeWidth="1.1" strokeDasharray="3 3" />
          <line x1="78" y1="54" x2="162" y2="54" stroke="#D4FA37" strokeWidth="0.7" opacity="0.65" />
          <line x1="120" y1="14" x2="120" y2="94" stroke="#D4FA37" strokeWidth="0.7" opacity="0.65" />
        </svg>
      )}

      {type === 'audio' && (
        <div className="absolute bottom-2 inset-x-3 flex items-end gap-0.5 h-8 pointer-events-none">
          {[35, 70, 45, 90, 65, 30, 80, 100, 75, 40, 85, 60, 95, 50, 70, 88, 45, 30, 65, 85].map((h, idx) => (
            <div
              key={idx}
              style={{ height: `${h}%` }}
              className={`flex-1 rounded-xs ${idx >= 6 && idx <= 13 ? 'bg-[#D4FA37]' : 'bg-white/70'}`}
            />
          ))}
        </div>
      )}

      {type === 'scam' && (
        <div className="absolute bottom-2 inset-x-2 p-2 rounded-[3px] bg-white/95 text-[#141513] border border-[#141513] font-mono text-[9px] shadow-md pointer-events-none">
          <span className="inline-block bg-[#D4FA37] px-1 font-bold mr-1">ALERT</span>
          Urgent verification link • Spoofed identity
        </div>
      )}

      {/* Top Left Telemetry Tag */}
      <span className="absolute top-2 left-2 px-1.5 py-0.5 bg-[#141513]/85 text-[#D4FA37] font-mono text-[9px] rounded-[2px] border border-[#D4FA37]/40">
        {type === 'video'
          ? 'FRAME 042 // WARP'
          : type === 'image'
          ? 'PRNU // 2D-FFT'
          : type === 'audio'
          ? 'VOCODER // JITTER'
          : 'NLP // COERCION'}
      </span>

      {/* Signature Diagonal Caution Tape Overlay matching Reference Screenshots 2 & 6 */}
      {isDanger && type !== 'scam' && (
        <div className="absolute inset-x-[-20%] top-[62%] -translate-y-1/2 rotate-[-8deg] h-6 caution-tape flex items-center justify-around shadow-md border-y border-[#141513]">
          <span className="bg-[#141513] text-[#D4FA37] px-2 py-0.5 text-[8px] font-mono font-bold tracking-widest uppercase">
            {tapeLabel}
          </span>
          <span className="bg-[#D4FA37] text-[#141513] px-2 py-0.5 text-[8px] font-mono font-bold tracking-widest uppercase">
            FLAGGED
          </span>
        </div>
      )}
    </div>
  );
};
