import { useLanguage } from '../context/LanguageContext';

export function BottomFreezeBar() {
  const { isEnglish } = useLanguage();
  return (
    <footer
      aria-label={isEnglish ? 'RakitenDW copyright' : 'Hak cipta RakitenDW'}
      className="sticky bottom-0 z-30 shrink-0 bg-[#0B1220]/96 backdrop-blur-md border-t border-white/10 text-slate-300"
    >
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 h-8 sm:h-9 flex items-center justify-center text-center">
        <p className="text-[11px] sm:text-xs text-slate-300/90 truncate">
          &copy; 2026 Powered by{' '}
          <span className="font-semibold text-white">RakitenDW</span>
        </p>
      </div>
    </footer>
  );
}
