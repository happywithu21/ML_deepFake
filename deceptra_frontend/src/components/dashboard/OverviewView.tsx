import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Scan,
  AlertTriangle,
  ShieldCheck,
  MessageSquareWarning,
  ArrowUpRight,
  TrendingUp,
  Activity,
  FileText,
  Info
} from 'lucide-react';
import { MetricBadge } from '../common/MetricBadge';
import { ForensicTelemetryChart } from '../common/ForensicTelemetryChart';
import { RiskDistributionChart } from '../common/RiskDistributionChart';
import { MOCK_HISTORY_ITEMS } from '../../data/mockData';
import { fetchDashboardMetrics, DashboardMetricsResponse } from '../../services/forensicApi';
import { useAuth } from '../../context/authContextStore';
import {
  fetchUserForensicCases,
  mapPersistedToHistoryItem,
  PersistedForensicCase
} from '../../services/forensicPersistence';

export const OverviewView: React.FC = () => {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetricsResponse | null>(null);
  const [userCases, setUserCases] = useState<PersistedForensicCase[]>([]);
  const [schemaPending, setSchemaPending] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDashboardMetrics(),
      user?.id
        ? fetchUserForensicCases(user.id)
        : Promise.resolve({ cases: [] as PersistedForensicCase[], schemaPending: false })
    ]).then(([fetchedMetrics, vaultResult]) => {
      if (!active) return;
      setMetrics(fetchedMetrics);
      setUserCases(vaultResult.cases);
      setSchemaPending(vaultResult.schemaPending);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const savedFlaggedCount = userCases.filter((c) => c.riskLevel === 'critical' || c.riskLevel === 'high').length;
  const savedScamCount = userCases.filter((c) => c.modality === 'scam').length;
  const savedAuthCount = userCases.filter((c) => c.authenticityScore > 50).length;

  const isLive = metrics?.isLiveBackend ?? false;
  const totalScans = isLive
    ? (metrics?.totalScans ?? 0)
    : (metrics?.totalScans ?? 0) + userCases.length;
  const deepfakesDetected = isLive
    ? (metrics?.deepfakesDetected ?? 0)
    : (metrics?.deepfakesDetected ?? 0) + savedFlaggedCount;
  const suspiciousMessages = isLive
    ? (metrics?.suspiciousMessages ?? 0)
    : (metrics?.suspiciousMessages ?? 0) + savedScamCount;
  const authenticMedia = isLive
    ? (metrics?.authenticMedia ?? 0)
    : (metrics?.authenticMedia ?? 0) + savedAuthCount;

  const dailySeries = metrics?.dailyIngestion ?? [];
  const peakDailyCount = dailySeries.reduce((max, pt) => Math.max(max, pt.auth + pt.flag), 0);
  const windowAssetCount = dailySeries.reduce((sum, pt) => sum + pt.auth + pt.flag, 0);

  const recentFeedItems = [
    ...userCases.map((c) => ({ ...mapPersistedToHistoryItem(c), caseDbId: c.id, isSaved: true })),
    ...MOCK_HISTORY_ITEMS.map((m) => ({ ...m, caseDbId: null as string | null, isSaved: false }))
  ].slice(0, 6);

  return (
    <div className="space-y-8 animate-fade-in font-sans">
      {/* Live Backend vs Vault Telemetry Notice */}
      {loading ? (
        <div className="p-3.5 rounded-lg bg-white/60 backdrop-blur-md border border-white/90 ring-1 ring-[#141513]/10 flex items-center justify-between gap-3 animate-pulse">
          <div className="h-4 w-72 rounded bg-[#141513]/10" />
          <div className="h-3.5 w-36 rounded bg-[#141513]/8" />
        </div>
      ) : (
        <div className="p-3.5 rounded-lg bg-[#D4FA37]/90 border border-[#141513] flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#141513] shadow-xs">
          <div className="flex items-center gap-2 font-bold">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              {isLive
                ? 'CONNECTED TO LIVE DATA SCIENCE INFERENCE API'
                : schemaPending
                ? 'ACCOUNT CACHE ACTIVE • RUN SQL MIGRATION FOR SUPABASE STORAGE/DB SYNC'
                : `SUPABASE USER VAULT CONNECTED • ${userCases.length} PERSONAL SCAN(S) SAVED`}
            </span>
          </div>
          <span className="text-[11px] font-semibold">
            {isLive
              ? 'LIVE TELEMETRY STREAM'
              : schemaPending
              ? 'FILE: supabase/migrations/202611270001_forensic_cases_storage.sql'
              : 'PER-USER RLS VAULT ACTIVE'}
          </span>
        </div>
      )}

      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141513] tracking-tight">
            Forensic Intelligence <span className="lime-highlight">Overview</span>
          </h1>
          <p className="text-xs font-mono text-[#5C5F58] mt-1 tracking-wider uppercase">
            MULTIMODAL VERIFICATION AUDIT &amp; THREAT MONITOR
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/dashboard/media"
            className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-[4px] text-xs font-semibold bg-[#141513] hover:bg-[#292B27] text-white inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Scan className="w-3.5 h-3.5 text-[#D4FA37]" />
            <span>Analyze Media</span>
          </Link>
          <Link
            to="/dashboard/scam"
            className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-[4px] text-xs font-semibold bg-white hover:bg-[#EFEFE9] text-[#141513] border border-[#141513] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <MessageSquareWarning className="w-3.5 h-3.5" />
            <span>Scan Fraud Text</span>
          </Link>
        </div>
      </div>

      {/* 4 Core KPI Cards — Glassmorphism + Flicker-Free Skeleton Loaders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-white/90 ring-1 ring-[#141513]/10 rounded-xl surface-glass-grain overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[#141513]/10">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="p-5 flex flex-col justify-between animate-pulse space-y-4">
              <div className="flex items-center justify-between">
                <div className="h-3 w-24 rounded bg-[#141513]/10" />
                <div className="h-4 w-4 rounded-full bg-[#141513]/10" />
              </div>
              <div className="space-y-2.5">
                <div className="h-9 w-20 rounded bg-[#141513]/12" />
                <div className="h-4 w-28 rounded bg-[#141513]/8" />
              </div>
            </div>
          ))
        ) : (
          <>
            <div className="p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-mono font-semibold text-[#5C5F58] uppercase">TOTAL SCANS</span>
                <Activity className="w-4 h-4 text-[#141513]" />
              </div>
              <div>
                <div className="font-editorial text-4xl font-bold text-[#141513]">{totalScans.toLocaleString()}</div>
                <div className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 bg-[#DCF957] text-[#141513] text-[11px] font-mono font-bold rounded-[2px]">
                  <TrendingUp className="w-3 h-3" />
                  <span>{metrics?.totalScansDelta ?? 'Ready for first scan'}</span>
                </div>
              </div>
            </div>

            <div className="p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-mono font-semibold text-[#5C5F58] uppercase">DEEPFAKES DETECTED</span>
                <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
              </div>
              <div>
                <div className="font-editorial text-4xl font-bold text-[#DC2626]">{deepfakesDetected.toLocaleString()}</div>
                <div className="mt-2 text-xs font-mono text-[#DC2626] font-semibold">
                  {metrics?.deepfakesRatio ?? '0.0% synthetic rate'}
                </div>
              </div>
            </div>

            <div className="p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-mono font-semibold text-[#5C5F58] uppercase">SUSPICIOUS MESSAGES</span>
                <MessageSquareWarning className="w-4 h-4 text-[#141513]" />
              </div>
              <div>
                <div className="font-editorial text-4xl font-bold text-[#141513]">{suspiciousMessages.toLocaleString()}</div>
                <div className="mt-2 text-xs font-mono text-[#5C5F58]">
                  Smishing &amp; BEC alerts
                </div>
              </div>
            </div>

            <div className="p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-mono font-semibold text-[#5C5F58] uppercase">AUTHENTIC MEDIA</span>
                <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              </div>
              <div>
                <div className="font-editorial text-4xl font-bold text-[#141513]">{authenticMedia.toLocaleString()}</div>
                <div className="mt-2 text-xs font-mono text-[#16A34A] font-semibold">
                  {metrics?.authenticRatio ?? '0.0% verified genuine'}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Charts & Risk Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Activity Graph */}
        <div className="lg:col-span-8 p-6 rounded-xl glass-panel border border-white/90 ring-1 ring-[#141513]/10 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#141513]">Daily Threat Detection Ingestion</h3>
              <p className="text-xs font-mono text-[#5C5F58]">CROSS-MODAL SAMPLES ANALYZED (LAST 14 DAYS)</p>
            </div>
            <span className="font-bold text-[11px] font-mono text-[#141513] bg-[#D4FA37]/90 border border-[#141513]/25 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
              {loading ? 'SYNCING...' : `PEAK: ${peakDailyCount} / DAY`}
            </span>
          </div>

          <ForensicTelemetryChart data={dailySeries} loading={loading} />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#141513]/8 text-xs font-mono text-[#5C5F58]">
            <span>
              {loading
                ? 'CALCULATING INGESTION WINDOW...'
                : `TOTAL INGESTION WINDOW: ${windowAssetCount.toLocaleString()} ASSETS`}
            </span>
            <span className="text-[#141513] font-semibold">LATENCY TARGET: &lt; 120ms</span>
          </div>
        </div>

        {/* Risk Distribution Radial Donut */}
        <div className="lg:col-span-4 p-6 rounded-xl glass-panel border border-white/90 ring-1 ring-[#141513]/10 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-[#141513] mb-1">Risk Distribution</h3>
            <p className="text-xs font-mono text-[#5C5F58] mb-4">INCIDENT SEVERITY BREAKDOWN</p>

            <RiskDistributionChart
              loading={loading}
              totalCount={totalScans}
              segments={[
                {
                  key: 'critical',
                  label: 'Critical / High Risk',
                  percent: metrics?.riskDistribution.criticalHighPercent ?? 0,
                  count: metrics?.riskDistribution.criticalHighCount ?? deepfakesDetected,
                  color: '#DC2626',
                  badgeTextColor: '#DC2626'
                },
                {
                  key: 'moderate',
                  label: 'Moderate / Ambiguous',
                  percent: metrics?.riskDistribution.moderatePercent ?? 0,
                  count: metrics?.riskDistribution.moderateCount ?? suspiciousMessages,
                  color: '#F08A24',
                  badgeTextColor: '#B45309'
                },
                {
                  key: 'authentic',
                  label: 'Authentic Verified',
                  percent: metrics?.riskDistribution.authenticPercent ?? 0,
                  count: metrics?.riskDistribution.authenticCount ?? authenticMedia,
                  color: '#16A34A',
                  badgeTextColor: '#15803D'
                }
              ]}
            />
          </div>

          <div className="pt-5 border-t border-[#141513]/8 mt-5">
            <Link
              to="/dashboard/reports"
              className="w-full min-h-[44px] py-2.5 px-3 rounded-[6px] bg-[#141513] hover:bg-[#292B27] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#D4FA37]" />
              <span>Generate Risk Dossier</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Analysis Log Feed (Mobile Cards + Desktop Table) */}
      <div className="rounded-xl surface-glass-grain border border-white/90 ring-1 ring-[#141513]/10 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-[#141513]">Recent Forensic Analysis Feed</h3>
            <p className="text-xs font-mono text-[#5C5F58] mt-0.5">LIVE DETECTION TELEMETRY LOGS</p>
          </div>
          <Link
            to="/dashboard/history"
            className="text-xs font-mono font-semibold text-[#141513] hover:underline flex items-center gap-1"
          >
            <span>View All ({userCases.length + MOCK_HISTORY_ITEMS.length})</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Mobile Cards */}
        <div className="block md:hidden space-y-3">
          {recentFeedItems.map((item) => (
            <div key={item.id + (item.caseDbId || '')} className="p-4 rounded-lg bg-white/60 backdrop-blur-md border border-[#D4D6D0] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#141513] block truncate max-w-[180px]">
                      {item.title}
                    </span>
                    <span
                      className={`px-1 py-0.5 text-[9px] font-mono font-bold rounded-[2px] border ${
                        item.isSaved
                          ? 'bg-[#D4FA37] border-[#141513] text-[#141513]'
                          : 'bg-white/70 border-[#D4D6D0] text-[#5C5F58]'
                      }`}
                    >
                      {item.isSaved ? 'VAULT' : 'SAMPLE'}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-[#6E716A]">
                    {item.id} • {item.type.toUpperCase()}
                  </span>
                </div>
                <MetricBadge label={item.riskLevel} riskLevel={item.riskLevel} size="sm" />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#D4D6D0] text-xs font-mono">
                <div>
                  <span className="text-[#5C5F58] text-[10px] block">VERDICT</span>
                  <span className={item.authenticityScore > 50 ? 'text-[#16A34A] font-bold' : 'text-[#DC2626] font-bold'}>
                    {item.verdict} ({item.authenticityScore}%)
                  </span>
                </div>

                <Link
                  to={`${item.type === 'scam' ? '/dashboard/scam' : '/dashboard/media'}${item.caseDbId ? `?case=${encodeURIComponent(item.caseDbId)}` : ''}`}
                  className="min-h-[38px] px-3 py-1.5 rounded-[4px] bg-[#141513] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <span>Examine</span>
                  <ArrowUpRight className="w-3 h-3 text-[#D4FA37]" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs font-sans">
            <thead>
              <tr className="border-b border-[#D4D6D0] text-[#5C5F58] font-mono text-[11px] uppercase tracking-wider">
                <th className="pb-3 font-semibold">Asset ID &amp; Target</th>
                <th className="pb-3 font-semibold">Modality</th>
                <th className="pb-3 font-semibold">Verdict</th>
                <th className="pb-3 font-semibold">Authenticity</th>
                <th className="pb-3 font-semibold">Risk Level</th>
                <th className="pb-3 font-semibold">Timestamp</th>
                <th className="pb-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E8E2]">
              {recentFeedItems.map((item) => (
                <tr key={item.id + (item.caseDbId || '')} className="hover:bg-white/60 transition-colors">
                  <td className="py-3.5 font-mono">
                    <div className="flex items-center gap-2">
                      <span className="text-[#141513] font-bold block">{item.title}</span>
                      <span
                        className={`px-1.5 py-0.5 text-[9px] font-bold rounded-[2px] border ${
                          item.isSaved
                            ? 'bg-[#D4FA37] border-[#141513] text-[#141513]'
                            : 'bg-white/70 border-[#D4D6D0] text-[#5C5F58]'
                        }`}
                      >
                        {item.isSaved ? 'VAULT' : 'SAMPLE'}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#6E716A]">{item.id}</span>
                  </td>
                  <td className="py-3.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#DCF957] text-[#141513] font-mono uppercase text-[10px] font-bold">
                      {item.type}
                    </span>
                  </td>
                  <td className="py-3.5 font-mono font-semibold text-[#141513]">{item.verdict}</td>
                  <td className="py-3.5 font-mono font-bold">
                    <span className={item.authenticityScore > 50 ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                      {item.authenticityScore}%
                    </span>
                  </td>
                  <td className="py-3.5">
                    <MetricBadge label={item.riskLevel} riskLevel={item.riskLevel} size="sm" />
                  </td>
                  <td className="py-3.5 text-[#5C5F58] font-mono text-[11px]">{item.timestamp}</td>
                  <td className="py-3.5 text-right">
                    <Link
                      to={`${item.type === 'scam' ? '/dashboard/scam' : '/dashboard/media'}${item.caseDbId ? `?case=${encodeURIComponent(item.caseDbId)}` : ''}`}
                      className="px-2.5 py-1 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-[11px] font-mono text-white inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Examine</span>
                      <ArrowUpRight className="w-3 h-3 text-[#D4FA37]" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
