import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import posterHeroImg from '../assets/images/poster_hijab_studio_1796206505282.jpg';
import brandLogoTransparent from '../assets/images/rakitendw-logo-transparent.png';
import { RakitenChatbotModal } from './RakitenChatbotModal';
import { ChatbotCharacterAvatar } from './ChatbotCharacterAvatar';

interface CtaInvitationOption {
  id: string;
  label: string;
  buttonText: string;
  teaser: string;
}

const INVITATION_OPTIONS: readonly CtaInvitationOption[] = [
  {
    id: 'gas',
    label: 'Siap Mulai',
    buttonText: 'Gas, Bikin Website Sekarang!',
    teaser: 'Pilih jalur UMKM, Corporate, atau Personal Branding — langsung jadi dalam hitungan menit.',
  },
  {
    id: 'intip',
    label: 'Masih Penasaran',
    buttonText: 'Penasaran, Intip Hasilnya Dulu',
    teaser: 'Coba lihat contoh website live & gonta-ganti 10 nuansa visual sesukamu sebelum putuskan.',
  },
  {
    id: 'naik-kelas',
    label: 'Upgrade Brand',
    buttonText: 'Bikin Brand-ku Naik Kelas',
    teaser: 'Biar usahamu makin dipercaya klien dengan tampilan profesional dan domain resmi.',
  },
  {
    id: 'karya',
    label: 'Pamer Karya',
    buttonText: 'Pamerin Karyaku ke Dunia',
    teaser: 'Ubah CV atau brosur PDF jadi halaman portofolio elegan yang siap dibagikan ke siapa saja.',
  },
];

interface IntroPosterScreenProps {
  onEnter: () => void;
}

