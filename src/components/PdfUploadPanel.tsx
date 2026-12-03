import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Upload,
} from 'lucide-react';
import type { AnySiteData, ThemeId } from '../types/site';
import { THEMES, TRACK_BY_ID } from '../data/presets';
import { getSiteTitle, normalizeWhatsAppNumber } from '../lib/siteGenerator';
import { formatBytes } from '../lib/imageUtils';
import { parsePdfWithGemini } from '../lib/geminiClient';
import { LinkedInImportCard } from './LinkedInImportCard';
import { useLanguage } from '../context/LanguageContext';

interface PdfUploadPanelProps {
  currentSite: AnySiteData;
  onApplyExtractedSite: (nextSite: AnySiteData) => void;
  onGoToStatements: () => void;
  onGoToWhatsApp: () => void;
}

const VALID_THEMES: ThemeId[] = THEMES.map((t) => t.id);

function resolveTheme(raw: unknown, fallback: ThemeId): ThemeId {
  return typeof raw === 'string' && VALID_THEMES.includes(raw as ThemeId)
    ? (raw as ThemeId)
    : fallback;
}

export function PdfUploadPanel({
  currentSite,
  onApplyExtractedSite,
  onGoToStatements,
  onGoToWhatsApp,
}: PdfUploadPanelProps) {
  const { lang, isEnglish } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    fileName: string;
    fileSize: number;
    summary: string;
    title: string;
    detailStat: string;
    hasWhatsapp: boolean;
  } | null>(null);

  const trackMeta = TRACK_BY_ID[currentSite.track];

  async function processFile(file: File) {
    setError(null);

    const isPdfFile =
      file.name.toLowerCase().endsWith('.pdf') ||
      file.type === 'application/pdf' ||
      file.type === 'application/x-pdf';
    if (!isPdfFile) {
      setError(
        isEnglish
          ? `File must be in PDF format (.pdf). Upload your PDF document for ${trackMeta.name}.`
          : `File harus berformat PDF (.pdf). Unggah ${trackMeta.pdfExamples} Anda.`
      );
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setError(
        isEnglish
          ? 'File size exceeds 12 MB. Please compress your PDF file first and try again.'
          : 'Ukuran file melebihi 12 MB. Kompres file PDF Anda terlebih dahulu lalu coba lagi.'
      );
      return;
    }

    setIsParsing(true);
    try {
      const d = (await parsePdfWithGemini(file, currentSite.track, lang)) as Record<string, any>;
      const extractedWa = normalizeWhatsAppNumber(String(d.whatsappNumber ?? ''));
      const theme = resolveTheme(d.recommendedTheme, currentSite.theme);
      let nextSite: AnySiteData;
      let detailStat = '';

      if (currentSite.track === 'corporate') {
        const metrics = Array.isArray(d.metrics)
          ? d.metrics
              .filter((m: any) => String(m?.value ?? '').trim() || String(m?.label ?? '').trim())
              .slice(0, 3)
              .map((m: any, i: number) => ({
                id: `pdf-cm-${Date.now()}-${i}`,
                value: String(m.value ?? '').trim(),
                label: String(m.label ?? '').trim(),
                context: String(m.context ?? '').trim(),
              }))
          : [];
        const services = Array.isArray(d.services)
          ? d.services
              .filter((s: any) => String(s?.title ?? '').trim())
              .slice(0, 6)
              .map((s: any, i: number) => ({
                id: `pdf-cs-${Date.now()}-${i}`,
                title: String(s.title ?? '').trim(),
                scope: String(s.scope ?? '').trim(),
                deliverable: String(s.deliverable ?? '').trim(),
              }))
          : [];
        const caseStudies = Array.isArray(d.caseStudies)
          ? d.caseStudies
              .filter((c: any) => String(c?.clientName ?? '').trim())
              .slice(0, 6)
              .map((c: any, i: number) => ({
                id: `pdf-cc-${Date.now()}-${i}`,
                clientName: String(c.clientName ?? '').trim(),
                sector: String(c.sector ?? '').trim(),
                outcomeMetric: String(c.outcomeMetric ?? '').trim(),
                summary: String(c.summary ?? '').trim(),
              }))
          : [];

        nextSite = {
          ...currentSite,
          companyName: String(d.companyName ?? '').trim() || currentSite.companyName,
          industry: String(d.industry ?? '').trim() || currentSite.industry,
          foundedYear: String(d.foundedYear ?? '').trim() || currentSite.foundedYear,
          headquarters: String(d.headquarters ?? '').trim() || currentSite.headquarters,
          credentials: String(d.credentials ?? '').trim() || currentSite.credentials,
          headline: String(d.headline ?? '').trim() || currentSite.headline,
          subheadline: String(d.subheadline ?? '').trim() || currentSite.subheadline,
          about: String(d.about ?? '').trim() || currentSite.about,
          metrics: metrics.length > 0 ? metrics : currentSite.metrics,
          services: services.length > 0 ? services : currentSite.services,
          caseStudies: caseStudies.length > 0 ? caseStudies : currentSite.caseStudies,
          email: String(d.email ?? '').trim() || currentSite.email,
          address: String(d.address ?? '').trim() || currentSite.address,
          operatingHours: String(d.operatingHours ?? '').trim() || currentSite.operatingHours,
          theme,
          whatsapp: {
            ...currentSite.whatsapp,
            phoneNumber: extractedWa || currentSite.whatsapp.phoneNumber,
            inquiryTopics:
              services.length > 0
                ? services.map((s: { title: string }) => s.title)
                : currentSite.whatsapp.inquiryTopics,
          },
        };
        detailStat = isEnglish
          ? `${services.length} services · ${caseStudies.length} case studies detected`
          : `${services.length} layanan · ${caseStudies.length} studi kasus terdeteksi`;
      } else if (currentSite.track === 'personal') {
        const focusAreas = Array.isArray(d.focusAreas)
          ? d.focusAreas
              .filter((f: any) => String(f?.title ?? '').trim())
              .slice(0, 3)
              .map((f: any, i: number) => ({
                id: `pdf-pf-${Date.now()}-${i}`,
                title: String(f.title ?? '').trim(),
                description: String(f.description ?? '').trim(),
              }))
          : [];
        const skills = Array.isArray(d.skills)
          ? d.skills.map((s: any) => String(s ?? '').trim()).filter(Boolean).slice(0, 12)
          : [];
        const works = Array.isArray(d.works)
          ? d.works
              .filter((w: any) => String(w?.title ?? '').trim())
              .slice(0, 8)
              .map((w: any, i: number) => ({
                id: `pdf-pw-${Date.now()}-${i}`,
                title: String(w.title ?? '').trim(),
                category: String(w.category ?? (isEnglish ? 'Work' : 'Karya')).trim(),
                year: String(w.year ?? '').trim(),
                role: String(w.role ?? '').trim(),
                summary: String(w.summary ?? '').trim(),
                outcome: String(w.outcome ?? '').trim(),
              }))
          : [];
        const experiences = Array.isArray(d.experiences)
          ? d.experiences
              .filter((ex: any) => String(ex?.role ?? '').trim() || String(ex?.organization ?? '').trim())
              .slice(0, 6)
              .map((ex: any, i: number) => ({
                id: `pdf-pe-${Date.now()}-${i}`,
                period: String(ex.period ?? '').trim(),
                role: String(ex.role ?? '').trim(),
                organization: String(ex.organization ?? '').trim(),
                highlight: String(ex.highlight ?? '').trim(),
              }))
          : [];

        nextSite = {
          ...currentSite,
          fullName: String(d.fullName ?? '').trim() || currentSite.fullName,
          roleTitle: String(d.roleTitle ?? '').trim() || currentSite.roleTitle,
          location: String(d.location ?? '').trim() || currentSite.location,
          availability: String(d.availability ?? '').trim() || currentSite.availability,
          headline: String(d.headline ?? '').trim() || currentSite.headline,
          bio: String(d.bio ?? '').trim() || currentSite.bio,
          focusAreas: focusAreas.length > 0 ? focusAreas : currentSite.focusAreas,
          skills: skills.length > 0 ? skills : currentSite.skills,
          works: works.length > 0 ? works : currentSite.works,
          experiences: experiences.length > 0 ? experiences : currentSite.experiences,
          email: String(d.email ?? '').trim() || currentSite.email,
          linkedinUrl: String(d.linkedinUrl ?? '').trim() || currentSite.linkedinUrl,
          instagramHandle: String(d.instagramHandle ?? '').trim() || currentSite.instagramHandle,
          theme,
          whatsapp: {
            ...currentSite.whatsapp,
            phoneNumber: extractedWa || currentSite.whatsapp.phoneNumber,
          },
        };
        detailStat = isEnglish
          ? `${works.length} works · ${experiences.length} experiences detected`
          : `${works.length} karya · ${experiences.length} pengalaman terdeteksi`;
      } else {
        const highlights = Array.isArray(d.highlights)
          ? d.highlights
              .filter((h: any) => String(h?.title ?? '').trim() || String(h?.description ?? '').trim())
              .slice(0, 3)
              .map((h: any, idx: number) => ({
                id: `pdf-h-${Date.now()}-${idx}`,
                title: String(h.title ?? '').trim(),
                description: String(h.description ?? '').trim(),
              }))
          : [];

        const products = Array.isArray(d.products)
          ? d.products
              .filter((p: any) => String(p?.name ?? '').trim())
              .slice(0, 20)
              .map((p: any, idx: number) => ({
                id: `pdf-p-${Date.now()}-${idx}`,
                name: String(p.name ?? '').trim(),
                category: String(p.category ?? (isEnglish ? 'Product' : 'Produk')).trim(),
                price: Number.isFinite(Number(p.price))
                  ? Math.max(0, Math.round(Number(p.price)))
                  : 0,
                unit: String(p.unit ?? 'pcs').trim(),
                description: String(p.description ?? '').trim(),
                featured: Boolean(p.featured),
              }))
          : [];

        nextSite = {
          ...currentSite,
          businessName: String(d.businessName || '').trim() || currentSite.businessName,
          businessCategory: String(d.businessCategory || '').trim() || currentSite.businessCategory,
          tagline: String(d.tagline || '').trim() || currentSite.tagline,
          shortDescription: String(d.shortDescription || '').trim() || currentSite.shortDescription,
          story: String(d.story || '').trim() || currentSite.story,
          heroImage: undefined,
          highlights: highlights.length > 0 ? highlights : currentSite.highlights,
          products: products.length > 0 ? products : currentSite.products,
          address: String(d.address || '').trim() || currentSite.address,
          operatingHours: String(d.operatingHours || '').trim() || currentSite.operatingHours,
          instagramHandle: String(d.instagramHandle || '').trim() || currentSite.instagramHandle,
          theme,
          whatsapp: {
            ...currentSite.whatsapp,
            phoneNumber: extractedWa || currentSite.whatsapp.phoneNumber,
          },
        };
        detailStat = isEnglish
          ? `${products.length} products detected`
          : `${products.length} produk terdeteksi`;
      }

      onApplyExtractedSite(nextSite);
      setLastResult({
        fileName: file.name,
        fileSize: file.size,
        summary:
          String(d.extractionSummary || '').trim() ||
          (isEnglish
            ? `${trackMeta.name} track content was automatically extracted from the PDF document.`
            : `Konten jalur ${trackMeta.name} berhasil disusun otomatis dari dokumen PDF.`),
        title: getSiteTitle(nextSite),
        detailStat,
        hasWhatsapp: Boolean(extractedWa),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEnglish
            ? 'An error occurred while extracting the PDF file.'
            : 'Terjadi kendala saat mengekstrak file PDF.'
      );
    } finally {
      setIsParsing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  }

  const extractionChecklist =
    currentSite.track === 'corporate'
      ? isEnglish
        ? [
            ['01. Profile & Credibility', 'Company name, industry sector, founding year, certifications, and methodology overview.'],
            ['02. Metrics & Case Studies', 'Measurable achievement numbers and client project list with outcomes.'],
            ['03. Numbered Services', 'Core corporate capabilities complete with project scope and deliverables.'],
            ['04. Business Contact', 'Business WhatsApp, official email, headquarters address, and working hours.'],
          ]
        : [
            ['01. Profil & Kredibilitas', 'Nama perusahaan, sektor industri, tahun berdiri, sertifikasi, dan ringkasan metodologi.'],
            ['02. Metrik & Studi Kasus', 'Angka pencapaian terukur serta daftar proyek klien beserta dampaknya.'],
            ['03. Layanan Bernomor', 'Kapabilitas inti perusahaan lengkap dengan ruang lingkup dan keluaran proyek.'],
            ['04. Kontak Bisnis', 'WhatsApp Bisnis, email resmi, alamat kantor pusat, dan jam kerja.'],
          ]
      : currentSite.track === 'personal'
        ? isEnglish
          ? [
              ['01. Identity & Bio', 'Full name, professional role, location, personal headline, and bio summary.'],
              ['02. Focus & Skills', 'Three main collaboration focus areas and your core skills list.'],
              ['03. Works & Career History', 'Selected projects with year/impact plus work experience timeline.'],
              ['04. Contact & Networks', 'Collaboration WhatsApp number, email, LinkedIn, and social media.'],
            ]
          : [
              ['01. Identitas & Bio', 'Nama lengkap, peran profesional, domisili, headline personal, dan ringkasan bio.'],
              ['02. Fokus & Keahlian', 'Tiga fokus utama kolaborasi serta daftar keterampilan inti Anda.'],
              ['03. Karya & Riwayat Karier', 'Proyek terpilih beserta tahun/dampak serta lini masa pengalaman kerja.'],
              ['04. Kontak & Jejaring', 'Nomor WhatsApp kolaborasi, email, LinkedIn, dan media sosial.'],
            ]
        : isEnglish
          ? [
              ['01. Brand Identity & Story', 'Brand name, SME category, headline, highlights, and business story.'],
              ['02. Product Catalog & Pricing', 'Menu/product names, filter categories, prices, units, and descriptions.'],
              ['03. Location & Hours', 'Store address, operating hours, and business Instagram handle.'],
              ['04. WhatsApp Ordering', 'WhatsApp number automatically formatted to country code 62 for order buttons.'],
            ]
          : [
              ['01. Identitas & Cerita Usaha', 'Nama merek, bidang UMKM, kalimat utama, keunggulan, dan cerita usaha.'],
              ['02. Katalog Produk & Harga', 'Nama menu/produk, kategori filter, harga Rupiah, satuan, dan deskripsi.'],
              ['03. Lokasi & Jam Buka', 'Alamat toko, jam operasional, dan akun Instagram usaha.'],
              ['04. WhatsApp Pemesanan', 'Nomor WhatsApp otomatis diformat ke kode negara 62 untuk tombol order.'],
            ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-800">
          {currentSite.track === 'personal'
            ? isEnglish
              ? 'LinkedIn Import & PDF Reader · Personal Branding'
              : 'Impor LinkedIn & Pembaca PDF Khusus Jalur Personal Branding'
            : isEnglish
              ? `PDF Auto-Fill Reader · ${trackMeta.name}`
              : `Pembaca PDF Khusus Jalur ${trackMeta.name}`}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {currentSite.track === 'personal'
            ? isEnglish
              ? 'Import from LinkedIn or Upload PDF'
              : 'Ambil Data dari LinkedIn atau Unggah PDF'
            : isEnglish
              ? 'Upload PDF to Auto-Fill'
              : 'Unggah PDF untuk Isi Otomatis'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          {currentSite.track === 'personal'
            ? isEnglish
              ? 'Enter your LinkedIn profile link or upload your CV/portfolio PDF (including LinkedIn Save-to-PDF) to auto-fill your Personal Branding site.'
              : 'Masukkan link profil LinkedIn Anda atau unggah CV/portofolio PDF (termasuk PDF ekspor LinkedIn) agar website Personal Branding langsung terisi otomatis.'
            : isEnglish
              ? `Have a PDF brochure, catalog, or company profile? Upload it here so the ${trackMeta.name} form fills automatically.`
              : `Punya ${trackMeta.pdfExamples} dalam format PDF? Unggah di sini agar kuesioner jalur ${trackMeta.name} langsung terisi otomatis dan tampil di pratinjau.`}
        </p>
      </div>

      {currentSite.track === 'personal' && (
        <LinkedInImportCard
          site={currentSite}
          onApplySite={(nextSite) => onApplyExtractedSite(nextSite)}
          onJumpToQuestionnaire={onGoToStatements}
          variant="full"
        />
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          isDragging
            ? 'border-teal-700 bg-teal-50/50'
            : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
          className="hidden"
          aria-label={
            isEnglish
              ? `Select PDF file for ${trackMeta.name} track`
              : `Pilih file PDF untuk jalur ${trackMeta.name}`
          }
        />

        <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
          {isParsing ? (
            <Loader2 className="w-6 h-6 animate-spin text-teal-700" aria-hidden="true" />
          ) : (
            <Upload className="w-6 h-6" aria-hidden="true" />
          )}
        </div>

        <h2 className="mt-4 text-base font-semibold text-slate-900">
          {isParsing
            ? isEnglish
              ? `Reading PDF document for ${trackMeta.name}...`
              : `Membaca dokumen PDF untuk jalur ${trackMeta.name}...`
            : isEnglish
              ? 'Drag a PDF file here or choose from your device'
              : 'Tarik file PDF ke sini atau pilih dari perangkat'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {isEnglish
            ? 'Supports .pdf format · Max 12 MB'
            : `Cocok untuk ${trackMeta.pdfExamples} · Format .pdf · Maksimal 12 MB`}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={isParsing}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>
              {isParsing
                ? isEnglish
                  ? 'Processing...'
                  : 'Sedang Memproses...'
                : isEnglish
                  ? 'Choose PDF File'
                  : 'Pilih File PDF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToStatements}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <span>
              {isEnglish ? `Fill ${trackMeta.name} Form` : `Isi Kuesioner ${trackMeta.name}`}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {isEnglish ? 'Failed to Process PDF' : 'Gagal Memproses PDF'}
            </p>
            <p className="mt-0.5 text-red-700">{error}</p>
          </div>
        </div>
      )}

      {lastResult && (
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                {isEnglish ? 'Extraction Complete' : 'Ekstraksi Selesai'} — {lastResult.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {lastResult.fileName} · {formatBytes(lastResult.fileSize)} · {lastResult.detailStat}
              </p>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed">{lastResult.summary}</p>
            </div>
          </div>

          {!lastResult.hasWhatsapp && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
              {isEnglish
                ? 'No WhatsApp number was found in the PDF. Please set your destination WhatsApp number so all action buttons connect directly.'
                : 'Nomor WhatsApp belum ditemukan di dalam PDF. Silakan atur nomor WhatsApp tujuan agar seluruh tombol interaksi terhubung langsung.'}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoToStatements}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <span>
                {isEnglish
                  ? `Review ${trackMeta.name} Questionnaire`
                  : `Tinjau Kuesioner ${trackMeta.name}`}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onGoToWhatsApp}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>{isEnglish ? 'Configure WhatsApp' : 'Atur WhatsApp'}</span>
            </button>
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-slate-200 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          {isEnglish
            ? `Information extracted for the ${trackMeta.name} track`
            : `Informasi yang diekstrak khusus untuk jalur ${trackMeta.name}`}
        </h3>
        <div className="grid sm:grid-cols-2 gap-4 text-sm text-slate-600">
          {extractionChecklist.map(([title, desc]) => (
            <div key={title} className="space-y-1">
              <p className="font-medium text-slate-900">{title}</p>
              <p className="text-xs leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
