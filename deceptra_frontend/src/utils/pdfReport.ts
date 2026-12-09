import type { AnalysisResult, ForensicReport } from '../types';
import { escapeHtml } from './security.ts';

const SHARED_PRINT_CSS = `
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Plus Jakarta Sans", "Segoe UI", Roboto, sans-serif;
    color: #141513;
    background: #FFFFFF;
    margin: 0;
    padding: 0;
    font-size: 11px;
    line-height: 1.45;
  }
  .page { max-width: 760px; margin: 0 auto; }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 2px solid #141513;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .brand { font-size: 16px; font-weight: 800; letter-spacing: -0.02em; }
  .brand span { background: #D4FA37; padding: 1px 6px; border: 1px solid #141513; font-size: 10px; margin-left: 5px; font-family: ui-monospace, monospace; }
  .sub { font-family: ui-monospace, monospace; font-size: 9px; color: #5C5F58; letter-spacing: 0.06em; text-transform: uppercase; margin-top: 2px; }
  .case-meta { text-align: right; font-family: ui-monospace, monospace; font-size: 9.5px; color: #4A4D46; }
  .case-pill { display: inline-block; background: #141513; color: #D4FA37; padding: 2px 8px; font-weight: 700; border-radius: 3px; margin-bottom: 3px; }
  .card { border: 1px solid #D4D6D0; border-radius: 6px; padding: 12px 14px; margin-bottom: 12px; break-inside: avoid; background: #FFFFFF; }
  .summary-card { background: #F7F7F4; border-color: #141513; }
  .summary-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; }
  .verdict-badge { display: inline-block; padding: 3px 9px; border-radius: 3px; font-family: ui-monospace, monospace; font-size: 10px; font-weight: 800; text-transform: uppercase; border: 1px solid; }
  .verdict-clean { background: #D4FA37; color: #141513; border-color: #141513; }
  .verdict-flag { background: #FEE2E2; color: #991B1B; border-color: #DC2626; }
  h1 { font-size: 20px; font-weight: 700; margin: 6px 0 4px; letter-spacing: -0.02em; word-break: break-word; }
  .meta-line { font-family: ui-monospace, monospace; font-size: 9.5px; color: #5C5F58; }
  .scores { display: flex; gap: 8px; flex-shrink: 0; }
  .score-box { min-width: 108px; background: #FFFFFF; border: 1px solid #141513; border-radius: 4px; padding: 7px 10px; text-align: center; }
  .score-lbl { font-family: ui-monospace, monospace; font-size: 8.5px; color: #5C5F58; text-transform: uppercase; display: block; }
  .score-val { font-size: 22px; font-weight: 800; line-height: 1.15; display: block; margin-top: 2px; }
  .score-green { color: #16A34A; }
  .score-red { color: #DC2626; }
  .hash-bar { background: #141513; color: #FFFFFF; border-radius: 4px; padding: 8px 12px; margin-bottom: 12px; font-family: ui-monospace, monospace; font-size: 9.5px; break-inside: avoid; }
  .hash-bar .lbl { color: #D4FA37; font-weight: 700; font-size: 8.5px; letter-spacing: 0.05em; display: block; margin-bottom: 2px; }
  .hash-val { word-break: break-all; color: #E5E7EB; }
  .hypothesis { background: #FFFFFF; border-left: 3px solid #D4FA37; padding: 8px 10px; margin-top: 10px; }
  .hypothesis strong { display: block; font-size: 12px; margin-bottom: 3px; }
  .cols { display: grid; grid-template-columns: 1.65fr 1fr; gap: 12px; align-items: start; }
  .sec-title { font-family: ui-monospace, monospace; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #141513; border-bottom: 1px solid #E6E8E2; padding-bottom: 5px; margin: 0 0 8px; }
  .finding { border: 1px solid #D4D6D0; border-radius: 4px; padding: 8px 10px; margin-bottom: 7px; background: #FAFBF8; break-inside: avoid; }
  .finding-hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 3px; }
  .finding-cat { font-weight: 700; font-size: 11px; }
  .status-pill { font-family: ui-monospace, monospace; font-size: 8.5px; font-weight: 700; padding: 1px 6px; border-radius: 2px; border: 1px solid; }
  .finding-metric { font-family: ui-monospace, monospace; font-size: 9.5px; background: #FFFFFF; border: 1px solid #E6E8E2; padding: 3px 6px; margin: 4px 0; display: flex; justify-content: space-between; }
  .artifact { display: flex; justify-content: space-between; gap: 8px; padding: 5px 0; border-bottom: 1px dashed #E6E8E2; font-family: ui-monospace, monospace; font-size: 9.5px; }
  .artifact:last-child { border-bottom: none; }
  .proto-list { margin: 0; padding-left: 15px; font-size: 10px; color: #363833; }
  .proto-list li { margin-bottom: 4px; }
  .thumb-wrap { margin-top: 8px; text-align: right; }
  .thumb-wrap img { max-height: 92px; max-width: 140px; border-radius: 4px; border: 1px solid #141513; object-fit: cover; }
  .footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #D4D6D0; display: flex; justify-content: space-between; font-family: ui-monospace, monospace; font-size: 8.5px; color: #6E716A; }
`;

