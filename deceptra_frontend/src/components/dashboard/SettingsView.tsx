import React, { useEffect, useState } from 'react';
import { Key, Save, Copy, RefreshCw, Lock, Database } from 'lucide-react';
import { MetricBadge } from '../common/MetricBadge';
import { useToast } from '../../context/toastContext';
import { useAuth } from '../../context/authContextStore';
import { fetchUserSettings, saveUserSettings } from '../../services/forensicPersistence';
import { generateSecureToken } from '../../utils/security';

export const SettingsView: React.FC = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [sensitivity, setSensitivity] = useState(() => Number(localStorage.getItem('dcp_sensitivity')) || 75);
  const [zeroRetention, setZeroRetention] = useState(() => localStorage.getItem('dcp_zeroRetention') !== 'false');
  const [prnuEnabled, setPrnuEnabled] = useState(() => localStorage.getItem('dcp_prnuEnabled') !== 'false');
  const [fftEnabled, setFftEnabled] = useState(() => localStorage.getItem('dcp_fftEnabled') !== 'false');
  const [vocoderEnabled, setVocoderEnabled] = useState(() => localStorage.getItem('dcp_vocoderEnabled') !== 'false');
  const [saving, setSaving] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('dcp_apiKey') || generateSecureToken('dcp_live_sec_'));

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetchUserSettings(user.id).then((loaded) => {
      if (!active) return;
      setSensitivity(loaded.sensitivity);
      setZeroRetention(loaded.zeroRetention);
      setPrnuEnabled(loaded.prnuEnabled);
      setFftEnabled(loaded.fftEnabled);
      setVocoderEnabled(loaded.vocoderEnabled);
      setCloudSynced(true);
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleSave = async () => {
    setSaving(true);
    localStorage.setItem('dcp_apiKey', apiKey);
    const ok = await saveUserSettings(user?.id, {
      sensitivity,
      zeroRetention,
      prnuEnabled,
      fftEnabled,
      vocoderEnabled
    });
    setSaving(false);
    setCloudSynced(ok);
    showToast(
      ok
        ? 'Forensic calibration saved to Supabase Postgres (active across scans).'
        : 'Forensic calibration saved locally.',
      'success'
    );
  };

  const copyKey = () => {
    navigator.clipboard?.writeText(apiKey);
    showToast('Webhook token copied to clipboard.', 'info');
  };

  const regenerateKey = () => {
    const newKey = generateSecureToken('dcp_live_sec_');
    setApiKey(newKey);
    showToast('Webhook token rotated. Click Save Configuration to update.', 'warning');
  };

  return (
    <div className="space-y-8 animate-fade-in font-sans w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#141513] tracking-tight">
            System &amp; Forensic <span className="lime-highlight">Settings</span>
          </h1>
          <p className="text-xs font-mono text-[#5C5F58] mt-1 tracking-wider uppercase">
            CALIBRATE SENSITIVITY THRESHOLDS, ZERO-RETENTION PRIVACY &amp; PIPELINES
          </p>
        </div>
        {cloudSynced && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#141513] text-[#D4FA37] text-[10px] font-mono font-bold self-start sm:self-center">
            <Database className="w-3.5 h-3.5" />
            <span>SUPABASE USER_SETTINGS SYNCED</span>
          </span>
        )}
      </div>

      {/* Sensitivity Calibration */}
      <div className="rounded-[6px] surface-glass-grain border border-[#D4D6D0]/90 p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E6E8E2] pb-4">
          <div>
            <h3 className="text-base font-bold text-[#141513]">Detection Sensitivity Calibration</h3>
            <p className="text-xs text-[#5C5F58] mt-0.5">
              Adjust balance between false-positive tolerance and aggressive synthetic flagging.
            </p>
          </div>
          <MetricBadge label={sensitivity > 70 ? 'Aggressive' : 'Balanced'} variant="lime" size="sm" />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-[#5C5F58]">THRESHOLD LEVEL:</span>
            <span className="text-base font-bold bg-[#D4FA37] text-[#141513] px-2 py-0.5 rounded-[2px]">
              {sensitivity}%
            </span>
          </div>

          <input
            type="range"
            min="30"
            max="95"
            value={sensitivity}
            onChange={(e) => setSensitivity(Number(e.target.value))}
            className="w-full accent-[#141513] cursor-pointer"
          />

          <div className="flex justify-between text-[10px] font-mono text-[#6E716A]">
            <span>30% (Conservative)</span>
            <span>Balanced (65%)</span>
            <span>95% (Strict)</span>
          </div>
        </div>

        <div className="pt-2 border-t border-[#E6E8E2] space-y-3">
          <span className="text-xs font-mono font-bold text-[#141513] uppercase block">
            Active Analytical Pipelines:
          </span>

          {[
            {
              label: 'CMOS Sensor PRNU Verification',
              desc: 'Correlates hardware silicon noise footprint',
              state: prnuEnabled,
              set: setPrnuEnabled
            },
            {
              label: '2D-FFT Spatial Power Spectrum',
              desc: 'Identifies high-frequency deconvolution checkerboards',
              state: fftEnabled,
              set: setFftEnabled
            },
            {
              label: 'Acoustic Formant Jitter Tracking',
              desc: 'Detects neural vocoder phase hops',
              state: vocoderEnabled,
              set: setVocoderEnabled
            }
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center justify-between p-3.5 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] cursor-pointer hover:border-[#141513] transition-colors"
            >
              <div>
                <span className="text-xs font-bold text-[#141513] block">{item.label}</span>
                <span className="text-[11px] text-[#5C5F58]">{item.desc}</span>
              </div>
              <input
                type="checkbox"
                checked={item.state}
                onChange={(e) => item.set(e.target.checked)}
                className="accent-[#141513] w-4 h-4 cursor-pointer"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Zero-Retention Lime Callout Card */}
      <div className="rounded-[6px] bg-[#D4FA37] border border-[#141513] p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#141513]/20 pb-4">
          <div>
            <h3 className="text-base font-bold text-[#141513] flex items-center gap-2">
              <Lock className="w-4 h-4" />
              <span>Zero-Retention Privacy Mode</span>
            </h3>
            <p className="text-xs text-[#141513]/80 mt-0.5">
              Skip uploading raw binaries to persistent Storage; store only SHA-256 hashes &amp; verdicts.
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={zeroRetention}
              onChange={(e) => setZeroRetention(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-white border border-[#141513] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-[#141513] after:rounded-full after:h-4 after:w-4 after:transition-all" />
          </label>
        </div>

        <p className="text-xs text-[#141513] leading-relaxed font-medium">
          When active, neither uploaded images nor audio clips are written to persistent Supabase Storage. Only cryptographic hashes and explainable evidence summaries remain.
        </p>
      </div>

      {/* Enterprise Token Display */}
      <div className="rounded-[6px] bg-white border border-[#D4D6D0] p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E6E8E2] pb-4">
          <div>
            <h3 className="text-base font-bold text-[#141513]">Enterprise Webhook Access Token</h3>
            <p className="text-xs text-[#5C5F58] mt-0.5">
              Client-side preview token format for automated CI/CD integration testing.
            </p>
          </div>
          <Key className="w-4 h-4 text-[#141513]" />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            readOnly
            value={apiKey}
            className="flex-1 px-4 py-2.5 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] font-mono text-xs text-[#141513] select-all focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={copyKey}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-3.5 py-2.5 rounded-[4px] bg-white hover:bg-[#EFEFE9] border border-[#141513] text-xs font-mono font-semibold text-[#141513] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
            <button
              onClick={regenerateKey}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-3.5 py-2.5 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-xs font-mono font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#D4FA37]" />
              <span>Rotate</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          onClick={handleSave}
          disabled={saving}
          className="min-h-[44px] px-6 py-2.5 rounded-[4px] text-xs font-semibold bg-[#141513] hover:bg-[#292B27] text-white flex items-center justify-center gap-2 font-mono disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5 text-[#D4FA37]" />
          <span>{saving ? 'Saving to Cloud...' : 'Save Configuration'}</span>
        </button>
      </div>
    </div>
  );
};
