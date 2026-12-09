import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Send, X, ArrowUpRight, RotateCcw, Sparkles, Compass, ImagePlus } from 'lucide-react';
import { useAuth } from '../../context/authContextStore';
import { isSafeSectionSelector, SAFE_CHAT_IMAGE_MIMES, sanitizeInternalPath } from '../../utils/security';
import {
  askOrangeBotGuide,
  type BotEmoteId,
  type GuideAction,
  type GuideAttachment,
  type GuideHistoryTurn
} from '../../services/geminiGuide';

interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  action?: GuideAction;
  hasAttachment?: boolean;
}

const STARTER_PROMPTS = [
  'What does this site do?',
  'Take me to Media Scanner',
  'Check a scam link or text',
  'Open my Dashboard'
];

const MiniOrangeBotFace: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <rect x="4" y="6" width="28" height="24" rx="8" fill="#F08A24" stroke="#141513" strokeWidth="2" />
    <rect x="8.5" y="10.5" width="19" height="14" rx="4.5" fill="#0B0C0B" />
    <path
      d="M12.5 16.5a1.8 1.8 0 0 1 3.4 0M20.1 16.5a1.8 1.8 0 0 1 3.4 0"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M15.2 20l2.8 2.2L20.8 20"
      stroke="#D4FA37"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="2" y="11" width="2.5" height="9" rx="1.2" fill="#F08A24" stroke="#141513" strokeWidth="1.2" />
    <rect x="31.5" y="11" width="2.5" height="9" rx="1.2" fill="#F08A24" stroke="#141513" strokeWidth="1.2" />
  </svg>
);

