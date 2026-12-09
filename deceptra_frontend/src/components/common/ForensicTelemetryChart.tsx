import React, { useId, useMemo, useState } from 'react';
import { Activity, ShieldCheck, AlertTriangle } from 'lucide-react';
import { buildMonotonicSplinePath, computeAdaptiveAxis } from '../../utils/chartMath';

export interface TelemetryDataPoint {
  day: string;
  auth: number;
  flag: number;
}

interface ForensicTelemetryChartProps {
  data: TelemetryDataPoint[];
  compact?: boolean;
  showControls?: boolean;
  loading?: boolean;
}

/**
 * Glassmorphic Dual-Stream Forensic Telemetry Canvas.
 * Combines monotone cubic area splines with translucent threat capsules,
 * ambient glass refraction glow, smart adaptive axes, and a floating HUD crosshair tooltip.
 */
export const ForensicTelemetryChart: React.FC<ForensicTelemetryChartProps> = ({
  data,
  compact = false,
  showControls = true,
  loading = false
}) => {
  const uid = useId().replace(/:/g, '');
  const [range, setRange] = useState<'14d' | '7d'>('14d');
  const [seriesMode, setSeriesMode] = useState<'all' | 'auth' | 'flag'>('all');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const visibleData = useMemo(
    () => (range === '7d' ? data.slice(-7) : data),
    [data, range]
  );

  const totals = useMemo(() => {
    const authTotal = visibleData.reduce((s, d) => s + d.auth, 0);
    const flagTotal = visibleData.reduce((s, d) => s + d.flag, 0);
    const total = authTotal + flagTotal;
    const flagRate = total > 0 ? ((flagTotal / total) * 100).toFixed(1) : '0.0';
    return { authTotal, flagTotal, total, flagRate };
  }, [visibleData]);

  const svgWidth = 740;
  const svgHeight = compact ? 205 : 252;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const { maxY, ticks } = useMemo(() => {
    const rawMax = visibleData.reduce(
      (m, d) => Math.max(m, seriesMode === 'flag' ? d.flag : seriesMode === 'auth' ? d.auth : Math.max(d.auth, d.flag)),
      0
    );
    return computeAdaptiveAxis(rawMax);
  }, [visibleData, seriesMode]);

  const points = useMemo(() => {
    const count = Math.max(1, visibleData.length);
    const stepX = count === 1 ? 0 : plotW / count;
    return visibleData.map((d, i) => {
      const x =
        count === 1
          ? padLeft + plotW / 2
          : padLeft + stepX * i + stepX / 2;
      const yAuth = padTop + plotH - (d.auth / Math.max(1, maxY)) * plotH;
      const flagHeight = d.flag > 0 ? Math.max(8, (d.flag / Math.max(1, maxY)) * plotH) : 0;
      const yFlag = padTop + plotH - flagHeight;
      const total = d.auth + d.flag;
      const rate = total > 0 ? ((d.flag / total) * 100).toFixed(1) : '0.0';
      return {
        ...d,
        x,
        yAuth,
        yFlag,
        flagHeight,
        total,
        rate,
        xPercent: (x / svgWidth) * 100
      };
    });
  }, [visibleData, plotW, plotH, maxY]);

  const authSpline = useMemo(
    () => buildMonotonicSplinePath(points.map((p) => ({ x: p.x, y: p.yAuth }))),
    [points]
  );

  const authArea = useMemo(() => {
    if (!authSpline || points.length === 0) return '';
    const last = points[points.length - 1];
    const first = points[0];
    const base = (padTop + plotH).toFixed(1);
    return `${authSpline} L ${last.x.toFixed(1)} ${base} L ${first.x.toFixed(1)} ${base} Z`;
  }, [authSpline, points, plotH]);

  const activePoint = hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null;
  const isEmptyWindow = totals.total === 0;

  if (loading) {
    return (
      <div className="rounded-xl border border-white/80 bg-white/55 backdrop-blur-xl p-4 sm:p-5 space-y-4 ring-1 ring-[#141513]/8 animate-pulse">
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            <div className="h-7 w-28 rounded-full bg-[#141513]/10" />
            <div className="h-7 w-28 rounded-full bg-[#141513]/8" />
          </div>
          <div className="h-7 w-20 rounded-full bg-[#141513]/10" />
        </div>
        <div className="h-[205px] rounded-lg bg-gradient-to-b from-white/50 to-[#141513]/[0.04] border border-white/80 flex items-end justify-between px-6 pb-6 gap-2">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div
              key={idx}
              className="flex-1 rounded-t-md bg-[#141513]/8"
              style={{ height: `${28 + ((idx * 17) % 58)}%` }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Glass Pill Controls + Live Period Rollup */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSeriesMode(seriesMode === 'auth' ? 'all' : 'auth')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border backdrop-blur-md transition-all ${
              seriesMode === 'flag'
                ? 'opacity-45 bg-white/35 border-[#141513]/10'
                : 'bg-white/80 border-white ring-1 ring-[#141513]/12 text-[#141513] shadow-xs'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
            <span className="font-semibold">Authentic Stream</span>
            <span className="px-1.5 py-0.2 rounded-full bg-[#141513]/6 text-[10px] font-bold">
              {totals.authTotal.toLocaleString()}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSeriesMode(seriesMode === 'flag' ? 'all' : 'flag')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border backdrop-blur-md transition-all ${
              seriesMode === 'auth'
                ? 'opacity-45 bg-white/35 border-[#141513]/10'
                : 'bg-[#D4FA37]/65 border-[#141513]/25 text-[#141513] shadow-xs'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />
            <span className="font-semibold">Synthetic Flagged</span>
            <span className="px-1.5 py-0.2 rounded-full bg-[#141513] text-[#D4FA37] text-[10px] font-bold">
              {totals.flagTotal.toLocaleString()}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/65 border border-white/90 ring-1 ring-[#141513]/8 text-[10px] text-[#5C5F58] backdrop-blur-md">
            <Activity className="w-3 h-3 text-[#141513]" />
            <span>THREAT RATE:</span>
            <strong className="text-[#141513]">{totals.flagRate}%</strong>
          </span>

          {showControls && (
            <div className="flex items-center gap-0.5 bg-white/65 backdrop-blur-xl p-0.5 rounded-full border border-white/90 ring-1 ring-[#141513]/10 shadow-xs">
              {(['14d', '7d'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRange(r);
                    setHoverIdx(null);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase transition-all ${
                    range === r
                      ? 'bg-[#141513] text-[#D4FA37] shadow-xs'
                      : 'text-[#5C5F58] hover:text-[#141513]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Frosted Layered Glass Canvas */}
      <div className="relative rounded-xl border border-white/90 ring-1 ring-[#141513]/10 bg-gradient-to-br from-white/75 via-[#F6F7F2]/60 to-[#EBF5CB]/45 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_34px_rgba(20,21,19,0.06)] p-2.5 sm:p-4 overflow-hidden">
        {/* Ambient Refraction Glows */}
        <div className="pointer-events-none absolute -top-12 -right-10 w-52 h-52 rounded-full bg-[#D4FA37]/24 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-8 w-44 h-44 rounded-full bg-[#16A34A]/10 blur-3xl" />

        {/* Floating Glass Crosshair Readout Pill */}
        {activePoint && (
          <div
            style={{
              left: `${Math.min(82, Math.max(18, activePoint.xPercent))}%`
            }}
            className="pointer-events-none absolute top-2.5 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-[#141513]/90 backdrop-blur-xl border border-white/20 text-white shadow-xl flex items-center gap-3 text-[10px] font-mono whitespace-nowrap animate-fade-in"
          >
            <span className="font-bold text-[#D4FA37]">DAY {activePoint.day}</span>
            <span className="h-3 w-px bg-white/20" />
            <span>
              AUTH: <strong>{activePoint.auth}</strong>
            </span>
            <span className="text-[#FCA5A5]">
              FLAG: <strong>{activePoint.flag}</strong> ({activePoint.rate}%)
            </span>
          </div>
        )}

        {/* Empty Telemetry Overlay Badge */}
        {isEmptyWindow && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-4">
            <div className="px-4 py-2 rounded-full bg-white/80 backdrop-blur-xl border border-white ring-1 ring-[#141513]/12 shadow-sm text-[11px] font-mono text-[#4A4D46] text-center">
              Awaiting first scan — submit media or fraud text to stream live telemetry
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="relative z-10 w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Daily forensic detection ingestion telemetry chart"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={`${uid}-authFill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D4FA37" stopOpacity="0.42" />
              <stop offset="52%" stopColor="#84CC16" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
            </linearGradient>

            <linearGradient id={`${uid}-flagGlass`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DC2626" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#F08A24" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.34" />
            </linearGradient>

            <linearGradient id={`${uid}-flagHot`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EF4444" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#F08A24" stopOpacity="0.8" />
            </linearGradient>

            <filter id={`${uid}-glow`} x="-10%" y="-20%" width="120%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#84CC16" floodOpacity="0.35" />
            </filter>
          </defs>

          {/* Horizontal Frosted Gridlines + Adaptive Ticks */}
          {ticks.map((tickVal) => {
            const y = padTop + plotH - (tickVal / Math.max(1, maxY)) * plotH;
            return (
              <g key={tickVal}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="#141513"
                  strokeOpacity={tickVal === 0 ? 0.2 : 0.06}
                  strokeDasharray={tickVal === 0 ? undefined : '4 5'}
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#6E716A] text-[9.5px] font-mono"
                >
                  {tickVal}
                </text>
              </g>
            );
          })}

          {/* Hover Vertical Crosshair */}
          {activePoint && (
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + plotH}
              stroke="#141513"
              strokeWidth="1"
              strokeDasharray="3 3"
              strokeOpacity="0.35"
            />
          )}

          {/* Authentic Monotonic Frosted Area + Crisp Glow Curve */}
          {seriesMode !== 'flag' && authArea && (
            <>
              <path d={authArea} fill={`url(#${uid}-authFill)`} />
              <path
                d={authSpline}
                fill="none"
                stroke="#D4FA37"
                strokeOpacity="0.55"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <path
                d={authSpline}
                fill="none"
                stroke="#141513"
                strokeWidth="2.2"
                strokeLinecap="round"
                filter={`url(#${uid}-glow)`}
              />
            </>
          )}

          {/* Translucent Glass Threat Capsules */}
          {seriesMode !== 'auth' &&
            points.map((p, idx) => {
              if (p.flagHeight <= 0) return null;
              const barW = Math.min(20, Math.max(9, (plotW / Math.max(1, points.length)) * 0.42));
              const isHot = hoverIdx === idx;
              return (
                <g key={p.day + '-bar'}>
                  <rect
                    x={p.x - barW / 2}
                    y={p.yFlag}
                    width={barW}
                    height={p.flagHeight}
                    rx="4"
                    fill={isHot ? `url(#${uid}-flagHot)` : `url(#${uid}-flagGlass)`}
                    opacity={hoverIdx !== null && !isHot ? 0.52 : 1}
                    className="transition-all duration-150"
                  />
                  {/* Top Specular Glass Cap */}
                  <line
                    x1={p.x - barW / 2 + 2}
                    y1={p.yFlag + 1.5}
                    x2={p.x + barW / 2 - 2}
                    y2={p.yFlag + 1.5}
                    stroke="#FFFFFF"
                    strokeOpacity={isHot ? 0.95 : 0.65}
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                </g>
              );
            })}

          {/* Curve Nodes + X-Axis Labels + Full-Height Interactive Hover Strips */}
          {points.map((p, idx) => {
            const isHot = hoverIdx === idx;
            const hitW = plotW / Math.max(1, points.length);
            return (
              <g key={p.day + '-node'}>
                {seriesMode !== 'flag' && (
                  <>
                    {isHot && (
                      <circle cx={p.x} cy={p.yAuth} r="9" fill="#D4FA37" fillOpacity="0.48" />
                    )}
                    <circle
                      cx={p.x}
                      cy={p.yAuth}
                      r={isHot ? 4.6 : 3}
                      fill={isHot ? '#D4FA37' : '#FFFFFF'}
                      stroke="#141513"
                      strokeWidth={isHot ? 2 : 1.6}
                      className="transition-all duration-150"
                    />
                  </>
                )}

                <text
                  x={p.x}
                  y={svgHeight - 8}
                  textAnchor="middle"
                  className={`text-[9.5px] font-mono transition-colors ${
                    isHot ? 'fill-[#141513] font-bold' : 'fill-[#6E716A]'
                  }`}
                >
                  D{p.day}
                </text>

                <rect
                  x={p.x - hitW / 2}
                  y={padTop - 8}
                  width={hitW}
                  height={plotH + padBottom + 8}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
