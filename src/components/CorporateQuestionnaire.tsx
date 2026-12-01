import { useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  CorporateCaseStudy,
  CorporateMetric,
  CorporateService,
  CorporateSiteData,
  ThemeId,
} from '../types/site';
import { CORPORATE_PRESETS, THEMES } from '../data/presets';
import { compressImageFile } from '../lib/imageUtils';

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
  const [section, setSection] = useState<CorpSection>('profil');
  const [isPolishing, setIsPolishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  function updateField<K extends keyof CorporateSiteData>(key: K, value: CorporateSiteData[K]) {
    onChange({ ...site, [key]: value });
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
      setFeedback({ type: 'err', text: 'Gambar gagal dibaca. Gunakan format JPG, PNG, atau WebP.' });
    } finally {
      e.target.value = '';
    }
  }

  async function handlePolishCopy() {
    setFeedback(null);
    if (!site.companyName.trim()) {
      setFeedback({ type: 'err', text: 'Isi nama perusahaan terlebih dahulu.' });
      return;
    }
    setIsPolishing(true);
    try {
      const resp = await fetch('/api/polish-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          track: 'corporate',
          name: site.companyName,
          category: site.industry,
          headline: site.headline,
          shortDescription: site.subheadline,
          story: site.about,
        }),
      });
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok || !payload.data) {
        throw new Error(payload.error || 'Gagal menyempurnakan kalimat perusahaan.');
      }
      onChange({
        ...site,
        headline: payload.data.headline || site.headline,
        subheadline: payload.data.shortDescription || site.subheadline,
        about: payload.data.story || site.about,
        whatsapp: {
          ...site.whatsapp,
          greetingMessage: payload.data.greetingMessage || site.whatsapp.greetingMessage,
        },
      });
      setFeedback({
        type: 'ok',
        text: 'Proposisi nilai, ringkasan perusahaan, dan pesan WhatsApp Bisnis telah disempurnakan.',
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
          Kuesioner Khusus Jalur Corporate · Profil Perusahaan &amp; B2B
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Susun Profil &amp; Kapabilitas Perusahaan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Jawab pertanyaan khusus B2B di bawah ini untuk membentuk halaman korporat berwibawa dengan
          formulir permintaan penawaran ke WhatsApp Bisnis.
        </p>
      </div>

      {/* 10-Type Corporate Preset Dropdown */}
      <div className="space-y-1.5">
        <label
          htmlFor="corporate-preset-select"
          className="block text-xs font-medium text-slate-600"
        >
          Pilih tipe contoh perusahaan (10 pilihan)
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
            -- Pilih tipe contoh perusahaan --
          </option>
          {CORPORATE_PRESETS.map((preset, idx) => (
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
            { id: 'profil' as CorpSection, label: '01. Identitas & Metrik' },
            {
              id: 'layanan' as CorpSection,
              label: `02. Layanan (${site.services.length}) & Kasus`,
            },
            { id: 'tampilan' as CorpSection, label: '03. Tema & Visual' },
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
                Nama resmi perusahaan kami...
              </label>
              <input
                id="corp-name"
                type="text"
                value={site.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                placeholder="Mis. PT Nava Struktur Nusantara"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="corp-industry" className="block text-sm font-semibold text-slate-900">
                Sektor industri utama...
              </label>
              <input
                id="corp-industry"
                type="text"
                value={site.industry}
                onChange={(e) => updateField('industry', e.target.value)}
                placeholder="Mis. Konsultan Teknik, Logistik B2B"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="corp-year" className="block text-xs font-medium text-slate-600">
                Tahun berdiri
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
                Kota kantor pusat
              </label>
              <input
                id="corp-hq"
                type="text"
                value={site.headquarters}
                onChange={(e) => updateField('headquarters', e.target.value)}
                placeholder="Jakarta Selatan"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="corp-cta" className="block text-xs font-medium text-slate-600">
                Tombol ajakan utama
              </label>
              <input
                id="corp-cta"
                type="text"
                value={site.ctaLabel}
                onChange={(e) => updateField('ctaLabel', e.target.value)}
                placeholder="Jadwalkan Konsultasi"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="corp-cred" className="block text-sm font-semibold text-slate-900">
              Sertifikasi, legalitas, atau tanda kredibilitas perusahaan...
            </label>
            <input
              id="corp-cred"
              type="text"
              value={site.credentials}
              onChange={(e) => updateField('credentials', e.target.value)}
              placeholder="Mis. ISO 9001:2015 · SBU Kualifikasi Menengah"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="corp-headline" className="block text-sm font-semibold text-slate-900">
                Proposisi nilai utama perusahaan kami...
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
              id="corp-headline"
              type="text"
              value={site.headline}
              onChange={(e) => updateField('headline', e.target.value)}
              placeholder="Mis. Perencanaan struktur presisi untuk proyek komersial tepat waktu"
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
              Siapa klien kami dan masalah apa yang kami selesaikan?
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
              Ringkasan profil &amp; metodologi kerja perusahaan...
            </label>
            <textarea
              id="corp-about"
              rows={3}
              value={site.about}
              onChange={(e) => updateField('about', e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          {/* 3 Quantified Corporate Metrics */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <span className="block text-sm font-semibold text-slate-900">
              Tiga angka pencapaian terukur perusahaan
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
                      placeholder="Mis. 84+"
                      aria-label={`Angka metrik ${idx + 1}`}
                      className="sm:col-span-3 px-3 py-2 text-sm font-mono font-semibold tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                    />
                    <input
                      type="text"
                      value={m.label}
                      onChange={(e) => updateMetric(idx, { label: e.target.value })}
                      placeholder="Label (mis. Proyek Selesai)"
                      aria-label={`Label metrik ${idx + 1}`}
                      className="sm:col-span-4 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                    />
                    <input
                      type="text"
                      value={m.context}
                      onChange={(e) => updateMetric(idx, { context: e.target.value })}
                      placeholder="Konteks waktu / sektor"
                      aria-label={`Konteks metrik ${idx + 1}`}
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
              Alamat kantor &amp; kanal resmi perusahaan
            </span>
            <input
              type="text"
              value={site.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="Alamat gedung / kantor pusat"
              aria-label="Alamat kantor pusat"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="email"
                value={site.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="Email resmi (halo@perusahaan.co.id)"
                aria-label="Email resmi perusahaan"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <input
                type="text"
                value={site.operatingHours}
                onChange={(e) => updateField('operatingHours', e.target.value)}
                placeholder="Senin – Jumat, 08.30 – 17.30 WIB"
                aria-label="Jam kerja kantor"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <input
              type="url"
              value={site.linkedinUrl}
              onChange={(e) => updateField('linkedinUrl', e.target.value)}
              placeholder="Tautan LinkedIn perusahaan (opsional)"
              aria-label="Tautan LinkedIn perusahaan"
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
                  Kapabilitas &amp; Layanan Utama
                </h2>
                <p className="text-xs text-slate-500">
                  Ditampilkan sebagai daftar layanan bernomor (01, 02, 03) yang ringkas dan jelas.
                </p>
              </div>
              <button
                type="button"
                onClick={addService}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Layanan</span>
              </button>
            </div>

            {site.services.map((srv, idx) => (
              <div
                key={srv.id}
                className="p-4 rounded-xl bg-white border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-slate-500">
                    Layanan {String(idx + 1).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeService(srv.id)}
                    aria-label="Hapus layanan"
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <input
                  type="text"
                  value={srv.title}
                  onChange={(e) => updateService(srv.id, { title: e.target.value })}
                  placeholder="Nama layanan (mis. Perencanaan Struktur & BIM)"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />
                <textarea
                  rows={2}
                  value={srv.scope}
                  onChange={(e) => updateService(srv.id, { scope: e.target.value })}
                  placeholder="Ruang lingkup pengerjaan..."
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />
                <input
                  type="text"
                  value={srv.deliverable}
                  onChange={(e) => updateService(srv.id, { deliverable: e.target.value })}
                  placeholder="Keluaran utama yang diterima klien (mis. Laporan audit & DED)"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />

                {/* Foto Kegiatan Korporasi untuk Layanan */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Foto Kegiatan Korporasi (Opsional)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Dokumentasi proyek, operasional tim, atau kegiatan layanan ini.
                      </p>
                    </div>
                  </div>

                  {srv.image ? (
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="w-28 h-[70px] rounded-md overflow-hidden border border-slate-200 bg-white shrink-0">
                        <img
                          src={srv.image}
                          alt={`Foto kegiatan ${srv.title || `Layanan ${idx + 1}`}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap">
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ganti Foto</span>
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
                          Hapus Foto
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-teal-800 bg-teal-50/45 border border-dashed border-teal-300/80 rounded-lg hover:bg-teal-50 hover:border-teal-500 transition-colors cursor-pointer">
                      <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Unggah Foto Kegiatan Korporasi</span>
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
                  Studi Kasus &amp; Bukti Proyek Terpilih
                </h2>
                <p className="text-xs text-slate-500">
                  Tunjukkan hasil nyata yang pernah dicapai bagi klien Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={addCaseStudy}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Studi Kasus</span>
              </button>
            </div>

            {site.caseStudies.map((cs, idx) => (
              <div
                key={cs.id}
                className="p-4 rounded-xl bg-white border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">Studi Kasus #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeCaseStudy(cs.id)}
                    aria-label="Hapus studi kasus"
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
                    placeholder="Nama proyek / klien"
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    value={cs.sector}
                    onChange={(e) => updateCaseStudy(cs.id, { sector: e.target.value })}
                    placeholder="Sektor (mis. Logistik / Properti)"
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                  />
                </div>
                <input
                  type="text"
                  value={cs.outcomeMetric}
                  onChange={(e) => updateCaseStudy(cs.id, { outcomeMetric: e.target.value })}
                  placeholder="Hasil terukur (mis. Hemat 11% biaya baja struktural)"
                  className="w-full px-3 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />
                <textarea
                  rows={2}
                  value={cs.summary}
                  onChange={(e) => updateCaseStudy(cs.id, { summary: e.target.value })}
                  placeholder="Ringkasan singkat tantangan & solusi..."
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-teal-700"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'tampilan' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <span className="block text-sm font-semibold text-slate-900">
              Pilih nuansa visual website Corporate
            </span>
            <div className="grid sm:grid-cols-2 gap-3">
              {THEMES.map((theme) => {
                const selected = site.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => updateField('theme', theme.id as ThemeId)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'border-teal-700 bg-teal-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{theme.name}</span>
                      <div className="flex items-center gap-1" aria-hidden="true">
                        {theme.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="w-3.5 h-3.5 rounded-full border border-slate-300"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{theme.subtitle}</p>
                    <p className="mt-2 text-[11px] font-mono text-slate-500">{theme.fontLabel}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Foto Kantor / Fasilitas Utama</p>
                <p className="text-xs text-slate-500">Tampil di bagian hero dan ikut dikemas di ZIP.</p>
              </div>
              {site.heroImage ? (
                <div className="aspect-16/9 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={site.heroImage}
                    alt="Foto utama perusahaan"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="aspect-16/9 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                  Tanpa foto utama
                </div>
              )}
              <div className="flex items-center gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200/80 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{site.heroImage ? 'Ganti Foto' : 'Unggah Foto'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleImageUpload(e, (url) => updateField('heroImage', url), 1400)}
                    className="hidden"
                  />
                </label>
                {site.heroImage && (
                  <button
                    type="button"
                    onClick={() => updateField('heroImage', undefined)}
                    className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:text-red-700 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Logo Perusahaan (Opsional)</p>
                <p className="text-xs text-slate-500">Tampil di bilah navigasi atas.</p>
              </div>
              {site.logoImage ? (
                <div className="h-24 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center p-3">
                  <img
                    src={site.logoImage}
                    alt="Logo perusahaan"
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain rounded"
                  />
                </div>
              ) : (
                <div className="h-24 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                  Menggunakan teks nama perusahaan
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
