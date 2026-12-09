import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Mail,
  Smartphone,
  MessageCircle,
  Globe,
  CheckCircle2,
  Send,
  RefreshCw,
  Database
} from 'lucide-react';
import { SAMPLE_SCAM_PRESETS } from '../../data/mockData';
import { ScamAnalysisResult } from '../../types';
import { MetricBadge } from '../common/MetricBadge';
import { useToast } from '../../context/toastContext';
import { analyzeScamPayload } from '../../services/forensicApi';
import { useAuth } from '../../context/authContextStore';
import { fetchUserForensicCases, saveScamScanSubmission } from '../../services/forensicPersistence';

export const ScamDetectionView: React.FC = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeChannel, setActiveChannel] = useState<'sms' | 'email' | 'chat' | 'url'>('sms');
  const [inputText, setInputText] = useState<string>(SAMPLE_SCAM_PRESETS['sms-bank-alert'].inputText);
  const [currentResult, setCurrentResult] = useState<ScamAnalysisResult>(SAMPLE_SCAM_PRESETS['sms-bank-alert']);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cloudSavedBadge, setCloudSavedBadge] = useState<string | null>(null);

  useEffect(() => {
    const requestedCaseId = searchParams.get('case');
    if (!user?.id || !requestedCaseId) return;
    fetchUserForensicCases(user.id).then(({ cases }) => {
      const found = cases.find((c) => c.id === requestedCaseId || c.caseCode === requestedCaseId);
      if (found && found.modality === 'scam') {
        const restored = found.analysisPayload as unknown as ScamAnalysisResult;
        if (restored?.verdict) {
          setCurrentResult(restored);
          setActiveChannel(restored.channel || 'email');
          setInputText(restored.inputText || found.inputText || '');
          setCloudSavedBadge(found.isCloudSynced ? 'SUPABASE VAULT SYNCED' : 'ACCOUNT CACHE SAVED');
        }
      }
    });
  }, [user?.id, searchParams]);

  const handleChannelSwitch = (channel: 'sms' | 'email' | 'chat' | 'url') => {
    setActiveChannel(channel);
    setCloudSavedBadge(null);
    let preset: ScamAnalysisResult;
    if (channel === 'sms') preset = SAMPLE_SCAM_PRESETS['sms-bank-alert'];
    else if (channel === 'email') preset = SAMPLE_SCAM_PRESETS['email-ceo-wire'];
    else if (channel === 'chat') preset = SAMPLE_SCAM_PRESETS['chat-family-emergency'];
    else preset = SAMPLE_SCAM_PRESETS['url-paypal-phish'];

    setInputText(preset.inputText);
    setCurrentResult(preset);
  };

  const handleRunAnalysis = async () => {
    setIsAnalyzing(true);
    const { result, fromLiveApi } = await analyzeScamPayload(activeChannel, inputText);
    let syncedCloud = false;
    if (user?.id) {
      const saved = await saveScamScanSubmission({
        userId: user.id,
        channel: activeChannel,
        result,
        source: 'dashboard_scam'
      });
      syncedCloud = saved.cloudSynced;
      setCloudSavedBadge(saved.cloudSynced ? 'SUPABASE VAULT SYNCED' : 'ACCOUNT CACHE SAVED');
      setSearchParams({ case: saved.savedCase.id }, { replace: true });
    }
    setTimeout(() => {
      setIsAnalyzing(false);
      setCurrentResult(result);
      showToast(
        syncedCloud
          ? `${fromLiveApi ? 'Live NLP scan' : 'Threat scan'} saved to Supabase Database.`
          : 'Linguistic & domain coercion scan completed & archived.',
        'success'
      );
    }, 350);
  };

  return (
    <div className="space-y-8 animate-fade-in font-sans">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141513] tracking-tight">
          Scam &amp; Social Engineering <span className="lime-highlight">Suite</span>
        </h1>
        <p className="text-xs font-mono text-[#5C5F58] mt-1 tracking-wider uppercase">
          COGNITIVE PERSUASION, BRAND SPOOFING &amp; TYPOSQUAT DECONSTRUCTION
        </p>
      </div>

      {/* Channel Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D4D6D0] pb-3">
        {[
          { key: 'sms', label: 'SMS / SMISHING', icon: Smartphone },
          { key: 'email', label: 'EMAIL / BEC FRAUD', icon: Mail },
          { key: 'chat', label: 'MESSAGING / CHAT', icon: MessageCircle },
          { key: 'url', label: 'SUSPICIOUS URL', icon: Globe }
        ].map((ch) => {
          const Icon = ch.icon;
          const active = activeChannel === ch.key;
          return (
            <button
              key={ch.key}
              onClick={() => handleChannelSwitch(ch.key as typeof activeChannel)}
              className={`min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] text-xs font-mono font-semibold flex items-center gap-2 transition-all border ${
                active
                  ? 'bg-[#141513] text-white border-[#141513]'
                  : 'bg-white text-[#5C5F58] border-[#D4D6D0] hover:border-[#141513] hover:text-[#141513]'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#D4FA37]' : ''}`} />
              <span>{ch.label}</span>
            </button>
          );
        })}
      </div>

      {/* Input Box */}
      <div className="rounded-[6px] bg-white border border-[#D4D6D0] p-6">
        <div className="flex items-center justify-between mb-3 text-xs font-mono">
          <span className="font-bold text-[#141513] uppercase">
            {activeChannel === 'url' ? 'Enter Domain / Phishing Link:' : 'Message Content To Inspect:'}
          </span>
          <span className="text-[#6E716A]">{inputText.length} CHARS • NLP PARSER</span>
        </div>

        {activeChannel === 'url' ? (
          <div className="relative mb-4">
            <Globe className="w-4 h-4 text-[#5C5F58] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="https://..."
              className="w-full pl-9 pr-4 py-3 bg-[#F7F7F4] border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs font-mono text-[#141513]"
            />
          </div>
        ) : (
          <textarea
            rows={5}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Paste suspicious communication text here..."
            className="w-full p-4 mb-4 bg-[#F7F7F4] border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs font-mono text-[#141513] leading-relaxed"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-mono text-[#5C5F58]">
            <span>Presets:</span>
            <button onClick={() => handleChannelSwitch('sms')} className="underline hover:text-[#141513]">Bank SMS</button>
            <span>•</span>
            <button onClick={() => handleChannelSwitch('email')} className="underline hover:text-[#141513]">CEO BEC</button>
            <span>•</span>
            <button onClick={() => handleChannelSwitch('url')} className="underline hover:text-[#141513]">PayPal Typosquat</button>
          </div>

          <button
            onClick={handleRunAnalysis}
            disabled={isAnalyzing || !inputText.trim()}
            className="min-h-[44px] px-6 py-2.5 rounded-[4px] text-xs font-semibold bg-[#141513] hover:bg-[#292B27] text-white transition-all flex items-center gap-2 font-mono disabled:opacity-50"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#D4FA37]" />
                <span>EVALUATING VECTORS...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5 text-[#D4FA37]" />
                <span>ANALYZE TEXT THREAT</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Results */}
      {currentResult && (
        <div className="space-y-6">
          <div className="rounded-[6px] bg-white border border-[#D4D6D0] p-6 lg:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E6E8E2]">
              <div>
                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                  <MetricBadge label={currentResult.riskLevel} riskLevel={currentResult.riskLevel} size="sm" pulse={true} />
                  <span className="text-xs font-mono text-[#6E716A]">AUDIT ID: {currentResult.id}</span>
                  {cloudSavedBadge && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-[2px] bg-[#D4FA37] text-[#141513] border border-[#141513]">
                      <Database className="w-3 h-3" />
                      <span>{cloudSavedBadge}</span>
                    </span>
                  )}
                </div>
                <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-[#DC2626]">
                  {currentResult.verdict}
                </h3>
              </div>

              <div className="p-3.5 rounded-[4px] bg-[#FEE2E2] border border-[#FCA5A5] text-center min-w-[165px] shrink-0">
                <span className="text-[10px] font-mono text-[#991B1B] uppercase font-bold block mb-1">
                  Threat Risk Score
                </span>
                <span className="font-editorial text-3xl font-bold text-[#991B1B] whitespace-nowrap">
                  {currentResult.riskScore} / 100
                </span>
              </div>
            </div>

            <div className="py-6 border-b border-[#E6E8E2] space-y-4">
              <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed">{currentResult.summary}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono pt-2">
                <div className="p-3 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0]">
                  <span className="text-[#5C5F58] text-[10px] block mb-1">IMPERSONATION TARGET:</span>
                  <span className="text-[#141513] font-bold">{currentResult.impersonationTarget || 'Generic'}</span>
                </div>
                <div className="p-3 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0]">
                  <span className="text-[#5C5F58] text-[10px] block mb-1">URGENCY PRESSURE:</span>
                  <span className="text-[#DC2626] font-bold">{currentResult.urgencyLevel}</span>
                </div>
                <div className="p-3 rounded-[4px] bg-[#D4FA37] border border-[#141513]">
                  <span className="text-[#141513] text-[10px] block mb-1">DETECTED TACTICS:</span>
                  <span className="text-[#141513] font-bold">{currentResult.detectedTriggers.length} Cognitive Flags</span>
                </div>
              </div>
            </div>

            {currentResult.domainAnalysis && (
              <div className="py-6 border-b border-[#E6E8E2] space-y-3">
                <span className="text-xs font-mono font-bold text-[#141513] uppercase block">
                  Domain Infrastructure Breakdown:
                </span>
                <div className="p-4 rounded-[4px] bg-[#F7F7F4] border border-[#141513] grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs font-mono">
                  <div>
                    <span className="text-[#5C5F58] text-[10px] block">DOMAIN:</span>
                    <span className="text-[#DC2626] font-bold">{currentResult.domainAnalysis.domain}</span>
                  </div>
                  <div>
                    <span className="text-[#5C5F58] text-[10px] block">DOMAIN AGE:</span>
                    <span className="text-[#DC2626] font-bold">{currentResult.domainAnalysis.registeredDaysAgo} Days Old</span>
                  </div>
                  <div>
                    <span className="text-[#5C5F58] text-[10px] block">SPOOFED BRAND:</span>
                    <span className="text-[#141513] font-bold">{currentResult.domainAnalysis.typosquattingTarget}</span>
                  </div>
                  <div>
                    <span className="text-[#5C5F58] text-[10px] block">REPUTATION:</span>
                    <span className="text-[#DC2626] font-bold">{currentResult.domainAnalysis.reputationScore} / 100</span>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-6">
              <span className="text-xs font-mono font-bold text-[#141513] uppercase block mb-4">
                Identified Coercion &amp; Technical Triggers ({currentResult.detectedTriggers.length})
              </span>
              <div className="space-y-3">
                {currentResult.detectedTriggers.map((trig, i) => (
                  <div key={i} className="p-4 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0]">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className="font-mono text-xs font-bold text-[#141513] bg-[#D4FA37] px-2 py-0.5 border border-[#141513] rounded-[2px]">
                        &quot;{trig.phrase}&quot;
                      </span>
                      <MetricBadge label={trig.tactic} variant="ink" size="sm" />
                    </div>
                    <p className="text-xs text-[#4A4D46] leading-relaxed">{trig.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-[6px] bg-white border border-[#D4D6D0] p-6">
            <h3 className="text-base font-bold text-[#141513] mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
              <span>Recommended Safety Actions</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              {currentResult.safetyActions.map((action, i) => (
                <div key={i} className="p-3.5 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#141513] text-[#D4FA37] flex items-center justify-center text-[10px] font-bold shrink-0">
                    {i + 1}
                  </span>
                  <span className="text-[#141513] leading-relaxed">{action}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