function openPrintDocument(title: string, bodyHtml: string): boolean {
  const win = window.open('', '_blank', 'width=880,height=920');
  if (!win) return false;
  win.opener = null;
  win.document.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="page">${bodyHtml}</div>
</body>
</html>`);
  win.document.close();
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      // Ignore if print window was closed by user
    }
  }, 260);
  return true;
}

/** Builds standalone sanitized HTML body containing strictly the Media Analysis evidence dossier. */
export function buildMediaDossierHtml(params: {
  result: AnalysisResult;
  sha256Hash: string;
  analystName?: string;
  imagePreviewUrl?: string | null;
}): string {
  const { result, sha256Hash, analystName, imagePreviewUrl } = params;
  const isClean = result.riskLevel === 'low' || result.authenticityScore > 50;
  const safeImg =
    imagePreviewUrl && /^(blob:|https:\/\/)/i.test(imagePreviewUrl) && result.mediaType === 'image'
      ? imagePreviewUrl
      : null;

  const findingsHtml = result.modalityFindings
    .map((f) => {
      const clean = f.status === 'clean';
      return `<div class="finding">
        <div class="finding-hdr">
          <span class="finding-cat">${escapeHtml(f.category)}</span>
          <span class="status-pill ${clean ? 'verdict-clean' : 'verdict-flag'}">${escapeHtml(f.status.toUpperCase())}</span>
        </div>
        <div style="font-weight:600; color:#141513;">${escapeHtml(f.finding)}</div>
        <div class="finding-metric">
          <span style="color:#5C5F58;">METRIC</span>
          <strong class="${clean ? 'score-green' : 'score-red'}">${escapeHtml(f.metric)}</strong>
        </div>
        <div style="color:#4A4D46; font-size:10px;">${escapeHtml(f.detail)}</div>
      </div>`;
    })
    .join('');

  const artifactsHtml = result.artifacts
    .map(
      (a) => `<div class="artifact">
        <span style="color:#5C5F58;">${escapeHtml(a.label)}</span>
        <strong class="${a.anomaly ? 'score-red' : 'score-green'}">${escapeHtml(a.value)}</strong>
      </div>`
    )
    .join('');

  const protocolHtml = result.recommendedActions
    .map((act) => `<li>${escapeHtml(act)}</li>`)
    .join('');

  return `
    <div class="header">
      <div>
        <div class="brand">DECEPTRA <span>AI</span></div>
        <div class="sub">Multimodal Forensic Verification Report • ISO/IEC 27037:2016</div>
      </div>
      <div class="case-meta">
        <div class="case-pill">CASE ${escapeHtml(result.id)}</div>
        <div>MODALITY: ${escapeHtml(result.mediaType.toUpperCase())} • ${escapeHtml(result.timestamp)}</div>
        <div>ANALYST: ${escapeHtml(analystName || 'DECEPTRA Forensic Core v4.2')}</div>
      </div>
    </div>

    <div class="card summary-card">
      <div class="summary-top">
        <div style="flex:1; min-width:0;">
          <span class="verdict-badge ${isClean ? 'verdict-clean' : 'verdict-flag'}">${escapeHtml(result.verdict.replace(/_/g, ' '))}</span>
          <h1>${escapeHtml(result.filename)}</h1>
          <div class="meta-line">FILE SIZE: ${escapeHtml(result.fileSize)} &bull; RISK: ${escapeHtml(result.riskLevel.toUpperCase())}</div>
        </div>
        <div style="text-align:right; flex-shrink:0;">
          <div class="scores">
            <div class="score-box">
              <span class="score-lbl">Authenticity</span>
              <span class="score-val ${isClean ? 'score-green' : 'score-red'}">${result.authenticityScore}%</span>
            </div>
            <div class="score-box">
              <span class="score-lbl">Certainty</span>
              <span class="score-val" style="color:#141513;">${result.detectionConfidence}%</span>
            </div>
          </div>
          ${safeImg ? `<div class="thumb-wrap"><img src="${escapeHtml(safeImg)}" alt="Analyzed Evidence" /></div>` : ''}
        </div>
      </div>

      <div class="hypothesis">
        <strong>${escapeHtml(result.primaryHypothesis)}</strong>
        <div style="color:#4A4D46; font-size:10.5px;">${escapeHtml(result.explainableSummary)}</div>
      </div>
    </div>

    <div class="hash-bar">
      <span class="lbl">CRYPTOGRAPHIC EVIDENCE FINGERPRINT (SHA-256)</span>
      <span class="hash-val">${escapeHtml(sha256Hash)}</span>
    </div>

    <div class="cols">
      <div class="card">
        <h2 class="sec-title">Forensic Modality Findings (${result.modalityFindings.length})</h2>
        ${findingsHtml}
      </div>

      <div>
        <div class="card">
          <h2 class="sec-title">Technical Artifacts</h2>
          ${artifactsHtml}
        </div>

        <div class="card">
          <h2 class="sec-title">Recommended Protocol</h2>
          <ol class="proto-list">${protocolHtml}</ol>
        </div>
      </div>
    </div>

    <div class="footer">
      <span>DECEPTRA AI &bull; Detect Deception. Reveal the Truth.</span>
      <span>Chain-of-Custody Record &bull; Case ${escapeHtml(result.id)}</span>
    </div>
  `;
}

/** Opens a standalone, print-clean PDF dossier containing strictly the Media Analysis evidence report. */
export function printMediaForensicDossier(params: {
  result: AnalysisResult;
  sha256Hash: string;
  analystName?: string;
  imagePreviewUrl?: string | null;
}): boolean {
  const bodyHtml = buildMediaDossierHtml(params);
  return openPrintDocument(`${params.result.id} — DECEPTRA AI Forensic Evidence Report`, bodyHtml);
}

/** Opens a standalone, print-clean PDF dossier for archived Forensic Reports. */
export function printExecutiveDossier(report: ForensicReport): boolean {
  const isClean = report.riskLevel === 'low';
  const bodyHtml = `
    <div class="header">
      <div>
        <div class="brand">DECEPTRA <span>AI</span></div>
        <div class="sub">${escapeHtml(report.complianceStandard)}</div>
      </div>
      <div class="case-meta">
        <div class="case-pill">${escapeHtml(report.referenceCode)} // ${escapeHtml(report.riskLevel.toUpperCase())}</div>
        <div>DATE: ${escapeHtml(report.generatedAt)}</div>
        <div>ANALYST: ${escapeHtml(report.analyst)}</div>
      </div>
    </div>

    <div class="card summary-card">
      <span class="verdict-badge ${isClean ? 'verdict-clean' : 'verdict-flag'}">${escapeHtml(report.verdict.replace(/_/g, ' '))}</span>
      <h1>${escapeHtml(report.title)}</h1>
      <div class="meta-line">TARGET SUBJECT: <strong>${escapeHtml(report.targetSubject)}</strong> &bull; CONFIDENCE: <strong>${report.confidence}%</strong></div>
    </div>

    <div class="hash-bar">
      <span class="lbl">CRYPTOGRAPHIC EVIDENCE SIGNATURE (SHA-256)</span>
      <span class="hash-val">${escapeHtml(report.hashSHA256)}</span>
    </div>

    <div class="card">
      <h2 class="sec-title">Executive Forensic Synthesis</h2>
      <p style="margin:0; font-size:11px; color:#2B2D28; line-height:1.6;">${escapeHtml(report.summary)}</p>
    </div>

    <div class="footer">
      <span>DECEPTRA AI &bull; Multimodal Forensics</span>
      <span>Chain-of-Custody Snapshot &bull; ${escapeHtml(report.referenceCode)}</span>
    </div>
  `;

  return openPrintDocument(`${report.referenceCode} — DECEPTRA AI Forensic Dossier`, bodyHtml);
}
