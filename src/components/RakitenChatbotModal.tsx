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
import {
  ChatbotCharacterAvatar,
  type ChatbotExpression,
} from './ChatbotCharacterAvatar';
import { FormattedChatMessage } from './FormattedChatMessage';
import { useLanguage, type AppLanguage } from '../context/LanguageContext';

const ADMIN_WA_CONSULT_URL_ID =
  'https://wa.me/6281230447408?text=' +
  encodeURIComponent(
    'Halo Admin RakitenDW, saya mau konsultasi santai nih soal bikin website di RakitenDW.web.id.'
  );

const ADMIN_WA_CONSULT_URL_EN =
  'https://wa.me/6281230447408?text=' +
  encodeURIComponent(
    'Hi RakitenDW Admin, I would love to chat about building a website on RakitenDW.web.id.'
  );

const QUICK_PROMPTS_BY_LANG: Record<AppLanguage, readonly string[]> = {
  id: [
    'Bedanya Paket Ekonomis & Professional apa ya?',
    'Fitur Inspirasi Website itu cara pakainya gimana?',
    'Kalau mau revisi website dari file ZIP caranya gimana?',
    'Pilihan domainnya apa aja & harganya berapa?',
  ],
  en: [
    'What is the difference between Economy & Professional packages?',
    'How does the Website Inspiration feature work?',
    'How do I revise my website using a ZIP file?',
    'Which domain extensions are available & how much are they?',
  ],
};