export function IntroPosterScreen({ onEnter }: IntroPosterScreenProps) {
  const [selectedId, setSelectedId] = useState<string>(INVITATION_OPTIONS[0].id);
  const [imageLoaded, setImageLoaded] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);

  const activeOption =
    INVITATION_OPTIONS.find((item) => item.id === selectedId) ?? INVITATION_OPTIONS[0];

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#090C12] text-[#F8FAFC] flex flex-col justify-between">
      {/* Full-Bleed Editorial Poster Backdrop */}
      <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
        {imageLoaded && (
          <img
            src={posterHeroImg}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImageLoaded(false)}
            className="w-full h-full object-cover object-[72%_center] sm:object-[68%_center] scale-[1.01]"
          />
        )}
        {/* Measured Poster Scrim: deep obsidian left side for AAA contrast, luminous editorial right */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(9, 12, 18, 0.96) 0%, rgba(9, 12, 18, 0.88) 46%, rgba(9, 12, 18, 0.42) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 52% 48% at 12% 88%, rgba(198, 244, 50, 0.14) 0%, transparent 65%), radial-gradient(ellipse 46% 42% at 88% 12%, rgba(255, 107, 44, 0.18) 0%, transparent 60%)',
          }}
        />
      </div>

      {/* Minimal Poster Masthead */}
      <header className="relative z-10 w-full max-w-[1360px] mx-auto px-5 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-3 shrink-0">
          <img
            src={brandLogoTransparent}
            alt="Logo RakitenDW.web.id"
            referrerPolicy="no-referrer"
            className="h-10 sm:h-11 w-auto object-contain select-none pointer-events-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]"
          />
          <span
            className="text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            RakitenDW<span className="text-[#C6F432]">.web.id</span>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <p className="hidden md:flex items-center gap-2.5 text-xs font-medium text-slate-300/90 tracking-wide whitespace-nowrap">
            <span>UMKM</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span>Corporate</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span>Personal Branding</span>
          </p>

          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="group inline-flex items-center gap-2.5 pl-2 pr-3.5 sm:pl-2 sm:pr-4 py-1.5 min-h-[40px] text-xs font-semibold text-white bg-[#0E7A48] hover:bg-[#0B663C] rounded-xl border border-white/15 shadow-[0_10px_24px_-10px_rgba(14,122,72,0.8)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChatbotCharacterAvatar
              expression="greeting"
              size="xs"
              rounded="full"
              decorative
              className="ring-1 ring-white/80 shadow-xs transition-transform duration-150 group-hover:scale-105"
            />
            <span className="sm:hidden">Tanya Gratis</span>
            <span className="hidden sm:inline">Tanya Gratis, Jangan Sungkan</span>
          </button>
        </div>
      </header>

      {/* Main Full-Screen Poster Centerpiece */}
      <main className="relative z-10 flex-1 flex items-center w-full max-w-[1360px] mx-auto px-5 sm:px-10 py-10 sm:py-12">
        <div className="w-full max-w-2xl space-y-6 sm:space-y-7">
          <p className="text-sm sm:text-base font-semibold text-[#C6F432] tracking-wide">
            Masih jualan &amp; kenalin brand cuma modal link bio?
          </p>

          <h1
            className="font-extrabold tracking-tight text-white leading-[1.04] text-balance"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.35rem, 5.4vw, 4.35rem)',
            }}
          >
            Bisnismu Terlalu Keren Buat Nggak Punya{' '}
            <span className="text-[#C6F432]">Website Sendiri.</span>
          </h1>

          <p className="text-sm sm:text-lg text-slate-200/90 leading-relaxed max-w-xl">
            Nggak perlu jago coding atau ribet mikirin bayar hosting &amp; domain terpisah. Cukup
            isi cerita usahamu, unggah PDF brosur, atau masukkan alamat website favorit lewat fitur{' '}
            <strong className="text-white">Inspirasi Website</strong> — seluruh tampilan template
            otomatis mengikuti gaya referensimu, lengkap dengan file ZIP siap pakai.
          </p>

          {/* Interactive Pilihan Kata-Kata Ajakan */}
          <div className="pt-1 space-y-4">
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-slate-300/85">
                Pilih gaya ajakan yang paling cocok buatmu:
              </p>
              <div
                role="radiogroup"
                aria-label="Pilihan kalimat ajakan mulai membuat website"
                className="flex flex-wrap items-center gap-2"
              >
                {INVITATION_OPTIONS.map((option) => {
                  const active = option.id === activeOption.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedId(option.id)}
                      className={`px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-xl border transition-[background-color,color,border-color,transform] duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C6F432] ${
                        active
                          ? 'bg-[#FF6B2C] border-[#FF8A54] text-white shadow-[0_8px_22px_-10px_rgba(255,107,44,0.85)]'
                          : 'bg-white/8 border-white/15 text-slate-200 hover:bg-white/14 hover:border-white/30'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dominant Poster Primary CTA */}
            <div className="flex flex-col items-start gap-3 pt-1">
              <button
                type="button"
                onClick={onEnter}
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-3 px-7 sm:px-8 py-4 min-h-[54px] text-sm sm:text-base font-extrabold text-[#090C12] bg-[#C6F432] hover:bg-[#D6FF57] rounded-2xl transition-[transform,background-color] duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shadow-[0_20px_50px_-18px_rgba(198,244,50,0.75)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6F432]"
              >
                <span>{activeOption.buttonText}</span>
                <ArrowRight
                  className="w-5 h-5 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>

              <p className="text-xs sm:text-sm text-slate-300/90 max-w-lg leading-relaxed">
                {activeOption.teaser}
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Editorial Poster Footer Strip */}
      <footer className="relative z-10 w-full max-w-[1360px] mx-auto px-5 sm:px-10 pb-6 sm:pb-8">
        <div className="pt-5 border-t border-white/12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-xs">
          <div className="space-y-0.5">
            <p className="font-mono font-bold text-[#C6F432] tabular-nums">01 · Tanpa Coding</p>
            <p className="text-slate-300/85 leading-relaxed">
              Cukup isi kuesioner singkat atau unggah file PDF brosur / CV.
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="font-mono font-bold text-[#FF8A54] tabular-nums">
              02 · Inspirasi Website &amp; 10 Tema
            </p>
            <p className="text-slate-300/85 leading-relaxed">
              Masukkan alamat website favorit agar seluruh gaya template otomatis menyesuaikannya.
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="font-mono font-bold text-sky-300 tabular-nums">
              03 · Hosting &amp; Domain Beres
            </p>
            <p className="text-slate-300/85 leading-relaxed">
              Nggak perlu pusing bayar hosting dan domain terpisah — langsung siap online.
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="font-mono font-bold text-amber-300 tabular-nums">
              04 · Dapat File ZIP Lengkap
            </p>
            <p className="text-slate-300/85 leading-relaxed">
              Sudah termasuk file ZIP website, bebas kamu ubah sendiri kapan saja.
            </p>
          </div>
        </div>
      </footer>

      <RakitenChatbotModal open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}
