import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { WebsiteTrack } from '../types/site';
import { sendRakitenChatMessage, type ClientChatMessage } from '../lib/geminiClient';
import brandLogoTransparent from '../assets/images/rakitendw-logo-transparent.png';

const ADMIN_WA_CONSULT_URL =
  'https://wa.me/6281230447408?text=' +
  encodeURIComponent(
    'Halo Admin RakitenDW, saya ingin konsultasi lebih lanjut mengenai pembuatan website di RakitenDW.web.id.'
  );

const QUICK_PROMPTS: readonly string[] = [
  'Bedanya Paket Ekonomis & Professional apa saja?',
  'Bagaimana cara kerja fitur Inspirasi Website?',
  'Bagaimana cara revisi website dari file ZIP?',
  'Apa saja pilihan domain & berapa biayanya?',
];

const INITIAL_ASSISTANT_MESSAGE: ClientChatMessage = {
  role: 'model',
  text:
    'Halo! Saya Asisten RakitenDW.web.id. Silakan tanya apa saja seputar cara membuat website UMKM, Corporate, atau Personal Branding, fitur Inspirasi Website, pilihan domain Ekonomis/Professional, atau cara revisi file ZIP. Jangan sungkan ya!',
};

interface RakitenChatbotModalProps {
  open: boolean;
  onClose: () => void;
  activeTrack?: WebsiteTrack | null;
}

export function RakitenChatbotModal({
  open,
  onClose,
  activeTrack = null,
}: RakitenChatbotModalProps) {
  const [messages, setMessages] = useState<ClientChatMessage[]>([INITIAL_ASSISTANT_MESSAGE]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const container = scrollRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, isSending, open]);

  if (!open) return null;

  async function submitQuestion(rawText: string) {
    const cleaned = rawText.trim();
    if (!cleaned || isSending) return;

    const nextHistory: ClientChatMessage[] = [
      ...messages,
      { role: 'user', text: cleaned },
    ];
    setMessages(nextHistory);
    setInputValue('');
    setErrorText(null);
    setIsSending(true);

    try {
      const reply = await sendRakitenChatMessage(nextHistory, activeTrack ?? undefined);
      setMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'Maaf, asisten sedang sibuk. Anda bisa mencoba lagi atau hubungi Admin via WhatsApp.'
      );
    } finally {
      setIsSending(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(inputValue);
  }

  function handleResetConversation() {
    if (isSending) return;
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
    setErrorText(null);
    setInputValue('');
  }

  return (
    <>
      {/* Light backdrop on mobile & subtle dismiss area */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-[#0B1220]/35 backdrop-blur-[2px] sm:bg-transparent sm:backdrop-blur-none"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Asisten Pendamping RakitenDW"
        className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 w-[min(420px,calc(100vw-1.5rem))] h-[min(620px,calc(100vh-2rem))] rounded-2xl bg-white border border-slate-200 shadow-[0_28px_70px_-18px_rgba(11,18,32,0.45)] flex flex-col overflow-hidden text-[#0B1220]"
      >
        {/* Header */}
        <div className="shrink-0 bg-[#0B1A33] text-white px-4 py-3.5 border-b border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={brandLogoTransparent}
                alt="RakitenDW"
                referrerPolicy="no-referrer"
                className="h-8 w-auto object-contain shrink-0 select-none pointer-events-none"
              />
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <h2
                    className="text-sm font-extrabold tracking-tight text-white truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Asisten RakitenDW
                  </h2>
                  <Sparkles className="w-3.5 h-3.5 text-[#F3D185] shrink-0" aria-hidden="true" />
                </div>
                <p className="text-[11px] text-slate-300 truncate">
                  Tanya gratis &amp; panduan buat website
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetConversation}
                disabled={isSending}
                title="Mulai percakapan baru"
                aria-label="Mulai percakapan baru"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Tutup jendela bantuan"
                aria-label="Tutup jendela bantuan"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-300 truncate">
              Butuh bantuan langsung manusia?
            </span>
            <a
              href={ADMIN_WA_CONSULT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#C6F432] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chat Admin WA</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Message List */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/70"
        >
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={`${msg.role}-${idx}`}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line break-words ${
                    isUser
                      ? 'bg-[#1B5DA8] text-white rounded-br-sm shadow-xs'
                      : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-sm shadow-xs'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })}

          {/* Starter Question Buttons (shown when conversation only has greeting) */}
          {messages.length === 1 && !isSending && (
            <div className="pt-1 space-y-2">
              <p className="text-[11px] font-semibold text-slate-500">
                Pertanyaan yang sering ditanyakan:
              </p>
              <div className="flex flex-col gap-1.5">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void submitQuestion(prompt)}
                    className="text-left px-3 py-2 text-xs font-medium text-[#0B1A33] bg-white hover:bg-blue-50/70 border border-slate-200 hover:border-[#1B5DA8]/45 rounded-xl transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isSending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-white border border-slate-200 text-xs text-slate-600 shadow-xs">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1B5DA8]" aria-hidden="true" />
                <span>Sedang menyiapkan arahan untuk Anda...</span>
              </div>
            </div>
          )}

          {errorText && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-900"
            >
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">{errorText}</p>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleFormSubmit}
          className="shrink-0 p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={isSending}
            maxLength={600}
            placeholder="Tulis pertanyaan seputar pembuatan website..."
            aria-label="Tulis pertanyaan untuk Asisten RakitenDW"
            className="flex-1 min-w-0 px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-slate-50/60 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1B5DA8]"
          />
          <button
            type="submit"
            disabled={isSending || !inputValue.trim()}
            aria-label="Kirim pertanyaan"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0E7A48] hover:bg-[#0B663C] disabled:bg-slate-300 text-white transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </form>
      </aside>
    </>
  );
}
