import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  FolderArchive,
  Loader2,
  Upload,
} from 'lucide-react';
import type { AnySiteData, ThemeId, WebsiteTrack } from '../types/site';
import {
  CORPORATE_PRESETS,
  PERSONAL_PRESETS,
  TRACK_BY_ID,
  TRACK_LIST,
  UMKM_PRESETS,
} from '../data/presets';
import { buildLandingOnlyPreviewSrcDoc } from '../lib/siteGenerator';
import { inspectRevisionZipFile, type InspectedRevisionZip } from '../lib/revisionZip';
import { TopBar } from './TopBar';
import { BottomFreezeBar } from './BottomFreezeBar';
import { useLanguage } from '../context/LanguageContext';

type SelectorChoice = WebsiteTrack | 'revision';

interface LandingSelectorProps {
  onBackToIntro?: () => void;
  onSelectTrack: (track: WebsiteTrack, initialOptions?: { name?: string; theme?: ThemeId }) => void;
  onStartRevision: (inspectedZip: InspectedRevisionZip) => void;
}

const WORKFLOW_STEPS_ID = [
  {
    num: '01',
    title: 'Pilih Jalur atau Revisi',
    detail: 'Buat baru atau unggah ZIP lama',
  },
  {
    num: '02',
    title: 'Isi, Unggah PDF, atau Inspirasi URL',
    detail: 'Tempel alamat web favorit agar gaya template langsung menyesuaikan',
  },
  {
    num: '03',
    title: 'Finalisasi & Pembayaran',
    detail: 'Website siap online atau direvisi',
  },
] as const;

const WORKFLOW_STEPS_EN = [
  {
    num: '01',
    title: 'Choose Category or Revision',
    detail: 'Start fresh or upload an existing ZIP',
  },
  {
    num: '02',
    title: 'Fill Form, Upload PDF, or Inspiration URL',
    detail: 'Paste a reference website URL so the template matches its style',
  },
  {
    num: '03',
    title: 'Finalize & Payment',
    detail: 'Ready to launch or revise quickly',
  },
] as const;

const TRACK_COPY_EN: Record<
  WebsiteTrack,
  { name: string; shortRole: string; description: string; summary: string }
> = {
  umkm: {
    name: 'SME & Online Store',
    shortRole: 'Product Catalog · WhatsApp Order',
    description:
      'Showcase products, prices, shopping cart, and instant checkout straight to your WhatsApp.',
    summary: 'Includes product catalog, pricing, payment info & WhatsApp cart.',
  },
  corporate: {
    name: 'Corporate Profile',
    shortRole: 'Company Profile · Case Studies',
    description:
      'Executive company website with track record metrics, core services, client portfolio, and inquiry form.',
    summary: 'Directly paired with the Professional Package & custom domain email.',
  },
  personal: {
    name: 'Personal Branding',
    shortRole: 'Portfolio · LinkedIn Import',
    description:
      'Personal profile, focus areas, featured works, career timeline, plus automatic LinkedIn link import.',
    summary: 'Supports LinkedIn profile link import & CV/portfolio PDF upload.',
  },
};

