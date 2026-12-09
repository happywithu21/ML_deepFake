import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Sparkles, MessageCircle, ArrowUpRight } from 'lucide-react';
import { TileRibbon } from '../common/TileRibbon';
import { EMOTE_CYCLE, type BotEmoteId } from '../../services/geminiGuide';

const LazyOrangeBotFBX = lazy(() => import('./OrangeBotFBXViewer'));

export const HeroSection: React.FC = () => {
  const [activeEmote, setActiveEmote] = useState<BotEmoteId>('wave');
  const [loopIdx, setLoopIdx] = useState(-1);
  const [hasAskedExplore, setHasAskedExplore] = useState(false);
  const [showExplorePrompt, setShowExplorePrompt] = useState(false);
  const waveResetTimerRef = useRef<number | null>(null);

  // Brief greeting wave on initial page load, then settle cleanly into warm smiling face
  useEffect(() => {
    waveResetTimerRef.current = window.setTimeout(() => {
      setActiveEmote((prev) => (prev === 'wave' && loopIdx < 0 ? 'happy' : prev));
    }, 2200);

    return () => {
      if (waveResetTimerRef.current) window.clearTimeout(waveResetTimerRef.current);
    };
  }, [loopIdx]);

  // Synchronize OrangeBot expression when Bottom-Right Guide Chatbot responds
  useEffect(() => {
    const onExternalEmote = (ev: Event) => {
      const emote = (ev as CustomEvent<{ emote?: BotEmoteId }>).detail?.emote;
      if (emote) {
        if (waveResetTimerRef.current) window.clearTimeout(waveResetTimerRef.current);
        setActiveEmote(emote);
      }
    };
    window.addEventListener('deceptra-bot-emote', onExternalEmote);
    return () => window.removeEventListener('deceptra-bot-emote', onExternalEmote);
  }, []);

  const openChatbotGuide = () => {
    setHasAskedExplore(true);
    setShowExplorePrompt(false);
    setActiveEmote('excited');
    window.dispatchEvent(
      new CustomEvent('deceptra-open-chat', {
        detail: {
          initialPrompt:
            'Hey! Want to explore Deceptra AI? Ask me what anything does in plain English or tell me where you want to go!'
        }
      })
    );
  };

  /**
   * Every click/touch on the 3D OrangeBot reacts with ONE emote at a time,
   * cycling sequentially through all expressions in EMOTE_CYCLE.
   * On the very first touch, also offers the "Want to explore the website?" chatbot redirect prompt.
   */
  const handleBotTap = () => {
    if (waveResetTimerRef.current) window.clearTimeout(waveResetTimerRef.current);

    const nextIdx = (loopIdx + 1) % EMOTE_CYCLE.length;
    setLoopIdx(nextIdx);
    setActiveEmote(EMOTE_CYCLE[nextIdx]);

    if (!hasAskedExplore && !showExplorePrompt) {
      setShowExplorePrompt(true);
    }
  };

  return (
    <section id="hero" className="pt-16 relative overflow-x-clip">
      {/* Full-Width Centered Editorial Stage Aligned to Website Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-10">
        <div className="relative min-h-[460px] sm:min-h-[550px] lg:min-h-[600px] flex flex-col items-center justify-between">
          {/* Monumental Background Display Headline Cleanly Visible Above OrangeBot */}
          <div
            aria-hidden="true"
            className="relative sm:absolute sm:inset-x-0 sm:top-0 lg:top-1 z-10 text-center pointer-events-none select-none w-full pt-1 sm:pt-0"
          >
            <h1 className="font-editorial font-semibold text-[#141513]/92 leading-[0.88] tracking-[-0.03em] text-[clamp(2.85rem,9.6vw,8.6rem)]">
              <span className="block">Seeing Is</span>
              <span className="block">No Longer</span>
            </h1>
          </div>

          {/* Center 3D Interactive OrangeBot Stage Offset Cleanly Below "No Longer" */}
          <div className="relative z-20 w-full max-w-6xl mx-auto flex flex-col items-center justify-center sm:mt-28 lg:mt-32">
            <div className="relative w-full max-w-[560px] h-[340px] sm:h-[405px] lg:h-[435px]">
              {/* Soft Glassmorphic Stippled Green Halo Behind OrangeBot */}
              <div
                aria-hidden="true"
                className="absolute inset-x-10 top-6 bottom-8 rounded-full tile-stipple-lime opacity-20 blur-2xl pointer-events-none"
              />
              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="glass-panel px-4 py-2 rounded-full border border-[#141513]/20 text-xs font-mono text-[#141513] flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#F08A24] animate-spin" />
                      <span>WAKING ORANGEBOT...</span>
                    </div>
                  </div>
                }
              >
                <LazyOrangeBotFBX emote={activeEmote} onBotTap={handleBotTap} />
              </Suspense>
            </div>

            {/* Appears cleanly ONLY on first touch/tap */}
            {showExplorePrompt && (
              <div className="relative lg:absolute lg:right-2 lg:bottom-20 mt-2 lg:mt-0 w-full max-w-[300px] lg:w-72 z-30 animate-fade-in">
                <div className="glass-panel bg-[#F7F7F4]/92 border-[1.5px] border-[#141513] shadow-[5px_5px_0px_rgba(20,21,19,0.2)] rounded-2xl px-4 py-3 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#141513] text-[#D4FA37] flex items-center justify-center shrink-0 mt-0.5">
                      <MessageCircle className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#141513] leading-snug">
                        Want to explore the website?
                      </div>
                      <div className="text-[11px] text-[#5C5F58] leading-snug mt-0.5">
                        I can explain everything simply and take you anywhere on Deceptra AI!
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setHasAskedExplore(true);
                        setShowExplorePrompt(false);
                      }}
                      className="px-2.5 py-1 rounded-[4px] bg-white/80 hover:bg-white border border-[#141513]/20 text-[10.5px] font-mono font-semibold text-[#5C5F58] cursor-pointer"
                    >
                      Later
                    </button>
                    <button
                      type="button"
                      onClick={openChatbotGuide}
                      className="px-3 py-1 rounded-[4px] bg-[#D4FA37] hover:bg-[#e1fb66] border border-[#141513] text-[10.5px] font-mono font-bold text-[#141513] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Yes, open Guide</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Stylish Acid-Lime "Believing." Foreground Bar Sits Cleanly Below Centered Reset Pill */}
          <div className="relative z-30 mt-2 sm:mt-3 mb-2 text-center pointer-events-none select-none max-w-full">
            <div className="inline-block bg-[#D4FA37] border-[1.5px] border-[#141513] shadow-[6px_6px_0px_#141513] rounded-[4px] px-5 sm:px-10 py-1.5 sm:py-2.5">
              <span className="font-editorial italic sm:not-italic font-semibold text-[#141513] leading-none tracking-[-0.03em] text-[clamp(2.2rem,6.5vw,5.2rem)]">
                Believing.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Signature Full-Width Square Grid Tile Ribbon */}
      <TileRibbon variant="hero" />
    </section>
  );
};
