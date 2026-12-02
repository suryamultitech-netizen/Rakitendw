import { useState } from 'react';
import type { WebsiteTrack } from '../types/site';
import brandLogoTransparent from '../assets/images/rakitendw-logo-transparent.png';
import { RakitenChatbotModal } from './RakitenChatbotModal';
import { ChatbotCharacterAvatar } from './ChatbotCharacterAvatar';
import { LanguageToggle } from './LanguageToggle';
import { useLanguage } from '../context/LanguageContext';

interface TopBarProps {
  onBackToLanding?: () => void;
  maxWidthClass?: string;
  activeTrack?: WebsiteTrack | null;
}

export function TopBar({
  onBackToLanding,
  maxWidthClass = 'max-w-[1600px]',
  activeTrack = null,
}: TopBarProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const { isEnglish } = useLanguage();

  const brandContent = (
    <div className="flex items-center gap-3 min-w-0">
      {/* Frameless transparent logo seamlessly integrated with subtle thin shadow */}
      <img
        src={brandLogoTransparent}
        alt="Logo RakitenDW.web.id"
        referrerPolicy="no-referrer"
        className="h-9 sm:h-11 w-auto object-contain shrink-0 select-none pointer-events-none drop-shadow-[0_3px_6px_rgba(11,18,32,0.16)]"
      />
      <div className="leading-tight min-w-0">
        <span
          className="block text-lg sm:text-[1.28rem] font-extrabold tracking-tight text-[#0B1220] whitespace-nowrap"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Rakiten<span className="brand-text-gradient">DW.web.id</span>
        </span>
        <span className="block text-[11px] sm:text-xs font-medium text-slate-600 mt-0.5 truncate">
          {isEnglish ? 'Effortless no-code website builder' : 'Cara cepat rebahan buat website'}
        </span>
      </div>
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-30 shrink-0 pro-header-surface border-b border-[#1B5DA8]/15 shadow-[0_8px_28px_-18px_rgba(11,26,51,0.28)]">
        {/* Dynamic cobalt-to-amber architectural accent edge */}
        <div className="h-[3px] w-full brand-accent-bar" aria-hidden="true" />
        <div
          className={`${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-10 h-15 sm:h-[64px] flex items-center justify-between gap-4`}
        >
          {onBackToLanding ? (
            <button
              type="button"
              onClick={onBackToLanding}
              title={isEnglish ? 'Back to home' : 'Kembali ke halaman awal'}
              className="text-left min-w-0 cursor-pointer rounded-lg transition-transform duration-150 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B5DA8]"
            >
              {brandContent}
            </button>
          ) : (
            <div className="min-w-0">{brandContent}</div>
          )}

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <LanguageToggle variant="light" />

            <button
              type="button"
              onClick={() => setChatOpen((prev) => !prev)}
              aria-expanded={chatOpen}
              className="group inline-flex items-center gap-2.5 pl-2.5 pr-3.5 sm:pl-2.5 sm:pr-5 py-1.5 min-h-[42px] text-xs sm:text-[13px] font-semibold text-white bg-gradient-to-r from-[#0E7A48] via-[#0F8456] to-[#0D6E5C] hover:from-[#0B663C] hover:to-[#0A5A4B] rounded-xl border border-white/15 shadow-[0_10px_22px_-10px_rgba(14,122,72,0.72)] hover:-translate-y-px transition-[background-color,transform,box-shadow] duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7A48]"
            >
              <ChatbotCharacterAvatar
                expression="greeting"
                size="xs"
                rounded="full"
                decorative
                className="ring-1 ring-white/80 shadow-xs transition-transform duration-150 group-hover:scale-105"
              />
              <span className="sm:hidden">{isEnglish ? 'Ask Radha' : 'Tanya Radha'}</span>
              <span className="hidden sm:inline">
                {isEnglish ? 'Ask Radha, Feel Free' : 'Tanya Radha, Jangan Sungkan'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <RakitenChatbotModal
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        activeTrack={activeTrack}
      />
    </>
  );
}
