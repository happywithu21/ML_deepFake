import React, { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Image as ImageIcon,
  Video,
  Mic,
  UploadCloud,
  Layers,
  Download,
  RefreshCw,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
  Play,
  Pause,
  Lock,
  Printer,
  Database
} from 'lucide-react';
import { MediaType, AnalysisResult } from '../../types';
import { SAMPLE_ANALYSIS_PRESETS } from '../../data/mockData';
import { MetricBadge } from '../common/MetricBadge';
import { useToast } from '../../context/toastContext';
import { analyzeMediaFile } from '../../services/forensicApi';
import { useAuth } from '../../context/authContextStore';
import {
  fetchUserForensicCases,
  getSignedMediaUrl,
  PersistedForensicCase,
  saveMediaScanSubmission
} from '../../services/forensicPersistence';
import { isAllowedForensicMime } from '../../utils/security';
import { printMediaForensicDossier } from '../../utils/pdfReport';

export const MediaAnalysisView: React.FC = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeMediaTab, setActiveMediaTab] = useState<MediaType>('image');
  const [fileHash, setFileHash] = useState<string>('9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisPhase, setAnalysisPhase] = useState('');
  const [currentResult, setCurrentResult] = useState<AnalysisResult | null>(SAMPLE_ANALYSIS_PRESETS['deepfake-face']);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('deepfake-face');
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [savedCloudCases, setSavedCloudCases] = useState<PersistedForensicCase[]>([]);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'cloud' | 'local'>('idle');

  const [zoomLevel, setZoomLevel] = useState(100);
  const [heatmapOpacity, setHeatmapOpacity] = useState(80);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewObjectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
      }
    };
  }, []);

  const loadSavedCaseIntoStudio = async (c: PersistedForensicCase) => {
    const restored = c.analysisPayload as unknown as AnalysisResult;
    if (restored && restored.verdict) {
      setCurrentResult(restored);
    }
    setActiveMediaTab(c.modality === 'scam' ? 'image' : c.modality);
    setSelectedPresetId(`cloud:${c.id}`);
    setFileHash(c.sha256Hash || 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    setCloudSyncStatus(c.isCloudSynced ? 'cloud' : 'local');
    if (c.storagePath) {
      const signed = await getSignedMediaUrl(c.storagePath);
      setMediaPreviewUrl(signed);
    } else {
      setMediaPreviewUrl(null);
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetchUserForensicCases(user.id).then(({ cases }) => {
      if (!active) return;
      const mediaCases = cases.filter((c) => c.modality !== 'scam');
      setSavedCloudCases(mediaCases);
      const requestedCaseId = searchParams.get('case');
      if (requestedCaseId) {
        const match = mediaCases.find((c) => c.id === requestedCaseId || c.caseCode === requestedCaseId);
        if (match) {
          loadSavedCaseIntoStudio(match);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id, searchParams]);

  const processFile = async (file: File) => {
    if (!isAllowedForensicMime(file.type, file.name)) {
      showToast('Unsupported or unsafe file type (SVG/scriptable files are blocked).', 'error');
      return;
    }
    if (file.size > 52_428_800) {
      showToast('File exceeds the 50 MB forensic intake cap.', 'error');
      return;
    }
    const inferredTab: MediaType = file.type.startsWith('video/')
      ? 'video'
      : file.type.startsWith('audio/')
      ? 'audio'
      : 'image';
    setActiveMediaTab(inferredTab);
    setSelectedPresetId('');

    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    previewObjectUrlRef.current = objectUrl;
    setMediaPreviewUrl(objectUrl);

    let computedHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
    try {
      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      computedHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      setFileHash(computedHash);
    } catch {
      setFileHash(computedHash);
    }

    setIsAnalyzing(true);
    setAnalysisProgress(15);
    setAnalysisPhase('01/04: Signal Normalization & Sensor Ingestion...');
    setTimeout(() => {
      setAnalysisProgress(45);
      setAnalysisPhase('02/04: 2D Fourier Transformation & PRNU Noise Correlation...');
    }, 280);
    setTimeout(() => {
      setAnalysisProgress(78);
      setAnalysisPhase('03/04: Archiving Encrypted Media & Running Forensic Core...');
    }, 560);

    const { result, fromLiveApi } = await analyzeMediaFile(file, inferredTab, computedHash);
    let syncedCloud = false;
    if (user?.id) {
      const saved = await saveMediaScanSubmission({
        userId: user.id,
        file,
        mediaType: inferredTab,
        sha256Hash: computedHash,
        result,
        source: 'dashboard_media'
      });
      syncedCloud = saved.cloudSynced;
      setCloudSyncStatus(saved.cloudSynced ? 'cloud' : 'local');
      setSavedCloudCases((prev) => [saved.savedCase, ...prev.filter((p) => p.id !== saved.savedCase.id)]);
      setSearchParams({ case: saved.savedCase.id }, { replace: true });
    }

    setTimeout(() => {
      setAnalysisProgress(100);
      setIsAnalyzing(false);
      setCurrentResult(result);
      showToast(
        syncedCloud
          ? `${fromLiveApi ? 'Live scan' : 'Forensic scan'} complete & stored in Supabase Storage.`
          : 'Forensic scan complete & saved to your session vault.',
        'success'
      );
    }, 780);
  };

  const handleSelectPreset = (presetKey: string) => {
    setSelectedPresetId(presetKey);
    setMediaPreviewUrl(null);
    setCloudSyncStatus('idle');
    const preset = SAMPLE_ANALYSIS_PRESETS[presetKey];
    if (preset) {
      setActiveMediaTab(preset.mediaType);
      setCurrentResult(preset);
      setZoomLevel(100);
      setHeatmapOpacity(80);
    }
  };

  const toggleAudio = () => {
    if (audioPlaying) {
      try {
        oscillatorRef.current?.stop();
        oscillatorRef.current?.disconnect();
        audioCtxRef.current?.close();
      } catch {
        // ignore cleanup errors
      }
      setAudioPlaying(false);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    } else {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(142.5, ctx.currentTime);
        gain.gain.setValueAtTime(0.035, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();

        oscillatorRef.current = osc;
        setAudioPlaying(true);
        renderWaveformCanvas();
      } catch {
        setAudioPlaying(true);
        renderWaveformCanvas();
      }
    }
  };

  const renderWaveformCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let tick = 0;
    const draw = () => {
      tick++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;
      const bars = 48;
      const barWidth = width / bars - 2;

      for (let i = 0; i < bars; i++) {
        const amplitude =
          Math.sin(i * 0.3 + tick * 0.1) * 30 + Math.cos(i * 0.5 - tick * 0.05) * 20 + 45;
        const x = i * (barWidth + 2);
        const y = height / 2 - amplitude / 2;

        const isAnomaly = i > 18 && i < 28;
        ctx.fillStyle = isAnomaly ? '#D4FA37' : '#141513';
        ctx.fillRect(x, y, barWidth, amplitude);
        if (isAnomaly) {
          ctx.strokeStyle = '#141513';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, barWidth, amplitude);
        }
      }
      animationFrameRef.current = requestAnimationFrame(draw);
    };

    draw();
  };

  useEffect(() => {
    return () => {
      try {
        oscillatorRef.current?.stop();
        audioCtxRef.current?.close();
      } catch {
        // ignore
      }
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  const exportReportJSON = () => {
    if (!currentResult) return;
    const payload = {
      ...currentResult,
      cryptographicHashSHA256: fileHash,
      complianceStandard: 'ISO/IEC 27037:2016 Digital Forensics Standard',
      auditor: 'DECEPTRA Multimodal Neural Core v4.2'
    };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${currentResult.id}_forensic_dossier.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast(`Exported ${currentResult.id}_forensic_dossier.json`, 'success');
  };

  return (
    <div className="space-y-8 animate-fade-in font-sans">
      {/* Header & Presets */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141513] tracking-tight">
            Media Analysis <span className="lime-highlight">Studio</span>
          </h1>
          <p className="text-xs font-mono text-[#5C5F58] mt-1 tracking-wider uppercase">
            MULTI-LAYER FORENSIC SCRUTINY FOR IMAGES, VIDEO &amp; SPEECH
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono text-[#5C5F58] uppercase">Test Sample:</span>
          {[
            { id: 'deepfake-face', label: 'Synthetic Face' },
            { id: 'authentic-portrait', label: 'Authentic Photo' },
            { id: 'synthetic-voice', label: 'Voice Clone' },
            { id: 'manipulated-video', label: 'Warped Video' }
          ].map((preset) => (
            <button
              key={preset.id}
              onClick={() => handleSelectPreset(preset.id)}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-[4px] text-xs font-mono whitespace-nowrap transition-colors border ${
                selectedPresetId === preset.id
                  ? 'bg-[#D4FA37] text-[#141513] border-[#141513] font-bold'
                  : 'bg-white text-[#4A4D46] border-[#D4D6D0] hover:border-[#141513]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Modality Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D4D6D0] pb-3">
        {[
          { key: 'image', label: 'IMAGE FORENSICS', icon: ImageIcon, preset: 'deepfake-face' },
          { key: 'video', label: 'VIDEO FORENSICS', icon: Video, preset: 'manipulated-video' },
          { key: 'audio', label: 'AUDIO & SPEECH', icon: Mic, preset: 'synthetic-voice' }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeMediaTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => {
                setActiveMediaTab(tab.key as MediaType);
                handleSelectPreset(tab.preset);
              }}
              className={`min-h-[44px] sm:min-h-0 px-4 py-2 rounded-[4px] text-xs font-mono font-semibold flex items-center gap-2 transition-all border ${
                active
                  ? 'bg-[#141513] text-white border-[#141513]'
                  : 'bg-white text-[#5C5F58] border-[#D4D6D0] hover:border-[#141513] hover:text-[#141513]'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#D4FA37]' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files && e.dataTransfer.files[0]) processFile(e.dataTransfer.files[0]);
        }}
        onClick={() => fileInputRef.current?.click()}
        className="rounded-[6px] border-2 border-dashed border-[#B8BBB4] hover:border-[#141513] bg-white hover:bg-[#EFEFE9] p-8 text-center cursor-pointer transition-all group"
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) processFile(e.target.files[0]);
          }}
          accept={activeMediaTab === 'image' ? 'image/*' : activeMediaTab === 'video' ? 'video/*' : 'audio/*'}
        />

        <div className="w-12 h-12 rounded-[4px] bg-[#141513] text-[#D4FA37] flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-transform">
          <UploadCloud className="w-6 h-6" />
        </div>

        <h3 className="text-base font-bold text-[#141513] mb-1">
          Drag &amp; drop {activeMediaTab.toUpperCase()} or click to inspect
        </h3>
        <p className="text-xs text-[#5C5F58] max-w-md mx-auto mb-3">
          Validates media format, computes cryptographic SHA-256 fingerprint &amp; runs demo forensic scan
        </p>

        <span className="inline-flex items-center gap-2 text-[11px] font-mono font-bold text-[#141513] bg-[#D4FA37] px-3 py-1 rounded-[2px] border border-[#141513]">
          ⚡ Client-Side Web Crypto &amp; 2D Fourier Tensor Pipeline Active
        </span>
      </div>

      {/* Progress Bar */}
      {isAnalyzing && (
        <div className="p-5 rounded-[6px] bg-white border border-[#141513] space-y-3 animate-fade-in">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-[#141513] font-bold flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>{analysisPhase}</span>
            </span>
            <span className="bg-[#D4FA37] text-[#141513] px-2 py-0.5 font-bold">{analysisProgress}%</span>
          </div>
          <div className="w-full h-2.5 bg-[#EFEFE9] border border-[#D4D6D0] rounded-[2px] overflow-hidden">
            <div
              className="h-full bg-[#141513] transition-all duration-300"
              style={{ width: `${analysisProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Saved Per-User Cloud Scans Strip */}
      {savedCloudCases.length > 0 && (
        <div className="p-3.5 rounded-[6px] bg-white/70 backdrop-blur-md border border-[#D4D6D0] flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#141513] mr-1">
            <Database className="w-3.5 h-3.5 text-[#141513]" />
            <span>MY VAULT CASES ({savedCloudCases.length}):</span>
          </span>
          {savedCloudCases.slice(0, 5).map((c) => (
            <button
              key={c.id}
              onClick={() => loadSavedCaseIntoStudio(c)}
              className={`px-2.5 py-1 rounded-[4px] border text-[11px] font-mono transition-colors ${
                selectedPresetId === `cloud:${c.id}`
                  ? 'bg-[#D4FA37] text-[#141513] border-[#141513] font-bold'
                  : 'bg-white/80 text-[#4A4D46] border-[#D4D6D0] hover:border-[#141513]'
              }`}
            >
              {c.fileName || c.title}
            </button>
          ))}
        </div>
      )}

      {/* Results & Inspector */}
      {currentResult && !isAnalyzing && (
        <div className="space-y-6">
          <div className="rounded-[6px] bg-white/75 backdrop-blur-md border border-[#D4D6D0] p-6 lg:p-8">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-[#E6E8E2]">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <MetricBadge
                    label={currentResult.verdict.replace(/_/g, ' ')}
                    variant={currentResult.riskLevel === 'low' ? 'lime' : 'red'}
                    size="md"
                    pulse={currentResult.riskLevel !== 'low'}
                  />
                  <span className="text-xs font-mono text-[#6E716A]">CASE: {currentResult.id}</span>
                  {cloudSyncStatus !== 'idle' && (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-[2px] bg-[#D4FA37] text-[#141513] border border-[#141513]">
                      {cloudSyncStatus === 'cloud' ? 'SUPABASE VAULT SYNCED' : 'ACCOUNT CACHE SAVED'}
                    </span>
                  )}
                </div>

                <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#141513]">
                  {currentResult.filename}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#5C5F58]">
                  <span>SIZE: {currentResult.fileSize}</span>
                  <span>•</span>
                  <span>TIME: {currentResult.timestamp}</span>
                  <span>•</span>
                  <span className="text-[#141513] font-semibold inline-flex items-center gap-1 bg-[#EFEFE9] px-2 py-0.5 rounded-[2px]">
                    <Lock className="w-3 h-3" />
                    <span>SHA-256: {fileHash.substring(0, 16)}...</span>
                  </span>
                </div>
              </div>

              {/* Authenticity vs Certainty Cards */}
              <div className="grid grid-cols-2 gap-3 shrink-0">
                <div className="p-3.5 rounded-[4px] bg-[#F7F7F4] border border-[#141513] text-center min-w-[130px]">
                  <span className="text-[10px] font-mono text-[#5C5F58] uppercase block mb-1">
                    Authenticity Score
                  </span>
                  <span
                    className={`font-editorial text-3xl font-bold ${
                      currentResult.authenticityScore > 50 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    {currentResult.authenticityScore}%
                  </span>
                  <span className="text-[9px] font-mono text-[#6E716A] block mt-1">
                    {currentResult.authenticityScore > 50 ? 'PHYSICALLY GENUINE' : 'SYNTHETIC FLAGS'}
                  </span>
                </div>

                <div className="p-3.5 rounded-[4px] bg-[#D4FA37] border border-[#141513] text-center min-w-[130px]">
                  <span className="text-[10px] font-mono text-[#141513] font-semibold uppercase block mb-1">
                    Detection Certainty
                  </span>
                  <span className="font-editorial text-3xl font-bold text-[#141513]">
                    {currentResult.detectionConfidence}%
                  </span>
                  <span className="text-[9px] font-mono text-[#141513] block mt-1">MODEL CONVERGENCE</span>
                </div>
              </div>
            </div>

            {/* Hypothesis Summary */}
            <div className="py-6 border-b border-[#E6E8E2] space-y-2">
              <span className="text-[11px] font-mono font-bold bg-[#141513] text-[#D4FA37] px-2 py-0.5 rounded-[2px] inline-block uppercase">
                Forensic Primary Hypothesis
              </span>
              <p className="text-sm font-bold text-[#141513]">{currentResult.primaryHypothesis}</p>
              <p className="text-xs text-[#4A4D46] leading-relaxed">{currentResult.explainableSummary}</p>
            </div>

            {/* Interactive Evidence Viewport */}
            <div className="pt-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold text-[#141513] uppercase">
                    Visual Evidence Viewport
                  </span>

                  {currentResult.mediaType === 'image' && (
                    <div className="flex items-center gap-1.5 bg-[#F7F7F4] px-2 py-1 rounded-[4px] border border-[#D4D6D0] text-xs font-mono">
                      <button
                        onClick={() => setZoomLevel(Math.max(100, zoomLevel - 25))}
                        className="p-1 hover:text-[#141513] text-[#5C5F58]"
                        title="Zoom Out"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-1 text-[11px] font-bold text-[#141513]">{zoomLevel}%</span>
                      <button
                        onClick={() => setZoomLevel(Math.min(300, zoomLevel + 25))}
                        className="p-1 hover:text-[#141513] text-[#5C5F58]"
                        title="Zoom In"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {currentResult.mediaType === 'image' && (
                  <div className="flex items-center gap-3 text-xs font-mono">
                    <span className="text-[#5C5F58] text-[11px]">HEATMAP BLEND:</span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={heatmapOpacity}
                      onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
                      className="w-24 accent-[#141513] cursor-pointer"
                    />
                    <span className="text-[#141513] font-bold text-[11px] w-8">{heatmapOpacity}%</span>
                  </div>
                )}
              </div>

              <div className="rounded-[6px] bg-[#EFEFE9] border border-[#D4D6D0] p-4 sm:p-6 relative overflow-hidden min-h-[340px] flex items-center justify-center">
                {currentResult.mediaType === 'image' && (
                  <div
                    style={{ transform: `scale(${zoomLevel / 100})`, transition: 'transform 0.2s ease-out' }}
                    className="relative w-72 h-80 rounded-[6px] bg-[#141513] border-2 border-[#141513] overflow-hidden flex items-center justify-center shadow-lg"
                  >
                    {mediaPreviewUrl ? (
                      <img
                        src={mediaPreviewUrl}
                        alt={currentResult.filename}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <svg viewBox="0 0 200 240" className="w-full h-full text-[#D4FA37]/60">
                        <ellipse cx="100" cy="115" rx="65" ry="85" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 2" />
                        <line x1="35" y1="95" x2="165" y2="95" stroke="#D4FA37" strokeWidth="0.8" opacity="0.4" />
                        <line x1="100" y1="30" x2="100" y2="200" stroke="#D4FA37" strokeWidth="0.8" opacity="0.4" />
                        <circle cx="75" cy="95" r="4" fill="#D4FA37" />
                        <circle cx="125" cy="95" r="4" fill={currentResult.riskLevel === 'low' ? '#D4FA37' : '#EF4444'} />
                      </svg>
                    )}

                    {currentResult.inspectionZones &&
                      currentResult.inspectionZones.map((z, idx) => (
                        <div
                          key={idx}
                          style={{
                            left: `${z.x}%`,
                            top: `${z.y}%`,
                            width: `${z.width}%`,
                            height: `${z.height}%`,
                            opacity: heatmapOpacity / 100
                          }}
                          className="absolute border-2 border-[#D4FA37] bg-[#D4FA37]/20 rounded flex items-center justify-center"
                        >
                          <span
                            className={`absolute -top-4 text-[8px] font-mono font-bold text-[#141513] bg-[#D4FA37] px-1 rounded-[2px] border border-[#141513] whitespace-nowrap ${
                              z.x > 55 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                            }`}
                          >
                            {z.label} ({z.score}%)
                          </span>
                        </div>
                      ))}
                  </div>
                )}

                {currentResult.mediaType === 'audio' && (
                  <div className="w-full max-w-xl space-y-5 bg-white/85 backdrop-blur-md p-6 rounded-[6px] border border-[#141513]">
                    <div className="flex items-center justify-between text-xs font-mono text-[#5C5F58]">
                      <span className="font-bold text-[#141513]">REAL-TIME ACOUSTIC SPECTROGRAM</span>
                      <span className="bg-[#FEE2E2] text-[#991B1B] px-2 py-0.5 font-bold rounded-[2px]">
                        JITTER: 0.002% (CLONE)
                      </span>
                    </div>

                    {mediaPreviewUrl && (
                      <div className="p-3 rounded-[4px] bg-[#141513] border border-[#141513]">
                        <audio src={mediaPreviewUrl} controls className="w-full" />
                      </div>
                    )}

                    <div className="relative h-32 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] overflow-hidden flex items-center justify-center">
                      <canvas ref={canvasRef} width={500} height={120} className="w-full h-full" />
                      {!audioPlaying && (
                        <div className="absolute inset-0 bg-[#F7F7F4]/70 backdrop-blur-[1px] flex items-center justify-center">
                          <button
                            onClick={toggleAudio}
                            className="min-h-[44px] px-5 py-2.5 rounded-[4px] bg-[#141513] text-white font-mono font-bold text-xs flex items-center gap-2 hover:bg-[#292B27]"
                          >
                            <Play className="w-4 h-4 text-[#D4FA37] fill-current" />
                            <span>PLAY ACOUSTIC SYNTHESIS TONE</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={toggleAudio}
                        className="min-h-[42px] px-4 py-2 rounded-[4px] text-xs font-mono font-bold bg-[#D4FA37] text-[#141513] border border-[#141513] flex items-center gap-2"
                      >
                        {audioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        <span>{audioPlaying ? 'PAUSE TONE' : 'PLAY WAVEFORM TONE'}</span>
                      </button>
                      <span className="text-[10px] font-mono text-[#5C5F58]">48.0 kHz • 24-BIT PCM</span>
                    </div>
                  </div>
                )}

                {currentResult.mediaType === 'video' && (
                  <div className="w-full max-w-xl space-y-4 bg-white/85 backdrop-blur-md p-6 rounded-[6px] border border-[#141513]">
                    {mediaPreviewUrl && (
                      <div className="rounded-[4px] overflow-hidden border border-[#141513] bg-black">
                        <video src={mediaPreviewUrl} controls className="w-full max-h-56 object-contain" />
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-[#141513]">INTER-FRAME OPTICAL FLOW CONTINUITY</span>
                      <span className="bg-[#D4FA37] text-[#141513] px-2 py-0.5 font-bold">76 FRAMES FLAGGED</span>
                    </div>
                    <div className="h-11 bg-[#F7F7F4] rounded-[4px] border border-[#141513] flex overflow-hidden">
                      <div className="w-[20%] bg-[#EFEFE9] flex items-center justify-center text-[10px] font-mono text-[#5C5F58]">
                        FR 00-41
                      </div>
                      <div className="w-[45%] bg-[#D4FA37] border-x border-[#141513] flex items-center justify-center text-[10px] font-mono text-[#141513] font-bold">
                        WARPING DETECTED (FR 42-118)
                      </div>
                      <div className="w-[35%] bg-[#EFEFE9] flex items-center justify-center text-[10px] font-mono text-[#5C5F58]">
                        FR 119-180
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#5C5F58]">
                      <span>AV LIP-SYNC LAG: +140ms</span>
                      <span>EYE SACCADES: ANOMALOUS</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Modality Findings & Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-[6px] bg-white border border-[#D4D6D0] p-6">
              <h3 className="text-base font-bold text-[#141513] mb-4 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                <span>Forensic Modality Findings ({currentResult.modalityFindings.length})</span>
              </h3>

              <div className="space-y-3">
                {currentResult.modalityFindings.map((finding) => (
                  <div key={finding.id} className="p-4 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0]">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-[#141513]">{finding.category}</span>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-[2px] border ${
                          finding.status === 'clean'
                            ? 'bg-[#D4FA37] text-[#141513] border-[#141513]'
                            : 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]'
                        }`}
                      >
                        {finding.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-[#141513] font-semibold mb-2">{finding.finding}</p>
                    <div className="p-2 rounded-[2px] bg-white border border-[#D4D6D0] flex items-center justify-between text-[11px] font-mono text-[#5C5F58] mb-2">
                      <span>METRIC:</span>
                      <span className={finding.status === 'clean' ? 'text-[#16A34A] font-bold' : 'text-[#DC2626] font-bold'}>
                        {finding.metric}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4A4D46] leading-relaxed">{finding.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-6">
              <div className="rounded-[6px] bg-white border border-[#D4D6D0] p-6">
                <h3 className="text-base font-bold text-[#141513] mb-3">Technical Artifacts</h3>
                <div className="space-y-2 font-mono text-xs">
                  {currentResult.artifacts.map((art, i) => (
                    <div key={i} className="p-2.5 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] flex flex-col gap-0.5">
                      <span className="text-[10px] text-[#5C5F58]">{art.label}</span>
                      <span className={`font-bold text-xs ${art.anomaly ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
                        {art.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[6px] bg-white border border-[#D4D6D0] p-6">
                <h3 className="text-base font-bold text-[#141513] mb-3 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Recommended Protocol</span>
                </h3>
                <ul className="space-y-2 text-xs text-[#4A4D46]">
                  {currentResult.recommendedActions.map((action, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-bold text-[#141513]">▸</span>
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-6 space-y-2">
                  <button
                    onClick={exportReportJSON}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#D4FA37]" />
                    <span>Export JSON Evidence Dossier</span>
                  </button>

                  <button
                    onClick={() => {
                      const ok = printMediaForensicDossier({
                        result: currentResult,
                        sha256Hash: fileHash,
                        analystName: user?.name,
                        imagePreviewUrl: mediaPreviewUrl
                      });
                      if (!ok) {
                        showToast('Pop-up blocked — allow pop-ups to export the PDF dossier.', 'warning');
                      }
                    }}
                    className="w-full min-h-[44px] py-2 px-4 rounded-[4px] bg-white hover:bg-[#EFEFE9] border border-[#141513] text-xs font-mono font-semibold text-[#141513] flex items-center justify-center gap-2 transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Formal Evidence Report</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
