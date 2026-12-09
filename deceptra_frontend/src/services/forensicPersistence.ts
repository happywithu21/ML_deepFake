import { supabase, IS_SUPABASE_CONFIGURED } from '../lib/supabaseClient';
import type {
  AnalysisResult,
  MediaType,
  ScamAnalysisResult
} from '../types';
import {
  ForensicCaseRow,
  PersistedForensicCase,
  formatUtcTimestamp,
  mapPersistedToHistoryItem,
  mapPersistedToReport,
  mapRowToCase
} from '../utils/forensicMappers';
import { isAllowedForensicMime } from '../utils/security';

export type { PersistedForensicCase };
export { formatUtcTimestamp, mapPersistedToHistoryItem, mapPersistedToReport };

export const FORENSIC_MEDIA_BUCKET = 'forensic-media';

export interface UserCalibrationSettings {
  sensitivity: number;
  zeroRetention: boolean;
  prnuEnabled: boolean;
  fftEnabled: boolean;
  vocoderEnabled: boolean;
}

export const DEFAULT_USER_SETTINGS: UserCalibrationSettings = {
  sensitivity: 75,
  zeroRetention: true,
  prnuEnabled: true,
  fftEnabled: true,
  vocoderEnabled: true
};

const localCacheKey = (userId: string) => `deceptra_user_cases_${userId}`;

