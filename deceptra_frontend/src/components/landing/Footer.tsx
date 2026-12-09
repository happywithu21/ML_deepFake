import React from 'react';
import { BrandLogo } from '../common/BrandLogo';
import { AuthProtectedLink } from '../common/AuthProtectedLink';
import { ArrowUpRight } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#161715] text-[#D4D6D0] pt-14 pb-10 font-sans border-t border-[#141513]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-white/10">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <BrandLogo size="md" theme="dark" />
            <p className="text-xs font-mono text-[#D4FA37] font-semibold">
              Detect Deception. Reveal the Truth.
            </p>
            <p className="text-xs text-[#9DA097] leading-relaxed max-w-sm">
              DECEPTRA AI is a unified multimodal security and forensic intelligence platform for detecting synthetic imagery, deepfake videos, cloned audio, and deceptive communications.
            </p>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Platform</h4>
            <ul className="space-y-2.5 text-xs text-[#A9ACA3]">
              <li>
                <AuthProtectedLink to="/dashboard" className="hover:text-[#D4FA37] transition-colors inline-flex items-center gap-1">
                  <span>Application Dashboard</span>
                  <ArrowUpRight className="w-3 h-3" />
                </AuthProtectedLink>
              </li>
              <li><AuthProtectedLink to="/dashboard/media" className="hover:text-[#D4FA37]">Media Analysis</AuthProtectedLink></li>
              <li><AuthProtectedLink to="/dashboard/scam" className="hover:text-[#D4FA37]">Scam Detection</AuthProtectedLink></li>
              <li><AuthProtectedLink to="/dashboard/history" className="hover:text-[#D4FA37]">Analysis History</AuthProtectedLink></li>
              <li><AuthProtectedLink to="/dashboard/reports" className="hover:text-[#D4FA37]">Forensic Reports</AuthProtectedLink></li>
            </ul>
          </div>

          {/* Capabilities */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Capabilities</h4>
            <ul className="space-y-2.5 text-xs text-[#A9ACA3]">
              <li><a href="#capabilities" className="hover:text-[#D4FA37]">Image Intelligence</a></li>
              <li><a href="#capabilities" className="hover:text-[#D4FA37]">Video Forensics</a></li>
              <li><a href="#capabilities" className="hover:text-[#D4FA37]">Audio Intelligence</a></li>
              <li><a href="#capabilities" className="hover:text-[#D4FA37]">Scam Intelligence</a></li>
              <li><a href="#technology" className="hover:text-[#D4FA37]">Technology Stack</a></li>
            </ul>
          </div>

          {/* About & Contact */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">About &amp; Legal</h4>
            <ul className="space-y-2.5 text-xs text-[#A9ACA3]">
              <li><a href="#how-it-works" className="hover:text-[#D4FA37]">Methodology</a></li>
              <li><a href="#threat-landscape" className="hover:text-[#D4FA37]">Threat Repository</a></li>
              <li><span>contact@deceptra.ai</span></li>
              <li><span>Privacy Policy</span></li>
              <li><span>Terms of Service</span></li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-mono text-[#82857D]">
          <div>© {CURRENT_YEAR} DECEPTRA AI. Detect Deception. Reveal the Truth.</div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D4FA37]" />
            <span>SYSTEM OPERATIONAL</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
