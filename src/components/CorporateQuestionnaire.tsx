import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  CorporateCaseStudy,
  CorporateMetric,
  CorporateService,
  CorporateSiteData,
} from '../types/site';
import { CORPORATE_PRESETS } from '../data/presets';
import { compressImageFile } from '../lib/imageUtils';
import { inspectWebsiteInspirationWithGemini, polishCopyWithGemini } from '../lib/geminiClient';
import { ThemeAndBackgroundPicker } from './ThemeAndBackgroundPicker';
import { BannerUploadCard } from './BannerUploadCard';
import { BackgroundUploadCard } from './BackgroundUploadCard';
import { useLanguage } from '../context/LanguageContext';

interface CorporateQuestionnaireProps {
  site: CorporateSiteData;
  onChange: (nextSite: CorporateSiteData) => void;
  onApplyPreset: (presetId: string) => void;
  onFocusPreviewSection?: (sectionId: string) => void;
}

type CorpSection = 'profil' | 'layanan' | 'tampilan';

export function CorporateQuestionnaire({
  site,
  onChange,
  onApplyPreset,
  onFocusPreviewSection,
}: CorporateQuestionnaireProps) {
  const { isEnglish } = useLanguage();
  const [section, setSection] = useState<CorpSection>('profil');
  const [isPolishing, setIsPolishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [inspUrlInput, setInspUrlInput] = useState(site.inspirationStyle?.sourceUrl ?? '');
  const [isInspectingUrl, setIsInspectingUrl] = useState(false);
  const [inspError, setInspError] = useState<string | null>(null);

  function updateField<K extends keyof CorporateSiteData>(key: K, value: CorporateSiteData[K]) {
    onChange({ ...site, [key]: value });
  }

  async function handleQuickInspirationSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = inspUrlInput.trim();
    if (!trimmed || isInspectingUrl) return;
    setIsInspectingUrl(true);
    setInspError(null);
    try {
      const style = await inspectWebsiteInspirationWithGemini(trimmed, 'corporate');
      updateField('inspirationStyle', style);
      setInspUrlInput(style.sourceUrl);
      onFocusPreviewSection?.('beranda');
    } catch (err) {
      setInspError(
        err instanceof Error
          ? err.message
          : isEnglish
            ? 'Failed to analyze that website style. Please try another URL.'
            : 'Gagal membaca gaya alamat website tersebut. Coba alamat lain.'
      );
    } finally {
      setIsInspectingUrl(false);
    }
  }

  function updateMetric(index: number, patch: Partial<CorporateMetric>) {
    const next = [...site.metrics];
    while (next.length <= index) {
      next.push({ id: `cm-${Date.now()}-${next.length}`, value: '', label: '', context: '' });
    }
    next[index] = { ...next[index], ...patch };
    updateField('metrics', next);
  }

  function updateService(id: string, patch: Partial<CorporateService>) {
    updateField(
      'services',
      site.services.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  }

  function addService() {
    updateField('services', [
      ...site.services,
      {
        id: `cs-${Date.now()}`,
        title: '',
        scope: '',
        deliverable: '',
      },
    ]);
  }

  function removeService(id: string) {
    updateField(
      'services',
      site.services.filter((s) => s.id !== id)
    );
  }

  function updateCaseStudy(id: string, patch: Partial<CorporateCaseStudy>) {
    updateField(
      'caseStudies',
      site.caseStudies.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  }

  function addCaseStudy() {
    updateField('caseStudies', [
      ...site.caseStudies,
      {
        id: `cc-${Date.now()}`,
        clientName: '',
        sector: '',
        outcomeMetric: '',
        summary: '',
      },
    ]);
  }

  function removeCaseStudy(id: string) {
    updateField(
      'caseStudies',
      site.caseStudies.filter((c) => c.id !== id)
    );
  }

  async function handleImageUpload(
    e: ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void,
    maxWidth = 1400
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, maxWidth, 0.82);
      onResult(compressed);
    } catch {
      setFeedback({
        type: 'err',
        text: isEnglish
          ? 'Failed to read image. Please use JPG, PNG, or WebP format.'
          : 'Gambar gagal dibaca. Gunakan format JPG, PNG, atau WebP.',
      });
    } finally {
      e.target.value = '';
    }
  }

  async function handlePolishCopy() {
    setFeedback(null);
    if (!site.companyName.trim() && !site.headline.trim()) {
      setFeedback({
        type: 'err',
        text: isEnglish
          ? 'Please enter the company name or main headline first.'
          : 'Isi nama perusahaan atau kalimat utama terlebih dahulu.',
      });
      return;
    }
    setIsPolishing(true);
    try {
      const result = await polishCopyWithGemini({
        track: 'corporate',
        name: site.companyName,
        category: site.industry,
        headline: site.headline,
        shortDescription: site.subheadline,
        story: site.about,
        language: isEnglish ? 'en' : 'id',
      });
      onChange({
        ...site,
        headline: result.headline || site.headline,
        subheadline: result.shortDescription || site.subheadline,
        about: result.story || site.about,
        whatsapp: {
          ...site.whatsapp,
          greetingMessage: result.greetingMessage || site.whatsapp.greetingMessage,
        },
      });
      setFeedback({
        type: 'ok',
        text: isEnglish
          ? 'Value proposition, company overview, and Business WhatsApp message have been refined.'
          : 'Proposisi nilai, ringkasan perusahaan, dan pesan WhatsApp Bisnis telah disempurnakan.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : isEnglish
              ? 'Failed to polish copy.'
              : 'Gagal menyempurnakan kalimat.',
      });
    } finally {
      setIsPolishing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-800">
          {isEnglish
            ? 'Corporate Dedicated Questionnaire · Company Profile & B2B'
            : 'Kuesioner Khusus Jalur Corporate · Profil Perusahaan & B2B'}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {isEnglish
            ? 'Build Your Company Profile & Capabilities'
            : 'Susun Profil & Kapabilitas Perusahaan'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isEnglish
            ? 'Authoritative executive design tailored for corporations (includes Professional Package — 5 free revisions & 2 custom-domain emails).'
            : 'Desain eksekutif berwibawa khusus korporasi (langsung Paket Professional — gratis 5x revisi & 2 email sesuai nama domain).'}
        </p>
      </div>

      {/* Quick Inspirasi Website Panel for Corporate */}
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEnglish ? 'Website Inspiration Tool' : 'Fasilitas Inspirasi Website'}</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              {isEnglish
                ? 'Enter a reference website URL and the corporate template colors, typography & layout will automatically adapt.'
                : 'Masukkan alamat website referensi, seluruh warna, tipografi & tata letak template korporasi otomatis menyesuaikan.'}
            </p>
          </div>
          {site.inspirationStyle && (
            <button
              type="button"
              onClick={() => {
                updateField('inspirationStyle', undefined);
                setInspError(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-white/10 hover:bg-white/20 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{isEnglish ? 'Reset Theme' : 'Reset Tema'}</span>
            </button>
          )}
        </div>
        <form onSubmit={handleQuickInspirationSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Globe
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={inspUrlInput}
              onChange={(e) => {
                setInspUrlInput(e.target.value);
                if (inspError) setInspError(null);
              }}
              placeholder={
                isEnglish
                  ? 'e.g. mckinsey.com or bcg.com'
                  : 'Contoh: mckinsey.com atau bcg.com'
              }
              disabled={isInspectingUrl}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white/10 text-white placeholder:text-slate-400 border border-white/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300/40 focus:border-amber-300"
            />
          </div>
          <button
            type="submit"
            disabled={isInspectingUrl || !inspUrlInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-300 hover:bg-amber-200 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {isInspectingUrl ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>{isEnglish ? 'Adapting...' : 'Menyesuaikan...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEnglish ? 'Match Website Style' : 'Ikuti Gaya Website'}</span>
              </>
            )}
          </button>
        </form>
        {inspError && <p className="text-xs text-rose-300">{inspError}</p>}
        {site.inspirationStyle && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-amber-200 border-t border-white/10">
            <span className="truncate">
              {isEnglish ? 'Currently matching:' : 'Aktif mengikuti:'}{' '}
              <strong>{site.inspirationStyle.siteName}</strong> —{' '}
              <span className="text-slate-300">{site.inspirationStyle.styleSummary}</span>
            </span>
          </div>
        )}
      </div>

      {/* 10-Type Corporate Preset Dropdown */}
      <div className="space-y-1.5">
        <label
          htmlFor="corporate-preset-select"
          className="block text-xs font-medium text-slate-600"
        >
          {isEnglish
            ? 'Choose a corporate sample template (10 options)'
            : 'Pilih tipe contoh perusahaan (10 pilihan)'}
        </label>
        <select
          id="corporate-preset-select"
          value={CORPORATE_PRESETS.find((p) => p.data.companyName === site.companyName)?.id ?? ''}
          onChange={(e) => {
            if (e.target.value) onApplyPreset(e.target.value);
          }}
          className="w-full px-3.5 py-2.5 text-sm bg-white text-slate-800 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
        >
          <option value="" disabled>
            {isEnglish ? '-- Select a corporate sample type --' : '-- Pilih tipe contoh perusahaan --'}
          </option>
          {CORPORATE_PRESETS.map((preset, idx) => (
            <option key={preset.id} value={preset.id}>
              {String(idx + 1).padStart(2, '0')}. {isEnglish && preset.categoryEn ? preset.categoryEn : preset.category} — {preset.label}
            </option>
          ))}
        </select>
      </div>

      {/* Sub-section Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
        {(
          [
            {
              id: 'profil' as CorpSection,
              label: isEnglish ? '01. Identity & Metrics' : '01. Identitas & Metrik',
            },
            {
              id: 'layanan' as CorpSection,
              label: isEnglish
                ? `02. Services (${site.services.length}) & Cases`
                : `02. Layanan (${site.services.length}) & Kasus`,
            },
            {
              id: 'tampilan' as CorpSection,
              label: isEnglish ? '03. Theme & Visuals' : '03. Tema & Visual',
            },
          ] as const
        ).map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSection(tab.id);
                onFocusPreviewSection?.(tab.id === 'layanan' ? 'layanan' : 'beranda');
              }}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {section === 'profil' && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="corp-name" className="block text-sm font-semibold text-slate-900">
                {isEnglish ? 'Our official company name is...' : 'Nama resmi perusahaan kami...'}
              </label>
              <input
                id="corp-name"
                type="text"
                value={site.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                placeholder={
                  isEnglish
                    ? 'e.g. PT Nava Struktur Nusantara'
                    : 'Mis. PT Nava Struktur Nusantara'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="corp-industry" className="block text-sm font-semibold text-slate-900">
                {isEnglish ? 'Primary industry sector...' : 'Sektor industri utama...'}
              </label>
              <input
                id="corp-industry"
                type="text"
                value={site.industry}
                onChange={(e) => updateField('industry', e.target.value)}
                placeholder={
                  isEnglish
                    ? 'e.g. Engineering Consulting, B2B Logistics'
                    : 'Mis. Konsultan Teknik, Logistik B2B'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="corp-year" className="block text-xs font-medium text-slate-600">
                {isEnglish ? 'Year founded' : 'Tahun berdiri'}
              </label>
              <input
                id="corp-year"
                type="text"
                value={site.foundedYear}
                onChange={(e) => updateField('foundedYear', e.target.value)}
                placeholder="2016"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="corp-hq" className="block text-xs font-medium text-slate-600">
                {isEnglish ? 'Headquarters city' : 'Kota kantor pusat'}
              </label>
              <input
                id="corp-hq"
                type="text"
                value={site.headquarters}
                onChange={(e) => updateField('headquarters', e.target.value)}
                placeholder={isEnglish ? 'South Jakarta' : 'Jakarta Selatan'}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="corp-cta" className="block text-xs font-medium text-slate-600">
                {isEnglish ? 'Primary CTA button' : 'Tombol ajakan utama'}
              </label>
              <input
                id="corp-cta"
                type="text"
                value={site.ctaLabel}
                onChange={(e) => updateField('ctaLabel', e.target.value)}
                placeholder={isEnglish ? 'Schedule Consultation' : 'Jadwalkan Konsultasi'}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="corp-cred" className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Certifications, credentials, or legal accreditations...'
                : 'Sertifikasi, legalitas, atau tanda kredibilitas perusahaan...'}
            </label>
            <input
              id="corp-cred"
              type="text"
              value={site.credentials}
              onChange={(e) => updateField('credentials', e.target.value)}
              placeholder={
                isEnglish
                  ? 'e.g. ISO 9001:2015 · Certified Engineering Partner'
                  : 'Mis. ISO 9001:2015 · SBU Kualifikasi Menengah'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="corp-headline" className="block text-sm font-semibold text-slate-900">
                {isEnglish
                  ? 'Our core value proposition...'
                  : 'Proposisi nilai utama perusahaan kami...'}
              </label>
              <button
                type="button"
                onClick={handlePolishCopy}
                disabled={isPolishing}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:text-teal-950 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {isPolishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {isPolishing
                    ? isEnglish
                      ? 'Polishing...'
                      : 'Menyempurnakan...'
                    : isEnglish
                      ? 'Polish Copy'
                      : 'Sempurnakan Kalimat'}
                </span>
              </button>
            </div>
            <input
              id="corp-headline"
              type="text"
              value={site.headline}
              onChange={(e) => updateField('headline', e.target.value)}
              placeholder={
                isEnglish
                  ? 'e.g. Precision structural engineering for on-time commercial projects'
                  : 'Mis. Perencanaan struktur presisi untuk proyek komersial tepat waktu'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          {feedback && (
            <div
              role="status"
              className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg text-xs border ${
                feedback.type === 'ok'
                  ? 'bg-teal-50 border-teal-200 text-teal-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.type === 'ok' ? (
                <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="corp-sub" className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Who are our clients and what problems do we solve?'
                : 'Siapa klien kami dan masalah apa yang kami selesaikan?'}
            </label>
            <textarea
              id="corp-sub"
              rows={2}
              value={site.subheadline}
              onChange={(e) => updateField('subheadline', e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="corp-about" className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Company profile overview & working methodology...'
                : 'Ringkasan profil & metodologi kerja perusahaan...'}
            </label>
            <textarea
              id="corp-about"
              rows={3}
              value={site.about}
              onChange={(e) => updateField('about', e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <BannerUploadCard
              imageUrl={site.heroImage}
              title={
                isEnglish
                  ? 'Main Banner Photo (Office / Facility)'
                  : 'Foto Banner Utama (Kantor / Fasilitas)'
              }
              description={
                isEnglish
                  ? 'Upload a photo from your device to replace the hero banner at the top of your company page.'
                  : 'Unggah file foto dari perangkat Anda untuk mengganti foto banner utama di bagian pembuka halaman perusahaan.'
              }
              emptyLabel={
                isEnglish
                  ? 'No banner photo — click to choose an image file'
                  : 'Tanpa foto banner — klik untuk memilih file gambar'
              }
              onUpload={(e) =>
                handleImageUpload(
                  e,
                  (url) => {
                    updateField('heroImage', url);
                    onFocusPreviewSection?.('beranda');
                  },
                  1400
                )
              }
              onClear={() => updateField('heroImage', undefined)}
            />

            <BackgroundUploadCard
              backgroundImage={site.backgroundImage}
              selectedTheme={site.theme}
              title={isEnglish ? 'Website Background Photo' : 'Foto Background Website'}
              description={
                isEnglish
                  ? 'Upload a background photo applied across your entire corporate website.'
                  : 'Unggah file foto latar belakang untuk seluruh halaman website perusahaan Anda.'
              }
              onUpload={(e) =>
                handleImageUpload(
                  e,
                  (url) => {
                    updateField('backgroundImage', url);
                    onFocusPreviewSection?.('beranda');
                  },
                  1600
                )
              }
              onClear={() => updateField('backgroundImage', undefined)}
            />
          </div>

          {/* 3 Quantified Corporate Metrics */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <span className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Three measurable company achievements'
                : 'Tiga angka pencapaian terukur perusahaan'}
            </span>
            <div className="space-y-3">
              {[0, 1, 2].map((idx) => {
                const m = site.metrics[idx] ?? {
                  id: `cm-slot-${idx}`,
                  value: '',
                  label: '',
                  context: '',
                };
                return (
                  <div
                    key={m.id}
                    className="grid sm:grid-cols-12 gap-2.5 p-3 rounded-lg bg-white border border-slate-200"
                  >
                    <input
                      type="text"
                      value={m.value}
                      onChange={(e) => updateMetric(idx, { value: e.target.value })}
                      placeholder={isEnglish ? 'e.g. 84+' : 'Mis. 84+'}
                      aria-label={isEnglish ? `Metric figure ${idx + 1}` : `Angka metrik ${idx + 1}`}
                      className="sm:col-span-3 px-3 py-2 text-sm font-mono font-semibold tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                    />
                    <input
                      type="text"
                      value={m.label}
                      onChange={(e) => updateMetric(idx, { label: e.target.value })}
                      placeholder={
                        isEnglish ? 'Label (e.g. Completed Projects)' : 'Label (mis. Proyek Selesai)'
                      }
                      aria-label={isEnglish ? `Metric label ${idx + 1}` : `Label metrik ${idx + 1}`}
                      className="sm:col-span-4 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                    />
                    <input
                      type="text"
                      value={m.context}
                      onChange={(e) => updateMetric(idx, { context: e.target.value })}
                      placeholder={
                        isEnglish ? 'Timeframe / sector context' : 'Konteks waktu / sektor'
                      }
                      aria-label={
                        isEnglish ? `Metric context ${idx + 1}` : `Konteks metrik ${idx + 1}`
                      }
                      className="sm:col-span-5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Office & Formal Contact */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <span className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Office address & official company channels'
                : 'Alamat kantor & kanal resmi perusahaan'}
            </span>
            <input
              type="text"
              value={site.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder={
                isEnglish ? 'Building / headquarters address' : 'Alamat gedung / kantor pusat'
              }
              aria-label={isEnglish ? 'Headquarters address' : 'Alamat kantor pusat'}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="email"
                value={site.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder={
                  isEnglish
                    ? 'Official email (hello@company.com)'
                    : 'Email resmi (halo@perusahaan.co.id)'
                }
                aria-label={isEnglish ? 'Official company email' : 'Email resmi perusahaan'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <input
                type="text"
                value={site.operatingHours}
                onChange={(e) => updateField('operatingHours', e.target.value)}
                placeholder={
                  isEnglish
                    ? 'Mon – Fri, 08:30 AM – 05:30 PM'
                    : 'Senin – Jumat, 08.30 – 17.30 WIB'
                }
                aria-label={isEnglish ? 'Office hours' : 'Jam kerja kantor'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <input
              type="url"
              value={site.linkedinUrl}
              onChange={(e) => updateField('linkedinUrl', e.target.value)}
              placeholder={
                isEnglish
                  ? 'Company LinkedIn URL (optional)'
                  : 'Tautan LinkedIn perusahaan (opsional)'
              }
              aria-label={isEnglish ? 'Company LinkedIn URL' : 'Tautan LinkedIn perusahaan'}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>
      )}

      {section === 'layanan' && (
        <div className="space-y-6">
          {/* Services */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {isEnglish ? 'Core Capabilities & Services' : 'Kapabilitas & Layanan Utama'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isEnglish
                    ? 'Displayed as a clear numbered list (01, 02, 03) on your company website.'
                    : 'Ditampilkan sebagai daftar layanan bernomor (01, 02, 03) yang ringkas dan jelas.'}
                </p>
              </div>
              <button
                type="button"
                onClick={addService}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{isEnglish ? 'Add Service' : 'Tambah Layanan'}</span>
              </button>
            </div>

            {site.services.map((srv, idx) => (
              <div
                key={srv.id}
                className="p-4 rounded-xl bg-white border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-slate-500">
                    {isEnglish
                      ? `Service ${String(idx + 1).padStart(2, '0')}`
                      : `Layanan ${String(idx + 1).padStart(2, '0')}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeService(srv.id)}
                    aria-label={isEnglish ? 'Remove service' : 'Hapus layanan'}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <input
                  type="text"
                  value={srv.title}
                  onChange={(e) => updateService(srv.id, { title: e.target.value })}
                  placeholder={
                    isEnglish
                      ? 'Service name (e.g. Structural Planning & BIM)'
                      : 'Nama layanan (mis. Perencanaan Struktur & BIM)'
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />
                <textarea
                  rows={2}
                  value={srv.scope}
                  onChange={(e) => updateService(srv.id, { scope: e.target.value })}
                  placeholder={isEnglish ? 'Scope of work...' : 'Ruang lingkup pengerjaan...'}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />
                <input
                  type="text"
                  value={srv.deliverable}
                  onChange={(e) => updateService(srv.id, { deliverable: e.target.value })}
                  placeholder={
                    isEnglish
                      ? 'Key client deliverables (e.g. Audit report & DED)'
                      : 'Keluaran utama yang diterima klien (mis. Laporan audit & DED)'
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />

                {/* Foto Kegiatan Korporasi untuk Layanan */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        {isEnglish
                          ? 'Corporate Activity Photo (Optional)'
                          : 'Foto Kegiatan Korporasi (Opsional)'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isEnglish
                          ? 'Project documentation, team operations, or activities for this service.'
                          : 'Dokumentasi proyek, operasional tim, atau kegiatan layanan ini.'}
                      </p>
                    </div>
                  </div>

                  {srv.image ? (
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="w-28 h-[70px] rounded-md overflow-hidden border border-slate-200 bg-white shrink-0">
                        <img
                          src={srv.image}
                          alt={
                            isEnglish
                              ? `Activity photo for ${srv.title || `Service ${idx + 1}`}`
                              : `Foto kegiatan ${srv.title || `Layanan ${idx + 1}`}`
                          }
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap">
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isEnglish ? 'Change Photo' : 'Ganti Foto'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) =>
                              handleImageUpload(
                                e,
                                (url) => {
                                  updateService(srv.id, { image: url });
                                  onFocusPreviewSection?.('layanan');
                                },
                                1000
                              )
                            }
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => updateService(srv.id, { image: undefined })}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 bg-white rounded-lg hover:text-red-700 hover:border-red-200 cursor-pointer whitespace-nowrap"
                        >
                          {isEnglish ? 'Remove Photo' : 'Hapus Foto'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-teal-800 bg-teal-50/45 border border-dashed border-teal-300/80 rounded-lg hover:bg-teal-50 hover:border-teal-500 transition-colors cursor-pointer">
                      <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isEnglish
                          ? 'Upload Corporate Activity Photo'
                          : 'Unggah Foto Kegiatan Korporasi'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) =>
                          handleImageUpload(
                            e,
                            (url) => {
                              updateService(srv.id, { image: url });
                              onFocusPreviewSection?.('layanan');
                            },
                            1000
                          )
                        }
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Case Studies */}
          <div className="pt-5 border-t border-slate-200 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {isEnglish
                    ? 'Selected Case Studies & Project Proof'
                    : 'Studi Kasus & Bukti Proyek Terpilih'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isEnglish
                    ? 'Highlight real, measurable outcomes delivered for your clients.'
                    : 'Tunjukkan hasil nyata yang pernah dicapai bagi klien Anda.'}
                </p>
              </div>
              <button
                type="button"
                onClick={addCaseStudy}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{isEnglish ? 'Add Case Study' : 'Tambah Studi Kasus'}</span>
              </button>
            </div>

            {site.caseStudies.map((cs, idx) => (
              <div
                key={cs.id}
                className="p-4 rounded-xl bg-white border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">
                    {isEnglish ? `Case Study #${idx + 1}` : `Studi Kasus #${idx + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeCaseStudy(cs.id)}
                    aria-label={isEnglish ? 'Remove case study' : 'Hapus studi kasus'}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={cs.clientName}
                    onChange={(e) => updateCaseStudy(cs.id, { clientName: e.target.value })}
                    placeholder={isEnglish ? 'Project / client name' : 'Nama proyek / klien'}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={cs.sector}
                    onChange={(e) => updateCaseStudy(cs.id, { sector: e.target.value })}
                    placeholder={
                      isEnglish
                        ? 'Sector (e.g. Logistics / Property)'
                        : 'Sektor (mis. Logistik / Properti)'
                    }
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                </div>
                <input
                  type="text"
                  value={cs.outcomeMetric}
                  onChange={(e) => updateCaseStudy(cs.id, { outcomeMetric: e.target.value })}
                  placeholder={
                    isEnglish
                      ? 'Measurable outcome (e.g. Saved 11% on structural steel costs)'
                      : 'Hasil terukur (mis. Hemat 11% biaya baja struktural)'
                  }
                  className="w-full px-3 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />
                <textarea
                  rows={2}
                  value={cs.summary}
                  onChange={(e) => updateCaseStudy(cs.id, { summary: e.target.value })}
                  placeholder={
                    isEnglish
                      ? 'Brief summary of challenge & solution...'
                      : 'Ringkasan singkat tantangan & solusi...'
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'tampilan' && (
        <div className="space-y-6">
          <ThemeAndBackgroundPicker
            heading={
              isEnglish
                ? 'Choose your Corporate website visual mood'
                : 'Pilih nuansa visual website Corporate'
            }
            track="corporate"
            selectedTheme={site.theme}
            backgroundImage={site.backgroundImage}
            inspirationStyle={site.inspirationStyle}
            onSelectTheme={(themeId) => {
              onChange({ ...site, theme: themeId, inspirationStyle: undefined });
              setInspUrlInput('');
            }}
            onUploadBackground={(e) =>
              handleImageUpload(e, (url) => updateField('backgroundImage', url), 1600)
            }
            onClearBackground={() => updateField('backgroundImage', undefined)}
            onApplyInspiration={(style) => {
              updateField('inspirationStyle', style);
              setInspUrlInput(style.sourceUrl);
              onFocusPreviewSection?.('beranda');
            }}
            onClearInspiration={() => updateField('inspirationStyle', undefined)}
          />

          <div className="pt-5 border-t border-slate-200 grid sm:grid-cols-2 gap-4">
            <BannerUploadCard
              imageUrl={site.heroImage}
              title={
                isEnglish
                  ? 'Main Banner Photo (Office / Facility)'
                  : 'Foto Banner Utama (Kantor / Fasilitas)'
              }
              description={
                isEnglish
                  ? 'Displayed in the main hero banner and bundled inside the ZIP.'
                  : 'Tampil di bagian banner utama dan ikut dikemas di ZIP.'
              }
              emptyLabel={isEnglish ? 'No main banner photo' : 'Tanpa foto banner utama'}
              onUpload={(e) =>
                handleImageUpload(
                  e,
                  (url) => {
                    updateField('heroImage', url);
                    onFocusPreviewSection?.('beranda');
                  },
                  1400
                )
              }
              onClear={() => updateField('heroImage', undefined)}
            />

            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {isEnglish ? 'Company Logo (Optional)' : 'Logo Perusahaan (Opsional)'}
                </p>
                <p className="text-xs text-slate-500">
                  {isEnglish
                    ? 'Displayed in the top navigation bar.'
                    : 'Tampil di bilah navigasi atas.'}
                </p>
              </div>
              {site.logoImage ? (
                <div className="h-24 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center p-3">
                  <img
                    src={site.logoImage}
                    alt={isEnglish ? 'Company logo' : 'Logo perusahaan'}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain rounded"
                  />
                </div>
              ) : (
                <div className="h-24 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                  {isEnglish ? 'Using company name text' : 'Menggunakan teks nama perusahaan'}
                </div>
              )}
              <div className="flex items-center gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200/80 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {site.logoImage
                      ? isEnglish
                        ? 'Change Logo'
                        : 'Ganti Logo'
                      : isEnglish
                        ? 'Upload Logo'
                        : 'Unggah Logo'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleImageUpload(e, (url) => updateField('logoImage', url), 320)}
                    className="hidden"
                  />
                </label>
                {site.logoImage && (
                  <button
                    type="button"
                    onClick={() => updateField('logoImage', undefined)}
                    className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:text-red-700 cursor-pointer"
                  >
                    {isEnglish ? 'Remove' : 'Hapus'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
