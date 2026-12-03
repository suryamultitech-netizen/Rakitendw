import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Linkedin,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { PersonalSiteData, ThemeId } from '../types/site';
import { PERSONAL_PRESETS, THEMES } from '../data/presets';
import { normalizeWhatsAppNumber } from '../lib/siteGenerator';
import {
  importLinkedInProfileWithGemini,
  type LinkedInImportResult,
} from '../lib/geminiClient';
import { useLanguage } from '../context/LanguageContext';

interface LinkedInImportCardProps {
  site: PersonalSiteData;
  onApplySite: (nextSite: PersonalSiteData) => void;
  onFocusPreviewSection?: (sectionId: string) => void;
  onJumpToQuestionnaire?: () => void;
  onJumpToWorksTab?: () => void;
  variant?: 'compact' | 'full';
}

const VALID_THEMES: ThemeId[] = THEMES.map((t) => t.id);
const PRESET_FULL_NAMES = new Set(PERSONAL_PRESETS.map((p) => p.data.fullName.trim().toLowerCase()));

function isPlaceholderLinkedIn(url: string): boolean {
  const trimmed = url.trim().toLowerCase().replace(/\/+$/, '');
  return (
    !trimmed ||
    trimmed === 'https://linkedin.com' ||
    trimmed === 'https://www.linkedin.com' ||
    trimmed === 'http://linkedin.com' ||
    trimmed === 'http://www.linkedin.com' ||
    trimmed.includes('/in/nadia-kusuma') ||
    trimmed.includes('/in/nama-anda')
  );
}

function resolveThemeId(raw: string, fallback: ThemeId): ThemeId {
  if (VALID_THEMES.includes(raw as ThemeId)) {
    return raw as ThemeId;
  }
  return fallback;
}

