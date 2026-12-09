import React from 'react';
import { Navbar } from '../components/landing/Navbar';
import { HeroSection } from '../components/landing/HeroSection';
import { ThreatLandscapeSection } from '../components/landing/ThreatLandscapeSection';
import { MultimodalCapabilitiesSection } from '../components/landing/MultimodalCapabilitiesSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { ProductPreviewSection } from '../components/landing/ProductPreviewSection';
import { ExplainableAISection } from '../components/landing/ExplainableAISection';
import { TechnologySection } from '../components/landing/TechnologySection';
import { FinalCTASection } from '../components/landing/FinalCTASection';
import { Footer } from '../components/landing/Footer';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-[100dvh] bg-[#EFEFEA] text-[#141513] selection:bg-[#D4FA37] selection:text-[#141513] relative overflow-x-clip">
      {/* Unified Semi-Transparent Stippled Green + Editorial Grain Atmospheric Canvas */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-24 -left-16 w-[560px] h-[560px] rounded-full opacity-50 bg-stipple-atmosphere blur-[54px]"
        />
        <div
          className="absolute top-[22%] right-[-8%] w-[540px] h-[540px] rounded-full opacity-45 tile-stipple-lime blur-[68px]"
        />
        <div
          className="absolute top-[56%] -left-24 w-[520px] h-[520px] rounded-full opacity-35 tile-stipple-lime-corner blur-[76px]"
        />
        <div
          className="absolute bottom-[6%] right-[12%] w-[580px] h-[460px] rounded-full opacity-40 bg-stipple-atmosphere blur-[64px]"
        />
      </div>
      <div className="bg-editorial-grid" />
      <div className="bg-grain-overlay" />

      <div className="relative z-10">
        <Navbar />
        <main>
          <HeroSection />
          <ThreatLandscapeSection />
          <MultimodalCapabilitiesSection />
          <HowItWorksSection />
          <ProductPreviewSection />
          <ExplainableAISection />
          <TechnologySection />
          <FinalCTASection />
        </main>
        <Footer />
      </div>
    </div>
  );
};
