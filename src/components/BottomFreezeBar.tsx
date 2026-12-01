const LINKEDIN_URL = 'https://www.linkedin.com/in/rohmatarif';

export function BottomFreezeBar() {
  return (
    <footer
      aria-label="Kredit pengembang"
      className="sticky bottom-0 z-30 shrink-0 bg-[#0B1220]/96 backdrop-blur-md border-t border-white/10 text-slate-300"
    >
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 h-8 sm:h-9 flex items-center justify-center text-center">
        <p className="text-[11px] sm:text-xs text-slate-300/90 truncate">
          Build and enhance by{' '}
          <a
            href={LINKEDIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#60A5FA] hover:text-[#FF8A47] underline underline-offset-2 decoration-white/25 hover:decoration-[#FF8A47] transition-colors"
          >
            {LINKEDIN_URL}
          </a>
        </p>
      </div>
    </footer>
  );
}