const INITIAL_ASSISTANT_MESSAGE_BY_LANG: Record<AppLanguage, ClientChatMessage> = {
  id: {
    role: 'model',
    text: [
      'Halo Kak! Kenalin, **Radha** asisten pendamping **RakitenDW.web.id**. Santai aja ya, Radha siap nemenin Kakak bikin website dari awal sampai beres.',
      '',
      '**Kakak bisa tanya ke Radha soal:**',
      '- Pilihan jalur **UMKM**, **Corporate**, atau **Personal Branding** (termasuk impor **LinkedIn**)',
      '- Fitur **Inspirasi Website** & **Import PDF** otomatis',
      '- Harga paket, pilihan domain, atau cara **Revisi file ZIP**',
      '',
      'Langsung ketik pertanyaan Kakak di bawah, atau klik contoh pertanyaan cepat ini ya!',
    ].join('\n'),
  },
  en: {
    role: 'model',
    text: [
      'Hi there! Meet **Radha**, your friendly guide at **RakitenDW.web.id**. Relax and take it easy — Radha is here to help you build your website from start to launch.',
      '',
      '**Feel free to ask Radha about:**',
      '- Choosing **SME/Store**, **Corporate**, or **Personal Branding** (including **LinkedIn** import)',
      '- Using **Website Inspiration** & auto **PDF Import**',
      '- Package pricing, domain extensions, or **ZIP File Revisions**',
      '',
      'Type your question below anytime, or pick one of these quick questions!',
    ].join('\n'),
  },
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
  const { lang, isEnglish } = useLanguage();
  const [messages, setMessages] = useState<ClientChatMessage[]>(() => [
    INITIAL_ASSISTANT_MESSAGE_BY_LANG[lang],
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep greeting synced when language switches before the user starts chatting
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].role === 'model') {
        return [INITIAL_ASSISTANT_MESSAGE_BY_LANG[lang]];
      }
      return prev;
    });
  }, [lang]);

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

  const quickPrompts = QUICK_PROMPTS_BY_LANG[lang];
  const adminWaUrl = isEnglish ? ADMIN_WA_CONSULT_URL_EN : ADMIN_WA_CONSULT_URL_ID;

  const headerExpression: ChatbotExpression = isSending
    ? 'thinking'
    : errorText
      ? 'thinking'
      : inputValue.trim().length > 0
        ? 'attentive'
        : messages.length > 1
          ? 'happy'
          : 'greeting';

  const headerSubtitle = isSending
    ? isEnglish
      ? 'One moment, Radha is getting the details...'
      : 'Sebentar ya Kak, Radha siapin infonya dulu...'
    : inputValue.trim().length > 0
      ? isEnglish
        ? 'Radha is reading your question...'
        : 'Radha lagi nyimak pertanyaan Kakak nih...'
      : isEnglish
        ? 'Chat casually with Radha · RakitenDW.web.id'
        : 'Ngobrol santai bareng Radha · RakitenDW.web.id';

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
      const reply = await sendRakitenChatMessage(nextHistory, activeTrack ?? undefined, lang);
      setMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : isEnglish
            ? 'Sorry, Radha is a little busy right now. Please try again shortly or reach Admin on WhatsApp!'
            : 'Maaf ya Kak, Radha lagi agak sibuk nih. Coba kirim ulang sebentar lagi atau langsung chat Admin via WhatsApp ya!'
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
    setMessages([INITIAL_ASSISTANT_MESSAGE_BY_LANG[lang]]);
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
        aria-label={isEnglish ? 'Radha, RakitenDW Friendly Assistant' : 'Radha, Asisten Pendamping RakitenDW'}
        className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 w-[min(452px,calc(100vw-1.5rem))] h-[min(660px,calc(100vh-2rem))] rounded-2xl bg-white border border-slate-200 shadow-[0_28px_70px_-18px_rgba(11,18,32,0.45)] flex flex-col overflow-hidden text-[#0B1220] antialiased"
      >
        {/* Header with live reactive chatbot character */}
        <div className="shrink-0 bg-[#0B1A33] text-white px-4 py-3.5 border-b border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ChatbotCharacterAvatar
                expression={headerExpression}
                size="lg"
                rounded="full"
                className="ring-2 ring-[#93C5FD]/75 shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
              />
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <h2
                    className="text-[15px] font-bold tracking-tight text-white truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Radha · RakitenDW
                  </h2>
                  <Sparkles className="w-3.5 h-3.5 text-[#F3D185] shrink-0" aria-hidden="true" />
                </div>
                <p className="text-[12px] font-normal text-sky-100/90 truncate mt-0.5">
                  {headerSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetConversation}
                disabled={isSending}
                title={isEnglish ? 'Start new chat' : 'Mulai obrolan baru'}
                aria-label={isEnglish ? 'Start new chat' : 'Mulai obrolan baru'}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onClose}
                title={isEnglish ? 'Close help window' : 'Tutup jendela bantuan'}
                aria-label={isEnglish ? 'Close help window' : 'Tutup jendela bantuan'}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-[12px]">
            <span className="text-slate-300 font-normal truncate">
              {isEnglish ? 'Want to talk directly with Admin?' : 'Mau ngobrol langsung sama Admin?'}
            </span>
            <a
              href={adminWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#C6F432] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEnglish ? 'WhatsApp Admin' : 'Chat Admin WA'}</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Message List */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#F6F9FC]"
        >
          {/* Compact Character Welcome Card on initial greeting */}
          {messages.length === 1 && !isSending && (
            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-br from-[#EFF6FF] via-white to-[#F0F9FF] border border-[#BFDBFE]/80 shadow-xs">
              <ChatbotCharacterAvatar
                expression="happy"
                size="xl"
                rounded="2xl"
                className="ring-2 ring-white shadow-sm"
              />
              <div className="min-w-0">
                <p
                  className="text-[14px] font-bold text-[#0B1A33] leading-snug tracking-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {isEnglish ? 'Hi there, meet Radha!' : 'Hai Kak, kenalin Radha!'}
                </p>
                <p className="text-[12.5px] font-normal text-slate-600 leading-[1.55] mt-1">
                  {isEnglish
                    ? "Don't hesitate — ask Radha anything about packages, domains, or how to get started."
                    : 'Nggak perlu sungkan ya — tanya ke Radha apa aja soal paket, domain, atau cara pakainya.'}
                </p>
              </div>
            </div>
          )}

          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const assistantExpression: ChatbotExpression =
              idx === 0 ? 'greeting' : 'happy';

            return (
              <div
                key={`${msg.role}-${idx}`}
                className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <ChatbotCharacterAvatar
                    expression={assistantExpression}
                    size="sm"
                    rounded="full"
                    decorative
                    className="ring-1 ring-[#93C5FD]/80 shadow-xs mb-0.5"
                  />
                )}
                <div
                  className={`rounded-2xl px-4 py-3 shadow-xs ${
                    isUser
                      ? 'max-w-[82%] bg-[#1B5DA8] text-white rounded-br-sm'
                      : 'max-w-[86%] bg-white text-slate-700 border border-slate-200/90 rounded-bl-sm'
                  }`}
                >
                  <FormattedChatMessage text={msg.text} isUser={isUser} />
                </div>
              </div>
            );
          })}

          {/* Starter Question Buttons (shown when conversation only has greeting) */}
          {messages.length === 1 && !isSending && (
            <div className="pt-1 space-y-2">
              <p className="text-[12px] font-semibold text-slate-500">
                {isEnglish
                  ? 'Or pick a quick question below:'
                  : 'Atau pilih pertanyaan cepat ini ya, Kak:'}
              </p>
              <div className="flex flex-col gap-2">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void submitQuestion(prompt)}
                    className="text-left px-3.5 py-2.5 text-[13px] font-medium leading-snug text-[#0B1A33] bg-white hover:bg-blue-50/75 border border-slate-200 hover:border-[#1B5DA8]/45 rounded-xl transition-colors cursor-pointer shadow-[0_1px_2px_rgba(11,18,32,0.03)]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isSending && (
            <div className="flex items-end gap-2.5 justify-start">
              <ChatbotCharacterAvatar
                expression="thinking"
                size="sm"
                rounded="full"
                decorative
                className="ring-1 ring-[#93C5FD]/80 shadow-xs mb-0.5"
              />
              <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-bl-sm px-4 py-3 bg-white border border-slate-200 text-[13.5px] font-medium text-slate-600 shadow-xs">
                <Loader2 className="w-4 h-4 animate-spin text-[#1B5DA8]" aria-hidden="true" />
                <span>
                  {isEnglish
                    ? 'Hold on, Radha is preparing the answer...'
                    : 'Sebentar ya Kak, Radha siapin jawabannya...'}
                </span>
              </div>
            </div>
          )}

          {errorText && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-[13px] font-medium text-rose-900"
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
            placeholder={
              isEnglish
                ? 'Type your question for Radha here...'
                : 'Ketik pertanyaan untuk Radha di sini ya, Kak...'
            }
            aria-label={isEnglish ? 'Type your question for Radha' : 'Ketik pertanyaan untuk Radha'}
            className="flex-1 min-w-0 px-3.5 py-2.5 text-[13.5px] sm:text-[14px] font-normal rounded-xl border border-slate-300 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1B5DA8]"
          />
          <button
            type="submit"
            disabled={isSending || !inputValue.trim()}
            aria-label={isEnglish ? 'Send question' : 'Kirim pertanyaan'}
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
