import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EMOTE_CYCLE,
  parseStructuredTags,
  stripIncompleteOrFullTags
} from '../src/utils/guideTags.ts';
import {
  formatUtcTimestamp,
  mapPersistedToHistoryItem,
  mapPersistedToReport,
  mapRowToCase,
  type ForensicCaseRow
} from '../src/utils/forensicMappers.ts';
import {
  buildMonotonicSplinePath,
  computeAdaptiveAxis
} from '../src/utils/chartMath.ts';
import {
  escapeHtml,
  generateSecureToken,
  isAllowedForensicMime,
  isSafeSectionSelector,
  sanitizeInternalPath
} from '../src/utils/security.ts';
import { buildMediaDossierHtml } from '../src/utils/pdfReport.ts';

test('stripIncompleteOrFullTags removes complete and trailing partial [[NAV/EMOTE]] tags', () => {
  assert.equal(
    stripIncompleteOrFullTags('Open the scanner [[NAV:/dashboard/media|Open Media Scanner]] [[EMOTE:excited]]'),
    'Open the scanner'
  );
  assert.equal(
    stripIncompleteOrFullTags('Checking your question [[NAV:/dash'),
    'Checking your question'
  );
});

test('parseStructuredTags extracts action, valid emote, and clean prose', () => {
  const parsed = parseStructuredTags(
    'You can analyze suspicious audio or video in one click.\n[[NAV:/dashboard/media|Go to Media Scanner]] [[EMOTE:wink]]'
  );
  assert.equal(parsed.cleanText, 'You can analyze suspicious audio or video in one click.');
  assert.deepEqual(parsed.action, {
    target: '/dashboard/media',
    label: 'Go to Media Scanner'
  });
  assert.equal(parsed.emote, 'wink');
});

test('parseStructuredTags ignores invalid emotes outside EMOTE_CYCLE', () => {
  const parsed = parseStructuredTags('Hello world [[EMOTE:dancing_banana]]');
  assert.equal(parsed.cleanText, 'Hello world');
  assert.equal(parsed.emote, undefined);
  assert.ok(EMOTE_CYCLE.includes('happy'));
});

test('formatUtcTimestamp normalizes ISO timestamps to YYYY-MM-DD HH:MM:SS UTC', () => {
  assert.equal(formatUtcTimestamp('2026-11-28T09:14:35.123Z'), '2026-11-28 09:14:35 UTC');
});

test('mapRowToCase -> mapPersistedToHistoryItem & mapPersistedToReport preserve case fields', () => {
  const row: ForensicCaseRow = {
    id: 'case-uuid-1',
    user_id: 'user-uuid-1',
    case_code: 'DCP-9910',
    source: 'dashboard_media',
    modality: 'image',
    title: 'Suspect Portrait Inspection',
    verdict: 'MANIPULATED',
    authenticity_score: 18,
    confidence_score: 96,
    risk_level: 'high',
    file_name: 'portrait.jpg',
    file_size: '1.2 MB',
    mime_type: 'image/jpeg',
    sha256_hash: 'abc123def456',
    storage_path: 'user-uuid-1/portrait.jpg',
    input_text: null,
    analysis_payload: {
      explainableSummary: 'Synthetic diffusion noise detected in corneal highlights.'
    },
    created_at: '2026-11-28T10:00:00.000Z'
  };

  const domain = mapRowToCase(row);
  assert.equal(domain.isCloudSynced, true);
  assert.equal(domain.caseCode, 'DCP-9910');

  const history = mapPersistedToHistoryItem(domain);
  assert.equal(history.id, 'DCP-9910');
  assert.equal(history.type, 'image');
  assert.equal(history.timestamp, '2026-11-28 10:00:00 UTC');
  assert.equal(history.fileOrInput, 'portrait.jpg');

  const report = mapPersistedToReport(domain, 'Analyst One');
  assert.equal(report.referenceCode, 'DCP-9910');
  assert.equal(report.analyst, 'Analyst One (Cloud Vault)');
  assert.equal(report.hashSHA256, 'abc123def456');
  assert.equal(report.summary, 'Synthetic diffusion noise detected in corneal highlights.');
});

