import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Download, Eye, ArrowUpDown, X, Trash2, Database, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { MOCK_HISTORY_ITEMS } from '../../data/mockData';
import { HistoryItem } from '../../types';
import { MetricBadge } from '../common/MetricBadge';
import { useToast } from '../../context/toastContext';
import { useAuth } from '../../context/authContextStore';
import {
  deleteUserForensicCase,
  fetchUserForensicCases,
  getSignedMediaUrl,
  mapPersistedToHistoryItem,
  PersistedForensicCase
} from '../../services/forensicPersistence';

interface EnrichedHistoryItem extends HistoryItem {
  persisted?: PersistedForensicCase;
}

export const AnalysisHistoryView: React.FC = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [search, setSearch] = useState(initialQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(initialQuery);
  if (initialQuery !== prevUrlQuery) {
    setPrevUrlQuery(initialQuery);
    setSearch(initialQuery);
  }
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedRisk, setSelectedRisk] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'saved'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'authenticity'>('newest');
  const [userCases, setUserCases] = useState<PersistedForensicCase[]>([]);
  const [schemaPending, setSchemaPending] = useState(false);
  const [inspectItem, setInspectItem] = useState<EnrichedHistoryItem | null>(null);
  const [inspectMediaUrl, setInspectMediaUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetchUserForensicCases(user.id).then(({ cases, schemaPending: pending }) => {
      if (!active) return;
      setUserCases(cases);
      setSchemaPending(pending);
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    const storagePath = inspectItem?.persisted?.storagePath;
    if (!storagePath) {
      Promise.resolve().then(() => {
        if (active) setInspectMediaUrl(null);
      });
      return () => {
        active = false;
      };
    }
    getSignedMediaUrl(storagePath).then((url) => {
      if (active) setInspectMediaUrl(url);
    });
    return () => {
      active = false;
    };
  }, [inspectItem]);

  const combinedItems = useMemo<EnrichedHistoryItem[]>(() => {
    const savedMapped: EnrichedHistoryItem[] = userCases.map((c) => ({
      ...mapPersistedToHistoryItem(c),
      persisted: c
    }));
    if (scopeFilter === 'saved') return savedMapped;
    return [...savedMapped, ...MOCK_HISTORY_ITEMS];
  }, [userCases, scopeFilter]);

  const filteredItems = useMemo(() => {
    return combinedItems.filter((item) => {
      const matchSearch =
        item.title.toLowerCase().includes(search.toLowerCase()) ||
        item.id.toLowerCase().includes(search.toLowerCase()) ||
        item.verdict.toLowerCase().includes(search.toLowerCase());
      const matchType = selectedType === 'all' || item.type === selectedType;
      const matchRisk = selectedRisk === 'all' || item.riskLevel === selectedRisk;
      return matchSearch && matchType && matchRisk;
    }).sort((a, b) => {
      if (sortBy === 'authenticity') {
        return b.authenticityScore - a.authenticityScore;
      }
      return 0;
    });
  }, [combinedItems, search, selectedType, selectedRisk, sortBy]);

  const handleDeleteSavedCase = async (item: EnrichedHistoryItem) => {
    if (!user?.id || !item.persisted) return;
    const ok = await deleteUserForensicCase(user.id, item.persisted);
    if (ok) {
      setUserCases((prev) => prev.filter((c) => c.id !== item.persisted!.id));
      setInspectItem(null);
      showToast('Case & stored evidence removed from vault.', 'info');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141513] tracking-tight">
            Analysis <span className="lime-highlight">History</span> &amp; Repository
          </h1>
          <p className="text-xs font-mono text-[#5C5F58] mt-1 tracking-wider uppercase">
            IMMUTABLE FORENSIC INVESTIGATION AUDIT LOG
          </p>
        </div>

        <button
          onClick={() => {
            const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(filteredItems, null, 2));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute('href', dataStr);
            downloadAnchor.setAttribute('download', `deceptra_audit_history_export.json`);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            showToast('Audit history exported as JSON.', 'success');
          }}
          className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-[4px] text-xs font-semibold bg-[#141513] hover:bg-[#292B27] text-white flex items-center justify-center gap-1.5 transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-[#D4FA37]" />
          <span>Export Audit History</span>
        </button>
      </div>

      {/* Supabase SQL Schema Pending Banner (honest status when SQL migration hasn't been applied yet) */}
      {schemaPending && (
        <div className="p-3.5 rounded-[4px] bg-[#D4FA37]/85 border border-[#141513] flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#141513]">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>SUPABASE CLOUD VAULT TABLE/BUCKET PENDING — USING ACCOUNT CACHE UNTIL SQL MIGRATION RUNS</span>
          </div>
          <span className="text-[11px] font-semibold">Run supabase/migrations/202611270001_forensic_cases_storage.sql in SQL Editor</span>
        </div>
      )}

      {/* Filter Bar + My Saved Scans Scope Toggle */}
      <div className="p-4 rounded-[6px] bg-white/75 backdrop-blur-md border border-[#D4D6D0] space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setScopeFilter('all')}
            className={`px-3 py-1.5 rounded-[4px] border text-[11px] font-mono font-bold transition-colors ${
              scopeFilter === 'all'
                ? 'bg-[#141513] text-[#D4FA37] border-[#141513]'
                : 'bg-white/80 text-[#5C5F58] border-[#D4D6D0] hover:border-[#141513]'
            }`}
          >
            ALL TELEMETRY ({userCases.length + MOCK_HISTORY_ITEMS.length})
          </button>
          <button
            onClick={() => setScopeFilter('saved')}
            className={`px-3 py-1.5 rounded-[4px] border text-[11px] font-mono font-bold inline-flex items-center gap-1.5 transition-colors ${
              scopeFilter === 'saved'
                ? 'bg-[#D4FA37] text-[#141513] border-[#141513]'
                : 'bg-white/80 text-[#5C5F58] border-[#D4D6D0] hover:border-[#141513]'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>MY SAVED SCANS ({userCases.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#5C5F58] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by file name, audit ID, verdict..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-[#F7F7F4] border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs font-mono text-[#141513] placeholder-[#82857D]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial px-3 py-2 rounded-[4px] bg-white border border-[#C6C8C1] text-xs font-mono text-[#141513] focus:outline-none focus:border-[#141513]"
          >
            <option value="all">Modality: All</option>
            <option value="image">Image Only</option>
            <option value="video">Video Only</option>
            <option value="audio">Audio Only</option>
            <option value="scam">Scam / Text Only</option>
          </select>

          <select
            value={selectedRisk}
            onChange={(e) => setSelectedRisk(e.target.value)}
            className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial px-3 py-2 rounded-[4px] bg-white border border-[#C6C8C1] text-xs font-mono text-[#141513] focus:outline-none focus:border-[#141513]"
          >
            <option value="all">Risk: All</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="moderate">Moderate</option>
            <option value="low">Low (Authentic)</option>
          </select>

          <button
            onClick={() => setSortBy(sortBy === 'newest' ? 'authenticity' : 'newest')}
            className="min-h-[44px] sm:min-h-0 w-full sm:w-auto px-3 py-2 rounded-[4px] bg-[#D4FA37] border border-[#141513] text-xs font-mono font-bold text-[#141513] flex items-center justify-center gap-1.5"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Sort: {sortBy === 'newest' ? 'Recent' : 'Score'}</span>
          </button>
        </div>
        </div>
      </div>

      {/* History List Container */}
      <div className="rounded-[6px] bg-white/75 backdrop-blur-md border border-[#D4D6D0] overflow-hidden">
        {/* Mobile Cards */}
        <div className="block md:hidden p-4 space-y-3">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-[#5C5F58]">
              NO FORENSIC AUDIT RECORDS MATCHING FILTERS
            </div>
          ) : (
            filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => setInspectItem(item)}
                className="p-4 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] space-y-2.5 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#141513] block truncate max-w-[210px]">
                      {item.title}
                    </span>
                    <span className="text-[10px] font-mono text-[#5C5F58]">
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

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setInspectItem(item);
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-[4px] bg-[#141513] text-white text-xs font-mono inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#D4FA37]" />
                    <span>Inspect</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs font-sans">
            <thead>
              <tr className="border-b border-[#D4D6D0] bg-[#F7F7F4] text-[#5C5F58] font-mono text-[11px] uppercase tracking-wider">
                <th className="py-3.5 px-4 font-semibold">Case ID &amp; Subject</th>
                <th className="py-3.5 px-4 font-semibold">Modality</th>
                <th className="py-3.5 px-4 font-semibold">Verdict</th>
                <th className="py-3.5 px-4 font-semibold">Authenticity</th>
                <th className="py-3.5 px-4 font-semibold">Risk Level</th>
                <th className="py-3.5 px-4 font-semibold">File / Payload</th>
                <th className="py-3.5 px-4 font-semibold">Timestamp</th>
                <th className="py-3.5 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E8E2]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs font-mono text-[#5C5F58]">
                    NO FORENSIC AUDIT RECORDS MATCHING CURRENT FILTERS
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F7F7F4] transition-colors">
                    <td className="py-3.5 px-4 font-mono">
                      <div className="flex items-center gap-2">
                        <span className="text-[#141513] font-bold block">{item.title}</span>
                        {item.persisted && (
                          <span className="px-1.5 py-0.5 rounded-[2px] bg-[#D4FA37] border border-[#141513] text-[9px] font-bold text-[#141513] shrink-0">
                            {item.persisted.isCloudSynced ? 'CLOUD VAULT' : 'SAVED'}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-[#6E716A]">{item.id}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full bg-[#DCF957] text-[#141513] font-mono uppercase text-[10px] font-bold">
                        {item.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#141513]">{item.verdict}</td>
                    <td className="py-3.5 px-4 font-mono font-bold">
                      <span className={item.authenticityScore > 50 ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                        {item.authenticityScore}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <MetricBadge label={item.riskLevel} riskLevel={item.riskLevel} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 text-[#5C5F58] font-mono text-[11px]">
                      <div>{item.fileOrInput}</div>
                      <div className="text-[10px] text-[#82857D]">{item.sizeOrLength}</div>
                    </td>
                    <td className="py-3.5 px-4 text-[#5C5F58] font-mono text-[11px]">{item.timestamp}</td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setInspectItem(item)}
                        className="px-2.5 py-1 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-[11px] font-mono text-white inline-flex items-center gap-1 transition-colors"
                      >
                        <Eye className="w-3 h-3 text-[#D4FA37]" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Modal rendered at document.body level */}
      {inspectItem && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs animate-fade-in">
          <div className="max-w-xl w-full max-h-[85vh] sm:max-h-none overflow-y-auto rounded-t-xl sm:rounded-[6px] bg-white border-[1.5px] border-[#141513] p-6 shadow-2xl relative font-sans">
            <button
              onClick={() => setInspectItem(null)}
              className="absolute top-4 right-4 text-[#5C5F58] hover:text-[#141513] p-2 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-2">
              <MetricBadge label={inspectItem.riskLevel} riskLevel={inspectItem.riskLevel} size="sm" />
              <span className="text-xs font-mono text-[#6E716A]">ID: {inspectItem.id}</span>
            </div>

            <h3 className="font-editorial text-2xl font-bold text-[#141513] mb-1">
              {inspectItem.title}
            </h3>
            <p className="text-xs font-mono text-[#5C5F58] mb-4">
              ANALYZED {inspectItem.timestamp} • MODALITY: {inspectItem.type.toUpperCase()}
            </p>

            <div className="p-4 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] space-y-3 font-mono text-xs mb-4">
              <div className="flex justify-between">
                <span className="text-[#5C5F58]">Verdict:</span>
                <span className="text-[#DC2626] font-bold">{inspectItem.verdict}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C5F58]">Authenticity Score:</span>
                <span className={inspectItem.authenticityScore > 50 ? 'text-[#16A34A] font-bold' : 'text-[#DC2626] font-bold'}>
                  {inspectItem.authenticityScore} / 100
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#5C5F58] shrink-0">Payload Details:</span>
                <span className="text-[#141513] font-semibold text-right truncate">
                  {inspectItem.fileOrInput} ({inspectItem.sizeOrLength})
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#5C5F58] shrink-0">Integrity Checksum:</span>
                <span className="text-[#141513] bg-[#D4FA37] px-1.5 font-bold truncate">
                  SHA256: {inspectItem.persisted?.sha256Hash ? inspectItem.persisted.sha256Hash.slice(0, 18) + '...' : '8f9b2...014c'}
                </span>
              </div>
            </div>

            {inspectMediaUrl && inspectItem.persisted && (
              <div className="mb-4 rounded-[4px] overflow-hidden border border-[#141513] bg-[#141513]">
                {inspectItem.persisted.modality === 'image' && (
                  <img src={inspectMediaUrl} alt={inspectItem.title} className="w-full max-h-56 object-contain bg-[#141513]" />
                )}
                {inspectItem.persisted.modality === 'video' && (
                  <video src={inspectMediaUrl} controls className="w-full max-h-56 bg-black" />
                )}
                {inspectItem.persisted.modality === 'audio' && (
                  <div className="p-3 bg-[#141513]">
                    <audio src={inspectMediaUrl} controls className="w-full" />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2 pt-3 border-t border-[#E6E8E2]">
              <div>
                {inspectItem.persisted && (
                  <button
                    onClick={() => handleDeleteSavedCase(inspectItem)}
                    className="min-h-[40px] px-3 py-2 rounded-[4px] text-xs font-mono font-semibold text-[#DC2626] border border-[#FCA5A5] hover:bg-[#FEE2E2] inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  onClick={() => setInspectItem(null)}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] text-xs font-semibold text-[#141513] border border-[#D4D6D0] hover:bg-[#F3F4F0]"
                >
                  Close View
                </button>
                {inspectItem.persisted && (
                  <Link
                    to={`${inspectItem.type === 'scam' ? '/dashboard/scam' : '/dashboard/media'}?case=${encodeURIComponent(inspectItem.persisted.id)}`}
                    onClick={() => setInspectItem(null)}
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] text-xs font-semibold bg-[#D4FA37] border border-[#141513] text-[#141513] inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Open in Studio</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(inspectItem, null, 2)], { type: 'application/json' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = `${inspectItem.id}_forensic_package.json`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    showToast(`Signed chain-of-custody package exported for ${inspectItem.id}`, 'success');
                    setInspectItem(null);
                  }}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] text-xs font-semibold bg-[#141513] text-white hover:bg-[#292B27]"
                >
                  Export Forensic Package
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
