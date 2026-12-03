import { useState, type ChangeEvent } from 'react';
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
import type { HighlightItem, ProductItem, UmkmSiteData } from '../types/site';
import { UMKM_PRESETS } from '../data/presets';
import { compressImageFile } from '../lib/imageUtils';
import { formatRupiah } from '../lib/siteGenerator';
import { polishCopyWithGemini } from '../lib/geminiClient';
import { UmkmPaymentEditor } from './UmkmPaymentEditor';
import { ThemeAndBackgroundPicker } from './ThemeAndBackgroundPicker';
import { BannerUploadCard } from './BannerUploadCard';
import { BackgroundUploadCard } from './BackgroundUploadCard';
import { useLanguage } from '../context/LanguageContext';

interface StatementsFormProps {
  site: UmkmSiteData;
  onChange: (nextSite: UmkmSiteData) => void;
  onApplyPreset: (presetId: string) => void;
  onFocusPreviewSection?: (sectionId: string) => void;
}

type FormSection = 'identitas' | 'produk' | 'tampilan' | 'pembayaran';

export function StatementsForm({
  site,
  onChange,
  onApplyPreset,
  onFocusPreviewSection,
}: StatementsFormProps) {
  const { isEnglish } = useLanguage();
  const [section, setSection] = useState<FormSection>('identitas');
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishFeedback, setPolishFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  function updateField<K extends keyof UmkmSiteData>(key: K, value: UmkmSiteData[K]) {
    onChange({ ...site, [key]: value });
  }

  function updateHighlight(index: number, patch: Partial<HighlightItem>) {
    const next = [...site.highlights];
    while (next.length <= index) {
      next.push({ id: `h-${Date.now()}-${next.length}`, title: '', description: '' });
    }
    next[index] = { ...next[index], ...patch };
    updateField('highlights', next);
  }

  function updateProduct(id: string, patch: Partial<ProductItem>) {
    updateField(
      'products',
      site.products.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  }

  function addProduct() {
    const newProduct: ProductItem = {
      id: `prod-${Date.now()}`,
      name: '',
      category: site.products[0]?.category || (isEnglish ? 'Main Product' : 'Produk Utama'),
      price: 25000,
      unit: 'pcs',
      description: '',
      featured: false,
    };
    updateField('products', [newProduct, ...site.products]);
  }

  function removeProduct(id: string) {
    updateField(
      'products',
      site.products.filter((p) => p.id !== id)
    );
  }

  async function handleImageUpload(
    e: ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void,
    maxWidth = 1200
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, maxWidth, 0.82);
      onResult(compressed);
    } catch {
      setPolishFeedback({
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
    setPolishFeedback(null);
    if (!site.businessName.trim() && !site.tagline.trim()) {
      setPolishFeedback({
        type: 'err',
        text: isEnglish
          ? 'Please enter your business name or main headline before polishing your copy.'
          : 'Isi nama usaha atau kalimat utama terlebih dahulu sebelum menyempurnakan kalimat.',
      });
      return;
    }

    setIsPolishing(true);
    try {
      const result = await polishCopyWithGemini({
        track: 'umkm',
        name: site.businessName,
        category: site.businessCategory,
        headline: site.tagline,
        shortDescription: site.shortDescription,
        story: site.story,
        highlights: site.highlights.slice(0, 3).map((item) => ({
          title: item.title,
          description: item.description,
        })),
        language: isEnglish ? 'en' : 'id',
      });

      const nextHighlights =
        result.highlights.length > 0
          ? [0, 1, 2].map((idx) => {
              const prev = site.highlights[idx];
              const incoming = result.highlights[idx];
              return {
                id: prev?.id || `hl-${idx + 1}`,
                title: incoming?.title?.trim() || prev?.title || '',
                description: incoming?.description?.trim() || prev?.description || '',
              };
            })
          : site.highlights;

      onChange({
        ...site,
        tagline: result.headline || site.tagline,
        shortDescription: result.shortDescription || site.shortDescription,
        story: result.story || site.story,
        highlights: nextHighlights,
        whatsapp: {
          ...site.whatsapp,
          greetingMessage: result.greetingMessage || site.whatsapp.greetingMessage,
        },
      });
      setPolishFeedback({
        type: 'ok',
        text: isEnglish
          ? 'Main headline, offer summary, business story, three customer value propositions, and WhatsApp greeting have been expanded & refined.'
          : 'Kalimat utama, ringkasan penawaran, cerita usaha, tiga alasan pelanggan memilih kami, dan salam WhatsApp telah dikembangkan & disempurnakan.',
      });
    } catch (err) {
      setPolishFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : isEnglish
              ? 'Failed to polish business copy.'
              : 'Gagal menyempurnakan kalimat usaha.',
      });
    } finally {
      setIsPolishing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-teal-800">
            {isEnglish
              ? 'SME Dedicated Questionnaire · Catalog & WhatsApp Orders'
              : 'Kuesioner Khusus Jalur UMKM · Katalog & Order WhatsApp'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {isEnglish ? 'Complete Your Business Profile' : 'Lengkapi Pernyataan Usaha Anda'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isEnglish
              ? 'Simply fill in the prompts below — your live website preview on the side updates automatically.'
              : 'Cukup lengkapi kalimat sederhana di bawah ini — pratinjau website di samping langsung terbentuk otomatis.'}
          </p>
        </div>
      </div>

      {/* 10-Type Starter Preset Dropdown */}
      <div className="space-y-1.5">
        <label
          htmlFor="umkm-preset-select"
          className="block text-xs font-medium text-slate-600"
        >
          {isEnglish
            ? 'Choose an SME sample business template (10 options)'
            : 'Pilih tipe contoh usaha UMKM (10 pilihan)'}
        </label>
        <select
          id="umkm-preset-select"
          value={UMKM_PRESETS.find((p) => p.data.businessName === site.businessName)?.id ?? ''}
          onChange={(e) => {
            if (e.target.value) onApplyPreset(e.target.value);
          }}
          className="w-full px-3.5 py-2.5 text-sm bg-white text-slate-800 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
        >
          <option value="" disabled>
            {isEnglish ? '-- Select an SME sample business type --' : '-- Pilih tipe contoh usaha UMKM --'}
          </option>
          {UMKM_PRESETS.map((preset, idx) => (
            <option key={preset.id} value={preset.id}>
              {String(idx + 1).padStart(2, '0')}. {isEnglish && preset.categoryEn ? preset.categoryEn : preset.category} — {preset.label}
            </option>
          ))}
        </select>
      </div>

      {/* Sub-Section Segmented Control */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
        {(
          [
            {
              id: 'identitas' as FormSection,
              label: isEnglish ? '01. Identity' : '01. Identitas',
            },
            {
              id: 'produk' as FormSection,
              label: isEnglish
                ? `02. Products (${site.products.length})`
                : `02. Produk (${site.products.length})`,
            },
            {
              id: 'tampilan' as FormSection,
              label: isEnglish ? '03. Theme & Photos' : '03. Tema & Foto',
            },
            {
              id: 'pembayaran' as FormSection,
              label: isEnglish ? '04. Payment' : '04. Pembayaran',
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
                const sectionTarget =
                  tab.id === 'produk'
                    ? 'katalog'
                    : tab.id === 'pembayaran'
                      ? 'pembayaran'
                      : 'beranda';
                onFocusPreviewSection?.(sectionTarget);
              }}
              className={`px-2.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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

      {/* Section 1: Business Statements */}
      {section === 'identitas' && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="biz-name" className="block text-sm font-semibold text-slate-900">
                {isEnglish ? 'My business name is...' : 'Nama usaha saya adalah...'}
              </label>
              <input
                id="biz-name"
                type="text"
                value={site.businessName}
                onChange={(e) => updateField('businessName', e.target.value)}
                placeholder={isEnglish ? 'e.g. Senja Coffee & Bakery' : 'Mis. Senja Kopi & Roti'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="biz-cat" className="block text-sm font-semibold text-slate-900">
                {isEnglish ? 'We operate in the field of...' : 'Kami bergerak di bidang...'}
              </label>
              <input
                id="biz-cat"
                type="text"
                value={site.businessCategory}
                onChange={(e) => updateField('businessCategory', e.target.value)}
                placeholder={
                  isEnglish
                    ? 'e.g. Culinary, Batik Fashion, Catering'
                    : 'Mis. Kuliner, Fesyen Batik, Katering'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="biz-tagline" className="block text-sm font-semibold text-slate-900">
                {isEnglish
                  ? 'Main headline visitors see first...'
                  : 'Kalimat utama yang ingin dilihat pengunjung...'}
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
              id="biz-tagline"
              type="text"
              value={site.tagline}
              onChange={(e) => updateField('tagline', e.target.value)}
              placeholder={
                isEnglish
                  ? 'e.g. Freshly brewed coffee and warm artisan bread every morning'
                  : 'Mis. Kopi seduh segar dan roti panggang hangat setiap pagi'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          {polishFeedback && (
            <div
              role="status"
              className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg text-xs border ${
                polishFeedback.type === 'ok'
                  ? 'bg-teal-50 border-teal-200 text-teal-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {polishFeedback.type === 'ok' ? (
                <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{polishFeedback.text}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="biz-short" className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'In short, what we offer is...'
                : 'Yang kami tawarkan secara singkat adalah...'}
            </label>
            <textarea
              id="biz-short"
              rows={2}
              value={site.shortDescription}
              onChange={(e) => updateField('shortDescription', e.target.value)}
              placeholder={
                isEnglish
                  ? 'Write 1–2 concise sentences about your products/services and how to order.'
                  : 'Tuliskan 1–2 kalimat ringkas mengenai produk/jasa dan cara pemesanannya.'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="biz-story" className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'The short story behind our business...'
                : 'Cerita singkat di balik usaha kami...'}
            </label>
            <textarea
              id="biz-story"
              rows={3}
              value={site.story}
              onChange={(e) => updateField('story', e.target.value)}
              placeholder={
                isEnglish
                  ? 'Share your ingredient sourcing, founding year, or quality commitment.'
                  : 'Ceritakan asal bahan baku, tahun berdiri, atau komitmen kualitas usaha Anda.'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <BannerUploadCard
              imageUrl={site.heroImage}
              title={isEnglish ? 'Main Banner Photo' : 'Foto Banner Utama'}
              description={
                isEnglish
                  ? 'Upload a photo from your device to replace the main hero banner at the top of your website.'
                  : 'Unggah file foto dari perangkat Anda untuk mengganti foto banner utama di bagian atas website.'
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
                  ? 'Upload a background image applied across your entire SME website.'
                  : 'Unggah file foto latar belakang untuk seluruh halaman website UMKM Anda.'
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

          {/* 3 Highlights */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <span className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Three main reasons customers choose us'
                : 'Tiga alasan utama pelanggan memilih kami'}
            </span>
            <div className="space-y-3">
              {[0, 1, 2].map((idx) => {
                const item = site.highlights[idx] ?? {
                  id: `slot-${idx}`,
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
                      onChange={(e) => updateHighlight(idx, { title: e.target.value })}
                      placeholder={
                        isEnglish
                          ? `Highlight ${idx + 1} (short title)`
                          : `Keunggulan ${idx + 1} (judul singkat)`
                      }
                      aria-label={
                        isEnglish ? `Highlight title ${idx + 1}` : `Judul keunggulan ${idx + 1}`
                      }
                      className="sm:col-span-5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-teal-700"
                    />
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateHighlight(idx, { description: e.target.value })}
                      placeholder={
                        isEnglish ? 'Short 1-sentence explanation' : 'Penjelasan 1 kalimat singkat'
                      }
                      aria-label={
                        isEnglish
                          ? `Highlight explanation ${idx + 1}`
                          : `Penjelasan keunggulan ${idx + 1}`
                      }
                      className="sm:col-span-7 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-teal-700"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Location & Social */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <span className="block text-sm font-semibold text-slate-900">
              {isEnglish
                ? 'Store location, operating hours & social media'
                : 'Lokasi toko, jam operasional & sosial media'}
            </span>
            <div className="space-y-1.5">
              <label htmlFor="biz-address" className="block text-xs font-medium text-slate-600">
                {isEnglish ? 'Full address / service area' : 'Alamat lengkap / wilayah layanan'}
              </label>
              <input
                id="biz-address"
                type="text"
                value={site.address}
                onChange={(e) => updateField('address', e.target.value)}
                placeholder={
                  isEnglish ? 'e.g. Jl. Cimanuk No. 18, Bandung' : 'Mis. Jl. Cimanuk No. 18, Bandung'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="biz-hours" className="block text-xs font-medium text-slate-600">
                  {isEnglish ? 'Opening hours' : 'Jam buka'}
                </label>
                <input
                  id="biz-hours"
                  type="text"
                  value={site.operatingHours}
                  onChange={(e) => updateField('operatingHours', e.target.value)}
                  placeholder={
                    isEnglish ? 'Daily, 08:00 AM – 09:00 PM' : 'Setiap hari, 08.00 – 21.00 WIB'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="biz-ig" className="block text-xs font-medium text-slate-600">
                  {isEnglish ? 'Instagram username (optional)' : 'Username Instagram (opsional)'}
                </label>
                <input
                  id="biz-ig"
                  type="text"
                  value={site.instagramHandle}
                  onChange={(e) => updateField('instagramHandle', e.target.value)}
                  placeholder={isEnglish ? '@yourbusiness' : '@namausaha'}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="biz-maps" className="block text-xs font-medium text-slate-600">
                {isEnglish ? 'Google Maps link (optional)' : 'Tautan Google Maps (opsional)'}
              </label>
              <input
                id="biz-maps"
                type="url"
                value={site.mapsUrl}
                onChange={(e) => updateField('mapsUrl', e.target.value)}
                placeholder="https://maps.google.com/..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Product Catalog */}
      {section === 'produk' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {isEnglish
                  ? 'Products or services we sell'
                  : 'Produk atau layanan yang kami jual'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEnglish
                  ? 'Each item automatically gets an Add to Cart button and direct WhatsApp ordering.'
                  : 'Setiap item otomatis punya tombol tambah keranjang dan pesan langsung ke WhatsApp.'}
              </p>
            </div>
            <button
              type="button"
              onClick={addProduct}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{isEnglish ? 'Add Product' : 'Tambah Produk'}</span>
            </button>
          </div>

          {site.products.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 bg-white space-y-3">
              <p className="text-sm font-medium text-slate-800">
                {isEnglish
                  ? 'No products in your catalog yet.'
                  : 'Belum ada produk di katalog Anda.'}
              </p>
              <p className="text-xs text-slate-500">
                {isEnglish
                  ? 'Add at least one product or upload your menu PDF to populate automatically.'
                  : 'Tambahkan minimal satu produk atau unggah PDF daftar menu Anda untuk mengisi otomatis.'}
              </p>
              <button
                type="button"
                onClick={addProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{isEnglish ? 'Add First Product' : 'Tambah Produk Pertama'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {site.products.map((product, index) => (
                <div
                  key={product.id}
                  className="p-4 rounded-xl bg-white border border-slate-200 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {isEnglish ? `Product #${index + 1}` : `Produk #${index + 1}`} ·{' '}
                      {formatRupiah(product.price)}
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(product.featured)}
                          onChange={(e) =>
                            updateProduct(product.id, { featured: e.target.checked })
                          }
                          className="w-3.5 h-3.5 accent-teal-700"
                        />
                        <span>{isEnglish ? 'Featured' : 'Favorit'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => removeProduct(product.id)}
                        aria-label={
                          isEnglish
                            ? `Remove ${product.name || 'product'}`
                            : `Hapus ${product.name || 'produk'}`
                        }
                        className="p-1 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-7">
                      <input
                        type="text"
                        value={product.name}
                        onChange={(e) => updateProduct(product.id, { name: e.target.value })}
                        placeholder={
                          isEnglish ? 'Product / service name' : 'Nama produk / layanan'
                        }
                        aria-label={isEnglish ? 'Product name' : 'Nama produk'}
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-teal-700"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={product.category}
                        onChange={(e) => updateProduct(product.id, { category: e.target.value })}
                        placeholder={isEnglish ? 'Category (e.g. Coffee)' : 'Kategori (mis. Kopi)'}
                        aria-label={isEnglish ? 'Product category' : 'Kategori produk'}
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-teal-700"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5">
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={product.price}
                        onChange={(e) =>
                          updateProduct(product.id, {
                            price: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        placeholder={isEnglish ? 'Price (IDR)' : 'Harga (Rp)'}
                        aria-label={
                          isEnglish ? 'Product price in IDR' : 'Harga produk dalam Rupiah'
                        }
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-teal-700"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={product.unit}
                        onChange={(e) => updateProduct(product.id, { unit: e.target.value })}
                        placeholder={isEnglish ? 'Unit (pcs)' : 'Satuan (pcs)'}
                        aria-label={isEnglish ? 'Product unit' : 'Satuan produk'}
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-teal-700"
                      />
                    </div>
                    <div className="sm:col-span-4 flex items-center gap-2">
                      <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer whitespace-nowrap">
                        <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {product.image
                            ? isEnglish
                              ? 'Change Photo'
                              : 'Ganti Foto'
                            : isEnglish
                              ? 'Product Photo'
                              : 'Foto Produk'}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) =>
                            handleImageUpload(
                              e,
                              (url) => updateProduct(product.id, { image: url }),
                              900
                            )
                          }
                          className="hidden"
                        />
                      </label>
                      {product.image && (
                        <button
                          type="button"
                          onClick={() => updateProduct(product.id, { image: undefined })}
                          aria-label={isEnglish ? 'Remove product photo' : 'Hapus foto produk'}
                          className="p-2 text-slate-500 hover:text-red-600 border border-slate-200 rounded-md cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={product.description}
                    onChange={(e) => updateProduct(product.id, { description: e.target.value })}
                    placeholder={
                      isEnglish
                        ? 'Short product description (1 sentence)'
                        : 'Deskripsi singkat produk (1 kalimat)'
                    }
                    aria-label={isEnglish ? 'Product description' : 'Deskripsi produk'}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-teal-700"
                  />

                  {product.image && (
                    <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="w-16 h-16 rounded-md overflow-hidden border border-slate-200 bg-white shrink-0">
                        <img
                          src={product.image}
                          alt={
                            isEnglish
                              ? `Photo of ${product.name || `Product #${index + 1}`}`
                              : `Foto ${product.name || `Produk #${index + 1}`}`
                          }
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-800 truncate">
                          {isEnglish ? 'Product photo attached' : 'Foto produk terpasang'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {isEnglish
                            ? 'Click “Change Photo” above to update this product image.'
                            : 'Klik “Ganti Foto” di atas untuk mengubah gambar produk ini.'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section 3: Theme & Brand Visuals */}
      {section === 'tampilan' && (
        <div className="space-y-6">
          <ThemeAndBackgroundPicker
            heading={
              isEnglish
                ? 'Choose your website visual mood'
                : 'Pilih nuansa visual website Anda'
            }
            track="umkm"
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

          {/* Hero Banner & Logo Uploads */}
          <div className="pt-5 border-t border-slate-200 grid sm:grid-cols-2 gap-4">
            <BannerUploadCard
              imageUrl={site.heroImage}
              title={isEnglish ? 'Main Banner Photo' : 'Foto Banner Utama'}
              description={
                isEnglish
                  ? 'Displayed at the top of your website and bundled inside your ZIP package.'
                  : 'Tampil di bagian atas website dan ikut dikemas dalam paket ZIP.'
              }
              emptyLabel={
                isEnglish
                  ? 'No banner photo (clean typographic layout)'
                  : 'Tanpa foto banner (layout tipografi bersih)'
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

            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {isEnglish ? 'Business Logo (Optional)' : 'Logo Usaha (Opsional)'}
                </p>
                <p className="text-xs text-slate-500">
                  {isEnglish
                    ? 'Appears next to your brand name in the website navigation bar.'
                    : 'Muncul di sebelah nama merek pada bilah navigasi website.'}
                </p>
              </div>
              {site.logoImage ? (
                <div className="h-24 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center p-3">
                  <img
                    src={site.logoImage}
                    alt={isEnglish ? 'Business logo preview' : 'Pratinjau logo usaha'}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain rounded"
                  />
                </div>
              ) : (
                <div className="h-24 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                  {isEnglish ? 'Using business name text' : 'Menggunakan teks nama usaha'}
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
                    onChange={(e) =>
                      handleImageUpload(e, (url) => updateField('logoImage', url), 320)
                    }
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

      {/* Section 4: Payment Details (QRIS & Bank Accounts) */}
      {section === 'pembayaran' && <UmkmPaymentEditor site={site} onChange={onChange} />}
    </div>
  );
}
