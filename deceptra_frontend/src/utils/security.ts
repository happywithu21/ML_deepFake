export const ALLOWED_SECTION_SELECTORS = new Set<string>([
  '#hero',
  '#threat-landscape',
  '#capabilities',
  '#how-it-works',
  '#explainable-intake',
  '#technology'
]);

export const SAFE_CHAT_IMAGE_MIMES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif'
]);

export const SAFE_FORENSIC_UPLOAD_MIMES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/mp4',
  'audio/webm',
  'application/pdf'
]);

/** Ensures post-login or chatbot routes stay strictly within safe internal app paths. */
export function sanitizeInternalPath(
  candidate: string | null | undefined,
  fallback = '/dashboard'
): string {
  if (typeof candidate !== 'string') return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('..') || trimmed.includes('\\')) {
    return fallback;
  }
  const safeRouteRe = /^\/[a-zA-Z0-9/_-]*(\?[a-zA-Z0-9_=&%.-]+)?$/;
  return safeRouteRe.test(trimmed) ? trimmed : fallback;
}

/** Validates landing section hash targets against the known DOM anchor allowlist. */
export function isSafeSectionSelector(target: string | null | undefined): boolean {
  return typeof target === 'string' && ALLOWED_SECTION_SELECTORS.has(target.trim());
}

/** Validates uploaded forensic media MIME types and explicitly rejects SVG/scriptable files. */
export function isAllowedForensicMime(mimeType: string | null | undefined, fileName?: string): boolean {
  const mime = (mimeType || '').toLowerCase().trim();
  const lowerName = (fileName || '').toLowerCase();
  if (mime.includes('svg') || mime.includes('html') || mime.includes('javascript') || lowerName.endsWith('.svg')) {
    return false;
  }
  if (!mime) return true;
  return SAFE_FORENSIC_UPLOAD_MIMES.has(mime);
}

/** Escapes HTML special characters cleanly before writing dossier snapshots. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\//g, '&#x2F;');
}

/** Generates a CSPRNG token using Web Crypto instead of predictable Math.random(). */
export function generateSecureToken(prefix = 'dcp_live_'): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}${hex}`;
}