export function LandingSelector({
  onBackToIntro,
  onSelectTrack,
  onStartRevision,
}: LandingSelectorProps) {
  const { lang, isEnglish } = useLanguage();
  const [selectedChoice, setSelectedChoice] = useState<SelectorChoice>('umkm');
  const [isInspectingZip, setIsInspectingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [isDraggingZip, setIsDraggingZip] = useState(false);
  const revisionFileInputRef = useRef<HTMLInputElement>(null);

  const workflowSteps = isEnglish ? WORKFLOW_STEPS_EN : WORKFLOW_STEPS_ID;
  const isRevisionSelected = selectedChoice === 'revision';
  const activeMeta = isRevisionSelected ? null : TRACK_BY_ID[selectedChoice];

  const liveSampleSite = useMemo<AnySiteData>(() => {
    if (selectedChoice === 'corporate') {
      return CORPORATE_PRESETS[0].data;
    }
    if (selectedChoice === 'personal') {
      return PERSONAL_PRESETS[0].data;
    }
    return UMKM_PRESETS[0].data;
  }, [selectedChoice]);

  const landingPreviewSrcDoc = useMemo(
    () => buildLandingOnlyPreviewSrcDoc(liveSampleSite, lang),
    [liveSampleSite, lang]
  );

  async function processRevisionZipFile(file: File) {
    setZipError(null);
    setIsInspectingZip(true);
    try {
      const inspected = await inspectRevisionZipFile(file, lang);
      onStartRevision(inspected);
    } catch (err) {
      setZipError(
        err instanceof Error
          ? err.message
          : isEnglish
            ? 'Failed to read ZIP file. Please ensure you upload the original .zip file from RakitenDW.'
            : 'Gagal membaca file ZIP. Pastikan Anda mengunggah file .zip asli dari RakitenDW.'
      );
    } finally {
      setIsInspectingZip(false);
    }
  }

  function handleRevisionInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void processRevisionZipFile(file);
  }

  function handleRevisionDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingZip(false);
    if (isInspectingZip) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void processRevisionZipFile(file);
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col studio-grid-bg text-[#0B1220]">
      {/* Hidden shared ZIP file picker for Revision option */}
      <input
        ref={revisionFileInputRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        onChange={handleRevisionInputChange}
        className="hidden"
        aria-label={
          isEnglish
            ? 'Upload your RakitenDW ZIP file for revision'
            : 'Unggah file ZIP hasil dari RakitenDW untuk revisi'
        }
      />

      {/* Frozen Top Header: Frameless Blended Logo + RakitenDW & WhatsApp Consultation CTA */}
      <TopBar onBackToLanding={onBackToIntro} maxWidthClass="max-w-[1440px]" />

      {/* Standalone Iconic Obsidian Cara Kerja Architectural Ribbon Directly Below Header */}
      <section
        aria-label={isEnglish ? 'How RakitenDW works' : 'Cara kerja RakitenDW'}
        className="shrink-0 bg-[#0B1220] text-white border-b border-white/10"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-2 flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-8">
          <span
            className="text-xs font-bold tracking-tight text-[#FF8A47] shrink-0 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isEnglish ? 'How It Works' : 'Cara Kerja'}
          </span>

          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2 lg:gap-0 flex-1 lg:divide-x lg:divide-white/12">
            {workflowSteps.map((step, idx) => (
              <li
                key={step.num}
                className={`flex items-baseline gap-2.5 min-w-0 ${
                  idx > 0 ? 'lg:pl-6' : ''
                } ${idx < workflowSteps.length - 1 ? 'lg:pr-6' : ''}`}
              >
                <span className="font-mono text-xs font-bold text-[#60A5FA] tabular-nums shrink-0">
                  {step.num}
                </span>
                <div className="min-w-0 leading-snug truncate">
                  <span className="text-xs font-semibold text-white">{step.title}</span>
                  <span className="text-xs text-slate-400"> · {step.detail}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Single-Screen Desktop Asymmetric Studio Stage */}
      <main className="flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-3.5 lg:py-4 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-stretch">
        {/* Left Column: Expressive Headline + 4 High-Contrast Interactive Options (3 Tracks + Revisi) */}
        <section className="lg:col-span-5 flex flex-col justify-center min-h-0 gap-3 lg:overflow-y-auto lg:pr-1">
          <div className="shrink-0">
            <h1
              className="text-[#0B1220] font-extrabold tracking-tight leading-[1.06]"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.7rem, 2.5vw, 2.3rem)',
              }}
            >
              {isEnglish ? (
                <>
                  What kind of <span className="brand-text-gradient">website</span> do you need?
                </>
              ) : (
                <>
                  Kamu mau <span className="brand-text-gradient">buat web</span> untuk apa?
                </>
              )}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md">
              {isEnglish ? (
                <>
                  Pick a category for a new website (complete with{' '}
                  <strong className="text-[#0B1220]">Website Inspiration</strong> to match any
                  reference URL), or choose <strong>Website Revision</strong> for existing clients.
                </>
              ) : (
                <>
                  Pilih kategori untuk buat website baru (dilengkapi fasilitas{' '}
                  <strong className="text-[#0B1220]">Inspirasi Website</strong> untuk meniru gaya
                  alamat website referensi), atau pilih <strong>Revisi Website</strong> untuk pelanggan
                  lama.
                </>
              )}
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label={
              isEnglish ? 'What kind of website do you need?' : 'Kamu mau buat web untuk apa?'
            }
            className="flex flex-col gap-2.5 min-h-0"
          >
            {TRACK_LIST.map((track) => {
              const isSelected = selectedChoice === track.id;
              return (
                <div
                  key={track.id}
                  role="radio"
                  tabIndex={0}
                  aria-checked={isSelected}
                  onClick={() => {
                    setSelectedChoice(track.id);
                    setZipError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedChoice(track.id);
                      setZipError(null);
                    }
                  }}
                  className={`group relative rounded-2xl overflow-hidden border transition-[background-color,border-color,box-shadow,transform] duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5DA8] ${
                    isSelected
                      ? 'bg-[#0B1220] border-[#1B5DA8]/80 shadow-[0_20px_38px_-20px_rgba(11,18,32,0.62)]'
                      : 'bg-white/95 border-slate-200/95 hover:border-[#1B5DA8]/45 hover:bg-white hover:shadow-[0_12px_26px_-16px_rgba(27,93,168,0.28)]'
                  }`}
                >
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

                  <div className="relative z-10 px-4 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 max-w-[84%]">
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
                          <span className="truncate font-medium">
                            {isEnglish ? TRACK_COPY_EN[track.id].shortRole : track.shortRole}
                          </span>
                        </div>
                        <h2
                          className={`mt-0.5 text-base sm:text-[1.06rem] font-extrabold tracking-tight transition-colors ${
                            isSelected
                              ? 'text-white'
                              : 'text-[#0B1220] group-hover:text-[#1B5DA8]'
                          }`}
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {isEnglish ? TRACK_COPY_EN[track.id].name : track.name}
                        </h2>
                        <p
                          className={`mt-0.5 text-xs leading-snug line-clamp-2 ${
                            isSelected ? 'text-slate-200/95' : 'text-slate-600'
                          }`}
                        >
                          {isEnglish ? TRACK_COPY_EN[track.id].description : track.description}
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
                          <div className="mt-2.5 pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2.5">
                            <p className="text-[11px] text-slate-300 leading-snug max-w-[56%]">
                              {isEnglish
                                ? TRACK_COPY_EN[track.id].summary
                                : track.questionnaireSummary[0]}
                            </p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectTrack(track.id);
                              }}
                              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#F16A1B] hover:bg-[#DC5A0E] rounded-xl shadow-[0_8px_20px_-8px_rgba(241,106,27,0.85)] hover:-translate-y-px transition-[background-color,transform] duration-150 cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              <span>{isEnglish ? 'Start Building' : 'Mulai Buat Web'}</span>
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

            {/* Option 04: Revisi Website (Pelanggan Lama dengan File ZIP dari RakitenDW) */}
            <div
              role="radio"
              tabIndex={0}
              aria-checked={isRevisionSelected}
              onClick={() => setSelectedChoice('revision')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedChoice('revision');
                }
              }}
              className={`group relative rounded-2xl overflow-hidden border transition-[background-color,border-color,box-shadow,transform] duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5DA8] ${
                isRevisionSelected
                  ? 'bg-gradient-to-br from-[#0B1A33] via-[#10294F] to-[#173D73] border-[#F16A1B]/75 shadow-[0_20px_38px_-20px_rgba(11,26,51,0.65)]'
                  : 'bg-white/95 border-slate-200/95 hover:border-[#F16A1B]/55 hover:bg-white hover:shadow-[0_12px_26px_-16px_rgba(241,106,27,0.25)]'
              }`}
            >
              {isRevisionSelected && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[2px] brand-accent-bar pointer-events-none"
                />
              )}

              <div className="relative z-10 px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 max-w-[86%]">
                    <div
                      className={`flex items-center gap-2 text-xs ${
                        isRevisionSelected ? 'text-sky-200/90' : 'text-slate-500'
                      }`}
                    >
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          isRevisionSelected ? 'text-[#FF9F43]' : 'text-[#F16A1B]'
                        }`}
                      >
                        04
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-medium">
                        {isEnglish
                          ? 'Existing Clients · Add Products / Edit'
                          : 'Pelanggan Lama · Tambah Produk / Edit'}
                      </span>
                    </div>
                    <h2
                      className={`mt-0.5 text-base sm:text-[1.06rem] font-extrabold tracking-tight transition-colors ${
                        isRevisionSelected
                          ? 'text-white'
                          : 'text-[#0B1220] group-hover:text-[#1B5DA8]'
                      }`}
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {isEnglish ? 'Website Revision' : 'Revisi Website'}
                    </h2>
                    <p
                      className={`mt-0.5 text-xs leading-snug line-clamp-2 ${
                        isRevisionSelected ? 'text-slate-200/95' : 'text-slate-600'
                      }`}
                    >
                      {isEnglish
                        ? 'Already have a RakitenDW ZIP package? Upload it to load all website data into the builder for fast updates.'
                        : 'Punya file ZIP hasil dari RakitenDW? Unggah untuk memuat seluruh data ke builder agar bisa langsung diedit sebelum pembayaran revisi.'}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      isRevisionSelected
                        ? 'bg-[#F16A1B] border-[#FF9B5E] text-white shadow-xs'
                        : 'border-slate-300 bg-white/90 group-hover:border-[#F16A1B]'
                    }`}
                  >
                    {isRevisionSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </div>

                <AnimatePresence initial={false}>
                  {isRevisionSelected && (
                    <motion.div
                      key="revision-cta"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2.5 pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2.5">
                        <p className="text-[11px] text-sky-100/85 leading-snug max-w-[54%]">
                          {isEnglish
                            ? 'All content, products & photos from your ZIP load automatically.'
                            : 'Semua konten, produk & foto dari ZIP otomatis dimuat ke builder.'}
                        </p>
                        <button
                          type="button"
                          disabled={isInspectingZip}
                          onClick={(e) => {
                            e.stopPropagation();
                            revisionFileInputRef.current?.click();
                          }}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#F16A1B] hover:bg-[#DC5A0E] disabled:opacity-70 rounded-xl shadow-[0_8px_20px_-8px_rgba(241,106,27,0.85)] hover:-translate-y-px transition-[background-color,transform] duration-150 cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          {isInspectingZip ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Upload className="w-4 h-4" aria-hidden="true" />
                          )}
                          <span>
                            {isInspectingZip
                              ? isEnglish
                                ? 'Loading ZIP...'
                                : 'Memuat Data ZIP...'
                              : isEnglish
                                ? 'Upload ZIP & Edit'
                                : 'Unggah ZIP & Edit di Builder'}
                          </span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Sculptural Obsidian Studio Showcase Frame (Live Preview OR Revision ZIP Uploader) */}
        <section
          aria-label={
            isRevisionSelected
              ? isEnglish
                ? 'Upload Website Revision ZIP File'
                : 'Unggah File ZIP Revisi Website'
              : isEnglish
                ? `${activeMeta ? TRACK_COPY_EN[activeMeta.id].name : 'SME'} Landing Page Preview`
                : `Contoh Landing Page ${activeMeta?.name ?? 'UMKM'}`
          }
          className="lg:col-span-7 flex flex-col min-h-[440px] lg:min-h-0"
        >
          <div className="relative flex-1 min-h-0 flex flex-col rounded-2xl bg-[#0B1220] border border-[#1E293B] overflow-hidden shadow-[0_28px_60px_-24px_rgba(11,18,32,0.45)]">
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
                  RakitenDW.web.id
                  <span className="text-[#FF8A47]">
                    {isRevisionSelected ? '/revisi' : activeMeta?.route}
                  </span>
                </span>
              </div>
              <span className="whitespace-nowrap text-slate-400 font-medium">
                {isRevisionSelected ? (
                  <>
                    {isEnglish ? 'Existing Clients' : 'Pelanggan Lama'} ·{' '}
                    <strong className="text-white">
                      {isEnglish ? 'Fast Revision Flow' : 'Alur Revisi Cepat'}
                    </strong>
                  </>
                ) : (
                  <>
                    {isEnglish ? 'Landing Page Preview' : 'Contoh Landing Page'} ·{' '}
                    <strong className="text-white">
                      {isEnglish && activeMeta
                        ? TRACK_COPY_EN[activeMeta.id].name
                        : activeMeta?.name}
                    </strong>
                  </>
                )}
              </span>
            </div>

            <div className="relative z-10 flex-1 min-h-0 p-2.5 sm:p-3 flex">
              <AnimatePresence mode="wait">
                {isRevisionSelected ? (
                  <motion.div
                    key="revision-stage"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="flex-1 min-h-0 bg-white rounded-xl overflow-y-auto ring-1 ring-white/15 shadow-lg p-6 sm:p-8 flex flex-col justify-between gap-6"
                  >
                    <div className="space-y-5">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[#1B5DA8]">
                          {isEnglish
                            ? 'For Existing RakitenDW.web.id Clients'
                            : 'Khusus Pelanggan Lama RakitenDW.web.id'}
                        </p>
                        <h2
                          className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B1220] leading-tight"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {isEnglish
                            ? 'Upload Your Website ZIP File to Revise'
                            : 'Unggah File ZIP Website Anda untuk Revisi'}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {isEnglish ? (
                            <>
                              Want to add products, change banners/backgrounds, or update copy on
                              your live site? Upload your original <strong>.zip</strong> package
                              from RakitenDW — all data loads directly into the{' '}
                              <strong>Builder</strong> before proceeding to{' '}
                              <strong>Revision Checkout</strong>.
                            </>
                          ) : (
                            <>
                              Ingin menambah produk baru, mengganti foto banner/background, atau
                              memperbarui informasi di website yang sudah jadi? Unggah file{' '}
                              <strong>.zip</strong> asli dari RakitenDW — seluruh data website Anda
                              otomatis dimuat ke <strong>Builder</strong> agar bisa langsung diubah
                              sebelum melanjutkan ke <strong>Pembayaran Revisi</strong>.
                            </>
                          )}
                        </p>
                      </div>

                      {/* Drag & Drop / Click ZIP Upload Zone */}
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingZip(true);
                        }}
                        onDragLeave={() => setIsDraggingZip(false)}
                        onDrop={handleRevisionDrop}
                        className={`rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center transition-colors ${
                          isDraggingZip
                            ? 'border-[#1B5DA8] bg-blue-50/70'
                            : 'border-slate-300 bg-slate-50/80 hover:border-[#1B5DA8] hover:bg-blue-50/35'
                        }`}
                      >
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-[#1B5DA8]">
                          {isInspectingZip ? (
                            <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                          ) : (
                            <FolderArchive className="w-6 h-6" aria-hidden="true" />
                          )}
                        </div>

                        <p
                          className="mt-4 text-sm sm:text-base font-bold text-[#0B1220]"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {isInspectingZip
                            ? isEnglish
                              ? 'Extracting ZIP data & photos into builder...'
                              : 'Mengekstrak data & foto dari file ZIP ke builder...'
                            : isEnglish
                              ? 'Drag & drop your ZIP file here, or click the button below'
                              : 'Tarik & lepas file ZIP di sini, atau klik tombol di bawah'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {isEnglish ? 'RakitenDW ZIP format (e.g. ' : 'Format file dari Admin/RakitenDW (mis. '}
                          <span className="font-mono text-slate-700">
                            Kopi-Nusantara-Paket-Ekonomis-1-Tahun.zip
                          </span>
                          ) · {isEnglish ? 'Max 25 MB' : 'Maksimal 25 MB'}
                        </p>

                        <div className="mt-5">
                          <button
                            type="button"
                            disabled={isInspectingZip}
                            onClick={() => revisionFileInputRef.current?.click()}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#1B5DA8] hover:bg-[#154A8A] disabled:opacity-65 rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-[0_10px_24px_-12px_rgba(27,93,168,0.75)]"
                          >
                            {isInspectingZip ? (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Upload className="w-4 h-4" aria-hidden="true" />
                            )}
                            <span>
                              {isInspectingZip
                                ? isEnglish
                                  ? 'Loading into Builder...'
                                  : 'Memuat Data ke Builder...'
                                : isEnglish
                                  ? 'Select ZIP File & Load into Builder'
                                  : 'Pilih File ZIP & Muat ke Builder'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {zipError && (
                        <div
                          role="alert"
                          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-900"
                        >
                          <AlertCircle
                            className="w-4 h-4 text-rose-700 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <p className="leading-relaxed">{zipError}</p>
                        </div>
                      )}
                    </div>

                    {/* Clean Auto-Routing Code Reference & Per-Track Revision Rates */}
                    <div className="pt-4 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-mono font-bold text-[#1B5DA8]">...-umkm.zip</p>
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {isEnglish ? 'Rp 30,000 / change' : 'Rp 30.000 / perubahan'}
                        </p>
                        <p className="text-slate-600">
                          {isEnglish
                            ? 'Automatically routes to SME Revision Checkout.'
                            : 'Otomatis masuk ke Pembayaran Revisi jalur UMKM.'}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p className="font-mono font-bold text-[#1B5DA8]">...-corporate.zip</p>
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {isEnglish ? 'Rp 100,000 / change' : 'Rp 100.000 / perubahan'}
                        </p>
                        <p className="text-slate-600">
                          {isEnglish
                            ? 'Automatically routes to Corporate Revision Checkout.'
                            : 'Otomatis masuk ke Pembayaran Revisi jalur Corporate.'}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p className="font-mono font-bold text-[#1B5DA8]">...-personal.zip</p>
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {isEnglish ? 'Rp 50,000 / change' : 'Rp 50.000 / perubahan'}
                        </p>
                        <p className="text-slate-600">
                          {isEnglish
                            ? 'Automatically routes to Personal Branding Revision Checkout.'
                            : 'Otomatis masuk ke Pembayaran Revisi jalur Personal Branding.'}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={selectedChoice}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="flex-1 min-h-0 bg-white rounded-xl overflow-hidden ring-1 ring-white/15 shadow-lg"
                  >
                    <iframe
                      title={
                        isEnglish
                          ? `${activeMeta ? TRACK_COPY_EN[activeMeta.id].name : 'SME'} Landing Page Preview`
                          : `Contoh Landing Page ${activeMeta?.name ?? 'UMKM'}`
                      }
                      srcDoc={landingPreviewSrcDoc}
                      sandbox=""
                      className="w-full h-full border-0 bg-white block"
                    />
                  </motion.div>
                )}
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