export function LinkedInImportCard({
  site,
  onApplySite,
  onFocusPreviewSection,
  onJumpToQuestionnaire,
  onJumpToWorksTab,
  variant = 'compact',
}: LinkedInImportCardProps) {
  const { isEnglish } = useLanguage();
  const [urlInput, setUrlInput] = useState(() =>
    isPlaceholderLinkedIn(site.linkedinUrl) ? '' : site.linkedinUrl
  );
  const [profileText, setProfileText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastImport, setLastImport] = useState<{
    foundPublicData: boolean;
    summary: string;
    stats: string;
    filledSections: string[];
    sourceLinks: Array<{ title: string; uri: string }>;
  } | null>(null);

  function mergeResultIntoSite(result: LinkedInImportResult): {
    nextSite: PersonalSiteData;
    stats: string;
    filledSections: string[];
  } {
    const now = Date.now();
    const extractedWa = normalizeWhatsAppNumber(result.whatsappNumber || '');
    const isCurrentlyPresetSample = PRESET_FULL_NAMES.has(site.fullName.trim().toLowerCase());
    const replaceSample = result.foundPublicData && isCurrentlyPresetSample;

    const nextTheme = result.foundPublicData
      ? resolveThemeId(result.recommendedTheme, site.theme)
      : site.theme;

    const focusAreas =
      result.focusAreas.length > 0
        ? result.focusAreas.slice(0, 3).map((item, idx) => ({
            id: `li-fa-${now}-${idx}`,
            title: item.title,
            description: item.description,
          }))
        : replaceSample
          ? []
          : site.focusAreas;

    const skills =
      result.skills.length > 0
        ? result.skills.slice(0, 12)
        : replaceSample
          ? []
          : site.skills;

    const works =
      result.works.length > 0
        ? result.works.slice(0, 6).map((w, idx) => ({
            id: `li-w-${now}-${idx}`,
            title: w.title,
            category: w.category || (isEnglish ? 'Project' : 'Proyek'),
            year: w.year || '',
            role: w.role || '',
            summary: w.summary || '',
            outcome: w.outcome || '',
            linkUrl: w.linkUrl || undefined,
          }))
        : replaceSample
          ? []
          : site.works;

    const experiences =
      result.experiences.length > 0
        ? result.experiences.slice(0, 6).map((ex, idx) => ({
            id: `li-ex-${now}-${idx}`,
            period: ex.period || '',
            role: ex.role || '',
            organization: ex.organization || '',
            highlight: ex.highlight || '',
          }))
        : replaceSample
          ? []
          : site.experiences;

    const incomingCollabTypes = Array.isArray(result.collaborationTypes)
      ? result.collaborationTypes.filter(Boolean).slice(0, 5)
      : [];

    const nextSite: PersonalSiteData = {
      ...site,
      linkedinUrl: result.linkedinUrl || site.linkedinUrl,
      fullName: result.fullName || site.fullName,
      roleTitle: result.roleTitle || (replaceSample ? '' : site.roleTitle),
      location: result.location || (replaceSample ? '' : site.location),
      availability: result.availability || site.availability,
      headline: result.headline || (replaceSample ? '' : site.headline),
      bio: result.bio || (replaceSample ? '' : site.bio),
      portraitImage: result.portraitImage || site.portraitImage,
      ctaLabel: result.foundPublicData && result.ctaLabel ? result.ctaLabel : site.ctaLabel,
      email: result.email || (replaceSample ? '' : site.email),
      instagramHandle: result.instagramHandle || (replaceSample ? '' : site.instagramHandle),
      portfolioUrl: result.portfolioUrl || (replaceSample ? '' : site.portfolioUrl),
      focusAreas,
      skills,
      works,
      experiences,
      theme: nextTheme,
      whatsapp: {
        ...site.whatsapp,
        phoneNumber: extractedWa || site.whatsapp.phoneNumber,
        greetingMessage: result.whatsappGreeting || site.whatsapp.greetingMessage,
        collaborationTypes:
          incomingCollabTypes.length > 0
            ? incomingCollabTypes
            : site.whatsapp.collaborationTypes,
      },
    };

    const parts: string[] = [];
    const filledSections: string[] = [];

    if (result.fullName || result.roleTitle || result.bio) {
      filledSections.push(
        isEnglish ? 'Identity, Role, Headline & Bio' : 'Identitas, Jabatan, Headline & Bio'
      );
    }
    if (result.portraitImage) {
      parts.push(isEnglish ? 'profile photo' : 'foto profil');
      filledSections.push(isEnglish ? 'LinkedIn Profile Photo' : 'Foto Profil LinkedIn');
    }
    if (result.skills.length > 0) {
      parts.push(`${result.skills.length} ${isEnglish ? 'skills' : 'keahlian'}`);
      filledSections.push(
        isEnglish
          ? `${result.skills.length} Core Skills`
          : `${result.skills.length} Keahlian Inti`
      );
    }
    if (result.focusAreas.length > 0) {
      parts.push(`${result.focusAreas.length} ${isEnglish ? 'focus areas' : 'fokus layanan'}`);
      filledSections.push(
        isEnglish
          ? `${result.focusAreas.length} Service Focus Areas`
          : `${result.focusAreas.length} Fokus Layanan`
      );
    }
    if (result.experiences.length > 0) {
      parts.push(`${result.experiences.length} ${isEnglish ? 'experiences' : 'pengalaman'}`);
      filledSections.push(
        isEnglish
          ? `${result.experiences.length} Career Experiences`
          : `${result.experiences.length} Riwayat Karier`
      );
    }
    if (result.works.length > 0) {
      parts.push(`${result.works.length} ${isEnglish ? 'works/articles' : 'karya/artikel'}`);
      filledSections.push(
        isEnglish
          ? `${result.works.length} Selected Works & Articles`
          : `${result.works.length} Karya, Proyek & Artikel`
      );
    }
    if (incomingCollabTypes.length > 0 || result.whatsappGreeting) {
      filledSections.push(
        isEnglish
          ? 'WhatsApp Greeting & Collaboration Topics'
          : 'Sapaan & Topik Kolaborasi WhatsApp'
      );
    }

    return {
      nextSite,
      stats:
        parts.length > 0
          ? parts.join(' · ')
          : isEnglish
            ? 'LinkedIn link saved'
            : 'Tautan LinkedIn tersimpan',
      filledSections,
    };
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLastImport(null);

    const cleanedUrl = urlInput.trim();
    if (!cleanedUrl) {
      setError(
        isEnglish
          ? 'Please enter your LinkedIn profile URL first (e.g. linkedin.com/in/your-name).'
          : 'Masukkan link profil LinkedIn Anda terlebih dahulu (contoh: linkedin.com/in/nama-anda).'
      );
      return;
    }

    setIsLoading(true);
    try {
      const result = await importLinkedInProfileWithGemini(
        cleanedUrl,
        profileText.trim() || undefined,
        isEnglish ? 'en' : 'id'
      );
      const { nextSite, stats, filledSections } = mergeResultIntoSite(result);
      onApplySite(nextSite);
      onFocusPreviewSection?.('hero');
      setUrlInput(result.linkedinUrl);

      if (!result.foundPublicData) {
        setShowPasteBox(true);
      }

      setLastImport({
        foundPublicData: result.foundPublicData,
        summary: result.extractionSummary,
        stats,
        filledSections,
        sourceLinks: result.sourceLinks ?? [],
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEnglish
            ? 'Failed to import LinkedIn profile data. Please try again.'
            : 'Gagal mengambil data profil LinkedIn. Silakan coba lagi.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div
      className={`rounded-xl border border-[#0A66C2]/25 bg-gradient-to-br from-[#F0F7FF] via-white to-[#F7FAFC] ${
        variant === 'full' ? 'p-5' : 'p-4'
      } space-y-3.5 shadow-xs`}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#0A66C2] text-white flex items-center justify-center shrink-0 shadow-xs">
          <Linkedin className="w-4.5 h-4.5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {isEnglish ? 'Import Data from LinkedIn Profile' : 'Kurasi Otomatis dari Profil LinkedIn'}
            </h2>
            <span className="text-[11px] font-semibold text-[#0A66C2] bg-[#0A66C2]/10 px-2 py-0.5 rounded">
              Personal Branding
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            {isEnglish
              ? 'Enter your LinkedIn URL to curate your name, role, bio, profile photo, skills, 3 service focuses, career timeline, articles/projects, and WhatsApp topics directly into the questionnaire.'
              : 'Masukkan link profil LinkedIn agar nama, jabatan, bio, foto profil, keahlian, 3 fokus layanan, riwayat karier, karya/artikel, hingga topik kolaborasi WhatsApp langsung terkurasi dan terisi ke seluruh kuesioner.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={
              isEnglish
                ? 'https://www.linkedin.com/in/your-name'
                : 'https://www.linkedin.com/in/nama-anda'
            }
            aria-label={
              isEnglish
                ? 'Personal Branding LinkedIn profile link'
                : 'Link profil LinkedIn Personal Branding'
            }
            className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/25 focus:border-[#0A66C2] placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0A66C2] hover:bg-[#084F97] disabled:opacity-60 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{isEnglish ? 'Curating...' : 'Mengkurasi...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{isEnglish ? 'Import LinkedIn' : 'Ambil Data LinkedIn'}</span>
              </>
            )}
          </button>
        </div>

        {/* Collapsible fallback textarea for private LinkedIn accounts */}
        <div className="border-t border-slate-200/80 pt-2.5">
          <button
            type="button"
            onClick={() => setShowPasteBox((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0A66C2] transition-colors cursor-pointer"
          >
            {showPasteBox ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {isEnglish
                ? 'Private LinkedIn profile? Paste your profile summary here (optional)'
                : 'Profil LinkedIn privat/terkunci? Tempel ringkasan profil di sini (opsional)'}
            </span>
          </button>

          {showPasteBox && (
            <div className="mt-2.5 space-y-1.5">
              <textarea
                rows={4}
                value={profileText}
                onChange={(e) => setProfileText(e.target.value)}
                placeholder={
                  isEnglish
                    ? "Copy-paste your About, Experience, Skills, or Projects section from LinkedIn here, then click 'Import LinkedIn'..."
                    : "Salin-tempel bagian About, Experience, Skills, atau Projects dari halaman LinkedIn Anda di sini lalu klik 'Ambil Data LinkedIn'..."
                }
                className="w-full px-3 py-2 text-xs bg-white text-slate-800 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]/20 focus:border-[#0A66C2] leading-relaxed"
              />
              <p className="text-[11px] text-slate-500">
                {isEnglish ? (
                  <>
                    Tip: You can also click <strong>More &rarr; Save to PDF</strong> on LinkedIn
                    and upload that PDF below.
                  </>
                ) : (
                  <>
                    Tips: Anda juga bisa klik tombol <strong>More &rarr; Save to PDF</strong> di
                    profil LinkedIn lalu unggah file PDF-nya pada tab Unggah PDF.
                  </>
                )}
              </p>
            </div>
          )}
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">{error}</p>
        </div>
      )}

      {lastImport && (
        <div
          className={`p-3.5 rounded-lg border text-xs space-y-2.5 ${
            lastImport.foundPublicData
              ? 'bg-emerald-50/85 border-emerald-200 text-emerald-950'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {lastImport.foundPublicData ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-semibold">
                {lastImport.foundPublicData
                  ? isEnglish
                    ? `LinkedIn data curated into questionnaire (${lastImport.stats})`
                    : `Kurasi LinkedIn berhasil masuk ke kuesioner (${lastImport.stats})`
                  : isEnglish
                    ? 'LinkedIn link saved — limited public data'
                    : 'Tautan LinkedIn tersimpan — data publik terbatas'}
              </p>
              <p className="leading-relaxed opacity-90">{lastImport.summary}</p>
            </div>
          </div>

          {lastImport.foundPublicData && lastImport.filledSections.length > 0 && (
            <div className="pt-2 border-t border-emerald-200/80 space-y-2">
              <p className="text-[11px] font-semibold text-emerald-900">
                {isEnglish
                  ? 'Questionnaire sections auto-filled:'
                  : 'Bagian kuesioner yang sudah otomatis terisi:'}
              </p>
              <div className="grid sm:grid-cols-2 gap-1.5">
                {lastImport.filledSections.map((label) => (
                  <div
                    key={label}
                    className="flex items-center gap-1.5 text-[11px] text-emerald-900"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </div>

              {(onJumpToQuestionnaire || onJumpToWorksTab) && (
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  {onJumpToQuestionnaire && (
                    <button
                      type="button"
                      onClick={onJumpToQuestionnaire}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors cursor-pointer"
                    >
                      <span>
                        {isEnglish ? 'Review & Edit in Questionnaire' : 'Lihat & Edit di Kuesioner'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {onJumpToWorksTab && (
                    <button
                      type="button"
                      onClick={onJumpToWorksTab}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 hover:bg-emerald-100/70 rounded-md transition-colors cursor-pointer"
                    >
                      <span>
                        {isEnglish ? 'Inspect Works & Career Tab' : 'Lihat Tab Karya & Karier'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {lastImport.sourceLinks.length > 0 && (
            <div className="pt-1.5 border-t border-black/10 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[11px] font-medium opacity-75">
                {isEnglish ? 'Reference source:' : 'Sumber referensi:'}
              </span>
              {lastImport.sourceLinks.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] underline underline-offset-2 hover:opacity-80 max-w-[220px] truncate"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
