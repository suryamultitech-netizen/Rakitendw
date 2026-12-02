import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import posterHeroImg from '../assets/images/poster_hijab_studio_1796206505282.jpg';
import brandLogoTransparent from '../assets/images/rakitendw-logo-transparent.png';
import { RakitenChatbotModal } from './RakitenChatbotModal';
import { ChatbotCharacterAvatar } from './ChatbotCharacterAvatar';
import { LanguageToggle } from './LanguageToggle';
import { useLanguage } from '../context/LanguageContext';

interface IntroPosterScreenProps {
  onEnter: () => void;
}

export function IntroPosterScreen({ onEnter }: IntroPosterScreenProps) {
  const [imageLoaded, setImageLoaded] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const { isEnglish } = useLanguage();

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#090C12] text-[#F8FAFC] flex flex-col justify-between">
      {/* Full-Bleed Studio Background Image — Kept Clean & Luminous */}
      <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
        {imageLoaded && (
          <img
            src={posterHeroImg}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImageLoaded(false)}
            className="w-full h-full object-cover object-[70%_center] sm:object-[66%_center]"
          />
        )}
        {/* Clean measured left-to-right scrim for crisp text legibility without obscuring the subject */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#090C12]/90 via-[#090C12]/62 to-[#090C12]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090C12]/70 via-transparent to-[#090C12]/30" />
      </div>

      {/* Minimal Header */}
      <header className="relative z-10 w-full max-w-[1320px] mx-auto px-5 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4 sm:gap-6">
        <div className="inline-flex items-center gap-3 shrink-0">
          <img
            src={brandLogoTransparent}
            alt="Logo RakitenDW.web.id"
            referrerPolicy="no-referrer"
            className="h-9 sm:h-10 w-auto object-contain select-none pointer-events-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          />
          <span className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap">
            RakitenDW<span className="text-[#C6F432]">.web.id</span>
          </span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <LanguageToggle variant="dark" />

          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="group inline-flex items-center gap-2.5 pl-2 pr-3.5 sm:pl-2 sm:pr-4 py-1.5 min-h-[40px] text-xs font-semibold text-white bg-[#0E7A48] hover:bg-[#0B663C] rounded-xl border border-white/15 shadow-[0_10px_24px_-10px_rgba(14,122,72,0.75)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6F432]"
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
      </header>

      {/* Clean, Focused Hero Centerpiece */}
      <main className="relative z-10 flex-1 flex items-center w-full max-w-[1320px] mx-auto px-5 sm:px-10 py-14 sm:py-16">
        <div className="w-full max-w-xl space-y-6">
          <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.25rem,4.6vw,3.75rem)] font-extrabold tracking-tight text-white leading-[1.08] text-balance">
            {isEnglish ? (
              <>
                Build Your Website,{' '}
                <span className="text-[#C6F432]">Fast &amp; Ready to Launch.</span>
              </>
            ) : (
              <>
                Bikin Website Sendiri,{' '}
                <span className="text-[#C6F432]">Cepat &amp; Terima Beres.</span>
              </>
            )}
          </h1>

          <p className="text-[15px] sm:text-base text-slate-200/90 leading-[1.68] max-w-md">
            {isEnglish ? (
              <>
                No coding and no separate hosting or domain hassle. Fill a quick form, upload a PDF,
                import LinkedIn, or paste your favorite{' '}
                <strong className="font-semibold text-white">Website Inspiration</strong> link.
              </>
            ) : (
              <>
                Tanpa coding dan tanpa ribet urus hosting atau domain terpisah. Isi data singkat,
                unggah PDF, atau masukkan alamat{' '}
                <strong className="font-semibold text-white">Inspirasi Website</strong> favoritmu.
              </>
            )}
          </p>

          <div className="pt-2 space-y-4">
            <button
              type="button"
              onClick={onEnter}
              className="group w-full sm:w-auto inline-flex items-center justify-center gap-3 px-7 py-3.5 min-h-[52px] text-sm sm:text-[15px] font-bold text-[#090C12] bg-[#C6F432] hover:bg-[#D6FF57] rounded-xl transition-[transform,background-color] duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shadow-[0_18px_40px_-16px_rgba(198,244,50,0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6F432]"
            >
              <span>{isEnglish ? 'Start Building Website' : 'Mulai Buat Website'}</span>
              <ArrowRight
                className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>

            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-300/85">
              <span>{isEnglish ? 'SME & Store' : 'UMKM'}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>Corporate</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>Personal Branding</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>{isEnglish ? 'ZIP Revision' : 'Revisi ZIP'}</span>
            </p>
          </div>
        </div>
      </main>

      {/* Quiet Single-Line Footer */}
      <footer className="relative z-10 w-full max-w-[1320px] mx-auto px-5 sm:px-10 pb-6 sm:pb-7">
        <div className="pt-4 border-t border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-300/80">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>{isEnglish ? 'No Coding' : 'Tanpa Coding'}</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span>{isEnglish ? 'Website Inspiration' : 'Inspirasi Website'}</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span>{isEnglish ? 'Hosting & Domain Included' : 'Hosting & Domain Beres'}</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span>{isEnglish ? 'Complete ZIP Package' : 'File ZIP Lengkap'}</span>
          </p>
          <p className="text-slate-400 shrink-0">&copy; 2026 Powered by RakitenDW</p>
        </div>
      </footer>

      <RakitenChatbotModal open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}
