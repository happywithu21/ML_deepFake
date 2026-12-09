import { AnalysisResult, ForensicReport, HistoryItem, MediaType, ScamAnalysisResult } from '../types';
import {
  MOCK_HISTORY_ITEMS,
  MOCK_REPORTS,
  SAMPLE_ANALYSIS_PRESETS,
  SAMPLE_SCAM_PRESETS
} from '../data/mockData';
import { IS_SUPABASE_CONFIGURED, SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from '../lib/supabaseClient';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export interface DashboardMetricsResponse {
  totalScans: number;
  totalScansDelta: string;
  deepfakesDetected: number;
  deepfakesRatio: string;
  suspiciousMessages: number;
  authenticMedia: number;
  authenticRatio: string;
  dailyIngestion: { day: string; auth: number; flag: number }[];
  riskDistribution: {
    criticalHighPercent: number;
    criticalHighCount: number;
    moderatePercent: number;
    moderateCount: number;
    authenticPercent: number;
    authenticCount: number;
  };
  isLiveBackend: boolean;
}

export const isLiveApiConfigured = (): boolean => Boolean(API_BASE_URL || IS_SUPABASE_CONFIGURED);

async function getAccessToken(): Promise<string | null> {
  if (!supabase || !IS_SUPABASE_CONFIGURED) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

function readFileSampleAsBase64(file: File): Promise<string> {
  return new Promise((resolve) => {
    const slice = file.size > 2_400_000 ? file.slice(0, 65536) : file;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.includes(',') ? res.split(',')[1] : '');
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(slice);
  });
}

/**
 * Fetches dashboard KPIs and daily telemetry from custom API or Supabase Edge Function `forensic-metrics`.
 */
export async function fetchDashboardMetrics(): Promise<DashboardMetricsResponse> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/metrics`);
      if (res.ok) {
        const data = await res.json();
        return { ...data, isLiveBackend: true };
      }
    } catch {
      // Fallback gracefully
    }
  }

  const token = await getAccessToken();
  if (token && SUPABASE_URL) {
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/forensic-metrics`, {
        method: 'GET',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        return { ...data, isLiveBackend: true };
      }
    } catch {
      // Fallback cleanly to demo metrics if unreachable
    }
  }

  return {
    totalScans: 24892,
    totalScansDelta: '+18.4% (30D)',
    deepfakesDetected: 3412,
    deepfakesRatio: '13.7% synthetic rate',
    suspiciousMessages: 1894,
    authenticMedia: 19586,
    authenticRatio: '78.7% verified genuine',
    dailyIngestion: [
      { day: '01', auth: 75, flag: 18 },
      { day: '02', auth: 82, flag: 14 },
      { day: '03', auth: 90, flag: 22 },
      { day: '04', auth: 68, flag: 12 },
      { day: '05', auth: 95, flag: 28 },
      { day: '06', auth: 105, flag: 34 },
      { day: '07', auth: 88, flag: 19 },
      { day: '08', auth: 110, flag: 24 },
      { day: '09', auth: 98, flag: 16 },
      { day: '10', auth: 120, flag: 42 },
      { day: '11', auth: 115, flag: 29 },
      { day: '12', auth: 130, flag: 38 },
      { day: '13', auth: 125, flag: 31 },
      { day: '14', auth: 140, flag: 45 }
    ],
    riskDistribution: {
      criticalHighPercent: 13.7,
      criticalHighCount: 3412,
      moderatePercent: 7.6,
      moderateCount: 1894,
      authenticPercent: 78.7,
      authenticCount: 19586
    },
    isLiveBackend: false
  };
}

/**
 * Sends uploaded media to custom Python backend or authenticated Supabase Edge Function `analyze-media`.
 */
export async function analyzeMediaFile(
  file: File,
  mediaType: MediaType,
  sha256Hash: string
): Promise<{ result: AnalysisResult; fromLiveApi: boolean }> {
  if (API_BASE_URL) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mediaType', mediaType);
      formData.append('sha256', sha256Hash);

      const res = await fetch(`${API_BASE_URL}/api/v1/analyze/media`, {
        method: 'POST',
        body: formData
      });

      if (res.ok) {
        const result: AnalysisResult = await res.json();
        return { result, fromLiveApi: true };
      }
    } catch {
      // Fall through cleanly
    }
  }

  const token = await getAccessToken();
  if (token && SUPABASE_URL) {
    try {
      const base64Sample = await readFileSampleAsBase64(file);
      const res = await fetch(`${SUPABASE_URL}/functions/v1/analyze-media`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          mediaType,
          fileName: file.name,
          fileSizeBytes: file.size,
          mimeType: file.type || 'application/octet-stream',
          sha256Hash,
          base64Sample
        })
      });

      if (res.ok) {
        const result: AnalysisResult = await res.json();
        return { result, fromLiveApi: true };
      }
    } catch {
      // Fallback to labeled simulation if network call fails
    }
  }

  const basePreset =
    mediaType === 'image'
      ? SAMPLE_ANALYSIS_PRESETS['deepfake-face']
      : mediaType === 'video'
      ? SAMPLE_ANALYSIS_PRESETS['manipulated-video']
      : SAMPLE_ANALYSIS_PRESETS['synthetic-voice'];

  return {
    result: {
      ...basePreset,
      filename: file.name,
      fileSize: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
    },
    fromLiveApi: false
  };
}

/**
 * Sends suspicious text/URL payload to custom API or authenticated Supabase Edge Function `analyze-scam`.
 */
export async function analyzeScamPayload(
  channel: 'sms' | 'email' | 'chat' | 'url',
  inputText: string
): Promise<{ result: ScamAnalysisResult; fromLiveApi: boolean }> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/analyze/scam`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, text: inputText })
      });

      if (res.ok) {
        const result: ScamAnalysisResult = await res.json();
        return { result, fromLiveApi: true };
      }
    } catch {
      // Fall through cleanly
    }
  }

  const token = await getAccessToken();
  if (token && SUPABASE_URL) {
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/analyze-scam`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ channel, text: inputText })
      });

      if (res.ok) {
        const result: ScamAnalysisResult = await res.json();
        return { result, fromLiveApi: true };
      }
    } catch {
      // Fallback cleanly
    }
  }

  const preset =
    channel === 'sms'
      ? SAMPLE_SCAM_PRESETS['sms-bank-alert']
      : channel === 'email'
      ? SAMPLE_SCAM_PRESETS['email-ceo-wire']
      : channel === 'chat'
      ? SAMPLE_SCAM_PRESETS['chat-family-emergency']
      : SAMPLE_SCAM_PRESETS['url-paypal-phish'];

  return {
    result: {
      ...preset,
      inputText: inputText || preset.inputText,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
    },
    fromLiveApi: false
  };
}

export async function fetchAnalysisHistory(): Promise<{ items: HistoryItem[]; fromLiveApi: boolean }> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/history`);
      if (res.ok) {
        const items: HistoryItem[] = await res.json();
        return { items, fromLiveApi: true };
      }
    } catch {
      // Ignore fallback
    }
  }
  return { items: MOCK_HISTORY_ITEMS, fromLiveApi: false };
}

export async function fetchForensicReports(): Promise<{ reports: ForensicReport[]; fromLiveApi: boolean }> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/reports`);
      if (res.ok) {
        const reports: ForensicReport[] = await res.json();
        return { reports, fromLiveApi: true };
      }
    } catch {
      // Ignore fallback
    }
  }
  return { reports: MOCK_REPORTS, fromLiveApi: false };
}