test('computeAdaptiveAxis adapts cleanly to empty/low and high telemetry ranges', () => {
  assert.deepEqual(computeAdaptiveAxis(0), { maxY: 4, ticks: [0, 1, 2, 3, 4] });
  assert.deepEqual(computeAdaptiveAxis(6), { maxY: 8, ticks: [0, 2, 4, 6, 8] });
  assert.deepEqual(computeAdaptiveAxis(148), { maxY: 160, ticks: [0, 40, 80, 120, 160] });
});

test('buildMonotonicSplinePath stays monotonic across flat-to-peak baselines', () => {
  const path = buildMonotonicSplinePath([
    { x: 0, y: 100 },
    { x: 50, y: 100 },
    { x: 100, y: 20 },
    { x: 150, y: 100 }
  ]);
  assert.ok(path.startsWith('M 0.0 100.0 C '));
  const ys = [...path.matchAll(/([-\d.]+),?\s/g)].map((m) => Number(m[1]));
  assert.ok(ys.every((val) => !Number.isNaN(val)));
  // Ensure control points around y=100 do not dip past baseline (100.0)
  assert.ok(!path.includes('100.') || !/10[1-9]\./.test(path));
});

test('security helpers block open redirects, unsafe selectors, SVG MIME, and HTML injection', () => {
  assert.equal(sanitizeInternalPath('/dashboard/media?q=abc'), '/dashboard/media?q=abc');
  assert.equal(sanitizeInternalPath('//evil.com'), '/dashboard');
  assert.equal(sanitizeInternalPath('https://evil.com'), '/dashboard');
  assert.equal(sanitizeInternalPath('/dashboard/../admin'), '/dashboard');

  assert.equal(isSafeSectionSelector('#capabilities'), true);
  assert.equal(isSafeSectionSelector('#bad[selector'), false);
  assert.equal(isSafeSectionSelector('body'), false);

  assert.equal(isAllowedForensicMime('image/jpeg', 'photo.jpg'), true);
  assert.equal(isAllowedForensicMime('image/svg+xml', 'xss.svg'), false);
  assert.equal(isAllowedForensicMime('application/pdf', 'doc.svg'), false);

  assert.equal(escapeHtml('<script>"alert(\'1\')/'), '&lt;script&gt;&quot;alert(&#39;1&#39;)&#x2F;');
  assert.ok(generateSecureToken('dcp_').startsWith('dcp_'));
});

test('buildMediaDossierHtml emits concise report body without webpage chrome or XSS scripts', () => {
  const html = buildMediaDossierHtml({
    result: {
      id: 'DEC-5104-IMG',
      filename: 'field_shot_<script>xss</script>.png',
      fileSize: '6.8 MB',
      timestamp: '2026-11-12 09:14:02 UTC',
      mediaType: 'image',
      verdict: 'AUTHENTIC_VERIFIED',
      authenticityScore: 94,
      detectionConfidence: 98.1,
      riskLevel: 'low',
      primaryHypothesis: 'Authentic optical capture.',
      explainableSummary: 'PRNU sensor noise verified.',
      modalityFindings: [
        {
          id: 'mf-1',
          category: 'Sensor PRNU',
          status: 'clean',
          finding: 'Consistent noise pattern',
          metric: 'Match 99.1%',
          score: 94,
          detail: 'Hardware signature verified.'
        }
      ],
      artifacts: [{ label: 'Sensor Hash', value: 'CMOS-SONY-IMX', anomaly: false, type: 'metadata' }],
      recommendedActions: ['Archive C2PA chain.']
    },
    sha256Hash: '9f86d081884c7d65',
    imagePreviewUrl: 'javascript:alert(1)'
  });

  assert.ok(html.includes('94%'));
  assert.ok(html.includes('9f86d081884c7d65'));
  assert.ok(html.includes('Sensor PRNU'));
  assert.ok(!html.includes('<script>xss</script>'));
  assert.ok(!html.includes('javascript:alert(1)'));
  assert.ok(!html.includes('Ask OrangeBot'));
  assert.ok(!html.includes('Drag & drop'));
});
