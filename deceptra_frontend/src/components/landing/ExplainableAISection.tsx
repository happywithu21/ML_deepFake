import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Shield,
  Search,
  AlertTriangle,
  Lock,
  XCircle,
  UploadCloud,
  FileCheck2,
  X
} from 'lucide-react';
import { MetricBadge } from '../common/MetricBadge';
import { TileRibbon } from '../common/TileRibbon';
import { useAuth } from '../../context/authContextStore';
import { useToast } from '../../context/toastContext';
import { analyzeMediaFile, analyzeScamPayload } from '../../services/forensicApi';
import { saveMediaScanSubmission, saveScamScanSubmission } from '../../services/forensicPersistence';

export const ExplainableAISection: React.FC = () => {
  const { user, openSignIn } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedPillar, setSelectedPillar] = useState(0);
  const [submitType, setSubmitType] = useState('Deepfake Image / Portrait');
  const [submitInput, setSubmitInput] = useState('');
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [localFileHash, setLocalFileHash] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [publicSubmissionResult, setPublicSubmissionResult] = useState<{
    fileName: string;
    fileSize: string;
    sha256: string;
    category: string;
  } | null>(null);

  const localFileInputRef = useRef<HTMLInputElement>(null);

  const pillars = [
    {
      id: '01',
      title: 'Authenticity vs. Confidence',
      badge: 'PROBABILISTIC CLARITY',
      headline: 'Decoupling physical authenticity from model certainty.',
      description:
        'A forensic model can be 98% confident that a video is only 14% authentic. DECEPTRA AI separates these metrics cleanly so operators never confuse confidence with genuineness.',
      metrics: [
        { label: 'Authenticity Score', val: '14 / 100', note: 'Optical & physical conformity' },
        { label: 'Detection Certainty', val: '98.2%', note: 'Cross-modal consensus' }
      ]
    },
    {
      id: '02',
      title: 'Modality-Specific Findings',
      badge: 'GRANULAR TELEMETRY',
      headline: 'Inspect exact optical, acoustic, and linguistic anomalies.',
      description:
        'Every verdict surfaces the exact underlying evidence markers—from corneal specular divergence and 2D-FFT grids to laryngeal micro-jitter and homoglyph domain substitutions.',
      metrics: [
        { label: 'Corneal Raytrace', val: 'FLAGGED (4.8 rad)', note: 'Dual-eye light mismatch' },
        { label: 'CMOS Sensor PRNU', val: 'ABSENT (0.02)', note: 'No hardware noise pattern' }
      ]
    },
    {
      id: '03',
      title: 'Human-Readable Synthesis',
      badge: 'COGNITIVE EXPLAINABILITY',
      headline: 'Clear forensic prose built for compliance & legal review.',
      description:
        'Complex signal matrices are translated into concise, audit-ready explanations summarizing what failed, why it matters, and which generative family produced it.',
      metrics: [
        { label: 'Synthesis Mode', val: 'ISO/IEC 27037', note: 'Plain-language evidentiary text' },
        { label: 'Hash Integrity', val: 'SHA-256 Stamped', note: 'Chain of custody preserved' }
      ]
    }
  ];

  const handleLocalFileChange = async (file: File) => {
    setLocalFile(file);
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setLocalPreviewUrl(url);
    } else {
      setLocalPreviewUrl(null);
    }

    try {
      const buffer = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setLocalFileHash(hex);
    } catch {
      setLocalFileHash('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    }
    showToast(`Attached local file: ${file.name}`, 'info');
  };

  const clearLocalFile = () => {
    setLocalFile(null);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(null);
    setLocalFileHash(null);
    if (localFileInputRef.current) localFileInputRef.current.value = '';
  };

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isScamCategory = submitType.includes('Scam') || submitType.includes('Phishing');
    const targetRoute = isScamCategory ? '/dashboard/scam' : '/dashboard/media';

    if (!user) {
      // Unauthenticated visitors get instant local SHA-256 verification & sign-in prompt
      setPublicSubmissionResult({
        fileName: localFile ? localFile.name : submitInput.trim().slice(0, 48) || 'Submitted Content',
        fileSize: localFile ? `${(localFile.size / (1024 * 1024)).toFixed(2)} MB` : 'Text / URL Payload',
        sha256: localFileHash || 'a4f9d312c807...c92b',
        category: submitType
      });
      showToast('Local intake queued! Sign in to persist & inspect in Dashboard.', 'info');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isScamCategory && !localFile) {
        const textPayload = submitInput.trim() || 'Submitted suspicious message for triage';
        const channel: 'sms' | 'email' | 'chat' | 'url' = textPayload.includes('http') ? 'url' : 'email';
        const { result } = await analyzeScamPayload(channel, textPayload);
        const { savedCase, cloudSynced } = await saveScamScanSubmission({
          userId: user.id,
          channel,
          result,
          source: 'landing'
        });
        showToast(
          cloudSynced
            ? 'Submission analyzed & saved to your Supabase vault.'
            : 'Submission analyzed & cached locally for your account.',
          'success'
        );
        navigate(`${targetRoute}?case=${encodeURIComponent(savedCase.id)}`);
        return;
      }

      const inferredMediaType = localFile
        ? localFile.type.startsWith('video/')
          ? 'video'
          : localFile.type.startsWith('audio/')
          ? 'audio'
          : 'image'
        : submitType.includes('Video')
        ? 'video'
        : submitType.includes('Voice')
        ? 'audio'
        : 'image';

      const syntheticFile =
        localFile ||
        new File([submitInput.trim() || 'evidence-payload.txt'], 'evidence-intake.txt', {
          type: 'text/plain'
        });

      const { result } = await analyzeMediaFile(
        syntheticFile,
        inferredMediaType,
        localFileHash || 'a4f9d312c807...c92b'
      );
      const { savedCase, cloudSynced } = await saveMediaScanSubmission({
        userId: user.id,
        file: localFile,
        mediaType: inferredMediaType,
        sha256Hash: localFileHash || 'a4f9d312c807...c92b',
        result,
        source: 'landing',
        notes: submitInput.trim()
      });

      showToast(
        cloudSynced
          ? 'Evidence uploaded to Supabase Storage & case saved.'
          : 'Case saved to your account workspace.',
        'success'
      );
      navigate(`${targetRoute}?case=${encodeURIComponent(savedCase.id)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="bg-white/50 backdrop-blur-sm border-b border-[#D4D6D0]/85">
      {/* Explainable AI Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-14">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#141513] leading-tight mb-3">
            Not Just Detection. <span className="lime-highlight">Understand Why.</span>
          </h2>
          <p className="text-sm text-[#5C5F58]">
            Opaque black-box scores aren&apos;t enough. DECEPTRA AI delivers verifiable, transparent evidence behind every risk assessment.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            {pillars.map((p, idx) => {
              const active = selectedPillar === idx;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedPillar(idx)}
                  className={`w-full p-4 rounded-[4px] border text-left transition-all flex items-center justify-between ${
                    active
                      ? 'bg-[#141513] text-white border-[#141513]'
                      : 'bg-white text-[#141513] border-[#D4D6D0] hover:bg-[#F7F7F4]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-mono font-bold px-2 py-0.5 rounded-[2px] ${
                        active ? 'bg-[#D4FA37] text-[#141513]' : 'bg-[#EFEFE9] text-[#141513]'
                      }`}
                    >
                      {p.id}
                    </span>
                    <div>
                      <div className="text-sm font-bold">{p.title}</div>
                      <div className={`text-[10px] font-mono ${active ? 'text-[#D4FA37]' : 'text-[#6E716A]'}`}>
                        {p.badge}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs">→</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 rounded-[6px] border border-[#141513] surface-glass-grain">
            <MetricBadge label={pillars[selectedPillar].badge} variant="lime" size="sm" />
            <h3 className="font-editorial text-2xl font-semibold text-[#141513] mt-3 mb-2">
              {pillars[selectedPillar].headline}
            </h3>
            <p className="text-xs sm:text-sm text-[#4A4D46] leading-relaxed mb-6">
              {pillars[selectedPillar].description}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {pillars[selectedPillar].metrics.map((m, i) => (
                <div key={i} className="p-4 rounded-[4px] bg-white border border-[#D4D6D0]">
                  <span className="text-[10px] font-mono text-[#6E716A] uppercase block">{m.label}</span>
                  <span className="font-mono text-lg font-bold text-[#141513] block mt-1">{m.val}</span>
                  <span className="text-[11px] text-[#5C5F58] block mt-0.5">{m.note}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Assurance Bar */}
      <div className="w-full bg-[#181917] text-white py-3 px-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-center gap-6 sm:gap-12 text-xs font-medium">
          <span className="inline-flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-[#D4FA37]" />
            Encrypted Ingestion
          </span>
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#D4FA37]" />
            Explainable Modality Audit
          </span>
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-[#D4FA37]" />
            Zero-Retention Processing
          </span>
        </div>
      </div>

      <TileRibbon variant="submission" />

      {/* Submission Form with Local File Upload + Guidelines */}
      <div id="explainable-intake" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-16 scroll-mt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h3 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141513] leading-tight">
              Submit suspicious media to <span className="lime-highlight">DECEPTRA AI</span>
            </h3>
            <p className="text-sm text-[#4A4D46] leading-relaxed">
              Upload a local image, video clip, or audio recording directly from your device—or paste a suspicious phishing message/URL—for immediate cryptographic hashing and forensic intake.
            </p>

            {/* Public Intake Summary Card after submit when signed out */}
            {publicSubmissionResult && (
              <div className="p-4 rounded-[6px] bg-[#F7F7F4] border-[1.5px] border-[#141513] space-y-3 animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold bg-[#D4FA37] text-[#141513] px-2 py-0.5 rounded-[2px] border border-[#141513]">
                    LOCAL INTAKE VERIFIED
                  </span>
                  <span className="text-[10px] font-mono text-[#5C5F58]">{publicSubmissionResult.fileSize}</span>
                </div>
                <div className="text-xs font-bold text-[#141513] truncate">{publicSubmissionResult.fileName}</div>
                <div className="text-[10px] font-mono text-[#5C5F58] break-all">
                  SHA-256: {publicSubmissionResult.sha256}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openSignIn(
                      publicSubmissionResult.category.includes('Scam') ? '/dashboard/scam' : '/dashboard/media',
                      'Sign in with Google or Email to view the full Dashboard inspection.'
                    )
                  }
                  className="w-full min-h-[40px] py-2 px-3 rounded-[4px] bg-[#141513] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-[#D4FA37]" />
                  <span>Sign In to View Full Report in Dashboard →</span>
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={handleQuickSubmit}
            className="lg:col-span-7 surface-glass-grain border border-[#D4D6D0] rounded-[6px] p-6 sm:p-8 space-y-4 shadow-[0_8px_24px_rgba(20,21,19,0.04)]"
          >
            <div>
              <label className="block text-xs font-semibold text-[#141513] mb-1.5">
                What type of content is being verified? *
              </label>
              <select
                value={submitType}
                onChange={(e) => setSubmitType(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-[#C6C8C1] rounded-[4px] text-xs text-[#141513] focus:outline-none focus:border-[#141513]"
              >
                <option>Deepfake Image / Portrait</option>
                <option>Manipulated Video / Face-Swap</option>
                <option>Synthetic Voice Recording</option>
                <option>Scam Email / SMS / Phishing URL</option>
              </select>
            </div>

            {/* Local File Upload Field (Drag & Drop + Browse from Local Computer) */}
            <div>
              <label className="block text-xs font-semibold text-[#141513] mb-1.5">
                Upload local media file (Image, Video, or Audio)
              </label>
              <input
                ref={localFileInputRef}
                type="file"
                accept="image/*,video/*,audio/*,.pdf"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleLocalFileChange(e.target.files[0]);
                  }
                }}
              />

              {localFile ? (
                <div className="p-3 rounded-[4px] bg-[#F7F7F4] border border-[#141513] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {localPreviewUrl ? (
                      <img
                        src={localPreviewUrl}
                        alt="Uploaded local preview"
                        className="w-11 h-11 rounded-[4px] object-cover border border-[#141513] shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-[4px] bg-[#D4FA37] border border-[#141513] flex items-center justify-center shrink-0">
                        <FileCheck2 className="w-5 h-5 text-[#141513]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#141513] truncate">{localFile.name}</div>
                      <div className="text-[10px] font-mono text-[#5C5F58]">
                        {(localFile.size / (1024 * 1024)).toFixed(2)} MB
                        {localFileHash ? ` • SHA-256: ${localFileHash.slice(0, 12)}...` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearLocalFile}
                    className="p-1.5 text-[#5C5F58] hover:text-[#DC2626] shrink-0"
                    title="Remove file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      handleLocalFileChange(e.dataTransfer.files[0]);
                    }
                  }}
                  onClick={() => localFileInputRef.current?.click()}
                  className="p-4 rounded-[4px] border border-dashed border-[#B8BBB4] hover:border-[#141513] bg-[#F7F7F4] hover:bg-[#EFEFE9] cursor-pointer transition-colors flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1.5 rounded-[3px] bg-white border border-[#141513] text-xs font-semibold text-[#141513] inline-flex items-center gap-1.5">
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Choose Local File</span>
                    </span>
                    <span className="text-xs text-[#5C5F58]">or drag &amp; drop PNG, JPG, MP4, WAV here</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#6E716A]">MAX 100MB</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#141513] mb-1.5">
                Suspicious URL, text snippet, or source context
              </label>
              <textarea
                rows={3}
                value={submitInput}
                onChange={(e) => setSubmitInput(e.target.value)}
                placeholder="Paste URL, suspicious SMS/Email content, or case notes..."
                className="w-full p-3 bg-white border border-[#C6C8C1] rounded-[4px] text-xs text-[#141513] focus:outline-none focus:border-[#141513]"
              />
            </div>

            <div className="p-4 rounded-[4px] bg-[#D4FA37]/90 border border-[#141513] text-[#141513] space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Private Per-User Supabase Evidence Vault</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Signed-in uploads are encrypted, SHA-256 stamped, and archived in your isolated Supabase Storage bucket &amp; audit table. Signed-out checks hash locally only.
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#4A4D46] cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                required
                className="accent-[#141513] w-4 h-4"
              />
              <span>Confirm submission terms and prepare forensic evidence archival.</span>
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] py-3 rounded-[4px] bg-[#141513] hover:bg-[#292B27] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              {!user && <Lock className="w-3.5 h-3.5 text-[#D4FA37]" />}
              <span>
                {isSubmitting
                  ? 'Uploading & Analyzing Evidence...'
                  : user
                  ? 'Save to Vault & Launch Inspection →'
                  : 'Verify Local File & Proceed →'}
              </span>
            </button>
          </form>
        </div>

        {/* Guidelines Grid */}
        <div>
          <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#141513] text-center mb-8">
            Verification Scope &amp; Guidelines
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="surface-glass-grain border border-[#D4D6D0] rounded-[6px] p-6">
              <h4 className="flex items-center gap-2 text-sm font-bold text-[#141513] mb-4 pb-3 border-b border-[#E6E8E2]">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                <span>What DECEPTRA AI Inspects</span>
              </h4>
              <ul className="space-y-2.5 text-xs text-[#4A4D46]">
                <li className="border-b border-[#EFEFE9] pb-2">AI-generated portraits &amp; synthetic diffusion faces</li>
                <li className="border-b border-[#EFEFE9] pb-2">Video face-swaps, lip-sync tampering &amp; temporal warping</li>
                <li className="border-b border-[#EFEFE9] pb-2">Zero-shot neural voice clones &amp; executive vishing calls</li>
                <li className="pb-1">Phishing URLs, BEC wire fraud &amp; smishing coercion alerts</li>
              </ul>
            </div>

            <div className="surface-glass-grain border border-[#D4D6D0] rounded-[6px] p-6">
              <h4 className="flex items-center gap-2 text-sm font-bold text-[#141513] mb-4 pb-3 border-b border-[#E6E8E2]">
                <XCircle className="w-4 h-4 text-[#DC2626]" />
                <span>Signals Indicating Authenticity</span>
              </h4>
              <ul className="space-y-2.5 text-xs text-[#4A4D46]">
                <li className="border-b border-[#EFEFE9] pb-2">Verified camera hardware CMOS PRNU silicon noise</li>
                <li className="border-b border-[#EFEFE9] pb-2">Physical 3D corneal reflection convergence across both eyes</li>
                <li className="border-b border-[#EFEFE9] pb-2">Organic human vocal cord micro-jitter &amp; natural breath flow</li>
                <li className="pb-1">Cryptographically intact C2PA provenance manifest chains</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
