import React, { useState } from 'react';
import { ChevronDown, UploadCloud, Layers, SearchCode, FileCheck2 } from 'lucide-react';
import { TileRibbon } from '../common/TileRibbon';
import { MappingBinocularsIllustration, IsometricMonitorIllustration } from '../common/EditorialIllustrations';

export const HowItWorksSection: React.FC = () => {
  const [openAccordion, setOpenAccordion] = useState<number | null>(0);

  const steps = [
    {
      step: '01',
      title: 'Upload or Submit Content',
      category: 'INGESTION',
      description: 'Ingest media files or communication text through the web studio or automated API with SHA-256 hashing.',
      icon: UploadCloud
    },
    {
      step: '02',
      title: 'Multimodal Preprocessing',
      category: 'NORMALIZATION',
      description: 'Deconstruct signals into dedicated forensic tracks: 2D-FFT spectral matrices, optical flow slices, and audio formants.',
      icon: Layers
    },
    {
      step: '03',
      title: 'AI-Based Threat Analysis',
      category: 'NEURAL FORENSICS',
      description: 'Inspect for diffusion deconvolution grids, vocoder pitch locks, corneal raytrace divergence, and coercion triggers.',
      icon: SearchCode
    },
    {
      step: '04',
      title: 'Explainable Detection Results',
      category: 'FORENSIC VERDICT',
      description: 'Deliver decoupled Authenticity Score vs. Confidence Level, spatial evidence overlays, and exportable audit dossiers.',
      icon: FileCheck2
    }
  ];

  const inspectedTypes = [
    {
      title: 'Synthetic Deepfake Imagery & Portraits',
      content: 'Diffusion-generated faces, GAN profile avatars, tampered identity documents, and manipulated photographic evidence checked via 2D-FFT and CMOS sensor PRNU noise correlation.'
    },
    {
      title: 'Face-Swapped & Temporal Video Manipulation',
      content: 'Manipulated speeches, synthetic executive briefings, and video call impersonations inspected for optical flow warping, involuntary blink deficits, and phoneme-viseme desynchronization.'
    },
    {
      title: 'Cloned Voices & Social Engineering Communications',
      content: 'Zero-shot voice clones tested for laryngeal micro-jitter absence, combined with NLP inspection of smishing SMS, CEO wire transfer BEC emails, and homoglyph phishing links.'
    }
  ];

  return (
    <section id="how-it-works" className="bg-white/52 backdrop-blur-sm border-b border-[#D4D6D0]/85">
      {/* Centered Header matching Screenshot 7 (Metodologia) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-12 text-center">
        <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#141513] mb-3">
          How It Works &amp; <span className="lime-highlight">Methodology</span>
        </h2>
        <p className="text-sm text-[#5C5F58] max-w-xl mx-auto">
          Understand the connected four-stage forensic pipeline and scientific extraction methodology behind DECEPTRA AI.
        </p>
      </div>

      {/* Signature Methodology Tile Ribbon */}
      <TileRibbon variant="methodology" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-20">
        {/* 4-Stage Connected Workflow Diagram */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border border-[#D4D6D0]/90 rounded-[6px] overflow-hidden divide-y md:divide-y-0 md:divide-x divide-[#D4D6D0]/85 surface-glass-grain">
          {steps.map((st) => {
            const Icon = st.icon;
            return (
              <div key={st.step} className="p-6 flex flex-col justify-between hover:bg-[#F7F7F4] transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-9 h-9 rounded-[4px] bg-[#141513] text-[#D4FA37] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="font-editorial text-2xl font-bold bg-[#D4FA37] text-[#141513] px-2 py-0.5 rounded-[2px]">
                      {st.step}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-[#6E716A] tracking-widest uppercase block mb-1">
                    {st.category}
                  </span>
                  <h3 className="text-base font-bold text-[#141513] mb-2">{st.title}</h3>
                  <p className="text-xs text-[#4A4D46] leading-relaxed">{st.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Asymmetric Editorial Spread + Binoculars & Isometric Monitor matching Image 7 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#141513]">
              How forensic mapping &amp; inspection works
            </h3>
            <p className="text-sm text-[#4A4D46] leading-relaxed">
              Every uploaded file or suspect message is decomposed into parallel analytical domains. Instead of guessing from compressed pixels alone, our architecture isolates physical optical laws, acoustic larynx mechanics, and cognitive fraud structures simultaneously.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0]">
                <MappingBinocularsIllustration />
              </div>
              <div className="p-4 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] flex items-center">
                <IsometricMonitorIllustration />
              </div>
            </div>
          </div>

          {/* Right Column: Types of Inspected Content Accordion matching Image 3 & 7 */}
          <div className="lg:col-span-6">
            <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#141513] mb-4">
              Types of inspected content
            </h3>
            <div className="border-t border-[#D4D6D0]">
              {inspectedTypes.map((item, idx) => {
                const isOpen = openAccordion === idx;
                return (
                  <div key={idx} className="border-b border-[#D4D6D0]">
                    <button
                      onClick={() => setOpenAccordion(isOpen ? null : idx)}
                      className="w-full py-4 flex items-center justify-between text-left gap-4 hover:bg-[#F7F7F4] px-2 transition-colors"
                    >
                      <span className="text-sm font-semibold text-[#141513]">{item.title}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#141513] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-2 pb-4 text-xs text-[#4A4D46] leading-relaxed animate-fade-in">
                        {item.content}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
