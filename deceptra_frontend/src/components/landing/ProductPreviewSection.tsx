import React, { useState } from 'react';
import {
  LayoutDashboard,
  Scan,
  ShieldCheck,
  MessageSquareWarning,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import { MetricBadge } from '../common/MetricBadge';
import { AuthProtectedLink } from '../common/AuthProtectedLink';
import { ForensicTelemetryChart } from '../common/ForensicTelemetryChart';
import { RiskDistributionChart } from '../common/RiskDistributionChart';

const PREVIEW_TELEMETRY = [
  { day: '01', auth: 64, flag: 12 },
  { day: '02', auth: 78, flag: 16 },
  { day: '03', auth: 92, flag: 21 },
  { day: '04', auth: 112, flag: 18 },
  { day: '05', auth: 96, flag: 29 },
  { day: '06', auth: 124, flag: 34 },
  { day: '07', auth: 118, flag: 22 },
  { day: '08', auth: 136, flag: 27 },
  { day: '09', auth: 108, flag: 19 },
  { day: '10', auth: 94, flag: 38 },
  { day: '11', auth: 128, flag: 31 },
  { day: '12', auth: 148, flag: 42 },
  { day: '13', auth: 134, flag: 28 },
  { day: '14', auth: 144, flag: 36 }
];

export const ProductPreviewSection: React.FC = () => {
  const [activePreview, setActivePreview] = useState<'overview' | 'media' | 'result' | 'scam'>('overview');

  return (
    <section className="py-20 sm:py-24 bg-[#EFEFE9]/58 backdrop-blur-sm border-b border-[#D4D6D0]/85">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
          <div className="max-w-2xl">
            <span className="inline-block px-2.5 py-0.5 bg-[#D4FA37] text-[#141513] text-[11px] font-mono font-bold uppercase tracking-wider mb-3 rounded-[2px]">
              APPLICATION WORKSPACE PREVIEW
            </span>
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#141513] leading-tight">
              A Forensic Workspace. <span className="lime-highlight">Engineered for Truth.</span>
            </h2>
          </div>

          <AuthProtectedLink
            to="/dashboard"
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-[4px] text-xs font-semibold bg-[#141513] hover:bg-[#292B27] text-white transition-colors shrink-0"
          >
            <span>Explore the Dashboard →</span>
          </AuthProtectedLink>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-6">
          {[
            { key: 'overview', label: '01 — Dashboard Overview', icon: LayoutDashboard },
            { key: 'media', label: '02 — Media Analysis Studio', icon: Scan },
            { key: 'result', label: '03 — Sample Verdict Result', icon: ShieldCheck },
            { key: 'scam', label: '04 — Scam Intelligence Suite', icon: MessageSquareWarning }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activePreview === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActivePreview(tab.key as typeof activePreview)}
                className={`min-h-[40px] px-4 py-2 rounded-[4px] text-xs font-semibold border transition-all inline-flex items-center gap-2 ${
                  active
                    ? 'bg-[#D4FA37] text-[#141513] border-[#141513]'
                    : 'bg-white text-[#4A4D46] border-[#D4D6D0] hover:border-[#141513]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="surface-glass-grain border-[1.5px] border-[#141513] rounded-xl overflow-hidden shadow-[10px_10px_0px_rgba(20,21,19,0.08)]">
          <div className="px-4 py-3 bg-[#F7F7F4]/75 backdrop-blur-md border-b border-[#D4D6D0] flex items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex gap-1.5 shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#141513]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#D4FA37] border border-[#141513]" />
                <span className="w-2.5 h-2.5 rounded-full border border-[#141513]" />
              </div>
              <span className="ml-1 sm:ml-2 text-[#5C5F58] text-[11px] truncate">app.deceptra.ai/dashboard</span>
            </div>

            <AuthProtectedLink
              to="/dashboard"
              className="text-[11px] font-semibold text-[#141513] hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
            >
              <span>Open Live Workspace</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </AuthProtectedLink>
          </div>

          <div className="p-5 sm:p-8 bg-white/40 backdrop-blur-xl">
            {activePreview === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl glass-panel border border-white/90 ring-1 ring-[#141513]/10">
                    <span className="text-[10px] font-mono text-[#5C5F58] block mb-1">TOTAL SCANS (DEMO)</span>
                    <span className="font-editorial text-3xl font-bold text-[#141513]">24,892</span>
                    <span className="inline-block mt-1 px-2 py-0.5 bg-[#D4FA37] text-[10px] font-mono font-bold text-[#141513] rounded-full">
                      +18.4%
                    </span>
                  </div>
                  <div className="p-4 rounded-xl glass-panel border border-white/90 ring-1 ring-[#141513]/10">
                    <span className="text-[10px] font-mono text-[#5C5F58] block mb-1">DEEPFAKES FLAGGED</span>
                    <span className="font-editorial text-3xl font-bold text-[#DC2626]">3,412</span>
                    <span className="text-[10px] font-mono text-[#DC2626] block mt-1">13.7% ratio</span>
                  </div>
                  <div className="p-4 rounded-xl glass-panel border border-white/90 ring-1 ring-[#141513]/10">
                    <span className="text-[10px] font-mono text-[#5C5F58] block mb-1">SUSPICIOUS SCAMS</span>
                    <span className="font-editorial text-3xl font-bold text-[#141513]">1,894</span>
                    <span className="text-[10px] font-mono text-[#5C5F58] block mt-1">Smishing &amp; BEC</span>
                  </div>
                  <div className="p-4 rounded-xl glass-panel border border-white/90 ring-1 ring-[#141513]/10">
                    <span className="text-[10px] font-mono text-[#5C5F58] block mb-1">AUTHENTIC MEDIA</span>
                    <span className="font-editorial text-3xl font-bold text-[#16A34A]">86.3%</span>
                    <span className="text-[10px] font-mono text-[#16A34A] block mt-1">Verified genuine</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 p-4 sm:p-5 rounded-xl glass-panel border border-white/90 ring-1 ring-[#141513]/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="font-bold text-[#141513]">DAILY DETECTION ACTIVITY (INTERACTIVE TELEMETRY)</span>
                      <span className="bg-[#D4FA37] border border-[#141513]/30 px-2.5 py-0.5 text-[10px] font-bold text-[#141513] rounded-full">
                        LIVE STREAM
                      </span>
                    </div>
                    <ForensicTelemetryChart data={PREVIEW_TELEMETRY} compact={true} showControls={true} />
                  </div>

                  <div className="lg:col-span-4 p-4 sm:p-5 rounded-xl glass-panel border border-white/90 ring-1 ring-[#141513]/10 flex flex-col justify-between">
                    <div className="text-xs font-mono font-bold text-[#141513] mb-3">
                      RISK SEVERITY MIX
                    </div>
                    <RiskDistributionChart
                      totalCount={24892}
                      segments={[
                        {
                          key: 'critical',
                          label: 'Critical / High',
                          percent: 13.7,
                          count: 3412,
                          color: '#DC2626',
                          badgeTextColor: '#DC2626'
                        },
                        {
                          key: 'moderate',
                          label: 'Moderate / BEC',
                          percent: 7.6,
                          count: 1894,
                          color: '#F08A24',
                          badgeTextColor: '#B45309'
                        },
                        {
                          key: 'authentic',
                          label: 'Authentic Verified',
                          percent: 78.7,
                          count: 19586,
                          color: '#16A34A',
                          badgeTextColor: '#15803D'
                        }
                      ]}
                    />
                  </div>
                </div>
              </div>
            )}

            {activePreview === 'media' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { title: 'IMAGE ANALYSIS', desc: 'PRNU camera sensor & 2D-FFT spectral grid inspection' },
                  { title: 'VIDEO FORENSICS', desc: 'Temporal optical flow warping & audio-visual lip-sync' },
                  { title: 'AUDIO INTELLIGENCE', desc: 'Neural vocoder pitch jitter & formant phase analysis' }
                ].map((box) => (
                  <div key={box.title} className="p-5 rounded-[4px] border border-dashed border-[#141513] bg-[#F7F7F4] text-center">
                    <Scan className="w-6 h-6 text-[#141513] mx-auto mb-2" />
                    <span className="text-xs font-mono font-bold text-[#141513] block mb-1">{box.title}</span>
                    <p className="text-xs text-[#5C5F58]">{box.desc}</p>
                  </div>
                ))}
              </div>
            )}

            {activePreview === 'result' && (
              <div className="space-y-4">
                <div className="p-5 rounded-[4px] border border-[#141513] bg-[#F7F7F4] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <MetricBadge label="SYNTHETIC GENERATED" variant="red" size="sm" />
                    <h4 className="font-editorial text-2xl font-bold text-[#141513] mt-2 flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
                      <span>Diffusion Portrait Discrepancy Detected</span>
                    </h4>
                  </div>
                  <div className="flex gap-6 font-mono">
                    <div>
                      <span className="text-[10px] text-[#5C5F58] block">AUTHENTICITY</span>
                      <span className="text-2xl font-bold text-[#DC2626]">12 / 100</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#5C5F58] block">CONFIDENCE</span>
                      <span className="text-2xl font-bold text-[#141513]">97.4%</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activePreview === 'scam' && (
              <div className="p-5 rounded-[4px] border border-[#D4D6D0] bg-[#F7F7F4] space-y-4">
                <div className="flex items-center justify-between">
                  <MetricBadge label="CRITICAL SMISHING PHISH" variant="red" size="sm" />
                  <span className="font-mono text-xs font-bold text-[#DC2626]">RISK: 98/100</span>
                </div>
                <div className="p-4 rounded-[4px] bg-white border border-[#141513] text-xs font-mono text-[#141513]">
                  Chase Bank ALERT: Transaction of $2,840.00 initiated. Immediately visit{' '}
                  <span className="bg-[#D4FA37] px-1 font-bold">https://chase-security-verify92.com/auth</span> to freeze funds.
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-[#141513] text-white flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs text-[#C4C7BF]">
              Sign in and switch to the live application dashboard to upload files, inspect heatmaps, and test scams.
            </span>
            <AuthProtectedLink
              to="/dashboard"
              className="px-5 py-2.5 rounded-[4px] text-xs font-bold bg-[#D4FA37] hover:bg-[#E4FC79] text-[#141513] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Explore the Dashboard →</span>
            </AuthProtectedLink>
          </div>
        </div>
      </div>
    </section>
  );
};
