import { MessageCircle } from 'lucide-react';

const CONSULTATION_WA_URL =
  'https://wa.me/6281230447408?text=' +
  encodeURIComponent('Halo Rakiten aku mau bikin website bisa aku tanya beberapa hal?');

const BRAND_LOGO_PATH = '/assets/aistudio/image_9a12fb6c_b55c4b37.jpg';

interface TopBarProps {
  onBackToLanding?: () => void;
  maxWidthClass?: string;
}

export function TopBar({ onBackToLanding, maxWidthClass = 'max-w-[1600px]' }: TopBarProps) {
  const brandContent = (
    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
      {/* Frameless blended logo — zero box, border, or shadow; blends seamlessly onto the shaded header via mix-blend-multiply */}
      <span className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center shrink-0 overflow-hidden">
        <img
          src={BRAND_LOGO_PATH}
          alt="Logo RakitenDW"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain scale-[1.55] -translate-y-[2%] mix-blend-multiply select-none pointer-events-none"
        />
      </span>
      <div className="leading-tight min-w-0">
        <span
          className="block text-lg sm:text-[1.22rem] font-extrabold tracking-tight text-[#0B1220]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Rakiten<span className="text-[#154A8A]">DW</span>
        </span>
        <span className="block text-[11px] sm:text-xs font-medium text-slate-700 mt-0.5 truncate">
          Cara cepat rebahan buat website
        </span>
      </div>
    </div>
  );

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-gradient-to-b from-[#D2DCE9] to-[#C4D1E2] border-b border-[#AABBD0] shadow-[0_6px_20px_-14px_rgba(11,18,32,0.3)]">
      {/* Razor-thin signature cobalt-to-orange brand hairline */}
      <div className="h-[2.5px] w-full brand-accent-bar" aria-hidden="true" />
      <div
        className={`${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-10 h-14 sm:h-[60px] flex items-center justify-between gap-4`}
      >
        {onBackToLanding ? (
          <button
            type="button"
            onClick={onBackToLanding}
            title="Kembali ke halaman awal"
            className="text-left min-w-0 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#154A8A]"
          >
            {brandContent}
          </button>
        ) : (
          <div className="min-w-0">{brandContent}</div>
        )}

        <a
          href={CONSULTATION_WA_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-[13px] font-semibold text-white bg-[#0F7A43] hover:bg-[#0C6537] rounded-xl shadow-[0_6px_18px_-8px_rgba(15,122,67,0.65)] hover:-translate-y-px transition-[background-color,transform,box-shadow] duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F7A43]"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Konsultasikan ke kami</span>
        </a>
      </div>
    </header>
  );
}
