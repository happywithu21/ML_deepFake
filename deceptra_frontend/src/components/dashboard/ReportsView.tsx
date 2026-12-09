import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Download, Eye, Lock, X, Database, Printer } from 'lucide-react';
import { MOCK_REPORTS } from '../../data/mockData';
import { ForensicReport } from '../../types';
import { MetricBadge } from '../common/MetricBadge';
import { useToast } from '../../context/toastContext';
import { useAuth } from '../../context/authContextStore';
import { fetchUserForensicCases, mapPersistedToReport, PersistedForensicCase } from '../../services/forensicPersistence';
import { printExecutiveDossier } from '../../utils/pdfReport';

export const ReportsView: React.FC = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [userCases, setUserCases] = useState<PersistedForensicCase[]>([]);
  const [selectedReport, setSelectedReport] = useState<ForensicReport | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    fetchUserForensicCases(user.id).then(({ cases }) => setUserCases(cases));
  }, [user?.id]);

  const allReports = useMemo(() => {
    const personal = userCases.map((c) => mapPersistedToReport(c, user?.name || 'Verified Analyst'));
    return [...personal, ...MOCK_REPORTS];
  }, [userCases, user?.name]);

  const handleDownload = (report: ForensicReport) => {
    const reportText = `
================================================================================
DECEPTRA AI FORENSIC INTELLIGENCE DOSSIER
Reference: ${report.referenceCode}
Standard: ${report.complianceStandard}
Generated: ${report.generatedAt}
================================================================================
SUBJECT: ${report.targetSubject}
ANALYST: ${report.analyst}
VERDICT: ${report.verdict}
CONFIDENCE: ${report.confidence}%
RISK LEVEL: ${report.riskLevel.toUpperCase()}
SHA-256 HASH: ${report.hashSHA256}

EXECUTIVE SUMMARY:
${report.summary}
================================================================================
    `.trim();

    const element = document.createElement('a');
    const file = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const objectUrl = URL.createObjectURL(file);
    element.href = objectUrl;
    element.download = `${report.referenceCode}_Executive_Dossier.txt`;
    document.body.appendChild(element);
    element.click();
    element.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    showToast(`Downloaded ${report.referenceCode}_Executive_Dossier.txt`, 'success');
  };

  const handlePrintPdf = (report: ForensicReport) => {
    const ok = printExecutiveDossier(report);
    if (!ok) {
      showToast('Pop-up blocked — allow pop-ups to print or save as PDF.', 'warning');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141513] tracking-tight">
            Forensic <span className="lime-highlight">Reports</span> &amp; Dossiers
          </h1>
          <p className="text-xs font-mono text-[#5C5F58] mt-1 tracking-wider uppercase">
            COMPLIANCE-READY EVIDENCE SUMMARIES &amp; CHAIN-OF-CUSTODY
          </p>
        </div>

        <button
          onClick={() => setSelectedReport(allReports[0])}
          className="min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded-[4px] text-xs font-semibold bg-[#141513] hover:bg-[#292B27] text-white flex items-center justify-center gap-1.5 transition-colors"
        >
          <FileText className="w-3.5 h-3.5 text-[#D4FA37]" />
          <span>Preview Latest Dossier</span>
        </button>
      </div>

      {/* Horizontal Document List */}
      <div className="space-y-4">
        {allReports.map((rep) => (
          <div
            key={rep.id}
            className="rounded-[6px] bg-white/75 backdrop-blur-md border border-[#D4D6D0] hover:border-[#141513] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 transition-colors"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#DCF957] text-[#141513] text-[10px] font-semibold">
                  Technical Dossier
                </span>
                {rep.analyst.includes('Cloud Vault') && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#141513] text-[#D4FA37] text-[10px] font-mono font-bold">
                    <Database className="w-3 h-3" />
                    <span>PERSONAL VAULT</span>
                  </span>
                )}
                <span className="text-[11px] font-mono text-[#5C5F58]">{rep.referenceCode}</span>
                <MetricBadge label={rep.riskLevel} riskLevel={rep.riskLevel} size="sm" />
              </div>

              <h3 className="text-lg font-bold text-[#141513]">{rep.title}</h3>
              <p className="text-xs text-[#4A4D46] leading-relaxed max-w-3xl">{rep.summary}</p>
              <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-[#6E716A] pt-1">
                <span>DATE: {rep.generatedAt}</span>
                <span>•</span>
                <span>{rep.complianceStandard}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setSelectedReport(rep)}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] bg-white hover:bg-[#EFEFE9] border border-[#141513] text-xs font-semibold text-[#141513] inline-flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                onClick={() => handleDownload(rep)}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#D4FA37]" />
                <span>Download Dossier</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Preview Modal rendered at document.body level */}
      {selectedReport && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs animate-fade-in font-sans">
          <div className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-t-xl sm:rounded-[6px] bg-white border-[1.5px] border-[#141513] p-6 sm:p-8 shadow-2xl relative">
            <button
              onClick={() => setSelectedReport(null)}
              className="absolute top-4 right-4 text-[#5C5F58] hover:text-[#141513] p-2 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Close dossier"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="border-b border-[#D4D6D0] pb-5 mb-6">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xs font-mono font-bold text-[#141513] bg-[#D4FA37] px-2.5 py-1 rounded-[2px] border border-[#141513]">
                  DOSSIER // {selectedReport.referenceCode}
                </span>
                <MetricBadge label={selectedReport.riskLevel} riskLevel={selectedReport.riskLevel} size="sm" />
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#141513]">
                {selectedReport.title}
              </h2>
              <p className="text-xs font-mono text-[#5C5F58] mt-1">
                STANDARD: {selectedReport.complianceStandard}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] text-xs font-mono mb-6">
              <div>
                <span className="text-[#5C5F58] block">TARGET SUBJECT:</span>
                <span className="text-[#141513] font-bold">{selectedReport.targetSubject}</span>
              </div>
              <div>
                <span className="text-[#5C5F58] block">GENERATION TIME:</span>
                <span className="text-[#141513]">{selectedReport.generatedAt}</span>
              </div>
              <div>
                <span className="text-[#5C5F58] block">FINAL VERDICT:</span>
                <span className="text-[#DC2626] font-bold">{selectedReport.verdict}</span>
              </div>
              <div>
                <span className="text-[#5C5F58] block">MODEL CERTAINTY:</span>
                <span className="text-[#16A34A] font-bold">{selectedReport.confidence}% CONFIDENCE</span>
              </div>
            </div>

            <div className="p-4 rounded-[4px] bg-[#141513] text-white text-xs font-mono mb-6">
              <div className="flex items-center justify-between text-[#D4FA37] mb-1.5 font-bold">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>CRYPTOGRAPHIC EVIDENCE SIGNATURE (SHA-256)</span>
                </span>
              </div>
              <div className="p-2 rounded bg-black/50 text-[11px] text-[#D4D6D0] break-all border border-white/15">
                {selectedReport.hashSHA256}
              </div>
            </div>

            <div className="space-y-2 mb-6">
              <span className="text-xs font-mono font-bold text-[#141513] uppercase block">Executive Synthesis</span>
              <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed">{selectedReport.summary}</p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#E6E8E2]">
              <span className="text-[11px] font-mono text-[#6E716A]">CONFIDENTIAL • FORENSIC ARCHIVE</span>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={() => setSelectedReport(null)}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] text-xs font-semibold text-[#141513] border border-[#D4D6D0]"
                >
                  Close
                </button>
                <button
                  onClick={() => handlePrintPdf(selectedReport)}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] text-xs font-semibold bg-[#D4FA37] hover:bg-[#e1fb66] text-[#141513] border border-[#141513] flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / PDF</span>
                </button>
                <button
                  onClick={() => handleDownload(selectedReport)}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] text-xs font-semibold bg-[#141513] hover:bg-[#292B27] text-white flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#D4FA37]" />
                  <span>Download .TXT</span>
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
