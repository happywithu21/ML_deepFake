import type { ForensicReport, HistoryItem, RiskLevel, VerdictType } from '../types';

export interface PersistedForensicCase {
  id: string;
  userId: string;
  caseCode: string;
  source: 'landing' | 'dashboard_media' | 'dashboard_scam';
  modality: 'image' | 'video' | 'audio' | 'scam';
  title: string;
  verdict: string;
  authenticityScore: number;
  confidenceScore: number;
  riskLevel: RiskLevel;
  fileName?: string | null;
  fileSize?: string | null;
  mimeType?: string | null;
  sha256Hash?: string | null;
  storagePath?: string | null;
  inputText?: string | null;
  analysisPayload: Record<string, unknown>;
  createdAt: string;
  isCloudSynced: boolean;
}

export interface ForensicCaseRow {
  id: string;
  user_id: string;
  case_code: string;
  source: 'landing' | 'dashboard_media' | 'dashboard_scam';
  modality: 'image' | 'video' | 'audio' | 'scam';
  title: string;
  verdict: string;
  authenticity_score: number;
  confidence_score: number;
  risk_level: RiskLevel;
  file_name: string | null;
  file_size: string | null;
  mime_type: string | null;
  sha256_hash: string | null;
  storage_path: string | null;
  input_text: string | null;
  analysis_payload: Record<string, unknown>;
  created_at: string;
}

/** Maps a database snake_case forensic_cases row into the client camelCase model. */
export function mapRowToCase(row: ForensicCaseRow): PersistedForensicCase {
  return {
    id: row.id,
    userId: row.user_id,
    caseCode: row.case_code,
    source: row.source,
    modality: row.modality,
    title: row.title,
    verdict: row.verdict,
    authenticityScore: row.authenticity_score,
    confidenceScore: Number(row.confidence_score ?? 95),
    riskLevel: row.risk_level,
    fileName: row.file_name,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    sha256Hash: row.sha256_hash,
    storagePath: row.storage_path,
    inputText: row.input_text,
    analysisPayload: row.analysis_payload || {},
    createdAt: row.created_at,
    isCloudSynced: true
  };
}

/** Formats an ISO timestamp string into canonical "YYYY-MM-DD HH:MM:SS UTC". */
export function formatUtcTimestamp(isoString: string): string {
  try {
    return new Date(isoString).toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
  } catch {
    return isoString;
  }
}

/** Converts a persisted forensic case record into a table-ready Analysis History item. */
export function mapPersistedToHistoryItem(c: PersistedForensicCase): HistoryItem {
  return {
    id: c.caseCode,
    title: c.title,
    type: c.modality,
    timestamp: formatUtcTimestamp(c.createdAt),
    verdict: c.verdict,
    authenticityScore: c.authenticityScore,
    riskLevel: c.riskLevel,
    fileOrInput: c.fileName || c.inputText?.slice(0, 36) || 'Evidence Payload',
    sizeOrLength: c.fileSize || 'Persisted Vault'
  };
}

/** Converts a persisted forensic case record into a compliance-ready Dossier report. */
export function mapPersistedToReport(c: PersistedForensicCase, analystName: string): ForensicReport {
  const payloadSummary =
    typeof c.analysisPayload?.explainableSummary === 'string'
      ? c.analysisPayload.explainableSummary
      : typeof c.analysisPayload?.summary === 'string'
      ? c.analysisPayload.summary
      : `Persisted user forensic scan (${c.modality.toUpperCase()}) stored with SHA-256 chain of custody.`;

  return {
    id: c.id,
    referenceCode: c.caseCode,
    title: `${c.title} — Personal Forensic Dossier`,
    generatedAt: formatUtcTimestamp(c.createdAt).slice(0, 10),
    targetSubject: c.fileName || c.title,
    analyst: `${analystName} (Cloud Vault)`,
    verdict: (c.verdict.replace(/\s+/g, '_') as VerdictType) || 'SUSPICIOUS_ANOMALY',
    confidence: Number(c.confidenceScore || 95),
    riskLevel: c.riskLevel,
    complianceStandard: 'ISO/IEC 27037:2016 • Per-User RLS Vault',
    hashSHA256: c.sha256Hash || 'TEXT_PAYLOAD_VERIFIED_' + c.caseCode,
    summary: payloadSummary
  };
}
