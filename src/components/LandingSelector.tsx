import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import type { AnySiteData, ThemeId, WebsiteTrack } from '../types/site';
import {
  CORPORATE_PRESETS,
  PERSONAL_PRESETS,
  TRACK_BY_ID,
  TRACK_LIST,
  UMKM_PRESETS,
} from '../data/presets';
import { buildLandingOnlyPreviewSrcDoc } from '../lib/siteGenerator';
import { TopBar } from './TopBar';
import { BottomFreezeBar } from './BottomFreezeBar';

interface LandingSelectorProps {
  onBackToIntro?: () => void;
  onSelectTrack: (track: WebsiteTrack, initialOptions?: { name?: string; theme?: ThemeId }) => void;
}

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Pilih Jalur',
    detail: 'Sesuai jenis website Anda',
  },
  {
    num: '02',
    title: 'Isi atau Unggah PDF',
    detail: 'Konten langsung terisi otomatis',
  },
  {
    num: '03',
    title: 'Finalisasi & Domain',
    detail: 'Pilih paket domain & siap online',
  },
] as const;

export function LandingSelector({ onBackToIntro, onSelectTrack }: LandingSelectorProps) {
  const [selectedTrack, setSelectedTrack] = useState<WebsiteTrack>('umkm');

  const activeMeta = TRACK_BY_ID[selectedTrack];

  const liveSampleSite = useMemo<AnySiteData>(() => {
    if (selectedTrack === 'corporate') {
      return CORPORATE_PRESETS[0].data;
    }
    if (selectedTrack === 'personal') {
      return PERSONAL_PRESETS[0].data;
    }
    return UMKM_PRESETS[0].data;
  }, [selectedTrack]);

  const landingPreviewSrcDoc = useMemo(
    () => buildLandingOnlyPreviewSrcDoc(liveSampleSite),
    [liveSampleSite]
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col studio-grid-bg text-[#0B1220]">
      {/* Frozen Top Header: Frameless Blended Logo + RakitenDW & WhatsApp Consultation CTA */}
      <TopBar onBackToLanding={onBackToIntro} maxWidthClass="max-w-[1440px]" />

      {/* Standalone Iconic Obsidian Cara Kerja Architectural Ribbon Directly Below Header */}
      <section
        aria-label="Cara kerja RakitenDW"
        className="shrink-0 bg-[#0B1220] text-white border-b border-white/10"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-2.5 flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-8">
          <span
            className="text-xs font-bold tracking-tight text-[#FF8A47] shrink-0 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Cara Kerja
          </span>

          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2 lg:gap-0 flex-1 lg:divide-x lg:divide-white/12">
            {WORKFLOW_STEPS.map((step, idx) => (
              <li
                key={step.num}
                className={`flex items-baseline gap-2.5 min-w-0 ${
                  idx > 0 ? 'lg:pl-6' : ''
                } ${idx < WORKFLOW_STEPS.length - 1 ? 'lg:pr-6' : ''}`}
              >
                <span className="font-mono text-xs font-bold text-[#60A5FA] tabular-nums shrink-0">
                  {step.num}
                </span>
                <div className="min-w-0 leading-snug truncate">
                  <span className="text-xs font-semibold text-white">
                    {step.title}
                  </span>
                  <span className="text-xs text-slate-400"> · {step.detail}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Single-Screen Desktop Asymmetric Studio Stage */}
      <main className="flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-4 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left Column: Expressive Headline + High-Contrast Interactive Track Selector */}
        <section className="lg:col-span-5 flex flex-col justify-center min-h-0 gap-4">
          <div className="shrink-0">
            <h1
              className="text-[#0B1220] font-extrabold tracking-tight leading-[1.06]"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.85rem, 2.85vw, 2.55rem)',
              }}
            >
              Kamu mau <span className="brand-text-gradient">buat web</span> untuk apa?
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-md">
              Klik salah satu jalur di bawah untuk melihat pratinjau langsung, lalu bangun websitemu
              dalam hitungan menit.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Kamu mau buat web untuk apa?"
            className="flex flex-col gap-3 min-h-0"
          >
            {TRACK_LIST.map((track) => {
              const isSelected = selectedTrack === track.id;
              return (
                <div
                  key={track.id}
                  role="radio"
                  tabIndex={0}
                  aria-checked={isSelected}
                  onClick={() => setSelectedTrack(track.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedTrack(track.id);
                    }
                  }}
                  className={`group relative rounded-2xl overflow-hidden border transition-[background-color,border-color,box-shadow,transform] duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5DA8] ${
                    isSelected
                      ? 'bg-[#0B1220] border-[#1B5DA8]/80 shadow-[0_22px_42px_-20px_rgba(11,18,32,0.62)]'
                      : 'bg-white/95 border-slate-200/95 hover:border-[#1B5DA8]/45 hover:bg-white hover:shadow-[0_12px_28px_-16px_rgba(27,93,168,0.28)]'
                  }`}
                >
                  {/* Selected State: Full-bleed atmospheric visual + obsidian-cobalt spotlight scrim */}
                  {isSelected ? (
                    <>
                      <img
                        src={track.illustrationBg}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover object-right scale-[1.03] opacity-90 pointer-events-none select-none transition-transform duration-500 ease-out"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#0B1220] via-[#0B1220]/90 to-[#1B5DA8]/35"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] brand-accent-bar pointer-events-none"
                      />
                    </>
                  ) : (
                    /* Unselected State: Crisp editorial alabaster surface with right-edge visual vignette */
                    <div
                      aria-hidden="true"
                      className="hidden sm:block absolute inset-y-0 right-0 w-[34%] overflow-hidden pointer-events-none"
                    >
                      <img
                        src={track.illustrationBg}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center opacity-80 group-hover:scale-105 group-hover:opacity-95 transition-all duration-300 select-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-white via-white/65 to-transparent" />
                    </div>
                  )}

                  {/* Card Content */}
                  <div className="relative z-10 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 max-w-[82%]">
                        <div
                          className={`flex items-center gap-2 text-xs ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              isSelected ? 'text-[#FF8A47]' : 'text-[#1B5DA8]'
                            }`}
                          >
                            {track.indexLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate font-medium">{track.shortRole}</span>
                        </div>
                        <h2
                          className={`mt-0.5 text-lg font-extrabold tracking-tight transition-colors ${
                            isSelected
                              ? 'text-white'
                              : 'text-[#0B1220] group-hover:text-[#1B5DA8]'
                          }`}
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {track.name}
                        </h2>
                        <p
                          className={`mt-0.5 text-xs leading-relaxed line-clamp-2 ${
                            isSelected ? 'text-slate-200/95' : 'text-slate-600'
                          }`}
                        >
                          {track.description}
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#F16A1B] border-[#FF9B5E] text-white shadow-xs'
                            : 'border-slate-300 bg-white/90 group-hover:border-[#1B5DA8]'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                    </div>

                    {/* Revealed Only When This Choice Is Selected */}
                    <AnimatePresence initial={false}>
                      {isSelected && (
                        <motion.div
                          key="selected-cta"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-[11.5px] text-slate-300 leading-snug max-w-[58%]">
                              {track.questionnaireSummary[0]}
                            </p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectTrack(track.id);
                              }}
                              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#F16A1B] hover:bg-[#DC5A0E] rounded-xl shadow-[0_8px_20px_-8px_rgba(241,106,27,0.85)] hover:-translate-y-px transition-[background-color,transform] duration-150 cursor-pointer shrink-0"
                            >
                              <span>Mulai Buat Web</span>
                              <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Column: Sculptural Obsidian Studio Showcase Frame (Landing-Page-Only, Zero Controls) */}
        <section
          aria-label={`Contoh Landing Page ${activeMeta.name}`}
          className="lg:col-span-7 flex flex-col min-h-[440px] lg:min-h-0"
        >
          <div className="relative flex-1 min-h-0 flex flex-col rounded-2xl bg-[#0B1220] border border-[#1E293B] overflow-hidden shadow-[0_28px_60px_-24px_rgba(11,18,32,0.45)]">
            {/* Subtle luminous cobalt & flame-orange studio ambient edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#1B5DA8]/22 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-[#F16A1B]/16 blur-3xl"
            />

            {/* Sleek Obsidian Studio Browser Header */}
            <div className="relative z-10 shrink-0 px-4 py-2.5 bg-[#0F172A]/90 border-b border-white/10 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                </div>
                <span className="font-mono font-medium text-slate-200 truncate">
                  rakitendw.id<span className="text-[#FF8A47]">{activeMeta.route}</span>
                </span>
              </div>
              <span className="whitespace-nowrap text-slate-400 font-medium">
                Contoh Landing Page · <strong className="text-white">{activeMeta.name}</strong>
              </span>
            </div>

            <div className="relative z-10 flex-1 min-h-0 p-2.5 sm:p-3 flex">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedTrack}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="flex-1 min-h-0 bg-white rounded-xl overflow-hidden ring-1 ring-white/15 shadow-lg"
                >
                  <iframe
                    title={`Contoh Landing Page ${activeMeta.name}`}
                    srcDoc={landingPreviewSrcDoc}
                    sandbox=""
                    className="w-full h-full border-0 bg-white block"
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>
      </main>

      {/* Frozen Obsidian Bottom Attribution Bar */}
      <BottomFreezeBar />
    </div>
  );
}
