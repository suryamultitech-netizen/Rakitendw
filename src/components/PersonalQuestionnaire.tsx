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
        category: 'Proyek',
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
        period: `${new Date().getFullYear()} – Sekarang`,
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
      setFeedback({ type: 'err', text: 'Gambar gagal dibaca. Gunakan format JPG, PNG, atau WebP.' });
    } finally {
      e.target.value = '';
    }
  }

  async function handlePolishCopy() {
    setFeedback(null);
    if (!site.fullName.trim() && !site.headline.trim()) {
      setFeedback({ type: 'err', text: 'Isi nama lengkap atau kalimat utama terlebih dahulu.' });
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
        text: 'Headline personal, bio profesional, tiga fokus layanan, dan pembuka chat WhatsApp telah dikembangkan & disempurnakan.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyempurnakan kalimat.',
      });
    } finally {
      setIsPolishing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-800">
          Kuesioner Khusus Jalur Personal Branding · Profil &amp; Portofolio
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Bangun Profil &amp; Rekam Jejak Anda
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Lengkapi pertanyaan personal branding berikut untuk menampilkan keahlian, karya terpilih,
          riwayat karier, dan tautan kolaborasi langsung.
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
          Pilih tipe contoh profil personal (10 pilihan)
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
            -- Pilih tipe contoh profil personal --
          </option>
          {PERSONAL_PRESETS.map((preset, idx) => (
            <option key={preset.id} value={preset.id}>
              {String(idx + 1).padStart(2, '0')}. {preset.category} — {preset.label}
            </option>
          ))}
        </select>
      </div>

      {/* Sub-section Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
        {(
          [
            { id: 'profil' as PersSection, label: '01. Profil & Keahlian' },
            { id: 'karya' as PersSection, label: `02. Karya (${site.works.length}) & Karier` },
            { id: 'tampilan' as PersSection, label: '03. Tema & Foto' },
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
                Nama lengkap yang ingin dikenal publik...
              </label>
              <input
                id="pers-fullname"
                type="text"
                value={site.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                placeholder="Mis. Raka Mahendra"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pers-role" className="block text-sm font-semibold text-slate-900">
                Profesi atau peran utama saya...
              </label>
              <input
                id="pers-role"
                type="text"
                value={site.roleTitle}
                onChange={(e) => updateField('roleTitle', e.target.value)}
                placeholder="Mis. Product Designer & Pembicara UX"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pers-loc" className="block text-xs font-medium text-slate-600">
                Domisili / Basis kerja
              </label>
              <input
                id="pers-loc"
                type="text"
                value={site.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder="Jakarta & Remote"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pers-avail" className="block text-xs font-medium text-slate-600">
                Status ketersediaan saat ini
              </label>
              <input
                id="pers-avail"
                type="text"
                value={site.availability}
                onChange={(e) => updateField('availability', e.target.value)}
                placeholder="Terbuka untuk konsultasi & undangan bicara"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pers-headline" className="block text-sm font-semibold text-slate-900">
                Satu kalimat yang merangkum dampak karya saya...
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
                <span>{isPolishing ? 'Menyempurnakan...' : 'Sempurnakan Kalimat'}</span>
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
              Perkenalan &amp; bio profesional saya...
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
              title="Foto Banner & Profil Utama"
              description="Unggah file foto dari perangkat Anda untuk mengganti foto banner pembuka di bagian atas halaman profil Anda."
              emptyLabel="Tanpa foto banner — klik untuk memilih file gambar"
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
              title="Foto Background Website"
              description="Unggah file foto latar belakang untuk seluruh halaman website personal branding Anda."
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
              Daftar keahlian inti (pisahkan dengan koma)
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
              Tiga fokus layanan / kolaborasi yang saya buka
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
                    placeholder={`Fokus ${idx + 1} (judul)`}
                    className="sm:col-span-5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateFocusArea(idx, { description: e.target.value })}
                    placeholder="Deskripsi 1 kalimat singkat"
                    className="sm:col-span-7 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                </div>
              );
            })}
          </div>

          {/* Social & Direct Links */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <span className="block text-sm font-semibold text-slate-900">
              Jejaring profesional &amp; tombol ajakan
            </span>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="email"
                value={site.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="Email profesional"
                aria-label="Email profesional"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <input
                type="text"
                value={site.ctaLabel}
                onChange={(e) => updateField('ctaLabel', e.target.value)}
                placeholder="Teks CTA (mis. Ajak Berkolaborasi)"
                aria-label="Teks tombol ajakan utama"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="url"
                value={site.linkedinUrl}
                onChange={(e) => updateField('linkedinUrl', e.target.value)}
                placeholder="URL LinkedIn"
                aria-label="URL LinkedIn"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <input
                type="text"
                value={site.instagramHandle}
                onChange={(e) => updateField('instagramHandle', e.target.value)}
                placeholder="@instagram"
                aria-label="Username Instagram"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <input
                type="url"
                value={site.portfolioUrl}
                onChange={(e) => updateField('portfolioUrl', e.target.value)}
                placeholder="URL Dribbble / GitHub"
                aria-label="Tautan portofolio eksternal"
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
                <h2 className="text-sm font-semibold text-slate-900">Karya &amp; Proyek Terpilih</h2>
                <p className="text-xs text-slate-500">
                  Tampilkan 2–6 karya terbaik yang paling mencerminkan kualitas Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={addWork}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Karya</span>
              </button>
            </div>

            {site.works.map((w, idx) => (
              <div key={w.id} className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">Karya #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeWork(w.id)}
                    aria-label="Hapus karya"
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <input
                  type="text"
                  value={w.title}
                  onChange={(e) => updateWork(w.id, { title: e.target.value })}
                  placeholder="Judul proyek / karya"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />

                <div className="grid sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={w.category}
                    onChange={(e) => updateWork(w.id, { category: e.target.value })}
                    placeholder="Kategori (mis. Fintech)"
                    className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={w.year}
                    onChange={(e) => updateWork(w.id, { year: e.target.value })}
                    placeholder="Tahun (2025)"
                    className="px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={w.role}
                    onChange={(e) => updateWork(w.id, { role: e.target.value })}
                    placeholder="Peran Anda"
                    className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                </div>

                <textarea
                  rows={2}
                  value={w.summary}
                  onChange={(e) => updateWork(w.id, { summary: e.target.value })}
                  placeholder="Ringkasan singkat proyek..."
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />

                <div className="grid sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    value={w.outcome}
                    onChange={(e) => updateWork(w.id, { outcome: e.target.value })}
                    placeholder="Dampak / hasil (mis. Rating naik 4,7)"
                    className="sm:col-span-7 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <div className="sm:col-span-5 flex items-center gap-2">
                    <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{w.image ? 'Ganti Gambar' : 'Foto Karya'}</span>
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
                        aria-label="Hapus foto karya"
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
                        alt={`Foto karya ${w.title || `#${idx + 1}`}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        Foto karya terpasang
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Klik &ldquo;Ganti Gambar&rdquo; di atas untuk mengubah foto karya ini.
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
                <h2 className="text-sm font-semibold text-slate-900">Riwayat Karier &amp; Pengalaman</h2>
                <p className="text-xs text-slate-500">
                  Menampilkan perjalanan peran profesional secara kronologis.
                </p>
              </div>
              <button
                type="button"
                onClick={addExperience}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Pengalaman</span>
              </button>
            </div>

            {site.experiences.map((ex, idx) => (
              <div key={ex.id} className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">Pengalaman #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeExperience(ex.id)}
                    aria-label="Hapus pengalaman"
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
                    placeholder="2022 – Sekarang"
                    className="px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={ex.role}
                    onChange={(e) => updateExperience(ex.id, { role: e.target.value })}
                    placeholder="Jabatan / Peran"
                    className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={ex.organization}
                    onChange={(e) => updateExperience(ex.id, { organization: e.target.value })}
                    placeholder="Perusahaan / Institusi"
                    className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                </div>
                <input
                  type="text"
                  value={ex.highlight}
                  onChange={(e) => updateExperience(ex.id, { highlight: e.target.value })}
                  placeholder="Pencapaian utama di posisi ini (1 kalimat)"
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
            heading="Pilih gaya visual website Personal Branding"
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
              title="Foto Banner & Profil Utama"
              description="Gunakan potret natural beresolusi baik untuk tampil di bagian banner pembuka halaman."
              emptyLabel="Tanpa foto banner (tampilan tipografi)"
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
                <p className="text-sm font-semibold text-slate-900">Logo / Monogram Personal (Opsional)</p>
                <p className="text-xs text-slate-500">
                  Tampil di bilah navigasi atas bersama nama Anda.
                </p>
              </div>
              {site.logoImage ? (
                <div className="h-24 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center p-3">
                  <img
                    src={site.logoImage}
                    alt="Pratinjau logo personal"
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain rounded"
                  />
                </div>
              ) : (
                <div className="h-24 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                  Menggunakan teks nama lengkap
                </div>
              )}
              <div className="flex items-center gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200/80 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{site.logoImage ? 'Ganti Logo' : 'Unggah Logo'}</span>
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
                    Hapus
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