function readLocalSettings(): UserCalibrationSettings {
  try {
    return {
      sensitivity: Number(localStorage.getItem('dcp_sensitivity')) || DEFAULT_USER_SETTINGS.sensitivity,
      zeroRetention: localStorage.getItem('dcp_zeroRetention') !== 'false',
      prnuEnabled: localStorage.getItem('dcp_prnuEnabled') !== 'false',
      fftEnabled: localStorage.getItem('dcp_fftEnabled') !== 'false',
      vocoderEnabled: localStorage.getItem('dcp_vocoderEnabled') !== 'false'
    };
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

function writeLocalSettings(settings: UserCalibrationSettings): void {
  try {
    localStorage.setItem('dcp_sensitivity', String(settings.sensitivity));
    localStorage.setItem('dcp_zeroRetention', String(settings.zeroRetention));
    localStorage.setItem('dcp_prnuEnabled', String(settings.prnuEnabled));
    localStorage.setItem('dcp_fftEnabled', String(settings.fftEnabled));
    localStorage.setItem('dcp_vocoderEnabled', String(settings.vocoderEnabled));
  } catch {
    // Ignore restricted storage contexts
  }
}

/**
 * Loads user forensic calibration preferences from Postgres user_settings (with local sync fallback).
 */
export async function fetchUserSettings(userId?: string): Promise<UserCalibrationSettings> {
  const local = readLocalSettings();
  if (!userId || !supabase || !IS_SUPABASE_CONFIGURED) return local;

  const { data, error } = await supabase
    .from('user_settings')
    .select('sensitivity, zero_retention, prnu_enabled, fft_enabled, vocoder_enabled')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return local;

  const merged: UserCalibrationSettings = {
    sensitivity: Number(data.sensitivity ?? local.sensitivity),
    zeroRetention: Boolean(data.zero_retention ?? local.zeroRetention),
    prnuEnabled: Boolean(data.prnu_enabled ?? local.prnuEnabled),
    fftEnabled: Boolean(data.fft_enabled ?? local.fftEnabled),
    vocoderEnabled: Boolean(data.vocoder_enabled ?? local.vocoderEnabled)
  };
  writeLocalSettings(merged);
  return merged;
}

/**
 * Persists user forensic calibration settings to Postgres user_settings and localStorage.
 */
export async function saveUserSettings(
  userId: string | undefined,
  settings: UserCalibrationSettings
): Promise<boolean> {
  writeLocalSettings(settings);
  if (!userId || !supabase || !IS_SUPABASE_CONFIGURED) return false;

  const { error } = await supabase.from('user_settings').upsert(
    {
      user_id: userId,
      sensitivity: settings.sensitivity,
      zero_retention: settings.zeroRetention,
      prnu_enabled: settings.prnuEnabled,
      fft_enabled: settings.fftEnabled,
      vocoder_enabled: settings.vocoderEnabled,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'user_id' }
  );

  return !error;
}

function readLocalUserCases(userId: string): PersistedForensicCase[] {
  try {
    const raw = localStorage.getItem(localCacheKey(userId));
    return raw ? (JSON.parse(raw) as PersistedForensicCase[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUserCases(userId: string, cases: PersistedForensicCase[]): void {
  try {
    localStorage.setItem(localCacheKey(userId), JSON.stringify(cases.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

function isMissingSchemaError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('bucket not found')
  );
}

export interface SaveMediaSubmissionParams {
  userId: string;
  file?: File | null;
  mediaType: MediaType;
  sha256Hash: string;
  result: AnalysisResult;
  source: 'landing' | 'dashboard_media';
  notes?: string;
}

export interface SaveScamSubmissionParams {
  userId: string;
  channel: 'sms' | 'email' | 'chat' | 'url';
  result: ScamAnalysisResult;
  source: 'landing' | 'dashboard_scam';
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

export async function uploadForensicMedia(
  userId: string,
  file: File
): Promise<{ storagePath: string | null; schemaPending: boolean; error?: string }> {
  if (!supabase || !IS_SUPABASE_CONFIGURED) {
    return { storagePath: null, schemaPending: false };
  }
  if (!isAllowedForensicMime(file.type, file.name)) {
    return { storagePath: null, schemaPending: false, error: 'Disallowed file MIME type' };
  }
  if (file.size > 52_428_800) {
    return { storagePath: null, schemaPending: false, error: 'File exceeds 50 MB bucket limit' };
  }

  const objectPath = `${userId}/${Date.now()}_${sanitizeFilename(file.name)}`;
  const { error } = await supabase.storage
    .from(FORENSIC_MEDIA_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'application/octet-stream'
    });

  if (error) {
    if (isMissingSchemaError(error)) {
      return { storagePath: null, schemaPending: true, error: error.message };
    }
    return { storagePath: null, schemaPending: false, error: error.message };
  }

  return { storagePath: objectPath, schemaPending: false };
}

export async function getSignedMediaUrl(storagePath: string): Promise<string | null> {
  if (!supabase || !storagePath) return null;
  const { data, error } = await supabase.storage
    .from(FORENSIC_MEDIA_BUCKET)
    .createSignedUrl(storagePath, 3600);

  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function saveMediaScanSubmission(
  params: SaveMediaSubmissionParams
): Promise<{ savedCase: PersistedForensicCase; cloudSynced: boolean; schemaPending: boolean }> {
  const { userId, file, mediaType, sha256Hash, result, source, notes } = params;
  const caseCode = result.id || `DCP-${Date.now().toString().slice(-6)}`;
  const createdAt = new Date().toISOString();

  const userSettings = await fetchUserSettings(userId);
  let storagePath: string | null = null;
  let schemaPending = false;

  // Respect Zero-Retention Privacy Mode: skip writing raw binary into persistent Storage when enabled
  if (file && !userSettings.zeroRetention && supabase && IS_SUPABASE_CONFIGURED) {
    const uploadRes = await uploadForensicMedia(userId, file);
    storagePath = uploadRes.storagePath;
    if (uploadRes.schemaPending) schemaPending = true;
  }

  const payload = {
    ...result,
    sha256Hash,
    notes: notes || null
  };

  if (supabase && IS_SUPABASE_CONFIGURED) {
    const { data, error } = await supabase
      .from('forensic_cases')
      .insert({
        user_id: userId,
        case_code: caseCode,
        source,
        modality: mediaType,
        title: file ? file.name : result.filename,
        verdict: result.verdict.replace(/_/g, ' '),
        authenticity_score: result.authenticityScore,
        confidence_score: result.detectionConfidence,
        risk_level: result.riskLevel,
        file_name: file?.name || result.filename,
        file_size: result.fileSize,
        mime_type: file?.type || null,
        sha256_hash: sha256Hash,
        storage_path: storagePath,
        input_text: notes || null,
        analysis_payload: payload
      })
      .select()
      .single();

    if (!error && data) {
      return { savedCase: mapRowToCase(data as ForensicCaseRow), cloudSynced: true, schemaPending };
    }

    if (isMissingSchemaError(error)) {
      schemaPending = true;
    } else if (error) {
      console.warn('Supabase forensic_cases insert warning:', error.message);
    }
  }

  const localFallback: PersistedForensicCase = {
    id: `local_${Date.now()}`,
    userId,
    caseCode,
    source,
    modality: mediaType,
    title: file ? file.name : result.filename,
    verdict: result.verdict.replace(/_/g, ' '),
    authenticityScore: result.authenticityScore,
    confidenceScore: result.detectionConfidence,
    riskLevel: result.riskLevel,
    fileName: file?.name || result.filename,
    fileSize: result.fileSize,
    mimeType: file?.type || null,
    sha256Hash,
    storagePath,
    inputText: notes || null,
    analysisPayload: payload,
    createdAt,
    isCloudSynced: false
  };

  const existing = readLocalUserCases(userId);
  writeLocalUserCases(userId, [localFallback, ...existing]);

  return { savedCase: localFallback, cloudSynced: false, schemaPending };
}

export async function saveScamScanSubmission(
  params: SaveScamSubmissionParams
): Promise<{ savedCase: PersistedForensicCase; cloudSynced: boolean; schemaPending: boolean }> {
  const { userId, channel, result, source } = params;
  const caseCode = result.id || `SCM-${Date.now().toString().slice(-6)}`;
  const authenticityScore = Math.max(0, Math.min(100, 100 - result.riskScore));
  const title =
    result.targetEntity ||
    `${channel.toUpperCase()} Coercion Audit — ${result.inputText.slice(0, 42)}${result.inputText.length > 42 ? '...' : ''}`;
  const createdAt = new Date().toISOString();
  let schemaPending = false;

  if (supabase && IS_SUPABASE_CONFIGURED) {
    const { data, error } = await supabase
      .from('forensic_cases')
      .insert({
        user_id: userId,
        case_code: caseCode,
        source,
        modality: 'scam',
        title,
        verdict: result.verdict,
        authenticity_score: authenticityScore,
        confidence_score: 96.0,
        risk_level: result.riskLevel,
        file_name: `${channel.toUpperCase()} Payload`,
        file_size: `${result.inputText.length} chars`,
        mime_type: 'text/plain',
        sha256_hash: null,
        storage_path: null,
        input_text: result.inputText,
        analysis_payload: result as unknown as Record<string, unknown>
      })
      .select()
      .single();

    if (!error && data) {
      return { savedCase: mapRowToCase(data as ForensicCaseRow), cloudSynced: true, schemaPending: false };
    }

    if (isMissingSchemaError(error)) {
      schemaPending = true;
    } else if (error) {
      console.warn('Supabase scam insert warning:', error.message);
    }
  }

  const localFallback: PersistedForensicCase = {
    id: `local_${Date.now()}`,
    userId,
    caseCode,
    source,
    modality: 'scam',
    title,
    verdict: result.verdict,
    authenticityScore,
    confidenceScore: 96.0,
    riskLevel: result.riskLevel,
    fileName: `${channel.toUpperCase()} Payload`,
    fileSize: `${result.inputText.length} chars`,
    mimeType: 'text/plain',
    sha256Hash: null,
    storagePath: null,
    inputText: result.inputText,
    analysisPayload: result as unknown as Record<string, unknown>,
    createdAt,
    isCloudSynced: false
  };

  const existing = readLocalUserCases(userId);
  writeLocalUserCases(userId, [localFallback, ...existing]);

  return { savedCase: localFallback, cloudSynced: false, schemaPending };
}

export async function fetchUserForensicCases(
  userId: string
): Promise<{ cases: PersistedForensicCase[]; schemaPending: boolean }> {
  const localCases = readLocalUserCases(userId);
  if (!supabase || !IS_SUPABASE_CONFIGURED) {
    return { cases: localCases, schemaPending: false };
  }

  const { data, error } = await supabase
    .from('forensic_cases')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    const schemaPending = isMissingSchemaError(error);
    return { cases: localCases, schemaPending };
  }

  const cloudCases = ((data || []) as ForensicCaseRow[]).map(mapRowToCase);
  const merged = [...cloudCases, ...localCases.filter((l) => !cloudCases.some((c) => c.caseCode === l.caseCode))];
  return { cases: merged, schemaPending: false };
}

export async function deleteUserForensicCase(userId: string, item: PersistedForensicCase): Promise<boolean> {
  const remainingLocal = readLocalUserCases(userId).filter((c) => c.id !== item.id && c.caseCode !== item.caseCode);
  writeLocalUserCases(userId, remainingLocal);

  if (!supabase || !IS_SUPABASE_CONFIGURED || !item.isCloudSynced) {
    return true;
  }

  if (item.storagePath) {
    await supabase.storage.from(FORENSIC_MEDIA_BUCKET).remove([item.storagePath]);
  }

  const { error } = await supabase
    .from('forensic_cases')
    .delete()
    .eq('id', item.id)
    .eq('user_id', userId);

  return !error;
}
