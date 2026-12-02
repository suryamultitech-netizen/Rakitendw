import { useLanguage } from '../context/LanguageContext';

interface LanguageToggleProps {
  variant?: 'light' | 'dark';
}

/**
 * Minimalist typographic ID / EN language switcher designed to blend seamlessly
 * with the page surface directly to the left of the "Tanya Radha" button.
 */
export function LanguageToggle({ variant = 'light' }: LanguageToggleProps) {
  const { lang, setLang } = useLanguage();

  const isDark = variant === 'dark';

  return (
    <div
      role="group"
      aria-label={lang === 'id' ? 'Pilih Bahasa' : 'Select Language'}
      className="inline-flex items-center gap-1 select-none shrink-0"
    >
      <button
        type="button"
        onClick={() => setLang('id')}
        aria-pressed={lang === 'id'}
        title="Bahasa Indonesia"
        className={`relative px-1.5 py-1 text-[12px] sm:text-[13px] tracking-[0.06em] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
          isDark
            ? 'focus-visible:outline-[#C6F432]'
            : 'focus-visible:outline-[#1B5DA8]'
        } ${
          lang === 'id'
            ? isDark
              ? 'font-extrabold text-[#C6F432]'
              : 'font-extrabold text-[#0B1220]'
            : isDark
              ? 'font-medium text-white/55 hover:text-white/90'
              : 'font-medium text-slate-400 hover:text-slate-700'
        }`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        <span>ID</span>
        {lang === 'id' && (
          <span
            aria-hidden="true"
            className={`absolute left-1.5 right-1.5 -bottom-0.5 h-[2px] rounded-full ${
              isDark ? 'bg-[#C6F432]' : 'bg-[#0E7A48]'
            }`}
          />
        )}
      </button>

      <span
        aria-hidden="true"
        className={`text-[11px] font-light ${
          isDark ? 'text-white/30' : 'text-slate-300'
        }`}
      >
        /
      </span>

      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        title="English"
        className={`relative px-1.5 py-1 text-[12px] sm:text-[13px] tracking-[0.06em] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
          isDark
            ? 'focus-visible:outline-[#C6F432]'
            : 'focus-visible:outline-[#1B5DA8]'
        } ${
          lang === 'en'
            ? isDark
              ? 'font-extrabold text-[#C6F432]'
              : 'font-extrabold text-[#0B1220]'
            : isDark
              ? 'font-medium text-white/55 hover:text-white/90'
              : 'font-medium text-slate-400 hover:text-slate-700'
        }`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        <span>EN</span>
        {lang === 'en' && (
          <span
            aria-hidden="true"
            className={`absolute left-1.5 right-1.5 -bottom-0.5 h-[2px] rounded-full ${
              isDark ? 'bg-[#C6F432]' : 'bg-[#0E7A48]'
            }`}
          />
        )}
      </button>
    </div>
  );
}
