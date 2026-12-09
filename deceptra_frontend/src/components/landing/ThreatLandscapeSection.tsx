import React, { useState, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Calendar,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { MetricBadge } from '../common/MetricBadge';
import { CaseThumbnailArtwork, PhotoVariant } from '../common/EditorialIllustrations';
import { AuthProtectedLink } from '../common/AuthProtectedLink';

interface ThreatCase {
  id: string;
  title: string;
  category: string;
  modality: 'image' | 'video' | 'audio' | 'scam';
  platform: string;
  date: string;
  summary: string;
  riskLevel: 'critical' | 'high' | 'moderate' | 'low';
  photoVariant: PhotoVariant;
  tapeLabel?: string;
  authenticityScore: number;
  confidenceScore: number;
  forensicFindings: string[];
  recommendedAction: string;
}

const ALL_THREAT_CASES: ThreatCase[] = [
  // PAGE 1 (6 cases)
  {
    id: 'DCP-101',
    title: 'Executive Diffusion Portrait & Fake Corporate ID',
    category: 'Deepfake Images',
    modality: 'image',
    platform: 'Identity & KYC',
    date: '26 November 2026',
    summary: 'AI-generated corporate headshot used to open fraudulent vendor accounts. Exposed via corneal raytrace divergence and missing CMOS PRNU noise.',
    riskLevel: 'critical',
    photoVariant: 'exec',
    tapeLabel: 'SYNTHETIC // DIFFUSION',
    authenticityScore: 12,
    confidenceScore: 97.4,
    forensicFindings: [
      'Specular eye reflections diverge by 4.8 radians between left and right iris.',
      '2D-FFT spectrum confirms deconvolution checkerboard grid at 0.42 kHz.',
      'Zero camera hardware PRNU silicon fingerprint present.'
    ],
    recommendedAction: 'Reject synthetic credential and enforce live interactive video verification.'
  },
  {
    id: 'DCP-102',
    title: 'Altered Press Briefing Video & Temporal Lip-Sync Swap',
    category: 'Manipulated Videos',
    modality: 'video',
    platform: 'Social Video',
    date: '24 November 2026',
    summary: 'Spokesperson briefing clip altered using neural facial reenactment to fabricate false policy claims. Flagged by optical flow warping and +140ms audio desync.',
    riskLevel: 'critical',
    photoVariant: 'briefing',
    tapeLabel: 'DEEPFAKE // FACE SWAP',
    authenticityScore: 19,
    confidenceScore: 95.8,
    forensicFindings: [
      'Inter-frame MSE jumps across frames 42–118 along jawline boundary.',
      'Viseme lip closures trail phoneme acoustic bursts by +140ms.',
      'Unnaturally low blink frequency (2.4 blinks/min).'
    ],
    recommendedAction: 'Quarantine clip and preserve original unedited broadcast master.'
  },
  {
    id: 'DCP-103',
    title: 'Cloned Executive Voice Memo Authorizing Urgent Wire',
    category: 'Synthetic Voices',
    modality: 'audio',
    platform: 'Telephony / Voice',
    date: '22 November 2026',
    summary: 'Zero-shot neural voice clone imitating leadership over studio microphone feed. Detected via flat laryngeal micro-jitter (< 0.002%) and absent lung airflow.',
    riskLevel: 'critical',
    photoVariant: 'voice',
    tapeLabel: 'VOICE CLONE // VOCODER',
    authenticityScore: 8,
    confidenceScore: 96.8,
    forensicFindings: [
      'Fundamental pitch stability locked below biological neuromuscular range.',
      'Sharp harmonic cutoff observed at 16.0 kHz vocoder boundary.',
      'Missing subconscious breath inhalations prior to long clauses.'
    ],
    recommendedAction: 'Freeze wire request immediately and verify via secondary callback line.'
  },
  {
    id: 'DCP-104',
    title: 'CEO Business Email Compromise & Secrecy Pretext',
    category: 'Social Engineering',
    modality: 'scam',
    platform: 'Enterprise Chat',
    date: '19 November 2026',
    summary: 'Fraudulent confidential acquisition request forbidding phone calls to bypass finance dual-control checks.',
    riskLevel: 'high',
    photoVariant: 'exec',
    authenticityScore: 6,
    confidenceScore: 98.1,
    forensicFindings: [
      'Explicit out-of-band communication blockade ("unable to take phone calls").',
      'Artificial time compression deadline ("before 2:00 PM EST").',
      'Reply-to header domain mismatch against corporate DKIM.'
    ],
    recommendedAction: 'Escalate to corporate SOC and verify verbally with executive.'
  },
  {
    id: 'DCP-105',
    title: 'Bank Smishing Alert & Homoglyph Credential Harvester',
    category: 'Phishing & Fraud',
    modality: 'scam',
    platform: 'SMS & Email',
    date: '16 November 2026',
    summary: 'SMS impersonation using manufactured debit panic ($2,840) and newly registered typosquatted domain to harvest 2FA tokens.',
    riskLevel: 'critical',
    photoVariant: 'identity',
    authenticityScore: 4,
    confidenceScore: 99.0,
    forensicFindings: [
      'Typosquatted root domain registered 3 days prior to campaign.',
      'Panic trigger engineered to bypass official mobile banking app.',
      'Zero institutional shortcode provenance.'
    ],
    recommendedAction: 'Do not open link; block domain and report sender to carrier (7726).'
  },
  {
    id: 'DCP-106',
    title: 'Multi-Channel Synthetic Persona KYC Spoofing Attack',
    category: 'Identity Impersonation',
    modality: 'image',
    platform: 'Identity & KYC',
    date: '12 November 2026',
    summary: 'Candidate avatar synthesized from blended diffusion portraits paired with spoofed geolocation metadata for remote onboarding fraud.',
    riskLevel: 'high',
    photoVariant: 'identity',
    tapeLabel: 'SPOOFED IDENTITY',
    authenticityScore: 22,
    confidenceScore: 93.5,
    forensicFindings: [
      'Latent diffusion smoothing over skin micro-pores and ear cartilage.',
      'Stripped EXIF camera metadata and mismatched lens dispersion.',
      'Absence of natural hemoglobin capillary rPPG pulse.'
    ],
    recommendedAction: 'Flag KYC packet and mandate in-person or hardware-key verification.'
  },

  // PAGE 2 (6 completely different cases)
  {
    id: 'DCP-201',
    title: 'Fabricated News Anchor Clip Promoting Crypto Giveaway',
    category: 'Manipulated Videos',
    modality: 'video',
    platform: 'Social Video',
    date: '10 November 2026',
    summary: 'High-reach social ad splicing a public figure anchor into a synthetic investment pitch with cloned cadence.',
    riskLevel: 'critical',
    photoVariant: 'briefing',
    tapeLabel: 'DEEPFAKE // SCAM AD',
    authenticityScore: 11,
    confidenceScore: 97.1,
    forensicFindings: [
      'Neck-collar boundary flickering during rapid head rotation.',
      'Double MPEG re-compression artifact residue.',
      'Vocal tract formant discontinuity across spliced phrases.'
    ],
    recommendedAction: 'Submit takedown notice to ad platform and archive hash evidence.'
  },
  {
    id: 'DCP-202',
    title: 'Verified Documentary Field Photograph (Authentic Control)',
    category: 'Deepfake Images',
    modality: 'image',
    platform: 'Identity & KYC',
    date: '08 November 2026',
    summary: 'Authentic unmanipulated DSLR portrait verified via intact sensor PRNU correlation and natural optical lens aberration.',
    riskLevel: 'low',
    photoVariant: 'hero',
    authenticityScore: 95,
    confidenceScore: 98.4,
    forensicFindings: [
      'Strong CMOS Sony-IMX silicon PRNU noise correlation (0.89).',
      'Consistent ambient corneal light reflection in both eyes.',
      'Continuous C2PA cryptographic capture signature.'
    ],
    recommendedAction: 'Mark as verified authentic source material.'
  },
  {
    id: 'DCP-203',
    title: 'Podcast Guest Voice Clone Extracting Credential Resets',
    category: 'Synthetic Voices',
    modality: 'audio',
    platform: 'Telephony / Voice',
    date: '05 November 2026',
    summary: 'Helpdesk social-engineering call built from publicly scraped podcast episodes to bypass voice-biometric MFA.',
    riskLevel: 'critical',
    photoVariant: 'voice',
    tapeLabel: 'SYNTHETIC // VISHING',
    authenticityScore: 9,
    confidenceScore: 95.9,
    forensicFindings: [
      'Zero ambient room-tone noise floor between spoken sentences.',
      'Chunked autoregressive phoneme transition phase hops.',
      'Abnormal pitch contour rigidity across stressed syllables.'
    ],
    recommendedAction: 'Disable voice-only authentication resets and enforce FIDO2 keys.'
  },
  {
    id: 'DCP-204',
    title: 'WhatsApp Family Emergency CashApp Impersonation',
    category: 'Social Engineering',
    modality: 'scam',
    platform: 'Enterprise Chat',
    date: '03 November 2026',
    summary: 'Temporary-number chat pretext ("phone dropped in water") demanding immediate irreversible P2P transfer.',
    riskLevel: 'high',
    photoVariant: 'identity',
    authenticityScore: 7,
    confidenceScore: 96.4,
    forensicFindings: [
      'Pretext justifying unverified phone number identity.',
      'Emotional crisis urgency paired with irreversible Zelle/CashApp funnel.',
      'Avoidance of live voice or video verification.'
    ],
    recommendedAction: 'Verify via original contact number or family passphrase.'
  },
  {
    id: 'DCP-205',
    title: 'PayPal Account Resolution Typosquatted Login Portal',
    category: 'Phishing & Fraud',
    modality: 'scam',
    platform: 'SMS & Email',
    date: '01 November 2026',
    summary: 'Homoglyph domain substituting numeral "1" for letter "l" (paypa1-billing-support.com) cloning account resolution pages.',
    riskLevel: 'critical',
    photoVariant: 'exec',
    authenticityScore: 2,
    confidenceScore: 99.3,
    forensicFindings: [
      'Homoglyph character swap (paypa1) evading casual mobile inspection.',
      'Newly issued DV SSL certificate (< 24 hours old).',
      'Cloned legacy CGI query signature.'
    ],
    recommendedAction: 'Block domain across DNS gateway and report to Safe Browsing.'
  },
  {
    id: 'DCP-206',
    title: 'Synthetic Board Member Video Call Avatar Injection',
    category: 'Identity Impersonation',
    modality: 'video',
    platform: 'Telephony / Voice',
    date: '29 October 2026',
    summary: 'Real-time virtual camera deepfake filter used during a remote treasury briefing.',
    riskLevel: 'critical',
    photoVariant: 'exec',
    tapeLabel: 'REALTIME // FILTER',
    authenticityScore: 15,
    confidenceScore: 94.7,
    forensicFindings: [
      'Occlusion artifacts when hand passes across chin boundary.',
      'Fixed lighting shading invariant to background window flicker.',
      'Temporal frame jitter at 30fps stream transitions.'
    ],
    recommendedAction: 'Terminate video call and require hardware-signed identity verification.'
  },

  // PAGE 3 (6 completely different cases)
  {
    id: 'DCP-301',
    title: 'GAN-Generated Whistleblower Evidence Photo',
    category: 'Deepfake Images',
    modality: 'image',
    platform: 'Social Video',
    date: '25 October 2026',
    summary: 'In-painted background anomaly and synthetic face composite circulated on messaging groups.',
    riskLevel: 'high',
    photoVariant: 'hero',
    tapeLabel: 'INPAINT // MANIPULATED',
    authenticityScore: 21,
    confidenceScore: 93.8,
    forensicFindings: [
      'Noise variance discrepancy between foreground subject and backdrop.',
      'Hairline frequency aliasing inconsistent with natural bokeh.'
    ],
    recommendedAction: 'Mark unverified and demand raw camera original.'
  },
  {
    id: 'DCP-302',
    title: 'Authentic Corporate Townhall Broadcast (Verified)',
    category: 'Manipulated Videos',
    modality: 'video',
    platform: 'Social Video',
    date: '22 October 2026',
    summary: 'Full-motion corporate briefing confirmed authentic across optical flow, blink kinematics, and lip-sync timing.',
    riskLevel: 'low',
    photoVariant: 'briefing',
    authenticityScore: 94,
    confidenceScore: 97.9,
    forensicFindings: [
      'Zero optical flow discontinuity across 1,400 inspected frames.',
      'AV-Sync latency strictly within +/- 8ms natural tolerance.'
    ],
    recommendedAction: 'Publish with C2PA verified provenance badge.'
  },
  {
    id: 'DCP-303',
    title: 'Synthetic Voicemail Threatening Account Suspension',
    category: 'Synthetic Voices',
    modality: 'audio',
    platform: 'Telephony / Voice',
    date: '19 October 2026',
    summary: 'Automated text-to-speech phishing call impersonating tax & regulatory compliance agents.',
    riskLevel: 'high',
    photoVariant: 'voice',
    tapeLabel: 'TTS // VISHING',
    authenticityScore: 14,
    confidenceScore: 95.1,
    forensicFindings: [
      'Identical prosody cadence across repeated automated calls.',
      'Artificial silence truncation between numerical digits.'
    ],
    recommendedAction: 'Block caller ID and flag robocall signature.'
  },
  {
    id: 'DCP-304',
    title: 'LinkedIn Recruiter Malware Archive Pretext',
    category: 'Social Engineering',
    modality: 'scam',
    platform: 'Enterprise Chat',
    date: '15 October 2026',
    summary: 'Fake engineering recruiter profile with AI portrait sending trojanized coding assessment repositories.',
    riskLevel: 'high',
    photoVariant: 'identity',
    authenticityScore: 16,
    confidenceScore: 94.0,
    forensicFindings: [
      'Profile headshot matches StyleGAN eye alignment symmetry.',
      'Urgent deadline pressure to execute unsigned local build scripts.'
    ],
    recommendedAction: 'Quarantine repository and alert developer security team.'
  },
  {
    id: 'DCP-305',
    title: 'Fake Cloud SSO Password Expiration Phish',
    category: 'Phishing & Fraud',
    modality: 'scam',
    platform: 'SMS & Email',
    date: '12 October 2026',
    summary: 'Spoofed IT helpdesk alert linking to cloned single-sign-on login page to steal session cookies.',
    riskLevel: 'critical',
    photoVariant: 'exec',
    authenticityScore: 5,
    confidenceScore: 98.7,
    forensicFindings: [
      'Subdomain padding masking non-corporate root domain.',
      'Reverse-proxy AiTM (Adversary-in-the-Middle) form pattern.'
    ],
    recommendedAction: 'Revoke active sessions and block proxy domain.'
  },
  {
    id: 'DCP-306',
    title: 'Altered Podcast Audio Clip Used in Defamation Suit',
    category: 'Synthetic Voices',
    modality: 'audio',
    platform: 'Social Video',
    date: '09 October 2026',
    summary: 'Spliced and voice-cloned audio segment inserting fabricated admissions into a real interview.',
    riskLevel: 'critical',
    photoVariant: 'voice',
    tapeLabel: 'AUDIO // SPLICED',
    authenticityScore: 11,
    confidenceScore: 96.2,
    forensicFindings: [
      'Abrupt room reverb shift at timestamp 00:18.4.',
      'Formant envelope mismatch between original host and inserted clause.'
    ],
    recommendedAction: 'Export ISO 27037 forensic dossier for legal review.'
  },

  // PAGE 4 (6 completely different cases)
  {
    id: 'DCP-401',
    title: 'Deepfake Passport Liveness Replay Attack',
    category: 'Identity Impersonation',
    modality: 'video',
    platform: 'Identity & KYC',
    date: '05 October 2026',
    summary: 'Animated still ID photo replayed via virtual webcam during automated bank onboarding.',
    riskLevel: 'critical',
    photoVariant: 'hero',
    tapeLabel: 'REPLAY // LIVENESS',
    authenticityScore: 10,
    confidenceScore: 97.6,
    forensicFindings: [
      'Planar 2D surface reflection warping detected across head tilt.',
      'Missing 3D parallax depth between nose tip and ear lobes.'
    ],
    recommendedAction: 'Reject onboarding session and escalate fraud pattern.'
  },
  {
    id: 'DCP-402',
    title: 'Authentic Press Studio Interview (Verified)',
    category: 'Synthetic Voices',
    modality: 'audio',
    platform: 'Telephony / Voice',
    date: '02 October 2026',
    summary: 'Studio broadcast voice track verified authentic via organic breath intakes and biological pitch shimmer.',
    riskLevel: 'low',
    photoVariant: 'voice',
    authenticityScore: 96,
    confidenceScore: 98.8,
    forensicFindings: [
      'Natural 0.72% laryngeal pitch jitter consistent with live speech.',
      'Full 22 kHz analog condenser microphone harmonic rolloff.'
    ],
    recommendedAction: 'No intervention required; verified human.'
  },
  {
    id: 'DCP-403',
    title: 'AI-Edited Invoice PDF & Vendor Remittance Change',
    category: 'Phishing & Fraud',
    modality: 'scam',
    platform: 'SMS & Email',
    date: '29 September 2026',
    summary: 'Supplier thread hijacking altering IBAN/routing details using lookalike domain character swaps.',
    riskLevel: 'critical',
    photoVariant: 'exec',
    authenticityScore: 3,
    confidenceScore: 99.1,
    forensicFindings: [
      'Lookalike vendor domain registered 48 hours prior.',
      'Sudden urgent switch to new offshore escrow account.'
    ],
    recommendedAction: 'Hold disbursement and confirm via registered vendor phone.'
  },
  {
    id: 'DCP-404',
    title: 'Synthetic Celebrity Endorsement Skincare Ad',
    category: 'Deepfake Images',
    modality: 'image',
    platform: 'Social Video',
    date: '25 September 2026',
    summary: 'Diffusion-composited brand advertisement placing an unauthorized likeness onto synthetic product scenes.',
    riskLevel: 'high',
    photoVariant: 'identity',
    tapeLabel: 'UNAUTHORIZED // AI',
    authenticityScore: 17,
    confidenceScore: 95.3,
    forensicFindings: [
      'Shadow direction mismatch between subject face and studio product.',
      'Residual generative boundary halo along shoulders.'
    ],
    recommendedAction: 'Flag IP/likeness violation and remove ad placement.'
  },
  {
    id: 'DCP-405',
    title: 'Manipulated Street Interview Misinformation Clip',
    category: 'Manipulated Videos',
    modality: 'video',
    platform: 'Social Video',
    date: '20 September 2026',
    summary: 'Lip-dubbed street interview replacing spoken answers with synthesized political commentary.',
    riskLevel: 'high',
    photoVariant: 'briefing',
    tapeLabel: 'LIP-DUB // ALTERED',
    authenticityScore: 20,
    confidenceScore: 94.4,
    forensicFindings: [
      'Mouth cavity blurring during open vowels.',
      'Lip border quantization mismatch against background compression.'
    ],
    recommendedAction: 'Attach misinformation context label and notify moderation.'
  },
  {
    id: 'DCP-406',
    title: 'Multi-Factor Push Fatigue & Voice Helpdesk Scam',
    category: 'Social Engineering',
    modality: 'scam',
    platform: 'Enterprise Chat',
    date: '16 September 2026',
    summary: 'Coordinated MFA prompt bombing followed by a spoofed IT call demanding approval code verification.',
    riskLevel: 'critical',
    photoVariant: 'voice',
    authenticityScore: 6,
    confidenceScore: 98.2,
    forensicFindings: [
      'High-pressure security pretext demanding 6-digit MFA code readout.',
      'Spoofed internal caller ID lacking verified SIP attestation.'
    ],
    recommendedAction: 'Deny MFA prompt immediately and reset compromised password.'
  }
];

const ITEMS_PER_PAGE = 6;

export const ThreatLandscapeSection: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPlatform, setSelectedPlatform] = useState('all');
  const [activePage, setActivePage] = useState(1);
  const [inspectedCase, setInspectedCase] = useState<ThreatCase | null>(null);
  const sectionRef = useRef<HTMLElement>(null);

  const popularTags = ['Deepfake', 'Synthetic Voice', 'Manipulated Video', 'Social Engineering', 'Phishing', 'Identity'];

  const filteredCases = useMemo(() => {
    return ALL_THREAT_CASES.filter((c) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      const matchCat = selectedCategory === 'all' || c.modality === selectedCategory;
      const matchPlat = selectedPlatform === 'all' || c.platform === selectedPlatform;
      return matchSearch && matchCat && matchPlat;
    });
  }, [searchQuery, selectedCategory, selectedPlatform]);

  const totalPages = Math.max(1, Math.ceil(filteredCases.length / ITEMS_PER_PAGE));
  const safePage = Math.min(activePage, totalPages);
  const paginatedCases = filteredCases.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const goToPage = (page: number) => {
    const clamped = Math.max(1, Math.min(totalPages, page));
    setActivePage(clamped);
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section ref={sectionRef} id="threat-landscape" className="py-20 sm:py-24 bg-white/55 backdrop-blur-sm border-b border-[#D4D6D0]/85 scroll-mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#141513] leading-tight mb-3">
            Digital Deception Is <span className="lime-highlight">Evolving.</span> Detection Must Too.
          </h2>
          <p className="text-sm text-[#5C5F58]">
            Explore {ALL_THREAT_CASES.length} documented multimodal deception cases &amp; threat vectors across {totalPages} repository pages.
          </p>
        </div>

        {/* Search & Filter Bar */}
        <div className="max-w-4xl mx-auto mb-12 space-y-4">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActivePage(1);
              }}
              placeholder="Search threat vector, case title, or forensic marker..."
              className="w-full px-4 py-3 pr-10 bg-white border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-sm text-[#141513] placeholder-[#82857D]"
            />
            <Search className="w-4 h-4 text-[#5C5F58] absolute right-3.5 top-1/2 -translate-y-1/2" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-[#5C5F58] mr-1">Popular threats:</span>
            {popularTags.map((tag) => (
              <button
                key={tag}
                onClick={() => {
                  setSearchQuery(searchQuery === tag ? '' : tag);
                  setActivePage(1);
                }}
                className={`px-2.5 py-1 rounded-[4px] border text-xs transition-colors ${
                  searchQuery.toLowerCase() === tag.toLowerCase()
                    ? 'bg-[#D4FA37] border-[#141513] text-[#141513] font-semibold'
                    : 'bg-white border-[#D4D6D0] text-[#4A4D46] hover:border-[#141513]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setActivePage(1);
              }}
              className="sm:col-span-4 px-3 py-2.5 bg-white border border-[#C6C8C1] rounded-[4px] text-xs text-[#141513] focus:outline-none focus:border-[#141513]"
            >
              <option value="all">Modality: All Threat Vectors</option>
              <option value="image">Deepfake Images</option>
              <option value="video">Manipulated Videos</option>
              <option value="audio">Synthetic Voices</option>
              <option value="scam">Phishing &amp; Social Engineering</option>
            </select>

            <select
              value={selectedPlatform}
              onChange={(e) => {
                setSelectedPlatform(e.target.value);
                setActivePage(1);
              }}
              className="sm:col-span-4 px-3 py-2.5 bg-white border border-[#C6C8C1] rounded-[4px] text-xs text-[#141513] focus:outline-none focus:border-[#141513]"
            >
              <option value="all">Surface: All Channels</option>
              <option value="Identity & KYC">Identity &amp; KYC</option>
              <option value="Social Video">Social Video</option>
              <option value="Telephony / Voice">Telephony / Voice</option>
              <option value="Enterprise Chat">Enterprise Chat</option>
              <option value="SMS & Email">SMS &amp; Email</option>
            </select>

            <div className="sm:col-span-2 px-3 py-2.5 bg-white border border-[#C6C8C1] rounded-[4px] text-xs text-[#5C5F58] flex items-center justify-between">
              <span>Page {safePage} / {totalPages}</span>
              <Calendar className="w-3.5 h-3.5" />
            </div>

            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedPlatform('all');
                setActivePage(1);
              }}
              className="sm:col-span-2 px-4 py-2.5 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-white text-xs font-semibold transition-colors"
            >
              {searchQuery || selectedCategory !== 'all' || selectedPlatform !== 'all' ? 'Reset' : 'All Cases'}
            </button>
          </div>
        </div>

        {/* 3-Column Editorial Threat Cards with Real Human Faces */}
        {paginatedCases.length === 0 ? (
          <div className="p-12 text-center border border-[#D4D6D0] rounded-[6px] bg-[#F7F7F4] text-sm text-[#5C5F58]">
            No repository cases match your current filter. Click <strong>Reset</strong> above to view all cases.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedCases.map((item) => (
              <article
                key={item.id}
                className="surface-glass-grain border border-[#D4D6D0]/90 hover:border-[#141513] rounded-[6px] overflow-hidden flex flex-col justify-between transition-all duration-200 group hover:shadow-[0_10px_28px_rgba(20,21,19,0.08)]"
              >
                <div className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <MetricBadge label={item.modality} variant="lime" size="sm" />
                    <MetricBadge label={item.platform} variant="lime" size="sm" />
                  </div>

                  <h3 className="text-[15px] font-bold text-[#141513] leading-snug group-hover:underline decoration-[#D4FA37] decoration-2 underline-offset-4">
                    {item.title}
                  </h3>

                  <div className="flex items-center gap-1.5 text-[11px] text-[#6E716A]">
                    <Calendar className="w-3 h-3" />
                    <span>{item.date}</span>
                    <span>•</span>
                    <span className="font-mono">{item.id}</span>
                  </div>

                  <p className="text-xs text-[#4A4D46] leading-relaxed">{item.summary}</p>

                  {/* Opens Inline Public Breakdown Modal (NO forced Dashboard redirect!) */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setInspectedCase(item)}
                      className="inline-flex items-center gap-2 text-xs font-semibold text-[#141513] group-hover:gap-2.5 transition-all cursor-pointer"
                    >
                      <span className="w-6 h-6 rounded-full border border-[#141513] flex items-center justify-center bg-[#D4FA37] group-hover:scale-105 transition-transform">
                        <ArrowRight className="w-3 h-3" />
                      </span>
                      <span>Inspect Vector</span>
                    </button>
                  </div>
                </div>

                {/* Real Human Photography Thumbnail */}
                <CaseThumbnailArtwork
                  type={item.modality}
                  riskLevel={item.riskLevel}
                  photoVariant={item.photoVariant}
                  tapeLabel={item.tapeLabel}
                />
              </article>
            ))}
          </div>
        )}

        {/* Dynamic Multi-Page Pagination Bar matching Image 3 */}
        <div className="mt-10 flex items-center justify-center gap-2 text-xs font-mono text-[#5C5F58]">
          <button
            onClick={() => goToPage(1)}
            disabled={safePage === 1}
            className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center hover:text-[#141513] disabled:opacity-35"
            aria-label="First page"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => goToPage(safePage - 1)}
            disabled={safePage === 1}
            className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center hover:text-[#141513] disabled:opacity-35"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              onClick={() => goToPage(page)}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                safePage === page
                  ? 'bg-[#D4FA37] text-[#141513] font-bold border border-[#141513]'
                  : 'hover:bg-[#EFEFE9] text-[#5C5F58]'
              }`}
            >
              {page}
            </button>
          ))}

          <button
            onClick={() => goToPage(safePage + 1)}
            disabled={safePage === totalPages}
            className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center hover:text-[#141513] disabled:opacity-35"
            aria-label="Next page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => goToPage(totalPages)}
            disabled={safePage === totalPages}
            className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center hover:text-[#141513] disabled:opacity-35"
            aria-label="Last page"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Public Forensic Case Breakdown Modal (Keeps user on Landing Page!) */}
      {inspectedCase &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs animate-fade-in font-sans">
            <div className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-t-xl sm:rounded-[6px] bg-white border-[1.5px] border-[#141513] shadow-2xl relative">
              <button
                onClick={() => setInspectedCase(null)}
                className="absolute top-3 right-3 z-20 bg-white/95 border border-[#141513] text-[#141513] p-2 rounded-[4px] min-h-[40px] min-w-[40px] flex items-center justify-center"
                aria-label="Close case breakdown"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Top Real Human Thumbnail */}
              <CaseThumbnailArtwork
                type={inspectedCase.modality}
                riskLevel={inspectedCase.riskLevel}
                photoVariant={inspectedCase.photoVariant}
                tapeLabel={inspectedCase.tapeLabel}
              />

              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <MetricBadge label={inspectedCase.category} variant="lime" size="sm" />
                  <MetricBadge label={inspectedCase.riskLevel} riskLevel={inspectedCase.riskLevel} size="sm" />
                  <span className="text-xs font-mono text-[#6E716A]">CASE ID: {inspectedCase.id}</span>
                </div>

                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#141513]">
                  {inspectedCase.title}
                </h3>

                <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed">{inspectedCase.summary}</p>

                {/* Scores Row */}
                <div className="grid grid-cols-2 gap-4 p-4 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] font-mono">
                  <div>
                    <span className="text-[10px] text-[#5C5F58] block">AUTHENTICITY SCORE</span>
                    <span
                      className={`text-2xl font-bold ${
                        inspectedCase.authenticityScore > 50 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }`}
                    >
                      {inspectedCase.authenticityScore} / 100
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#5C5F58] block">MODEL CONFIDENCE</span>
                    <span className="text-2xl font-bold text-[#141513]">{inspectedCase.confidenceScore}%</span>
                  </div>
                </div>

                {/* Forensic Findings */}
                <div className="space-y-2">
                  <span className="text-xs font-mono font-bold text-[#141513] uppercase block">
                    Verified Forensic Evidence Markers:
                  </span>
                  {inspectedCase.forensicFindings.map((f, i) => (
                    <div key={i} className="p-3 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] text-xs text-[#141513] flex items-start gap-2">
                      {inspectedCase.riskLevel === 'low' ? (
                        <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                      )}
                      <span>{f}</span>
                    </div>
                  ))}
                </div>

                {/* Recommended Action */}
                <div className="p-3.5 rounded-[4px] bg-[#D4FA37] border border-[#141513] text-xs text-[#141513] flex items-start gap-2 font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Recommended Mitigation:</strong> {inspectedCase.recommendedAction}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row justify-end gap-2 pt-3 border-t border-[#E6E8E2]">
                  <button
                    onClick={() => setInspectedCase(null)}
                    className="min-h-[42px] px-4 py-2 rounded-[4px] border border-[#141513] text-xs font-semibold text-[#141513] hover:bg-[#F3F4F0]"
                  >
                    Close Breakdown
                  </button>
                  <AuthProtectedLink
                    to={inspectedCase.modality === 'scam' ? '/dashboard/scam' : '/dashboard/media'}
                    onClick={() => setInspectedCase(null)}
                    className="min-h-[42px] px-4 py-2 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Analyze Similar in Studio →</span>
                  </AuthProtectedLink>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
};
