import { useEffect, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  HighlightItem,
  PersonalExperienceItem,
  PersonalSiteData,
  PersonalWorkItem,
} from '../types/site';
import { PERSONAL_PRESETS } from '../data/presets';
import { compressImageFile } from '../lib/imageUtils';
import { polishCopyWithGemini } from '../lib/geminiClient';
import { ThemeAndBackgroundPicker } from './ThemeAndBackgroundPicker';
import { BannerUploadCard } from './BannerUploadCard';
import { BackgroundUploadCard } from './BackgroundUploadCard';
import { LinkedInImportCard } from './LinkedInImportCard';
import { useLanguage } from '../context/LanguageContext';

interface PersonalQuestionnaireProps {
  site: PersonalSiteData;
  onChange: (nextSite: PersonalSiteData) => void;
  onApplyPreset: (presetId: string) => void;
  onFocusPreviewSection?: (sectionId: string) => void;
}

type PersSection = 'profil' | 'karya' | 'tampilan';

export function PersonalQuestionnaire({
  site,
  onChange,
  onApplyPreset,
  onFocusPreviewSection,
}: PersonalQuestionnaireProps) {
  const { isEnglish } = useLanguage();
  const [section, setSection] = useState<PersSection>('profil');
  const [skillsInput, setSkillsInput] = useState(() => site.skills.join(', '));
  const [isPolishing, setIsPolishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const parsedCurrent = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const same =
      parsedCurrent.length === site.skills.length &&
      parsedCurrent.every((val, idx) => val === site.skills[idx]);
    if (!same) {
      setSkillsInput(site.skills.join(', '));
    }
  }, [site.skills]);

  function updateField<K extends keyof PersonalSiteData>(key: K, value: PersonalSiteData[K]) {
    onChange({ ...site, [key]: value });
  }

  function handlePresetClick(presetId: string) {
    onApplyPreset(presetId);
    const preset = PERSONAL_PRESETS.find((p) => p.id === presetId);
    if (preset) setSkillsInput(preset.data.skills.join(', '));
  }

  function updateFocusArea(index: number, patch: Partial<HighlightItem>) {
    const next = [...site.focusAreas];
    while (next.length <= index) {
      next.push({ id: `pf-${Date.now()}-${next.length}`, title: '', description: '' });
    }
    next[index] = { ...next[index], ...patch };
    updateField('focusAreas', next);
  }

  function updateWork(id: string, patch: Partial<PersonalWorkItem>) {
    updateField(
      'works',
      site.works.map((w) => (w.id === id ? { ...w, ...patch } : w))
    );
  }

  function addWork() {
    updateField('works', [
      {
        id: `pw-${Date.now()}`,
        title: '',
        category: isEnglish ? 'Project' : 'Proyek',
        year: String(new Date().getFullYear()),
        role: '',
        summary: '',
        outcome: '',
      },
      ...site.works,
    ]);
  }

  function removeWork(id: string) {
    updateField(
      'works',
      site.works.filter((w) => w.id !== id)
    );
  }

  function updateExperience(id: string, patch: Partial<PersonalExperienceItem>) {
    updateField(
      'experiences',
      site.experiences.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex))
    );
  }

  function addExperience() {
    updateField('experiences', [
      {
        id: `pe-${Date.now()}`,
        period: `${new Date().getFullYear()} – ${isEnglish ? 'Present' : 'Sekarang'}`,
        role: '',
        organization: '',
        highlight: '',
      },
      ...site.experiences,
    ]);
  }

  function removeExperience(id: string) {
    updateField(
      'experiences',
      site.experiences.filter((ex) => ex.id !== id)
    );
  }

  async function handleImageUpload(
    e: ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void,
    maxWidth = 1100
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
    if (!site.fullName.trim() && !site.headline.trim()) {
      setFeedback({
        type: 'err',
        text: isEnglish
          ? 'Please enter your full name or main headline first.'
          : 'Isi nama lengkap atau kalimat utama terlebih dahulu.',
      });
      return;
    }
    setIsPolishing(true);
    try {
      const result = await polishCopyWithGemini({
        track: 'personal',
        name: site.fullName,
        category: site.roleTitle,
        headline: site.headline,
        shortDescription: site.bio,
        story: site.bio,
        highlights: site.focusAreas.slice(0, 3).map((item) => ({
          title: item.title,
          description: item.description,
        })),
        language: isEnglish ? 'en' : 'id',
      });

      const nextFocusAreas =
        result.highlights.length > 0
          ? [0, 1, 2].map((idx) => {
              const prev = site.focusAreas[idx];
              const incoming = result.highlights[idx];
              return {
                id: prev?.id || `fa-${idx + 1}`,
                title: incoming?.title?.trim() || prev?.title || '',
                description: incoming?.description?.trim() || prev?.description || '',
              };
            })
          : site.focusAreas;

      onChange({
        ...site,
        headline: result.headline || site.headline,
        bio: result.story || result.shortDescription || site.bio,
        focusAreas: nextFocusAreas,
        whatsapp: {
          ...site.whatsapp,
          greetingMessage: result.greetingMessage || site.whatsapp.greetingMessage,
        },
      });
      setFeedback({
        type: 'ok',
        text: isEnglish
          ? 'Personal headline, professional bio, three focus areas, and WhatsApp chat greeting have been expanded & refined.'
          : 'Headline personal, bio profesional, tiga fokus layanan, dan pembuka chat WhatsApp telah dikembangkan & disempurnakan.',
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
            ? 'Personal Branding Dedicated Questionnaire · Profile & Portfolio'
            : 'Kuesioner Khusus Jalur Personal Branding · Profil & Portofolio'}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {isEnglish
            ? 'Build Your Profile & Track Record'
            : 'Bangun Profil & Rekam Jejak Anda'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isEnglish
            ? 'Complete the personal branding prompts below to showcase your expertise, selected works, career history, and direct collaboration links.'
            : 'Lengkapi pertanyaan personal branding berikut untuk menampilkan keahlian, karya terpilih, riwayat karier, dan tautan kolaborasi langsung.'}
        </p>
      </div>

      {/* LinkedIn Profile Import Card */}
      <LinkedInImportCard
        site={site}
        onApplySite={onChange}
        onFocusPreviewSection={onFocusPreviewSection}
        onJumpToWorksTab={() => {
          setSection('karya');
          onFocusPreviewSection?.('karya');
        }}
        variant="compact"
      />

      {/* 10-Type Personal Preset Dropdown */}
      <div className="space-y-1.5">
        <label
          htmlFor="personal-preset-select"
          className="block text-xs font-medium text-slate-600"
        >
          {isEnglish
            ? 'Choose a personal profile sample template (10 options)'
            : 'Pilih tipe contoh profil personal (10 pilihan)'}
        </label>
        <select
          id="personal-preset-select"
          value={PERSONAL_PRESETS.find((p) => p.data.fullName === site.fullName)?.id ?? ''}
          onChange={(e) => {
            if (e.target.value) handlePresetClick(e.target.value);
          }}
          className="w-full px-3.5 py-2.5 text-sm bg-white text-slate-800 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
        >
          <option value="" disabled>
            {isEnglish
              ? '-- Select a personal profile sample type --'
              : '-- Pilih tipe contoh profil personal --'}
          </option>
          {PERSONAL_PRESETS.map((preset, idx) => (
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
              id: 'profil' as PersSection,
              label: isEnglish ? '01. Profile & Skills' : '01. Profil & Keahlian',
            },
            {
              id: 'karya' as PersSection,
              label: isEnglish
                ? `02. Works (${site.works.length}) & Career`
                : `02. Karya (${site.works.length}) & Karier`,
            },
            {
              id: 'tampilan' as PersSection,
              label: isEnglish ? '03. Theme & Photos' : '03. Tema & Foto',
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
                onFocusPreviewSection?.(tab.id === 'karya' ? 'karya' : 'beranda');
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
              <label htmlFor="pers-fullname" className="block text-sm font-semibold text-slate-900">
                {isEnglish
                  ? 'Full name you want to be known by...'
                  : 'Nama lengkap yang ingin dikenal publik...'}
              </label>
              <input
                id="pers-fullname"
                type="text"
                value={site.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                placeholder={isEnglish ? 'e.g. Raka Mahendra' : 'Mis. Raka Mahendra'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pers-role" className="block text-sm font-semibold text-slate-900">
                {isEnglish ? 'My primary profession or role...' : 'Profesi atau peran utama saya...'}
              </label>
              <input
                id="pers-role"
                type="text"
                value={site.roleTitle}
                onChange={(e) => updateField('roleTitle', e.target.value)}
                placeholder={
                  isEnglish
                    ? 'e.g. Product Designer & UX Speaker'
                    : 'Mis. Product Designer & Pembicara UX'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pers-loc" className="block text-xs font-medium text-slate-600">
                {isEnglish ? 'Location / Work base' : 'Domisili / Basis kerja'}
              </label>
              <input
                id="pers-loc"
                type="text"
                value={site.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder={isEnglish ? 'Jakarta & Remote' : 'Jakarta & Remote'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pers-avail" className="block text-xs font-medium text-slate-600">
                {isEnglish ? 'Current availability status' : 'Status ketersediaan saat ini'}
              </label>
              <input
                id="pers-avail"
                type="text"
                value={site.availability}
                onChange={(e) => updateField('availability', e.target.value)}
                placeholder={
                  isEnglish
                    ? 'Open for consulting & speaking invitations'
                    : 'Terbuka untuk konsultasi & undangan bicara'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pers-headline" className="block text-sm font-semibold text-slate-900">
                {isEnglish
                  ? 'One sentence summarizing the impact of my work...'
                  : 'Satu kalimat yang merangkum dampak karya saya...'}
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
              id="pers-headline"
              type="text"
              value={site.headline}
              onChange={(e) => updateField('headline', e.target.value)}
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
            <label htmlFor="pers-bio" className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'My introduction & professional bio...'
                : 'Perkenalan & bio profesional saya...'}
            </label>
            <textarea
              id="pers-bio"
              rows={3}
              value={site.bio}
              onChange={(e) => updateField('bio', e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <BannerUploadCard
              imageUrl={site.portraitImage}
              title={isEnglish ? 'Main Banner & Profile Photo' : 'Foto Banner & Profil Utama'}
              description={
                isEnglish
                  ? 'Upload a photo from your device to replace the hero banner at the top of your profile page.'
                  : 'Unggah file foto dari perangkat Anda untuk mengganti foto banner pembuka di bagian atas halaman profil Anda.'
              }
              emptyLabel={
                isEnglish
                  ? 'No banner photo — click to choose an image file'
                  : 'Tanpa foto banner — klik untuk memilih file gambar'
              }
              aspectClass="aspect-16/9"
              onUpload={(e) =>
                handleImageUpload(
                  e,
                  (url) => {
                    updateField('portraitImage', url);
                    onFocusPreviewSection?.('beranda');
                  },
                  1100
                )
              }
              onClear={() => updateField('portraitImage', undefined)}
            />

            <BackgroundUploadCard
              backgroundImage={site.backgroundImage}
              selectedTheme={site.theme}
              title={isEnglish ? 'Website Background Photo' : 'Foto Background Website'}
              description={
                isEnglish
                  ? 'Upload a background photo applied across your entire personal branding website.'
                  : 'Unggah file foto latar belakang untuk seluruh halaman website personal branding Anda.'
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

          <div className="space-y-1.5">
            <label htmlFor="pers-skills" className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Core skills list (comma-separated)'
                : 'Daftar keahlian inti (pisahkan dengan koma)'}
            </label>
            <input
              id="pers-skills"
              type="text"
              value={skillsInput}
              onChange={(e) => {
                setSkillsInput(e.target.value);
                updateField(
                  'skills',
                  e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                );
              }}
              placeholder="Product Strategy, UX Research, Design Systems, Public Speaking"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          {/* 3 Focus Areas */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <span className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Three focus areas / collaboration services I offer'
                : 'Tiga fokus layanan / kolaborasi yang saya buka'}
            </span>
            {[0, 1, 2].map((idx) => {
              const item = site.focusAreas[idx] ?? {
                id: `pf-slot-${idx}`,
                title: '',
                description: '',
              };
              return (
                <div
                  key={item.id}
                  className="grid sm:grid-cols-12 gap-2.5 p-3 rounded-lg bg-white border border-slate-200"
                >
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateFocusArea(idx, { title: e.target.value })}
                    placeholder={
                      isEnglish ? `Focus ${idx + 1} (title)` : `Fokus ${idx + 1} (judul)`
                    }
                    className="sm:col-span-5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateFocusArea(idx, { description: e.target.value })}
                    placeholder={
                      isEnglish ? 'Short 1-sentence description' : 'Deskripsi 1 kalimat singkat'
                    }
                    className="sm:col-span-7 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                </div>
              );
            })}
          </div>

          {/* Social & Direct Links */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <span className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Professional networks & call-to-action button'
                : 'Jejaring profesional & tombol ajakan'}
            </span>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="email"
                value={site.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder={isEnglish ? 'Professional email' : 'Email profesional'}
                aria-label={isEnglish ? 'Professional email' : 'Email profesional'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <input
                type="text"
                value={site.ctaLabel}
                onChange={(e) => updateField('ctaLabel', e.target.value)}
                placeholder={
                  isEnglish
                    ? "CTA text (e.g. Let's Collaborate)"
                    : 'Teks CTA (mis. Ajak Berkolaborasi)'
                }
                aria-label={isEnglish ? 'Primary CTA button text' : 'Teks tombol ajakan utama'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="url"
                value={site.linkedinUrl}
                onChange={(e) => updateField('linkedinUrl', e.target.value)}
                placeholder={isEnglish ? 'LinkedIn URL' : 'URL LinkedIn'}
                aria-label={isEnglish ? 'LinkedIn URL' : 'URL LinkedIn'}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <input
                type="text"
                value={site.instagramHandle}
                onChange={(e) => updateField('instagramHandle', e.target.value)}
                placeholder="@instagram"
                aria-label={isEnglish ? 'Instagram username' : 'Username Instagram'}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <input
                type="url"
                value={site.portfolioUrl}
                onChange={(e) => updateField('portfolioUrl', e.target.value)}
                placeholder={isEnglish ? 'Dribbble / GitHub URL' : 'URL Dribbble / GitHub'}
                aria-label={isEnglish ? 'External portfolio URL' : 'Tautan portofolio eksternal'}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>
        </div>
      )}

      {section === 'karya' && (
        <div className="space-y-6">
          {/* Selected Works */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {isEnglish ? 'Selected Works & Projects' : 'Karya & Proyek Terpilih'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isEnglish
                    ? 'Showcase 2–6 standout works that best represent your quality.'
                    : 'Tampilkan 2–6 karya terbaik yang paling mencerminkan kualitas Anda.'}
                </p>
              </div>
              <button
                type="button"
                onClick={addWork}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{isEnglish ? 'Add Work' : 'Tambah Karya'}</span>
              </button>
            </div>

            {site.works.map((w, idx) => (
              <div key={w.id} className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">
                    {isEnglish ? `Work #${idx + 1}` : `Karya #${idx + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeWork(w.id)}
                    aria-label={isEnglish ? 'Remove work' : 'Hapus karya'}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <input
                  type="text"
                  value={w.title}
                  onChange={(e) => updateWork(w.id, { title: e.target.value })}
                  placeholder={isEnglish ? 'Project / work title' : 'Judul proyek / karya'}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />

                <div className="grid sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={w.category}
                    onChange={(e) => updateWork(w.id, { category: e.target.value })}
                    placeholder={
                      isEnglish ? 'Category (e.g. Fintech)' : 'Kategori (mis. Fintech)'
                    }
                    className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={w.year}
                    onChange={(e) => updateWork(w.id, { year: e.target.value })}
                    placeholder={isEnglish ? 'Year (2025)' : 'Tahun (2025)'}
                    className="px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={w.role}
                    onChange={(e) => updateWork(w.id, { role: e.target.value })}
                    placeholder={isEnglish ? 'Your role' : 'Peran Anda'}
                    className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                </div>

                <textarea
                  rows={2}
                  value={w.summary}
                  onChange={(e) => updateWork(w.id, { summary: e.target.value })}
                  placeholder={isEnglish ? 'Short project summary...' : 'Ringkasan singkat proyek...'}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />

                <div className="grid sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    value={w.outcome}
                    onChange={(e) => updateWork(w.id, { outcome: e.target.value })}
                    placeholder={
                      isEnglish
                        ? 'Impact / outcome (e.g. Rating rose to 4.7)'
                        : 'Dampak / hasil (mis. Rating naik 4,7)'
                    }
                    className="sm:col-span-7 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <div className="sm:col-span-5 flex items-center gap-2">
                    <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {w.image
                          ? isEnglish
                            ? 'Change Image'
                            : 'Ganti Gambar'
                          : isEnglish
                            ? 'Work Photo'
                            : 'Foto Karya'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) =>
                          handleImageUpload(e, (url) => updateWork(w.id, { image: url }), 1000)
                        }
                        className="hidden"
                      />
                    </label>
                    {w.image && (
                      <button
                        type="button"
                        onClick={() => updateWork(w.id, { image: undefined })}
                        aria-label={isEnglish ? 'Remove work photo' : 'Hapus foto karya'}
                        className="p-2 text-slate-500 hover:text-red-600 border border-slate-200 rounded-md cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {w.image && (
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="w-20 h-14 rounded-md overflow-hidden border border-slate-200 bg-white shrink-0">
                      <img
                        src={w.image}
                        alt={
                          isEnglish
                            ? `Work photo ${w.title || `#${idx + 1}`}`
                            : `Foto karya ${w.title || `#${idx + 1}`}`
                        }
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {isEnglish ? 'Work photo attached' : 'Foto karya terpasang'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isEnglish
                          ? 'Click “Change Image” above to update this work photo.'
                          : 'Klik “Ganti Gambar” di atas untuk mengubah foto karya ini.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Career Timeline */}
          <div className="pt-5 border-t border-slate-200 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {isEnglish ? 'Career History & Experience' : 'Riwayat Karier & Pengalaman'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isEnglish
                    ? 'Shows your professional journey in chronological order.'
                    : 'Menampilkan perjalanan peran profesional secara kronologis.'}
                </p>
              </div>
              <button
                type="button"
                onClick={addExperience}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{isEnglish ? 'Add Experience' : 'Tambah Pengalaman'}</span>
              </button>
            </div>

            {site.experiences.map((ex, idx) => (
              <div key={ex.id} className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">
                    {isEnglish ? `Experience #${idx + 1}` : `Pengalaman #${idx + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeExperience(ex.id)}
                    aria-label={isEnglish ? 'Remove experience' : 'Hapus pengalaman'}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={ex.period}
                    onChange={(e) => updateExperience(ex.id, { period: e.target.value })}
                    placeholder={isEnglish ? '2022 – Present' : '2022 – Sekarang'}
                    className="px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={ex.role}
                    onChange={(e) => updateExperience(ex.id, { role: e.target.value })}
                    placeholder={isEnglish ? 'Title / Role' : 'Jabatan / Peran'}
                    className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={ex.organization}
                    onChange={(e) => updateExperience(ex.id, { organization: e.target.value })}
                    placeholder={isEnglish ? 'Company / Institution' : 'Perusahaan / Institusi'}
                    className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                </div>
                <input
                  type="text"
                  value={ex.highlight}
                  onChange={(e) => updateExperience(ex.id, { highlight: e.target.value })}
                  placeholder={
                    isEnglish
                      ? 'Key achievement in this role (1 sentence)'
                      : 'Pencapaian utama di posisi ini (1 kalimat)'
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
                ? 'Choose your Personal Branding website style'
                : 'Pilih gaya visual website Personal Branding'
            }
            track="personal"
            selectedTheme={site.theme}
            backgroundImage={site.backgroundImage}
            inspirationStyle={site.inspirationStyle}
            onSelectTheme={(themeId) =>
              onChange({ ...site, theme: themeId, inspirationStyle: undefined })
            }
            onUploadBackground={(e) =>
              handleImageUpload(e, (url) => updateField('backgroundImage', url), 1600)
            }
            onClearBackground={() => updateField('backgroundImage', undefined)}
            onApplyInspiration={(style) => {
              updateField('inspirationStyle', style);
              onFocusPreviewSection?.('beranda');
            }}
            onClearInspiration={() => updateField('inspirationStyle', undefined)}
          />

          <div className="pt-5 border-t border-slate-200 grid sm:grid-cols-2 gap-4">
            <BannerUploadCard
              imageUrl={site.portraitImage}
              title={isEnglish ? 'Main Banner & Profile Photo' : 'Foto Banner & Profil Utama'}
              description={
                isEnglish
                  ? 'Use a high-resolution natural portrait to appear in the opening hero banner.'
                  : 'Gunakan potret natural beresolusi baik untuk tampil di bagian banner pembuka halaman.'
              }
              emptyLabel={
                isEnglish
                  ? 'No banner photo (typographic layout)'
                  : 'Tanpa foto banner (tampilan tipografi)'
              }
              aspectClass="aspect-4/3"
              onUpload={(e) =>
                handleImageUpload(
                  e,
                  (url) => {
                    updateField('portraitImage', url);
                    onFocusPreviewSection?.('beranda');
                  },
                  1100
                )
              }
              onClear={() => updateField('portraitImage', undefined)}
            />

            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {isEnglish
                    ? 'Personal Logo / Monogram (Optional)'
                    : 'Logo / Monogram Personal (Opsional)'}
                </p>
                <p className="text-xs text-slate-500">
                  {isEnglish
                    ? 'Displayed in the top navigation bar alongside your name.'
                    : 'Tampil di bilah navigasi atas bersama nama Anda.'}
                </p>
              </div>
              {site.logoImage ? (
                <div className="h-24 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center p-3">
                  <img
                    src={site.logoImage}
                    alt={isEnglish ? 'Personal logo preview' : 'Pratinjau logo personal'}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain rounded"
                  />
                </div>
              ) : (
                <div className="h-24 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                  {isEnglish ? 'Using full name text' : 'Menggunakan teks nama lengkap'}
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
