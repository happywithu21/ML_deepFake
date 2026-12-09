import React, { useId, useState } from 'react';

export interface RiskSegment {
  key: 'critical' | 'moderate' | 'authentic';
  label: string;
  percent: number;
  count: number;
  color: string;
  badgeTextColor: string;
}

interface RiskDistributionChartProps {
  segments: RiskSegment[];
  totalCount: number;
  loading?: boolean;
}

const SEGMENT_GRADIENTS: Record<RiskSegment['key'], { from: string; to: string }> = {
  critical: { from: '#EF4444', to: '#B91C1C' },
  moderate: { from: '#F59E0B', to: '#D97706' },
  authentic: { from: '#84CC16', to: '#15803D' }
};

/**
 * Glassmorphic Radial Ring & Severity Breakdown Cards.
 * Handles zero-scan states cleanly with a translucent ready ring instead of a solid dark donut.
 */
export const RiskDistributionChart: React.FC<RiskDistributionChartProps> = ({
  segments,
  totalCount,
  loading = false
}) => {
  const uid = useId().replace(/:/g, '');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const isEmpty = totalCount === 0;

  const arcs = isEmpty
    ? []
    : segments.reduce<Array<RiskSegment & { dash: number; offset: number }>>((acc, seg) => {
        const prevDashSum = acc.reduce((s, item) => s + item.dash, 0);
        const rawDash = (Math.max(0, seg.percent) / 100) * circumference;
        const dash = seg.percent > 0 ? Math.max(4, rawDash) : 0;
        acc.push({
          ...seg,
          dash,
          offset: -prevDashSum
        });
        return acc;
      }, []);

  const activeSeg = segments.find((s) => s.key === hoveredKey) || segments[2] || segments[0];

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="flex items-center justify-center py-3">
          <div className="w-40 h-40 rounded-full border-[14px] border-[#141513]/8 bg-white/40 flex items-center justify-center">
            <div className="h-6 w-12 rounded bg-[#141513]/10" />
          </div>
        </div>
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 rounded-lg bg-white/55 border border-white/80" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Frosted Glass Donut Container */}
      <div className="relative rounded-xl border border-white/90 ring-1 ring-[#141513]/8 bg-gradient-to-br from-white/75 via-[#F4F4EF]/55 to-[#EBF5CB]/45 backdrop-blur-xl py-4 px-3 flex items-center justify-center overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
        <div className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#D4FA37]/20 blur-2xl" />

        <svg viewBox="0 0 154 154" className="relative z-10 w-40 h-40 -rotate-90 overflow-visible">
          <defs>
            {(['critical', 'moderate', 'authentic'] as const).map((k) => (
              <linearGradient key={k} id={`${uid}-${k}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={SEGMENT_GRADIENTS[k].from} />
                <stop offset="100%" stopColor={SEGMENT_GRADIENTS[k].to} />
              </linearGradient>
            ))}
            <filter id={`${uid}-ringShadow`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#141513" floodOpacity="0.16" />
            </filter>
          </defs>

          {/* Outer Glass Track */}
          <circle
            cx="77"
            cy="77"
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.72)"
            strokeWidth="17"
          />
          <circle
            cx="77"
            cy="77"
            r={radius}
            fill="none"
            stroke="rgba(20, 21, 19, 0.08)"
            strokeWidth="15"
            strokeDasharray={isEmpty ? '8 6' : undefined}
          />

          {/* Ready State Accent Arc when Vault has 0 Scans */}
          {isEmpty ? (
            <circle
              cx="77"
              cy="77"
              r={radius}
              fill="none"
              stroke="#D4FA37"
              strokeOpacity="0.85"
              strokeWidth="6"
              strokeDasharray={`42 ${circumference}`}
              strokeLinecap="round"
            />
          ) : (
            arcs.map((seg) => {
              if (seg.dash <= 0) return null;
              const isHovered = hoveredKey === seg.key;
              return (
                <circle
                  key={seg.key}
                  cx="77"
                  cy="77"
                  r={radius}
                  fill="none"
                  stroke={`url(#${uid}-${seg.key})`}
                  strokeWidth={isHovered ? 18 : 14}
                  strokeLinecap={arcs.filter((a) => a.dash > 0).length > 1 ? 'round' : 'butt'}
                  strokeDasharray={`${Math.max(2, seg.dash - (arcs.filter((a) => a.dash > 0).length > 1 ? 7 : 0))} ${circumference}`}
                  strokeDashoffset={seg.offset}
                  filter={isHovered ? `url(#${uid}-ringShadow)` : undefined}
                  className="transition-all duration-200 cursor-pointer"
                  opacity={hoveredKey && !isHovered ? 0.35 : 1}
                  onMouseEnter={() => setHoveredKey(seg.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                />
              );
            })
          )}
        </svg>

        {/* Center Inner Frosted Core Disc */}
        <div className="pointer-events-none absolute w-[88px] h-[88px] rounded-full bg-white/75 backdrop-blur-md border border-white/95 shadow-[inset_0_2px_6px_rgba(255,255,255,0.9),0_4px_12px_rgba(20,21,19,0.06)] flex flex-col items-center justify-center text-center px-2 z-20">
          <span className="text-[9px] font-mono uppercase tracking-wider text-[#5C5F58]">
            {hoveredKey && !isEmpty ? activeSeg.label.split('/')[0] : 'TOTAL SCANS'}
          </span>
          <span className="font-editorial text-2xl font-bold text-[#141513] leading-tight">
            {hoveredKey && !isEmpty ? `${activeSeg.percent}%` : totalCount.toLocaleString()}
          </span>
          <span className="text-[9px] font-mono text-[#5C5F58] font-semibold">
            {hoveredKey && !isEmpty ? `${activeSeg.count.toLocaleString()} items` : isEmpty ? 'READY' : 'AUDITED'}
          </span>
        </div>
      </div>

      {/* Glassmorphic Breakdown Legend Rows with Inline Progress Bars */}
      <div className="space-y-2">
        {segments.map((seg) => {
          const displayPercent = isEmpty ? 0 : seg.percent;
          const isHot = hoveredKey === seg.key;
          return (
            <div
              key={seg.key}
              onMouseEnter={() => setHoveredKey(seg.key)}
              onMouseLeave={() => setHoveredKey(null)}
              className={`relative overflow-hidden p-2.5 rounded-lg border backdrop-blur-md transition-all cursor-pointer ${
                isHot
                  ? 'bg-white/90 border-[#141513]/40 shadow-sm'
                  : 'bg-white/55 border-white/85 ring-1 ring-[#141513]/8'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-mono mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs"
                    style={{ background: `linear-gradient(135deg, ${SEGMENT_GRADIENTS[seg.key].from}, ${SEGMENT_GRADIENTS[seg.key].to})` }}
                  />
                  <span className="text-[#141513] font-semibold truncate">{seg.label}</span>
                </div>
                <div className="shrink-0 font-bold" style={{ color: seg.badgeTextColor }}>
                  {displayPercent}%{' '}
                  <span className="text-[#6E716A] font-normal">({seg.count.toLocaleString()})</span>
                </div>
              </div>

              {/* Micro Translucent Progress Track */}
              <div className="h-1.5 w-full rounded-full bg-[#141513]/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(displayPercent > 0 ? 4 : 0, displayPercent))}%`,
                    background: `linear-gradient(90deg, ${SEGMENT_GRADIENTS[seg.key].from}, ${SEGMENT_GRADIENTS[seg.key].to})`
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