export const OrangeBotChatbot: React.FC = () => {
  const { user, openSignIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [attachedFile, setAttachedFile] = useState<{ name: string; data: GuideAttachment } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: 'Hi! I’m OrangeBot 👋 Ask me anything about Deceptra AI in simple everyday words, attach a screenshot for quick triage, or tell me where to take you!',
      action: { target: '#capabilities', label: 'See What We Check' }
    }
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const filePickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOpenEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ initialPrompt?: string } | undefined>).detail;
      setIsOpen(true);
      setTimeout(() => inputRef.current?.focus(), 140);

      if (detail?.initialPrompt) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === 'explore-intro')) return prev;
          return [
            ...prev,
            {
              id: 'explore-intro',
              role: 'bot',
              text: detail.initialPrompt!,
              action: { target: '#capabilities', label: 'Explore Features' }
            }
          ];
        });
      }
    };

    window.addEventListener('deceptra-open-chat', handleOpenEvent);
    return () => window.removeEventListener('deceptra-open-chat', handleOpenEvent);
  }, []);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, isOpen]);

  const syncHeroBotEmote = (emote?: BotEmoteId) => {
    if (!emote) return;
    window.dispatchEvent(new CustomEvent('deceptra-bot-emote', { detail: { emote } }));
  };

  const executeRedirect = (target: string) => {
    if (target === 'signin') {
      openSignIn('/dashboard', 'Sign in with Google or Email to unlock the full Forensic Dashboard.');
      return;
    }

    if (target.startsWith('#')) {
      if (!isSafeSectionSelector(target)) return;
      if (location.pathname !== '/') {
        navigate('/');
        setTimeout(() => {
          document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
        }, 160);
      } else {
        document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    const safeTarget = sanitizeInternalPath(target, '/');
    if (safeTarget.startsWith('/dashboard')) {
      if (user) {
        navigate(safeTarget);
      } else {
        openSignIn(safeTarget, 'Please sign in once with Google or Email to open this forensic tool.');
      }
      return;
    }

    navigate(safeTarget);
  };

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!SAFE_CHAT_IMAGE_MIMES.has((file.type || '').toLowerCase())) {
      setMessages((prev) => [
        ...prev,
        {
          id: `mime-${Date.now()}`,
          role: 'bot',
          text: 'Only JPG, PNG, WebP, or GIF screenshots are accepted here for safe inspection.'
        }
      ]);
      e.target.value = '';
      return;
    }
    if (file.size > 2_500_000) {
      setMessages((prev) => [
        ...prev,
        {
          id: `size-${Date.now()}`,
          role: 'bot',
          text: 'That image is over 2.5 MB — please use the full Media Scanner for large uploads!',
          action: { target: '/dashboard/media', label: 'Open Media Scanner' }
        }
      ]);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (base64) {
        setAttachedFile({
          name: file.name,
          data: { base64, mimeType: file.type || 'image/jpeg' }
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    const pendingAttachment = attachedFile;
    if ((!text && !pendingAttachment) || sending) return;

    const effectivePrompt = text || `Check attached screenshot: ${pendingAttachment?.name}`;
    if (!rawText) setInput('');
    setAttachedFile(null);

    const historyTurns: GuideHistoryTurn[] = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text
      }));

    const userMsgId = `u-${Date.now()}`;
    const botMsgId = `b-${Date.now() + 1}`;

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        text: pendingAttachment ? `${effectivePrompt} [📎 ${pendingAttachment.name}]` : effectivePrompt,
        hasAttachment: Boolean(pendingAttachment)
      }
    ]);
    setSending(true);
    syncHeroBotEmote('think');

    let streamStarted = false;

    const reply = await askOrangeBotGuide(
      effectivePrompt,
      historyTurns,
      (partial) => {
        streamStarted = true;
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === botMsgId);
          if (exists) {
            return prev.map((m) => (m.id === botMsgId ? { ...m, text: partial } : m));
          }
          return [...prev, { id: botMsgId, role: 'bot', text: partial }];
        });
      },
      pendingAttachment?.data
    );

    setSending(false);
    syncHeroBotEmote(reply.emote || 'happy');

    setMessages((prev) => {
      const exists = prev.some((m) => m.id === botMsgId);
      if (exists || streamStarted) {
        return prev.map((m) =>
          m.id === botMsgId ? { ...m, text: reply.text, action: reply.action } : m
        );
      }
      return [...prev, { id: botMsgId, role: 'bot', text: reply.text, action: reply.action }];
    });

    if (
      reply.action &&
      /\b(take me|go to|open|move to|show me|redirect|visit|launch|sign ?in|explore)\b/i.test(effectivePrompt)
    ) {
      setTimeout(() => executeRedirect(reply.action!.target), 320);
    }
  };

  const handleResetChat = () => {
    setAttachedFile(null);
    setMessages([
      {
        id: `reset-${Date.now()}`,
        role: 'bot',
        text: 'Fresh start! What would you like to check or explore on Deceptra AI?',
        action: { target: '#how-it-works', label: 'How It Works' }
      }
    ]);
    syncHeroBotEmote('wave');
  };

  return (
    <div className="no-print fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end font-sans">
      {isOpen && (
        <div
          role="dialog"
          aria-label="OrangeBot Website Guide"
          className="mb-3 w-[360px] sm:w-[392px] max-w-[calc(100vw-24px)] max-h-[min(540px,calc(100dvh-100px))] flex flex-col glass-panel bg-[#F7F7F4]/92 backdrop-blur-2xl border-[1.5px] border-[#141513] shadow-[8px_8px_0px_rgba(20,21,19,0.22)] rounded-2xl overflow-hidden animate-fade-in"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#141513] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <MiniOrangeBotFace className="w-8 h-8" />
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#141513] bg-[#D4FA37]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold tracking-tight truncate">OrangeBot Guide</div>
                <div className="text-[10px] font-mono text-[#9DA097] truncate">
                  Simple answers &amp; instant navigation
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetChat}
                className="p-1.5 rounded-lg text-[#9DA097] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-[#9DA097] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Minimize chat"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat Thread */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[210px]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#141513] text-white rounded-br-sm'
                      : 'bg-white/92 border border-[#141513]/15 text-[#141513] rounded-bl-sm shadow-xs'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.text}</p>

                  {m.role === 'bot' && m.action && (
                    <button
                      type="button"
                      onClick={() => executeRedirect(m.action!.target)}
                      className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#D4FA37] hover:bg-[#e1fb66] border border-[#141513] text-[10.5px] font-mono font-bold text-[#141513] transition-colors cursor-pointer"
                    >
                      <Compass className="w-3 h-3" />
                      <span>{m.action.label}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {sending && !messages[messages.length - 1]?.id.startsWith('b-') && (
              <div className="flex items-start">
                <div className="bg-white/90 border border-[#141513]/15 rounded-2xl rounded-bl-sm px-3.5 py-2 text-xs font-mono text-[#5C5F58] inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#F08A24] animate-spin" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Quick Starter Chips */}
          <div className="px-3 py-2 border-t border-[#141513]/10 bg-white/50 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {STARTER_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSend(q)}
                disabled={sending}
                className="shrink-0 px-2.5 py-1 rounded-full bg-white hover:bg-[#D4FA37]/60 border border-[#141513]/15 text-[10.5px] font-medium text-[#141513] transition-colors cursor-pointer whitespace-nowrap"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Pending Screenshot Pill */}
          {attachedFile && (
            <div className="px-3 py-1.5 bg-[#DCF957]/40 border-t border-[#141513]/10 flex items-center justify-between text-[11px] font-mono text-[#141513]">
              <span className="truncate">Attached: {attachedFile.name}</span>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="text-[#141513] hover:text-[#DC2626] ml-2 cursor-pointer"
                aria-label="Remove attachment"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 border-t border-[#141513]/15 bg-white/75 flex items-center gap-1.5 shrink-0"
          >
            <input
              ref={filePickerRef}
              type="file"
              accept="image/*"
              onChange={handleSelectImage}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => filePickerRef.current?.click()}
              title="Attach screenshot for quick triage"
              aria-label="Attach image"
              className="w-9 h-9 rounded-xl bg-white hover:bg-[#EFEFE9] border border-[#141513]/20 text-[#5C5F58] hover:text-[#141513] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask simply or say 'open media scanner'..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#141513]/20 text-xs text-[#141513] placeholder:text-[#82857D] focus:outline-none focus:border-[#141513]"
            />
            <button
              type="submit"
              disabled={(!input.trim() && !attachedFile) || sending}
              aria-label="Send message"
              className="w-9 h-9 rounded-xl bg-[#141513] hover:bg-[#292B27] disabled:opacity-45 text-[#D4FA37] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Bottom-Right Launcher Pill */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-label="Open OrangeBot Website Guide"
        className="group inline-flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[#141513] hover:bg-[#242622] text-white border-[1.5px] border-[#141513] shadow-[4px_4px_0px_#D4FA37] transition-all active:scale-[0.97] cursor-pointer"
      >
        <div className="relative">
          <MiniOrangeBotFace className="w-7 h-7 transition-transform group-hover:scale-105" />
          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#D4FA37] border-2 border-[#141513]" />
        </div>
        <div className="text-left">
          <div className="text-xs font-bold leading-none">
            <span>{isOpen ? 'Close Guide' : 'Ask OrangeBot'}</span>
          </div>
          <div className="text-[9.5px] font-mono text-[#D4FA37] mt-0.5 leading-none">
            SITE GUIDE
          </div>
        </div>
      </button>
    </div>
  );
};
