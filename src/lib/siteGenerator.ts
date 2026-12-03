import type {
  AnySiteData,
  CorporateService,
  CorporateSiteData,
  GeneratedTextFile,
  PersonalSiteData,
  ProductItem,
  SiteInspirationStyle,
  ThemeId,
  UmkmSiteData,
} from '../types/site';
import { slugifyFilename } from './imageUtils';
import type { ProfessionalRevisionZipMeta } from './professionalRevisionCode';

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function formatWhatsAppDisplay(raw: string): string {
  const norm = normalizeWhatsAppNumber(raw);
  if (!norm) return 'Belum diisi';
  if (norm.startsWith('62') && norm.length >= 10) {
    const local = norm.slice(2);
    return `+62 ${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`;
  }
  return `+${norm}`;
}

export function formatRupiah(amount: number): string {
  const num = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  if (num === 0) return 'Hubungi untuk harga';
  return `Rp ${num.toLocaleString('id-ID')}`;
}

export function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const LEGACY_ASSET_REMAP: Record<string, string> = {
  '/src/assets/images/hero_kopi_artisan_1796024807308.jpg': '/images/hero-kopi-artisan.jpg',
  '/src/assets/images/product_kopi_susu_1796024807477.jpg': '/images/product-kopi-susu.jpg',
  '/src/assets/images/product_croissant_roti_1796024809242.jpg': '/images/product-croissant-roti.jpg',
  '/src/assets/images/hero_batik_butik_1796024810946.jpg': '/images/hero-batik-butik.jpg',
  '/src/assets/images/hero_corporate_studio_1796025874890.jpg': '/images/hero-corporate-studio.jpg',
  '/src/assets/images/hero_personal_portrait_1796025874887.jpg': '/images/hero-personal-portrait.jpg',
  '/src/assets/images/illus_bg_umkm_1796027678219.jpg': '/images/illus-bg-umkm.jpg',
  '/src/assets/images/illus_bg_corporate_1796027679041.jpg': '/images/illus-bg-corporate.jpg',
  '/src/assets/images/illus_bg_personal_1796027678623.jpg': '/images/illus-bg-personal.jpg',
};

function resolvePreviewAssetUrl(url: string, previewMode: boolean): string {
  if (!previewMode || !url) return url;
  if (url.startsWith('/') && !url.startsWith('//')) {
    if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
      return `${window.location.origin}${url}`;
    }
  }
  return url;
}

export function sanitizeUrl(raw: string, allowRelativeAssets = false): string {
  const initial = (raw || '').trim();
  if (!initial) return '';
  const trimmed = LEGACY_ASSET_REMAP[initial] ?? initial;
  if (
    allowRelativeAssets &&
    (trimmed.startsWith('assets/') ||
      trimmed.startsWith('./assets/') ||
      trimmed.startsWith('/images/') ||
      trimmed.startsWith('/assets/') ||
      trimmed.startsWith('/src/assets/'))
  ) {
    return trimmed;
  }
  if (
    allowRelativeAssets &&
    /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml|avif|bmp|x-icon|vnd\.microsoft\.icon);base64,/i.test(
      trimmed
    )
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function getSiteTitle(site: AnySiteData): string {
  if (site.track === 'corporate') return site.companyName || 'Website Perusahaan';
  if (site.track === 'personal') return site.fullName || 'Website Personal';
  return site.businessName || 'Website UMKM';
}

export function getSiteItemSummary(site: AnySiteData, lang: 'id' | 'en' = 'id'): string {
  const en = lang === 'en';
  if (site.track === 'corporate') {
    return en
      ? `${site.services.length} services · ${site.caseStudies.length} case studies`
      : `${site.services.length} layanan · ${site.caseStudies.length} studi kasus`;
  }
  if (site.track === 'personal') {
    return en
      ? `${site.works.length} works · ${site.experiences.length} experiences`
      : `${site.works.length} karya · ${site.experiences.length} pengalaman`;
  }
  return en ? `${site.products.length} products` : `${site.products.length} produk`;
}

export function buildSampleWhatsAppMessage(site: AnySiteData): string {
  if (site.track === 'corporate') {
    const greeting = (
      site.whatsapp.greetingMessage ||
      'Halo Tim {nama_perusahaan}, kami ingin mendiskusikan kebutuhan proyek berikut:'
    ).replace(/\{nama_perusahaan\}|\{nama_usaha\}/gi, site.companyName || 'Perusahaan Anda');
    const topic = site.whatsapp.inquiryTopics[0] || site.services[0]?.title || 'Konsultasi Layanan';
    return [
      greeting,
      '',
      'Nama PIC: Hendra Wijaya',
      'Perusahaan: PT Maju Bersama',
      `Topik Layanan: ${topic}`,
      'Ringkasan Kebutuhan: Mohon informasi jadwal diskusi awal dan estimasi ruang lingkup.',
      '',
      'Terima kasih.',
    ].join('\n');
  }

  if (site.track === 'personal') {
    const greeting = (
      site.whatsapp.greetingMessage ||
      'Halo {nama_personal}, saya melihat website profil Anda dan ingin berdiskusi tentang:'
    ).replace(/\{nama_personal\}|\{nama_usaha\}/gi, site.fullName || 'Anda');
    const topic = site.whatsapp.collaborationTypes[0] || 'Kolaborasi Proyek';
    return [
      greeting,
      '',
      'Nama: Dinda Larasati',
      'Instansi / Organisasi: Studio Karya',
      `Bentuk Kerja Sama: ${topic}`,
      'Pesan Singkat: Kami tertarik mengundang Anda untuk berdiskusi mengenai kolaborasi bulan depan.',
      '',
      'Terima kasih.',
    ].join('\n');
  }

  const sampleItems = site.products.slice(0, 2);
  const greeting = (site.whatsapp.greetingMessage || 'Halo {nama_usaha}, saya ingin memesan:').replace(
    /\{nama_usaha\}/gi,
    site.businessName || 'Toko Kami'
  );

  const lines: string[] = [greeting, ''];
  let total = 0;

  if (sampleItems.length === 0) {
    lines.push('1. Produk Unggulan x 1');
  } else {
    sampleItems.forEach((item, idx) => {
      const qty = idx === 0 ? 2 : 1;
      const lineTotal = item.price * qty;
      total += lineTotal;
      const priceLabel = item.price > 0 ? ` — ${formatRupiah(lineTotal)}` : '';
      lines.push(`${idx + 1}. ${item.name} (${qty} ${item.unit || 'pcs'})${priceLabel}`);
    });
  }

  if (total > 0) {
    lines.push('', `Estimasi Total: ${formatRupiah(total)}`);
  }

  const metaLines: string[] = [];
  if (site.whatsapp.includeCustomerName) metaLines.push('Nama: Budi Santoso');
  if (site.whatsapp.includeDeliveryAddress) metaLines.push('Alamat / Pengambilan: Jl. Melati No. 12');
  if (site.whatsapp.paymentMethods.length > 0) {
    metaLines.push(`Pembayaran: ${site.whatsapp.paymentMethods[0]}`);
  }
  if (site.whatsapp.includeNotes) metaLines.push('Catatan: Mohon konfirmasi ketersediaan stok.');

  if (metaLines.length > 0) {
    lines.push('', ...metaLines);
  }

  lines.push('', 'Terima kasih.');
  return lines.join('\n');
}

export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  const clean = normalizeWhatsAppNumber(phoneNumber);
  if (!clean) return '#';
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

interface ThemeTokens {
  isDark: boolean;
  googleFontUrl: string;
  fontDisplay: string;
  fontBody: string;
  bg: string;
  surface: string;
  surfaceMuted: string;
  ink: string;
  inkMuted: string;
  border: string;
  accent: string;
  accentHover: string;
  accentContrast: string;
  headerBg: string;
  headerInk: string;
  headerInkMuted: string;
  headerBorder: string;
  headerAccent: string;
  headerCtaBg: string;
  headerCtaInk: string;
  waBg: string;
  waHover: string;
  radius: string;
  radiusLg: string;
}

const THEME_TOKENS: Record<ThemeId, ThemeTokens> = {
  'stone-atelier': {
    isDark: false,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
    fontDisplay: "'Fraunces', Georgia, serif",
    fontBody: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    bg: '#FAFAF9',
    surface: '#FFFFFF',
    surfaceMuted: '#F5F5F4',
    ink: '#1C1917',
    inkMuted: '#57534E',
    border: '#E7E5E4',
    accent: '#0F766E',
    accentHover: '#115E59',
    accentContrast: '#FFFFFF',
    headerBg: '#18181B',
    headerInk: '#FFFFFF',
    headerInkMuted: '#D4D4D8',
    headerBorder: 'rgba(255, 255, 255, 0.12)',
    headerAccent: '#2DD4BF',
    headerCtaBg: '#0F766E',
    headerCtaInk: '#FFFFFF',
    waBg: '#15803D',
    waHover: '#166534',
    radius: '8px',
    radiusLg: '14px',
  },
  'botanical-craft': {
    isDark: false,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700&display=swap',
    fontDisplay: "'Playfair Display', Georgia, serif",
    fontBody: "'DM Sans', system-ui, -apple-system, sans-serif",
    bg: '#F6F7F4',
    surface: '#FFFFFF',
    surfaceMuted: '#ECEFE8',
    ink: '#1A2E25',
    inkMuted: '#4A5D54',
    border: '#DCE2D6',
    accent: '#2F6F4E',
    accentHover: '#23563B',
    accentContrast: '#FFFFFF',
    headerBg: '#162A21',
    headerInk: '#F8FAF8',
    headerInkMuted: '#C7D6CE',
    headerBorder: 'rgba(255, 255, 255, 0.12)',
    headerAccent: '#74C69D',
    headerCtaBg: '#2F6F4E',
    headerCtaInk: '#FFFFFF',
    waBg: '#1F6F43',
    waHover: '#175734',
    radius: '8px',
    radiusLg: '14px',
  },
  'espresso-warm': {
    isDark: false,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap',
    fontDisplay: "'Fraunces', Georgia, serif",
    fontBody: "'DM Sans', system-ui, -apple-system, sans-serif",
    bg: '#F8F5F1',
    surface: '#FFFFFF',
    surfaceMuted: '#EFE9E1',
    ink: '#261C15',
    inkMuted: '#635347',
    border: '#E5DDD3',
    accent: '#8C4A27',
    accentHover: '#703A1D',
    accentContrast: '#FFFFFF',
    headerBg: '#241913',
    headerInk: '#FAF6F2',
    headerInkMuted: '#D7C8BC',
    headerBorder: 'rgba(255, 255, 255, 0.12)',
    headerAccent: '#E09F67',
    headerCtaBg: '#9A522C',
    headerCtaInk: '#FFFFFF',
    waBg: '#15803D',
    waHover: '#166534',
    radius: '8px',
    radiusLg: '14px',
  },
  'midnight-boutique': {
    isDark: true,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
    fontDisplay: "'Cormorant Garamond', Georgia, serif",
    fontBody: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    bg: '#111317',
    surface: '#191C22',
    surfaceMuted: '#22262F',
    ink: '#F4F4F5',
    inkMuted: '#A1A1AA',
    border: '#2B303B',
    accent: '#C89B54',
    accentHover: '#B5863E',
    accentContrast: '#111317',
    headerBg: '#07090D',
    headerInk: '#FFFFFF',
    headerInkMuted: '#B8BDC7',
    headerBorder: 'rgba(200, 155, 84, 0.35)',
    headerAccent: '#E2BA78',
    headerCtaBg: '#C89B54',
    headerCtaInk: '#111317',
    waBg: '#16A34A',
    waHover: '#15803D',
    radius: '6px',
    radiusLg: '12px',
  },
  'ocean-corporate': {
    isDark: false,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap',
    fontDisplay: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    fontBody: "'DM Sans', system-ui, -apple-system, sans-serif",
    bg: '#F5F8FC',
    surface: '#FFFFFF',
    surfaceMuted: '#EBF1F8',
    ink: '#0F172A',
    inkMuted: '#475569',
    border: '#D8E2EE',
    accent: '#1D4ED8',
    accentHover: '#1E40AF',
    accentContrast: '#FFFFFF',
    headerBg: '#0F172A',
    headerInk: '#F8FAFC',
    headerInkMuted: '#CBD5E1',
    headerBorder: 'rgba(255, 255, 255, 0.14)',
    headerAccent: '#60A5FA',
    headerCtaBg: '#1D4ED8',
    headerCtaInk: '#FFFFFF',
    waBg: '#15803D',
    waHover: '#166534',
    radius: '8px',
    radiusLg: '14px',
  },
  'terracotta-studio': {
    isDark: false,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700&family=DM+Sans:wght@400;500;600;700&display=swap',
    fontDisplay: "'Bricolage Grotesque', system-ui, -apple-system, sans-serif",
    fontBody: "'DM Sans', system-ui, -apple-system, sans-serif",
    bg: '#FAF5F0',
    surface: '#FFFFFF',
    surfaceMuted: '#F2E8DF',
    ink: '#2B1B14',
    inkMuted: '#6A4F42',
    border: '#E7D8CB',
    accent: '#B44B2A',
    accentHover: '#953A1E',
    accentContrast: '#FFFFFF',
    headerBg: '#2C1912',
    headerInk: '#FDF8F4',
    headerInkMuted: '#DEC9BC',
    headerBorder: 'rgba(255, 255, 255, 0.12)',
    headerAccent: '#F08C67',
    headerCtaBg: '#B44B2A',
    headerCtaInk: '#FFFFFF',
    waBg: '#15803D',
    waHover: '#166534',
    radius: '10px',
    radiusLg: '16px',
  },
  'royal-navy-gold': {
    isDark: true,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
    fontDisplay: "'Playfair Display', Georgia, serif",
    fontBody: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    bg: '#0B1526',
    surface: '#132238',
    surfaceMuted: '#1B2E4A',
    ink: '#F3F6FA',
    inkMuted: '#B2C0D4',
    border: '#243B5A',
    accent: '#D4A853',
    accentHover: '#BE933F',
    accentContrast: '#0B1526',
    headerBg: '#070E1B',
    headerInk: '#F8FAFC',
    headerInkMuted: '#B8C6DA',
    headerBorder: 'rgba(212, 168, 83, 0.32)',
    headerAccent: '#E7C278',
    headerCtaBg: '#D4A853',
    headerCtaInk: '#0B1526',
    waBg: '#16A34A',
    waHover: '#15803D',
    radius: '6px',
    radiusLg: '12px',
  },
  'nordic-slate': {
    isDark: false,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700&family=Public+Sans:wght@400;500;600;700&display=swap',
    fontDisplay: "'Manrope', system-ui, -apple-system, sans-serif",
    fontBody: "'Public Sans', system-ui, -apple-system, sans-serif",
    bg: '#F3F6F8',
    surface: '#FFFFFF',
    surfaceMuted: '#E7EEF2',
    ink: '#1E293B',
    inkMuted: '#526377',
    border: '#D6E0E7',
    accent: '#0369A1',
    accentHover: '#075985',
    accentContrast: '#FFFFFF',
    headerBg: '#162332',
    headerInk: '#F8FAFC',
    headerInkMuted: '#C4D3E0',
    headerBorder: 'rgba(255, 255, 255, 0.12)',
    headerAccent: '#38BDF8',
    headerCtaBg: '#0369A1',
    headerCtaInk: '#FFFFFF',
    waBg: '#15803D',
    waHover: '#166534',
    radius: '8px',
    radiusLg: '14px',
  },
  'rose-editorial': {
    isDark: false,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;600;700&display=swap',
    fontDisplay: "'Cormorant Garamond', Georgia, serif",
    fontBody: "'DM Sans', system-ui, -apple-system, sans-serif",
    bg: '#FBF7F8',
    surface: '#FFFFFF',
    surfaceMuted: '#F4EAEF',
    ink: '#2A1822',
    inkMuted: '#6A4C5B',
    border: '#E9DCE3',
    accent: '#9D174D',
    accentHover: '#831843',
    accentContrast: '#FFFFFF',
    headerBg: '#27131D',
    headerInk: '#FDF7FA',
    headerInkMuted: '#DFC7D3',
    headerBorder: 'rgba(255, 255, 255, 0.14)',
    headerAccent: '#F472B6',
    headerCtaBg: '#9D174D',
    headerCtaInk: '#FFFFFF',
    waBg: '#15803D',
    waHover: '#166534',
    radius: '8px',
    radiusLg: '14px',
  },
  'forest-obsidian': {
    isDark: true,
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
    fontDisplay: "'Outfit', system-ui, -apple-system, sans-serif",
    fontBody: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    bg: '#0D1714',
    surface: '#15241F',
    surfaceMuted: '#1C302A',
    ink: '#EEF5F1',
    inkMuted: '#A7BEB4',
    border: '#274037',
    accent: '#22A06B',
    accentHover: '#1B8558',
    accentContrast: '#07140F',
    headerBg: '#08100D',
    headerInk: '#F4FAF7',
    headerInkMuted: '#B2C8BE',
    headerBorder: 'rgba(34, 160, 107, 0.30)',
    headerAccent: '#4ADE80',
    headerCtaBg: '#22A06B',
    headerCtaInk: '#07140F',
    waBg: '#16A34A',
    waHover: '#15803D',
    radius: '8px',
    radiusLg: '14px',
  },
};

function resolveEffectiveThemeTokens(site: AnySiteData): ThemeTokens {
  const base = THEME_TOKENS[site.theme] ?? THEME_TOKENS['stone-atelier'];
  const insp: SiteInspirationStyle | undefined = site.inspirationStyle;
  if (!insp) {
    if (site.track === 'corporate') {
      return {
        ...base,
        radius: '4px',
        radiusLg: '8px',
      };
    }
    return base;
  }

  const cornerRadii =
    insp.cornerStyle === 'sharp'
      ? { radius: '2px', radiusLg: '4px' }
      : insp.cornerStyle === 'rounded'
        ? { radius: '12px', radiusLg: '20px' }
        : { radius: '6px', radiusLg: '12px' };

  return {
    ...base,
    isDark: insp.isDark,
    googleFontUrl: insp.googleFontUrl || base.googleFontUrl,
    fontDisplay: insp.fontDisplay || base.fontDisplay,
    fontBody: insp.fontBody || base.fontBody,
    bg: insp.bg || base.bg,
    surface: insp.surface || base.surface,
    surfaceMuted: insp.surfaceMuted || base.surfaceMuted,
    ink: insp.ink || base.ink,
    inkMuted: insp.inkMuted || base.inkMuted,
    border: insp.border || base.border,
    accent: insp.accent || base.accent,
    accentHover: insp.accentHover || base.accentHover,
    accentContrast: insp.accentContrast || base.accentContrast,
    headerBg: insp.headerBg || base.headerBg,
    headerInk: insp.headerInk || base.headerInk,
    headerInkMuted: insp.headerInkMuted || base.headerInkMuted,
    headerBorder: insp.headerBorder || base.headerBorder,
    headerAccent: insp.headerAccent || base.headerAccent,
    headerCtaBg: insp.headerCtaBg || base.headerCtaBg,
    headerCtaInk: insp.headerCtaInk || base.headerCtaInk,
    radius: cornerRadii.radius,
    radiusLg: cornerRadii.radiusLg,
  };
}

function buildBodyClassAttr(site: AnySiteData): string {
  const classes = [`track-${site.track}`];
  if (site.inspirationStyle) {
    classes.push('has-inspiration');
    classes.push(`insp-layout-${site.inspirationStyle.layoutStyle}`);
    classes.push(`insp-mood-${site.inspirationStyle.visualMood}`);
  }
  return classes.join(' ');
}

function sanitizeCssUrlValue(rawUrl: string): string {
  const safe = sanitizeUrl(rawUrl, true);
  if (!safe) return '';
  return safe.replace(/["'()\\\r\n]/g, '');
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(250, 250, 249, ${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function generateSharedStylesCss(site: AnySiteData, backgroundImageHref?: string): string {
  const t = resolveEffectiveThemeTokens(site);
  const customBgUrl = backgroundImageHref ? sanitizeCssUrlValue(backgroundImageHref) : '';
  const scrimTop = hexToRgba(t.bg, t.isDark ? 0.56 : 0.54);
  const scrimBottom = hexToRgba(t.bg, t.isDark ? 0.68 : 0.66);
  const bandSurface = hexToRgba(t.surface, t.isDark ? 0.78 : 0.78);
  const cardSurface = hexToRgba(t.surface, t.isDark ? 0.86 : 0.88);

  const customBgRules = customBgUrl
    ? `
/* Custom Uploaded Background Image — Applied Across All Tracks & Sections */
html {
  background-color: var(--bg);
}

body {
  position: relative;
  z-index: 0;
  min-height: 100vh;
  background: transparent;
}

body::before {
  content: '';
  position: fixed;
  inset: 0;
  z-index: -1;
  background-image: linear-gradient(${scrimTop}, ${scrimBottom}), url("${customBgUrl}");
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  pointer-events: none;
}

.band-section,
.section-surface,
.site-footer {
  background: ${bandSurface};
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.product-card,
.service-card,
.case-card,
.work-card,
.exp-card,
.contact-card,
.payment-card,
.info-list,
.inquiry-box,
.section:not(.section-surface) .inquiry-box,
.section:not(.section-surface) .info-list,
.story-card,
.order-summary-card,
.card {
  background: ${cardSurface};
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}
`
    : '';

  return `/* Dihasilkan oleh RakitenDW — Ringan, Elegan, Responsif & Terkoneksi WhatsApp */
:root {
  --bg: ${t.bg};
  --surface: ${t.surface};
  --surface-muted: ${t.surfaceMuted};
  --ink: ${t.ink};
  --ink-muted: ${t.inkMuted};
  --border: ${t.border};
  --accent: ${t.accent};
  --accent-hover: ${t.accentHover};
  --accent-contrast: ${t.accentContrast};
  --header-bg: ${t.headerBg};
  --header-ink: ${t.headerInk};
  --header-ink-muted: ${t.headerInkMuted};
  --header-border: ${t.headerBorder};
  --header-accent: ${t.headerAccent};
  --header-cta-bg: ${t.headerCtaBg};
  --header-cta-ink: ${t.headerCtaInk};
  --wa-bg: ${t.waBg};
  --wa-hover: ${t.waHover};
  --radius: ${t.radius};
  --radius-lg: ${t.radiusLg};
  --font-display: ${t.fontDisplay};
  --font-body: ${t.fontBody};
}

*, *::before, *::after {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  margin: 0;
  font-family: var(--font-body);
  background: var(--bg);
  color: var(--ink);
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}

img {
  max-width: 100%;
  display: block;
}

a {
  color: inherit;
  text-decoration: none;
}

button, input, textarea, select {
  font: inherit;
  color: inherit;
}

.container {
  width: min(1140px, 100% - 2.5rem);
  margin-inline: auto;
}

/* Header — Distinct Contrasting Band */
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--header-bg);
  color: var(--header-ink);
  border-bottom: 2px solid var(--accent);
  box-shadow: 0 8px 24px -16px rgba(0, 0, 0, 0.45);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
  min-height: 68px;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  font-family: var(--font-display);
  font-size: 1.28rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--header-ink);
  white-space: nowrap;
  flex-shrink: 0;
}

.brand-logo {
  width: 34px;
  height: 34px;
  border-radius: 6px;
  background: #ffffff;
  padding: 2px;
  object-fit: contain;
}

.site-nav {
  display: flex;
  align-items: center;
  gap: 1.75rem;
  font-size: 0.9rem;
  color: var(--header-ink-muted);
}

.site-nav a {
  white-space: nowrap;
  padding: 0.35rem 0;
  border-bottom: 2px solid transparent;
  transition: color 0.18s ease, border-color 0.18s ease;
}

.site-nav a:hover {
  color: var(--header-ink);
}

.site-nav a.active {
  color: var(--header-ink);
  font-weight: 600;
  border-bottom-color: var(--header-accent);
}

.mobile-nav {
  display: none;
  border-top: 1px solid var(--header-border);
  background: color-mix(in srgb, var(--header-bg) 86%, #000000);
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.mobile-nav-inner {
  display: flex;
  align-items: center;
  gap: 1.15rem;
  padding: 0 1rem;
}

.mobile-nav a {
  padding: 0.65rem 0;
  font-size: 0.84rem;
  font-weight: 500;
  color: var(--header-ink-muted);
  white-space: nowrap;
  border-bottom: 2px solid transparent;
}

.mobile-nav a.active {
  color: var(--header-ink);
  font-weight: 600;
  border-bottom-color: var(--header-accent);
}

.page-view {
  display: none;
}

.page-view.active {
  display: block;
  animation: pageFadeIn 0.2s ease;
}

@keyframes pageFadeIn {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.page-intro {
  padding: 2.5rem 0 1.25rem;
}

.page-footer-cta {
  margin-top: 2rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
}

.header-cta {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1.05rem;
  border-radius: var(--radius);
  background: var(--header-cta-bg);
  color: var(--header-cta-ink);
  border: 1px solid transparent;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: filter 0.18s ease, transform 0.18s ease;
}

.header-cta:hover {
  filter: brightness(1.08);
}

.cart-count, .tabular {
  font-variant-numeric: tabular-nums;
}

/* Hero */
.hero {
  padding: 3.75rem 0 3.25rem;
}

.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
  gap: 3rem;
  align-items: stretch;
}

.hero-grid.hero-single {
  grid-template-columns: minmax(0, 780px);
}

.hero-copy {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.eyebrow {
  margin: 0 0 0.85rem;
  font-size: 0.84rem;
  color: var(--ink-muted);
  letter-spacing: 0.015em;
}

.hero-title {
  margin: 0 0 1.15rem;
  font-family: var(--font-display);
  font-size: clamp(2.1rem, 4vw, 3.35rem);
  line-height: 1.12;
  font-weight: 600;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.hero-desc {
  margin: 0 0 1.85rem;
  font-size: 1.02rem;
  color: var(--ink-muted);
  max-width: 58ch;
}

.meta-line {
  margin: 0 0 1.5rem;
  font-size: 0.86rem;
  color: var(--ink-muted);
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.78rem 1.35rem;
  border-radius: var(--radius);
  font-size: 0.92rem;
  font-weight: 600;
  border: 1px solid transparent;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
}

.btn-primary {
  background: var(--accent);
  color: var(--accent-contrast);
}

.btn-primary:hover {
  background: var(--accent-hover);
}

.btn-secondary {
  background: transparent;
  border-color: var(--border);
  color: var(--ink);
}

.btn-secondary:hover {
  background: var(--surface-muted);
}

.btn-wa {
  background: var(--wa-bg);
  color: #FFFFFF;
}

.btn-wa:hover {
  background: var(--wa-hover);
}

.btn-sm {
  padding: 0.56rem 0.85rem;
  font-size: 0.84rem;
}

.hero-media {
  border-radius: var(--radius-lg);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--surface-muted);
  min-height: 320px;
}

.hero-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Strip Sections */
.band-section {
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  background: var(--surface);
  padding: 2.35rem 0;
}

.three-col-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2rem;
}

.highlight-item h3 {
  margin: 0 0 0.35rem;
  font-size: 1rem;
  font-weight: 600;
}

.highlight-item p {
  margin: 0;
  font-size: 0.91rem;
  color: var(--ink-muted);
}

.metric-value {
  font-family: var(--font-display);
  font-size: clamp(1.85rem, 3vw, 2.5rem);
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  margin-bottom: 0.35rem;
}

.metric-label {
  font-size: 0.94rem;
  font-weight: 600;
  margin-bottom: 0.2rem;
}

.metric-context {
  font-size: 0.84rem;
  color: var(--ink-muted);
}

/* Main Content Sections */
.section {
  padding: 4rem 0;
}

.section-surface {
  border-top: 1px solid var(--border);
  background: var(--surface);
}

.section-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.25rem;
  margin-bottom: 2.25rem;
}

.section-title {
  margin: 0 0 0.35rem;
  font-family: var(--font-display);
  font-size: clamp(1.65rem, 2.6vw, 2.25rem);
  font-weight: 600;
  line-height: 1.2;
}

.section-subtitle {
  margin: 0;
  color: var(--ink-muted);
  font-size: 0.95rem;
  max-width: 60ch;
}

/* Filter & Search */
.catalog-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 2rem;
}

.filter-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.filter-btn {
  padding: 0.48rem 0.95rem;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--ink-muted);
  font-size: 0.88rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.filter-btn:hover {
  color: var(--ink);
  border-color: var(--ink-muted);
}

.filter-btn.active {
  background: var(--ink);
  color: var(--bg);
  border-color: var(--ink);
}

.search-input {
  width: min(280px, 100%);
  padding: 0.55rem 0.9rem;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--surface);
  font-size: 0.9rem;
}

/* Cards & Grids */
.card-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.5rem;
}

.card-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
}

/* UMKM Featured Products Compact Half-Size Slider */
.slider-header-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.slider-nav-btns {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.slider-arrow-btn {
  width: 2rem;
  height: 2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--ink);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.slider-arrow-btn:hover {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}

.featured-slider-wrap {
  position: relative;
}

.featured-slider-track {
  display: flex;
  gap: 0.85rem;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;
  padding: 0.15rem 0.1rem 0.65rem;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
}

.featured-slider-track .product-card {
  flex: 0 0 190px;
  scroll-snap-align: start;
  border-radius: var(--radius);
}

.featured-slider-track .product-thumb {
  aspect-ratio: 4 / 3;
}

.featured-slider-track .product-monogram {
  font-size: 1.15rem;
}

.featured-slider-track .product-body {
  padding: 0.65rem 0.7rem 0.7rem;
  gap: 0.3rem;
}

.featured-slider-track .meta-quiet {
  font-size: 0.65rem;
}

.featured-slider-track .card-title {
  font-size: 0.86rem;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.featured-slider-track .card-desc {
  font-size: 0.72rem;
  line-height: 1.38;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.featured-slider-track .product-price-row {
  padding-top: 0.25rem;
  gap: 0.25rem;
}

.featured-slider-track .product-price {
  font-size: 0.84rem;
}

.featured-slider-track .product-unit {
  font-size: 0.68rem;
}

.featured-slider-track .product-actions {
  gap: 0.35rem;
  margin-top: 0.15rem;
}

.featured-slider-track .product-actions .btn-sm {
  padding: 0.35rem 0.45rem;
  font-size: 0.7rem;
}

@media (max-width: 640px) {
  .featured-slider-track .product-card {
    flex: 0 0 168px;
  }
}

.product-card, .work-card, .case-card {
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  transition: transform 0.18s ease;
}

.product-card:hover, .work-card:hover {
  transform: translateY(-2px);
}

.case-card {
  padding: 1.65rem;
  gap: 0.75rem;
}

.case-metric {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--accent);
}

.product-thumb, .work-thumb {
  aspect-ratio: 4 / 3;
  background: var(--surface-muted);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.product-thumb img, .work-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.product-monogram {
  font-family: var(--font-display);
  font-size: 2.1rem;
  font-weight: 600;
  color: var(--ink-muted);
  opacity: 0.55;
}

.product-body, .work-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 1.3rem;
}

.meta-quiet {
  font-size: 0.8rem;
  color: var(--ink-muted);
  margin-bottom: 0.35rem;
}

.card-title {
  margin: 0 0 0.45rem;
  font-size: 1.06rem;
  font-weight: 600;
  line-height: 1.35;
}

.card-desc {
  margin: 0 0 1rem;
  font-size: 0.9rem;
  color: var(--ink-muted);
  flex: 1;
}

.product-price-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 1rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--border);
}

.product-price {
  font-size: 1.05rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.product-unit {
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.product-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.product-actions.single {
  grid-template-columns: 1fr;
}

/* Numbered Services & Timeline */
.numbered-list {
  border-top: 1px solid var(--border);
}

.numbered-row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) minmax(0, 1fr);
  gap: 1.5rem;
  padding: 1.75rem 0;
  border-bottom: 1px solid var(--border);
  align-items: start;
}

.numbered-row.has-media {
  grid-template-columns: 52px 220px minmax(0, 1.05fr) minmax(0, 0.95fr);
  align-items: center;
}

.service-media {
  aspect-ratio: 16 / 10;
  width: 100%;
  border-radius: var(--radius);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--surface-muted);
}

.service-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.35s ease;
}

.numbered-row.has-media:hover .service-media img {
  transform: scale(1.03);
}

.row-index {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 600;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}

.row-deliverable {
  font-size: 0.86rem;
  color: var(--ink-muted);
  margin-top: 0.4rem;
}

.timeline-row {
  display: grid;
  grid-template-columns: 170px minmax(0, 1fr);
  gap: 1.5rem;
  padding: 1.4rem 0;
  border-bottom: 1px solid var(--border);
}

.timeline-period {
  font-size: 0.88rem;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}

.skills-inline {
  margin-top: 1.75rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border);
  font-size: 0.92rem;
  color: var(--ink-muted);
}

.skills-inline strong {
  color: var(--ink);
  font-weight: 600;
  margin-right: 0.5rem;
}

/* Story, Contact & Inquiry Form */
.split-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  gap: 3rem;
  align-items: start;
}

.prose-text {
  margin: 0.75rem 0 0;
  font-size: 1rem;
  color: var(--ink-muted);
  max-width: 62ch;
}

.info-list, .inquiry-box {
  display: grid;
  gap: 1rem;
  padding: 1.65rem;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
}

.section:not(.section-surface) .inquiry-box,
.section:not(.section-surface) .info-list {
  background: var(--surface);
}

.info-row {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding-bottom: 0.85rem;
  border-bottom: 1px solid var(--border);
}

.info-row:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.info-label {
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.info-value {
  font-size: 0.95rem;
  font-weight: 500;
}

.info-link {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.field-group {
  display: grid;
  gap: 0.3rem;
}

.field-group label {
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.field-group input,
.field-group textarea,
.field-group select {
  width: 100%;
  padding: 0.62rem 0.82rem;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--surface);
  font-size: 0.92rem;
}

/* Footer */
.site-footer {
  border-top: 1px solid var(--border);
  padding: 2rem 0;
  font-size: 0.86rem;
  color: var(--ink-muted);
}

.footer-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 0.75rem 1.25rem;
}

.footer-credit {
  font-size: 0.84rem;
  color: var(--ink-muted);
}

.footer-credit a {
  color: var(--accent);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.footer-credit a:hover {
  opacity: 0.82;
}

/* Floating WhatsApp */
.wa-float {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  z-index: 45;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.72rem 1.15rem;
  border-radius: 999px;
  background: var(--wa-bg);
  color: #FFFFFF;
  font-size: 0.88rem;
  font-weight: 600;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.16);
  transition: transform 0.18s ease, background-color 0.18s ease;
}

.wa-float:hover {
  background: var(--wa-hover);
  transform: translateY(-2px);
}

/* Cart Drawer (UMKM) */
.drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(15, 23, 42, 0.48);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.drawer-backdrop.open {
  opacity: 1;
  pointer-events: auto;
}

.cart-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 70;
  width: min(430px, 100%);
  background: var(--surface);
  border-left: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  transform: translateX(100%);
  transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.cart-drawer.open {
  transform: translateX(0);
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--border);
}

.drawer-header h2 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
}

.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.drawer-content {
  flex: 1;
  overflow-y: auto;
  padding: 1.25rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.cart-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border);
}

.cart-item-title {
  font-weight: 600;
  font-size: 0.94rem;
}

.cart-item-price {
  font-size: 0.85rem;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}

.qty-control {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
}

.qty-btn {
  width: 30px;
  height: 30px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-weight: 600;
}

.qty-value {
  min-width: 28px;
  text-align: center;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
}

.checkout-fields {
  display: grid;
  gap: 0.85rem;
  padding-top: 0.5rem;
}

.drawer-footer {
  padding: 1.25rem 1.5rem;
  border-top: 1px solid var(--border);
  display: grid;
  gap: 0.85rem;
}

.subtotal-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.96rem;
}

.subtotal-row strong {
  font-size: 1.15rem;
  font-variant-numeric: tabular-nums;
}

.empty-catalog {
  grid-column: 1 / -1;
  text-align: center;
  padding: 3rem 1.5rem;
  border: 1px dashed var(--border);
  border-radius: var(--radius-lg);
  color: var(--ink-muted);
}

.payment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
  align-items: start;
}

.payment-grid.single {
  grid-template-columns: minmax(0, 680px);
}

.payment-card {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 1.5rem;
  display: grid;
  gap: 1rem;
}

.payment-card-title {
  font-family: var(--font-display);
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--ink);
}

.payment-card-sub {
  font-size: 0.88rem;
  color: var(--ink-muted);
}

.qris-frame {
  background: #ffffff;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.85rem;
  max-width: 240px;
  display: grid;
  gap: 0.65rem;
  justify-items: center;
}

.qris-frame img {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
}

.qris-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: #1c1917;
  text-align: center;
}

.bank-list {
  display: grid;
  gap: 0.75rem;
}

.bank-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.bank-name {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent);
}

.bank-number {
  margin-top: 0.15rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 1.02rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  letter-spacing: 0.02em;
}

.bank-holder {
  margin-top: 0.15rem;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.copy-btn {
  padding: 0.45rem 0.8rem;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--surface-muted);
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.copy-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.payment-note {
  margin-top: 1.25rem;
  padding: 0.9rem 1.1rem;
  border-radius: var(--radius);
  background: var(--surface-muted);
  border: 1px solid var(--border);
  font-size: 0.88rem;
  color: var(--ink-muted);
}

.drawer-payment-box {
  padding: 0.9rem;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--surface-muted);
  display: grid;
  gap: 0.65rem;
}

.drawer-payment-box[hidden] {
  display: none;
}

.drawer-payment-title {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ink);
}

.drawer-payment-qris {
  max-width: 170px;
  background: #ffffff;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.5rem;
}

.drawer-payment-qris img {
  width: 100%;
  height: auto;
  display: block;
}

.drawer-bank-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.6rem 0.75rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.drawer-bank-meta {
  min-width: 0;
}

.drawer-bank-num {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--ink);
}

.drawer-bank-sub {
  font-size: 0.75rem;
  color: var(--ink-muted);
}

.drawer-payment-note {
  font-size: 0.78rem;
  line-height: 1.45;
  color: var(--ink-muted);
}

.toast {
  position: fixed;
  left: 50%;
  bottom: 1.25rem;
  transform: translateX(-50%) translateY(120%);
  z-index: 80;
  padding: 0.65rem 1.15rem;
  border-radius: var(--radius);
  background: var(--ink);
  color: var(--bg);
  font-size: 0.86rem;
  font-weight: 500;
  transition: transform 0.2s ease;
  pointer-events: none;
}

.toast.show {
  transform: translateX(-50%) translateY(0);
}

@media (max-width: 960px) {
  .hero-grid,
  .split-grid,
  .numbered-row,
  .numbered-row.has-media,
  .timeline-row,
  .payment-grid {
    grid-template-columns: 1fr;
    gap: 1.25rem;
  }

  .service-media {
    max-height: 220px;
  }

  .card-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .three-col-grid,
  .card-grid-2 {
    grid-template-columns: 1fr;
    gap: 1.25rem;
  }
}

@media (max-width: 720px) {
  .site-nav {
    display: none;
  }

  .mobile-nav {
    display: block;
  }
}

@media (max-width: 640px) {
  .hero {
    padding: 2.25rem 0 2rem;
  }

  .card-grid-3 {
    grid-template-columns: 1fr;
  }

  .wa-float {
    padding: 0.65rem 1rem;
    font-size: 0.84rem;
  }
}

/* ==================== AUTHORITATIVE EXECUTIVE CORPORATE ARCHITECTURE ==================== */
body.track-corporate .site-header {
  border-bottom: 1px solid var(--header-border);
  box-shadow: 0 12px 32px -20px rgba(0, 0, 0, 0.55);
}

body.track-corporate .site-header::before {
  content: '';
  display: block;
  height: 3px;
  background: linear-gradient(90deg, var(--accent), var(--header-accent), var(--accent));
}

body.track-corporate .header-inner {
  min-height: 76px;
}

body.track-corporate .brand-mark {
  font-size: 1.38rem;
  letter-spacing: 0.01em;
}

body.track-corporate .site-nav {
  gap: 2.15rem;
  font-size: 0.82rem;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  font-weight: 500;
}

body.track-corporate .header-cta {
  padding: 0.62rem 1.3rem;
  font-size: 0.82rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

body.track-corporate .hero {
  padding: 4.5rem 0 4rem;
}

body.track-corporate .eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.16em;
  color: var(--accent);
}

body.track-corporate .eyebrow::before {
  content: '';
  width: 28px;
  height: 1.5px;
  background: var(--accent);
  flex-shrink: 0;
}

body.track-corporate .hero-title {
  font-size: clamp(2.35rem, 4.3vw, 3.65rem);
  line-height: 1.09;
  letter-spacing: -0.018em;
}

body.track-corporate .hero-desc {
  font-size: 1.05rem;
  line-height: 1.72;
}

body.track-corporate .meta-line {
  padding-top: 1.15rem;
  border-top: 1px solid var(--border);
  font-size: 0.82rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

body.track-corporate .hero-media {
  border: 1px solid var(--border);
  box-shadow: 0 28px 60px -30px rgba(0, 0, 0, 0.42);
  position: relative;
}

body.track-corporate .hero-media::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 1px solid rgba(255, 255, 255, 0.16);
  pointer-events: none;
}

body.track-corporate .band-section {
  background: var(--header-bg);
  color: var(--header-ink);
  border-top: 1px solid var(--header-border);
  border-bottom: 2px solid var(--accent);
  padding: 3rem 0;
}

body.track-corporate .band-section .three-col-grid {
  gap: 0;
}

body.track-corporate .band-section .three-col-grid > div {
  padding: 0.25rem 2rem;
  border-left: 1px solid var(--header-border);
}

body.track-corporate .band-section .three-col-grid > div:first-child {
  padding-left: 0;
  border-left: none;
}

body.track-corporate .band-section .metric-value {
  font-size: clamp(2.15rem, 3.3vw, 2.95rem);
  color: var(--header-accent);
  letter-spacing: -0.02em;
}

body.track-corporate .band-section .metric-label {
  color: var(--header-ink);
  text-transform: uppercase;
  font-size: 0.8rem;
  letter-spacing: 0.09em;
}

body.track-corporate .band-section .metric-context {
  color: var(--header-ink-muted);
}

body.track-corporate .numbered-list {
  border-top: 2px solid var(--ink);
}

body.track-corporate .numbered-row {
  padding: 2.15rem 0;
  transition: background-color 0.2s ease;
}

body.track-corporate .row-index {
  color: var(--accent);
  font-size: 1.55rem;
}

body.track-corporate .case-card {
  border-top: 3px solid var(--accent);
  padding: 1.9rem;
  box-shadow: 0 14px 32px -24px rgba(0, 0, 0, 0.28);
}

body.track-corporate .case-card .meta-quiet {
  text-transform: uppercase;
  letter-spacing: 0.11em;
  font-size: 0.72rem;
  font-weight: 600;
}

body.track-corporate .case-metric {
  font-family: var(--font-display);
  font-size: 1.32rem;
  font-variant-numeric: tabular-nums;
}

body.track-corporate .inquiry-box {
  border-top: 3px solid var(--accent);
  box-shadow: 0 18px 40px -28px rgba(0, 0, 0, 0.25);
}

@media (max-width: 960px) {
  body.track-corporate .band-section .three-col-grid > div {
    padding: 1rem 0;
    border-left: none;
    border-top: 1px solid var(--header-border);
  }
  body.track-corporate .band-section .three-col-grid > div:first-child {
    border-top: none;
    padding-top: 0;
  }
}

/* ==================== WEBSITE INSPIRATION LAYOUT & MOOD MODES ==================== */
body.insp-layout-editorial-centered .hero-grid {
  grid-template-columns: minmax(0, 860px);
  justify-content: center;
  text-align: center;
  gap: 2.25rem;
}

body.insp-layout-editorial-centered .hero-copy {
  align-items: center;
}

body.insp-layout-editorial-centered .hero-desc {
  margin-inline: auto;
}

body.insp-layout-editorial-centered .hero-actions {
  justify-content: center;
}

body.insp-layout-editorial-centered .hero-media {
  max-height: 440px;
}

body.insp-layout-asymmetric-showcase .hero-grid {
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: 2.75rem;
}

body.insp-mood-bold-contemporary .hero-title {
  letter-spacing: -0.035em;
  font-weight: 700;
}

body.insp-mood-bold-contemporary .btn-primary {
  box-shadow: 0 10px 24px -10px var(--accent);
}

body.insp-mood-warm-luxury .site-header {
  border-bottom-width: 1px;
}

body.insp-mood-minimal-modern .site-header {
  border-bottom: 1px solid var(--header-border);
  box-shadow: none;
}

${customBgRules}
`;
}

/* ==================== UMKM GENERATOR ==================== */
function generateUmkmScriptJs(
  site: UmkmSiteData,
  productsForScript: ProductItem[],
  qrisImageHref?: string,
  previewMode = false
): string {
  const validBankAccounts = (site.paymentInfo?.bankAccounts || [])
    .filter((acc) => acc.bankName.trim() && acc.accountNumber.trim())
    .map((acc) => ({
      bankName: acc.bankName.trim(),
      accountNumber: acc.accountNumber.trim(),
      accountHolder: acc.accountHolder.trim(),
    }));

  const payload = {
    businessName: site.businessName || 'Usaha UMKM',
    phone: normalizeWhatsAppNumber(site.whatsapp.phoneNumber),
    orderMode: site.whatsapp.orderMode,
    greetingMessage: site.whatsapp.greetingMessage || 'Halo {nama_usaha}, saya ingin memesan:',
    previewMode,
    payment: {
      qrisImage: sanitizeUrl(qrisImageHref ?? site.paymentInfo?.qrisImage ?? '', true),
      qrisLabel: site.paymentInfo?.qrisLabel?.trim() || '',
      bankAccounts: validBankAccounts,
      paymentNote: site.paymentInfo?.paymentNote?.trim() || '',
    },
    products: productsForScript.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category || 'Umum',
      price: Number.isFinite(p.price) ? Math.max(0, Math.round(p.price)) : 0,
      unit: p.unit || 'pcs',
      description: p.description || '',
      image: p.image || '',
      featured: Boolean(p.featured),
    })),
  };

  return `/* RakitenDW Jalur UMKM — Katalog Interaktif, Pembayaran & Order WhatsApp */
(function () {
  const SITE = ${safeJsonForScript(payload)};
  const cart = new Map();
  let activeCategory = 'Semua';
  let searchQuery = '';

  const productGrid = document.getElementById('product-grid');
  const filterTabs = document.getElementById('filter-tabs');
  const searchInput = document.getElementById('catalog-search');
  const cartDrawer = document.getElementById('cart-drawer');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const cartItemsEl = document.getElementById('cart-items');
  const cartSubtotalEl = document.getElementById('cart-subtotal');
  const cartCountEls = document.querySelectorAll('[data-cart-count]');
  const checkoutBtn = document.getElementById('wa-checkout-btn');
  const paymentSelectEl = document.getElementById('cust-payment');
  const drawerPaymentEl = document.getElementById('drawer-payment-preview');
  const toastEl = document.getElementById('site-toast');

  function formatRupiah(value) {
    const n = Number(value) || 0;
    if (n <= 0) return 'Hubungi untuk harga';
    return 'Rp ' + n.toLocaleString('id-ID');
  }

  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function copyAccountNumber(accountNumber, label) {
    const clean = String(accountNumber || '').trim();
    if (!clean) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(clean).then(
        () => showToast((label || 'Nomor rekening') + ' berhasil disalin'),
        () => fallbackCopy(clean, label)
      );
    } else {
      fallbackCopy(clean, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast((label || 'Nomor rekening') + ' berhasil disalin');
    } catch (e) {
      showToast('Salin manual: ' + text);
    }
    document.body.removeChild(ta);
  }

  function openWhatsApp(message) {
    if (!SITE.phone) {
      showToast('Nomor WhatsApp belum diatur pemilik toko.');
      return;
    }
    const url = 'https://wa.me/' + SITE.phone + '?text=' + encodeURIComponent(message);
    if (SITE.previewMode && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'rakitendw-wa-exec', phone: SITE.phone, message: message, url: url }, '*');
      showToast('Simulasi pesan WhatsApp ditampilkan di Contoh Hasil');
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Membuka WhatsApp...');
  }

  function getGreeting() {
    return (SITE.greetingMessage || 'Halo {nama_usaha}, saya ingin memesan:').replace(
      /\\{nama_usaha\\}/gi,
      SITE.businessName
    );
  }

  function quickOrderProduct(product) {
    const lines = [getGreeting(), ''];
    const pricePart = product.price > 0 ? ' — ' + formatRupiah(product.price) : '';
    lines.push('1. ' + product.name + ' (1 ' + product.unit + ')' + pricePart);
    lines.push('', 'Apakah produk ini tersedia? Terima kasih.');
    openWhatsApp(lines.join('\\n'));
  }

  function buildCartMessage() {
    const lines = [getGreeting(), ''];
    let total = 0;
    let index = 1;

    cart.forEach((qty, id) => {
      const product = SITE.products.find((p) => p.id === id);
      if (!product) return;
      const lineTotal = product.price * qty;
      total += lineTotal;
      const priceText = product.price > 0 ? ' — ' + formatRupiah(lineTotal) : '';
      lines.push(index + '. ' + product.name + ' (' + qty + ' ' + product.unit + ')' + priceText);
      index += 1;
    });

    if (total > 0) lines.push('', 'Estimasi Total: ' + formatRupiah(total));

    const meta = [];
    const nameInput = document.getElementById('cust-name');
    const addrInput = document.getElementById('cust-address');
    const payInput = document.getElementById('cust-payment');
    const noteInput = document.getElementById('cust-notes');

    if (nameInput && nameInput.value.trim()) meta.push('Nama: ' + nameInput.value.trim());
    if (addrInput && addrInput.value.trim()) meta.push('Alamat / Pengambilan: ' + addrInput.value.trim());
    if (payInput && payInput.value.trim()) meta.push('Pembayaran: ' + payInput.value.trim());
    if (noteInput && noteInput.value.trim()) meta.push('Catatan: ' + noteInput.value.trim());

    if (meta.length > 0) lines.push('', ...meta);
    lines.push('', 'Terima kasih.');
    return lines.join('\\n');
  }

  function renderFilters() {
    if (!filterTabs) return;
    const cats = ['Semua'];
    SITE.products.forEach((p) => {
      const c = p.category || 'Umum';
      if (!cats.includes(c)) cats.push(c);
    });
    filterTabs.textContent = '';
    cats.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-btn' + (cat === activeCategory ? ' active' : '');
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        activeCategory = cat;
        renderFilters();
        renderProducts();
      });
      filterTabs.appendChild(btn);
    });
  }

  function createProductCard(product) {
    const card = document.createElement('article');
    card.className = 'product-card';

    const thumb = document.createElement('div');
    thumb.className = 'product-thumb';
    if (product.image) {
      const img = document.createElement('img');
      img.src = product.image;
      img.alt = product.name;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      thumb.appendChild(img);
    } else {
      const mono = document.createElement('span');
      mono.className = 'product-monogram';
      mono.textContent = (product.name || 'P').slice(0, 2).toUpperCase();
      thumb.appendChild(mono);
    }

    const body = document.createElement('div');
    body.className = 'product-body';

    const meta = document.createElement('div');
    meta.className = 'meta-quiet';
    meta.textContent = product.featured ? product.category + ' · Favorit' : product.category;

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = product.name;

    const desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = product.description || 'Tersedia untuk pemesanan langsung melalui WhatsApp.';

    const priceRow = document.createElement('div');
    priceRow.className = 'product-price-row';

    const price = document.createElement('span');
    price.className = 'product-price';
    price.textContent = formatRupiah(product.price);

    const unit = document.createElement('span');
    unit.className = 'product-unit';
    unit.textContent = product.price > 0 ? '/ ' + product.unit : product.unit;

    priceRow.appendChild(price);
    priceRow.appendChild(unit);

    const actions = document.createElement('div');
    actions.className = 'product-actions' + (SITE.orderMode === 'quick-only' ? ' single' : '');

    if (SITE.orderMode !== 'quick-only') {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'btn btn-secondary btn-sm';
      addBtn.textContent = '+ Keranjang';
      addBtn.addEventListener('click', () => {
        cart.set(product.id, (cart.get(product.id) || 0) + 1);
        updateCartUI();
        showToast(product.name + ' masuk keranjang');
      });
      actions.appendChild(addBtn);
    }

    const waBtn = document.createElement('button');
    waBtn.type = 'button';
    waBtn.className = 'btn btn-wa btn-sm';
    waBtn.textContent = SITE.orderMode === 'quick-only' ? 'Pesan via WhatsApp' : 'Pesan WA';
    waBtn.addEventListener('click', () => quickOrderProduct(product));
    actions.appendChild(waBtn);

    body.appendChild(meta);
    body.appendChild(title);
    body.appendChild(desc);
    body.appendChild(priceRow);
    body.appendChild(actions);

    card.appendChild(thumb);
    card.appendChild(body);
    return card;
  }

  function renderProducts() {
    if (!productGrid) return;
    const q = searchQuery.trim().toLowerCase();
    const filtered = SITE.products.filter((p) => {
      const matchCat = activeCategory === 'Semua' || (p.category || 'Umum') === activeCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });

    productGrid.textContent = '';
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-catalog';
      empty.textContent = 'Produk tidak ditemukan. Coba kata kunci atau kategori lain.';
      productGrid.appendChild(empty);
      return;
    }

    filtered.forEach((product) => productGrid.appendChild(createProductCard(product)));
  }

  function updateCartUI() {
    let count = 0;
    let total = 0;
    cart.forEach((qty, id) => {
      count += qty;
      const p = SITE.products.find((item) => item.id === id);
      if (p) total += p.price * qty;
    });

    cartCountEls.forEach((el) => {
      el.textContent = '(' + count + ')';
    });
    if (cartSubtotalEl) cartSubtotalEl.textContent = total > 0 ? formatRupiah(total) : 'Rp 0';
    if (checkoutBtn) {
      checkoutBtn.disabled = count === 0;
      checkoutBtn.style.opacity = count === 0 ? '0.55' : '1';
    }

    if (!cartItemsEl) return;
    cartItemsEl.textContent = '';
    if (count === 0) {
      const empty = document.createElement('p');
      empty.style.color = 'var(--ink-muted)';
      empty.style.fontSize = '0.9rem';
      empty.textContent = 'Keranjang masih kosong. Tambahkan produk dari katalog untuk memesan lewat WhatsApp.';
      cartItemsEl.appendChild(empty);
      return;
    }

    cart.forEach((qty, id) => {
      const product = SITE.products.find((p) => p.id === id);
      if (!product) return;
      const row = document.createElement('div');
      row.className = 'cart-item';

      const info = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'cart-item-title';
      nameEl.textContent = product.name;
      const priceEl = document.createElement('div');
      priceEl.className = 'cart-item-price';
      priceEl.textContent = product.price > 0 ? formatRupiah(product.price * qty) : qty + ' ' + product.unit;
      info.appendChild(nameEl);
      info.appendChild(priceEl);

      const ctrl = document.createElement('div');
      ctrl.className = 'qty-control';

      const minus = document.createElement('button');
      minus.type = 'button';
      minus.className = 'qty-btn';
      minus.textContent = '−';
      minus.addEventListener('click', () => {
        if (qty <= 1) cart.delete(id);
        else cart.set(id, qty - 1);
        updateCartUI();
      });

      const val = document.createElement('span');
      val.className = 'qty-value';
      val.textContent = String(qty);

      const plus = document.createElement('button');
      plus.type = 'button';
      plus.className = 'qty-btn';
      plus.textContent = '+';
      plus.addEventListener('click', () => {
        cart.set(id, qty + 1);
        updateCartUI();
      });

      ctrl.appendChild(minus);
      ctrl.appendChild(val);
      ctrl.appendChild(plus);
      row.appendChild(info);
      row.appendChild(ctrl);
      cartItemsEl.appendChild(row);
    });
  }

  function openDrawer() {
    if (!cartDrawer || !drawerBackdrop) return;
    cartDrawer.classList.add('open');
    drawerBackdrop.classList.add('open');
  }

  function closeDrawer() {
    if (!cartDrawer || !drawerBackdrop) return;
    cartDrawer.classList.remove('open');
    drawerBackdrop.classList.remove('open');
  }

  document.querySelectorAll('[data-open-cart]').forEach((btn) => btn.addEventListener('click', openDrawer));
  document.querySelectorAll('[data-close-cart]').forEach((btn) => btn.addEventListener('click', closeDrawer));
  if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDrawer);

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      renderProducts();
    });
  }

  function renderDrawerPaymentPreview() {
    if (!drawerPaymentEl || !paymentSelectEl) return;
    const method = (paymentSelectEl.value || '').toLowerCase();
    const pay = SITE.payment || {};
    const banks = Array.isArray(pay.bankAccounts) ? pay.bankAccounts : [];
    drawerPaymentEl.textContent = '';

    if (method.includes('qris')) {
      drawerPaymentEl.hidden = false;
      const title = document.createElement('div');
      title.className = 'drawer-payment-title';
      title.textContent = pay.qrisLabel || 'Scan QRIS untuk membayar';
      drawerPaymentEl.appendChild(title);

      if (pay.qrisImage) {
        const box = document.createElement('div');
        box.className = 'drawer-payment-qris';
        const img = document.createElement('img');
        img.src = pay.qrisImage;
        img.alt = pay.qrisLabel || 'Kode QRIS';
        img.referrerPolicy = 'no-referrer';
        box.appendChild(img);
        drawerPaymentEl.appendChild(box);
      } else {
        const hint = document.createElement('p');
        hint.className = 'drawer-payment-note';
        hint.textContent = 'Unggah gambar QRIS pada menu Pembayaran agar kode QR tampil di sini.';
        drawerPaymentEl.appendChild(hint);
      }

      if (pay.paymentNote) {
        const note = document.createElement('p');
        note.className = 'drawer-payment-note';
        note.textContent = pay.paymentNote;
        drawerPaymentEl.appendChild(note);
      }
      return;
    }

    if ((method.includes('transfer') || method.includes('e-wallet')) && banks.length > 0) {
      drawerPaymentEl.hidden = false;
      const title = document.createElement('div');
      title.className = 'drawer-payment-title';
      title.textContent = 'Tujuan Transfer / Pembayaran';
      drawerPaymentEl.appendChild(title);

      banks.forEach((acc) => {
        const row = document.createElement('div');
        row.className = 'drawer-bank-row';

        const meta = document.createElement('div');
        meta.className = 'drawer-bank-meta';
        const num = document.createElement('div');
        num.className = 'drawer-bank-num';
        num.textContent = acc.bankName + ' · ' + acc.accountNumber;
        meta.appendChild(num);
        if (acc.accountHolder) {
          const holder = document.createElement('div');
          holder.className = 'drawer-bank-sub';
          holder.textContent = 'a.n. ' + acc.accountHolder;
          meta.appendChild(holder);
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'copy-btn';
        btn.textContent = 'Salin';
        btn.addEventListener('click', () => copyAccountNumber(acc.accountNumber, 'No. ' + acc.bankName));

        row.appendChild(meta);
        row.appendChild(btn);
        drawerPaymentEl.appendChild(row);
      });

      if (pay.paymentNote) {
        const note = document.createElement('p');
        note.className = 'drawer-payment-note';
        note.textContent = pay.paymentNote;
        drawerPaymentEl.appendChild(note);
      }
      return;
    }

    if (method.includes('cod')) {
      drawerPaymentEl.hidden = false;
      const note = document.createElement('p');
      note.className = 'drawer-payment-note';
      note.textContent = 'Pembayaran tunai saat pesanan diterima atau diambil di lokasi.';
      drawerPaymentEl.appendChild(note);
      return;
    }

    drawerPaymentEl.hidden = true;
  }

  document.querySelectorAll('[data-copy-account]').forEach((btn) => {
    btn.addEventListener('click', () => {
      copyAccountNumber(btn.getAttribute('data-copy-account'), btn.getAttribute('data-copy-label'));
    });
  });

  if (paymentSelectEl) {
    paymentSelectEl.addEventListener('change', renderDrawerPaymentPreview);
  }

  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      if (cart.size === 0) return;
      openWhatsApp(buildCartMessage());
    });
  }

  document.querySelectorAll('[data-wa-general]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openWhatsApp('Halo ' + SITE.businessName + ', saya ingin bertanya mengenai produk dan pemesanan.');
    });
  });

  const featuredGrid = document.getElementById('featured-product-grid');
  const pageViews = Array.from(document.querySelectorAll('[data-page]'));
  const validPages = pageViews.map((el) => el.getAttribute('data-page')).filter(Boolean);
  let activePage = validPages[0] || 'beranda';

  function setActivePage(pageId, options) {
    const opts = options || {};
    const targetPage = validPages.includes(pageId) ? pageId : (validPages[0] || 'beranda');
    activePage = targetPage;
    pageViews.forEach((view) => {
      view.classList.toggle('active', view.getAttribute('data-page') === targetPage);
    });
    document.querySelectorAll('[data-nav-page]').forEach((link) => {
      link.classList.toggle('active', link.getAttribute('data-nav-page') === targetPage);
    });
    if (!opts.keepScroll) {
      window.scrollTo({ top: 0, behavior: opts.instant ? 'instant' : 'smooth' });
    }
    if (!SITE.previewMode && !opts.skipHash) {
      try {
        history.replaceState(null, '', '#' + targetPage);
      } catch (e) {}
    }
    if (SITE.previewMode && !opts.silent && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'rakitendw-page-changed', page: targetPage }, '*');
    }
  }

  const featuredPrevBtn = document.getElementById('featured-prev');
  const featuredNextBtn = document.getElementById('featured-next');
  let sliderAutoTimer = null;

  function slideFeatured(direction) {
    if (!featuredGrid) return;
    const step = 204 * 2;
    const maxScroll = Math.max(0, featuredGrid.scrollWidth - featuredGrid.clientWidth);
    if (maxScroll <= 4) return;
    if (direction > 0 && featuredGrid.scrollLeft >= maxScroll - 8) {
      featuredGrid.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (direction < 0 && featuredGrid.scrollLeft <= 8) {
      featuredGrid.scrollTo({ left: maxScroll, behavior: 'smooth' });
    } else {
      featuredGrid.scrollBy({ left: direction * step, behavior: 'smooth' });
    }
  }

  function startFeaturedAutoSlide() {
    if (sliderAutoTimer) clearInterval(sliderAutoTimer);
    if (!featuredGrid) return;
    sliderAutoTimer = setInterval(() => {
      if (activePage !== 'beranda') return;
      slideFeatured(1);
    }, 3600);
  }

  function stopFeaturedAutoSlide() {
    if (sliderAutoTimer) {
      clearInterval(sliderAutoTimer);
      sliderAutoTimer = null;
    }
  }

  if (featuredPrevBtn) {
    featuredPrevBtn.addEventListener('click', () => {
      stopFeaturedAutoSlide();
      slideFeatured(-1);
      startFeaturedAutoSlide();
    });
  }

  if (featuredNextBtn) {
    featuredNextBtn.addEventListener('click', () => {
      stopFeaturedAutoSlide();
      slideFeatured(1);
      startFeaturedAutoSlide();
    });
  }

  if (featuredGrid) {
    featuredGrid.addEventListener('mouseenter', stopFeaturedAutoSlide);
    featuredGrid.addEventListener('mouseleave', startFeaturedAutoSlide);
    featuredGrid.addEventListener('touchstart', stopFeaturedAutoSlide, { passive: true });
    featuredGrid.addEventListener('touchend', startFeaturedAutoSlide, { passive: true });
  }

  function renderFeaturedProducts() {
    if (!featuredGrid) return;
    featuredGrid.textContent = '';
    const picks = SITE.products.filter((p) => p.featured);
    const others = SITE.products.filter((p) => !p.featured);
    const list = picks.concat(others).slice(0, 12);
    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-catalog';
      empty.textContent = 'Tambahkan produk pada Kuesioner UMKM untuk menampilkannya di sini.';
      featuredGrid.appendChild(empty);
      return;
    }
    list.forEach((product) => featuredGrid.appendChild(createProductCard(product)));
    startFeaturedAutoSlide();
  }

  document.querySelectorAll('[data-go-page]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const target = el.getAttribute('data-go-page');
      if (target) setActivePage(target);
    });
  });

  if (!SITE.previewMode) {
    window.addEventListener('hashchange', () => {
      const hashPage = (window.location.hash || '').replace(/^#/, '');
      if (hashPage && validPages.includes(hashPage)) {
        setActivePage(hashPage, { skipHash: true, instant: true });
      }
    });
  }

  if (SITE.previewMode && window.parent && window.parent !== window) {
    let scrollRaf = 0;
    window.addEventListener('scroll', () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        window.parent.postMessage({ type: 'rakitendw-scroll', y: window.scrollY }, '*');
      });
    }, { passive: true });

    window.addEventListener('message', (ev) => {
      const msg = ev.data || {};
      if (msg.type === 'rakitendw-scroll-to' && typeof msg.y === 'number') {
        window.scrollTo(0, msg.y);
      } else if (msg.type === 'rakitendw-focus-section' && typeof msg.sectionId === 'string') {
        if (msg.sectionId === 'cart') {
          openDrawer();
          return;
        }
        const pageMap = {
          beranda: 'beranda',
          katalog: 'katalog',
          pembayaran: 'pembayaran',
          tentang: 'tentang',
          kontak: 'tentang',
        };
        const mapped = pageMap[msg.sectionId] || msg.sectionId;
        setActivePage(mapped, { instant: Boolean(msg.instant), keepScroll: Boolean(msg.keepScroll), silent: Boolean(msg.silent) });
      }
    });
  }

  const initialHash = !SITE.previewMode ? (window.location.hash || '').replace(/^#/, '') : '';
  renderFilters();
  renderFeaturedProducts();
  renderProducts();
  updateCartUI();
  renderDrawerPaymentPreview();
  setActivePage(validPages.includes(initialHash) ? initialHash : 'beranda', { instant: true, skipHash: true, silent: true });
})();
`;
}

function generateUmkmIndexHtml(
  site: UmkmSiteData,
  options: {
    inlineCss?: string;
    inlineJs?: string;
    heroImageHref?: string;
    logoImageHref?: string;
    qrisImageHref?: string;
    lang?: 'id' | 'en';
  }
): string {
  const en = options.lang === 'en';
  const t = resolveEffectiveThemeTokens(site);
  const bodyClass = buildBodyClassAttr(site);
  const title = escapeHtml(site.businessName || (en ? 'SME Website' : 'Website UMKM'));
  const category = escapeHtml(site.businessCategory || (en ? 'Local Business' : 'UMKM Lokal'));
  const tagline = escapeHtml(
    site.tagline ||
      (en ? 'Quality products, easy ordering via WhatsApp' : 'Produk berkualitas, pesan praktis lewat WhatsApp')
  );
  const shortDesc = escapeHtml(site.shortDescription || '');
  const story = escapeHtml(site.story || '');
  const address = escapeHtml(site.address || '');
  const hours = escapeHtml(site.operatingHours || '');
  const igClean = (site.instagramHandle || '').replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');
  const mapsHref = sanitizeUrl(site.mapsUrl);
  const waDisplay = escapeHtml(formatWhatsAppDisplay(site.whatsapp.phoneNumber));
  const waFloatLabel = escapeHtml(site.whatsapp.floatingButtonText || 'Chat WhatsApp');
  const heroHref = sanitizeUrl(options.heroImageHref ?? site.heroImage ?? '', true);
  const logoHref = sanitizeUrl(options.logoImageHref ?? site.logoImage ?? '', true);
  const qrisHref = sanitizeUrl(options.qrisImageHref ?? site.paymentInfo?.qrisImage ?? '', true);
  const qrisLabel = escapeHtml(
    site.paymentInfo?.qrisLabel?.trim() || `QRIS ${site.businessName || (en ? 'Store' : 'Toko')}`
  );
  const validBankAccounts = (site.paymentInfo?.bankAccounts || []).filter(
    (acc) => acc.bankName.trim() && acc.accountNumber.trim()
  );
  const paymentNote = escapeHtml(site.paymentInfo?.paymentNote?.trim() || '');
  const showCart = site.whatsapp.orderMode !== 'quick-only';

  const highlightsHtml = (site.highlights || [])
    .filter((h) => h.title.trim() || h.description.trim())
    .slice(0, 3)
    .map(
      (h) => `
          <div class="highlight-item">
            <h3>${escapeHtml(h.title)}</h3>
            <p>${escapeHtml(h.description)}</p>
          </div>`
    )
    .join('');

  const bankItemsHtml = validBankAccounts
    .map(
      (acc) => `
                <div class="bank-item">
                  <div>
                    <div class="bank-name">${escapeHtml(acc.bankName)}</div>
                    <div class="bank-number">${escapeHtml(acc.accountNumber)}</div>
                    ${acc.accountHolder.trim() ? `<div class="bank-holder">${en ? 'Account name:' : 'a.n.'} ${escapeHtml(acc.accountHolder)}</div>` : ''}
                  </div>
                  <button
                    type="button"
                    class="copy-btn"
                    data-copy-account="${escapeHtml(acc.accountNumber)}"
                    data-copy-label="${en ? 'Acc.' : 'No.'} ${escapeHtml(acc.bankName)}"
                  >${en ? 'Copy Acc. No.' : 'Salin No. Rek'}</button>
                </div>`
    )
    .join('');

  const paymentSectionHtml = `
      <section id="pembayaran" class="section" aria-label="${en ? 'Payment information' : 'Informasi pembayaran'}">
        <div class="container">
          <div class="section-header">
            <div>
              <p class="eyebrow">${en ? 'Official Transaction' : 'Transaksi Resmi'}</p>
              <h1 class="section-title">${en ? 'Payment Methods' : 'Metode Pembayaran'}</h1>
              <p class="section-subtitle">${en ? 'Use the QRIS or official bank account below to complete your order payment.' : 'Gunakan QRIS atau rekening resmi di bawah ini untuk menyelesaikan pembayaran pesanan Anda.'}</p>
            </div>
          </div>
          <div class="payment-grid">
            <div class="payment-card">
              <div>
                <h2 class="payment-card-title">${en ? 'Pay Easily via QRIS' : 'Bayar Praktis via QRIS'}</h2>
                <p class="payment-card-sub">${en ? 'Supports all mobile banking & digital wallet apps (GoPay, OVO, DANA, ShopeePay, etc.).' : 'Dukung semua aplikasi mobile banking &amp; dompet digital (GoPay, OVO, DANA, ShopeePay, dll.).'}</p>
              </div>
              ${
                qrisHref
                  ? `<div class="qris-frame">
                <img src="${escapeHtml(qrisHref)}" alt="${qrisLabel}" referrerpolicy="no-referrer" />
                <span class="qris-label">${qrisLabel}</span>
              </div>
              <div>
                <a href="${escapeHtml(qrisHref)}" download="qris-${slugifyFilename(site.businessName || 'toko')}.png" class="btn btn-secondary btn-sm">${en ? 'Save QRIS Image' : 'Simpan Gambar QRIS'}</a>
              </div>`
                  : `<div class="payment-note" style="margin-top:0">${en ? 'No QRIS image uploaded yet. Upload your QRIS image in tab <strong>04. Payment</strong> to display it here.' : 'Gambar QRIS belum diunggah. Unggah gambar QRIS pada tab <strong>04. Pembayaran</strong> untuk menampilkannya di sini.'}</div>`
              }
            </div>
            <div class="payment-card">
              <div>
                <h2 class="payment-card-title">${en ? 'Bank Transfer &amp; E-Wallet' : 'Transfer Bank &amp; E-Wallet'}</h2>
                <p class="payment-card-sub">${en ? 'Click the copy button to copy the destination account number accurately.' : 'Klik tombol salin untuk menyalin nomor rekening tujuan dengan akurat.'}</p>
              </div>
              ${
                validBankAccounts.length > 0
                  ? `<div class="bank-list">${bankItemsHtml}</div>`
                  : `<div class="payment-note" style="margin-top:0">${en ? 'No bank account or e-wallet added yet. Add accounts in tab <strong>04. Payment</strong>.' : 'Belum ada rekening bank atau e-wallet yang diisi. Tambahkan rekening pada tab <strong>04. Pembayaran</strong>.'}</div>`
              }
            </div>
          </div>
          ${paymentNote ? `<div class="payment-note">${paymentNote}</div>` : ''}
          <div class="page-footer-cta">
            ${showCart ? `<button type="button" class="btn btn-primary" data-open-cart>${en ? 'Open Order Cart' : 'Buka Keranjang Pesanan'}</button>` : ''}
            <button type="button" class="btn btn-wa" data-wa-general>${en ? 'Confirm Payment via WhatsApp' : 'Konfirmasi Pembayaran via WhatsApp'}</button>
          </div>
        </div>
      </section>`;

  const paymentOptionsHtml = (site.whatsapp.paymentMethods || [])
    .map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`)
    .join('');

  const stylesBlock = options.inlineCss
    ? `<style>\n${options.inlineCss}\n</style>`
    : `<link rel="stylesheet" href="styles.css" />`;
  const scriptBlock = options.inlineJs
    ? `<script>\n${options.inlineJs}\n</script>`
    : `<script src="script.js" defer></script>`;

  const year = new Date().getFullYear();

  return `<!doctype html>
<html lang="${en ? 'en' : 'id'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} — ${category}</title>
    <meta name="description" content="${shortDesc || tagline}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="${t.googleFontUrl}" rel="stylesheet" />
    ${stylesBlock}
  </head>
  <body class="${bodyClass}">
    <header class="site-header">
      <div class="container header-inner">
        <a href="#beranda" class="brand-mark" data-go-page="beranda">
          ${logoHref ? `<img src="${escapeHtml(logoHref)}" alt="Logo ${title}" class="brand-logo" referrerpolicy="no-referrer" />` : ''}
          <span>${title}</span>
        </a>
        <nav class="site-nav" aria-label="${en ? 'Main navigation' : 'Navigasi utama'}">
          <a href="#beranda" data-go-page="beranda" data-nav-page="beranda" class="active">${en ? 'Home' : 'Beranda'}</a>
          <a href="#katalog" data-go-page="katalog" data-nav-page="katalog">${en ? 'Catalog' : 'Katalog'}</a>
          <a href="#pembayaran" data-go-page="pembayaran" data-nav-page="pembayaran">${en ? 'Payment' : 'Pembayaran'}</a>
          <a href="#tentang" data-go-page="tentang" data-nav-page="tentang">${en ? 'About &amp; Contact' : 'Tentang &amp; Kontak'}</a>
        </nav>
        ${
          showCart
            ? `<button type="button" class="header-cta" data-open-cart><span>${en ? 'Cart' : 'Keranjang'}</span><span class="cart-count" data-cart-count>(0)</span></button>`
            : `<button type="button" class="header-cta" data-wa-general><span>${en ? 'Order WhatsApp' : 'Pesan WhatsApp'}</span></button>`
        }
      </div>
      <nav class="mobile-nav" aria-label="${en ? 'Page navigation' : 'Navigasi halaman'}">
        <div class="mobile-nav-inner">
          <a href="#beranda" data-go-page="beranda" data-nav-page="beranda" class="active">${en ? 'Home' : 'Beranda'}</a>
          <a href="#katalog" data-go-page="katalog" data-nav-page="katalog">${en ? 'Catalog' : 'Katalog'}</a>
          <a href="#pembayaran" data-go-page="pembayaran" data-nav-page="pembayaran">${en ? 'Payment' : 'Pembayaran'}</a>
          <a href="#tentang" data-go-page="tentang" data-nav-page="tentang">${en ? 'About &amp; Contact' : 'Tentang &amp; Kontak'}</a>
        </div>
      </nav>
    </header>

    <main>
      <!-- Halaman 1: Beranda -->
      <div class="page-view active" data-page="beranda">
        <section class="hero">
          <div class="container hero-grid${heroHref ? '' : ' hero-single'}">
            <div class="hero-copy">
              <p class="eyebrow">${category}</p>
              <h1 class="hero-title">${tagline}</h1>
              ${shortDesc ? `<p class="hero-desc">${shortDesc}</p>` : ''}
              <div class="hero-actions">
                <a href="#katalog" class="btn btn-primary" data-go-page="katalog">${en ? 'View Catalog' : 'Lihat Katalog'}</a>
                <a href="#pembayaran" class="btn btn-secondary" data-go-page="pembayaran">${en ? 'Payment Info' : 'Info Pembayaran'}</a>
              </div>
            </div>
            ${heroHref ? `<div class="hero-media"><img src="${escapeHtml(heroHref)}" alt="${title}" referrerpolicy="no-referrer" /></div>` : ''}
          </div>
        </section>

        ${
          highlightsHtml
            ? `<section class="band-section" aria-label="${en ? 'Our highlights' : 'Keunggulan kami'}">
          <div class="container three-col-grid">${highlightsHtml}</div>
        </section>`
            : ''
        }

        <section class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <p class="eyebrow">${en ? 'Featured Selection' : 'Produk Pilihan'}</p>
                <h2 class="section-title">${en ? 'Featured Menu &amp; Products' : 'Menu &amp; Produk Unggulan'}</h2>
              </div>
              <div class="slider-header-controls">
                <div class="slider-nav-btns" aria-label="${en ? 'Featured product slider navigation' : 'Navigasi slide produk pilihan'}">
                  <button type="button" id="featured-prev" class="slider-arrow-btn" aria-label="${en ? 'Previous product' : 'Produk sebelumnya'}">&larr;</button>
                  <button type="button" id="featured-next" class="slider-arrow-btn" aria-label="${en ? 'Next product' : 'Produk berikutnya'}">&rarr;</button>
                </div>
                <a href="#katalog" class="btn btn-secondary btn-sm" data-go-page="katalog">${en ? 'View Full Catalog &rarr;' : 'Lihat Semua Katalog &rarr;'}</a>
              </div>
            </div>
            <div class="featured-slider-wrap">
              <div id="featured-product-grid" class="featured-slider-track"></div>
            </div>
          </div>
        </section>
      </div>

      <!-- Halaman 2: Katalog -->
      <div class="page-view" data-page="katalog">
        <section id="katalog" class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <p class="eyebrow">${en ? 'Order Online' : 'Pesan Online'}</p>
                <h1 class="section-title">${en ? 'Product &amp; Service Catalog' : 'Katalog Produk &amp; Layanan'}</h1>
                <p class="section-subtitle">${en ? 'Select the products you need and send your order directly to our WhatsApp.' : 'Pilih produk yang Anda butuhkan dan kirim pesanan langsung ke WhatsApp kami.'}</p>
              </div>
            </div>
            <div class="catalog-toolbar">
              <div id="filter-tabs" class="filter-tabs" role="tablist" aria-label="${en ? 'Category filter' : 'Filter kategori'}"></div>
              <input id="catalog-search" type="search" class="search-input" placeholder="${en ? 'Search products or menu...' : 'Cari produk atau menu...'}" aria-label="${en ? 'Search products' : 'Cari produk'}" />
            </div>
            <div id="product-grid" class="card-grid-3"></div>
          </div>
        </section>
      </div>

      <!-- Halaman 3: Pembayaran -->
      <div class="page-view" data-page="pembayaran">
        ${paymentSectionHtml}
      </div>

      <!-- Halaman 4: Tentang & Kontak -->
      <div class="page-view" data-page="tentang">
        <section id="tentang" class="section">
          <div class="container split-grid">
            <div>
              <p class="eyebrow">${en ? 'About' : 'Tentang'} ${title}</p>
              <h1 class="section-title">${en ? 'Crafted with attention to quality' : 'Dibuat dengan perhatian pada kualitas'}</h1>
              <p class="prose-text">${story || shortDesc || (en ? 'We are committed to delivering the best products and friendly service for every customer.' : 'Kami berkomitmen memberikan produk terbaik dan pelayanan yang ramah untuk setiap pelanggan.')}</p>
              <div class="page-footer-cta">
                <button type="button" class="btn btn-wa" data-wa-general>${en ? 'Chat WhatsApp Now' : 'Chat WhatsApp Sekarang'}</button>
                <a href="#katalog" class="btn btn-secondary" data-go-page="katalog">${en ? 'View Catalog' : 'Lihat Katalog'}</a>
              </div>
            </div>
            <aside id="kontak" class="info-list" aria-label="${en ? 'Contact and location information' : 'Informasi kontak dan lokasi'}">
              ${
                address
                  ? `<div class="info-row">
                <span class="info-label">${en ? 'Address' : 'Alamat'}</span>
                <span class="info-value">${address}</span>
                ${mapsHref ? `<a href="${escapeHtml(mapsHref)}" target="_blank" rel="noopener noreferrer" class="info-link">${en ? 'Open in Google Maps' : 'Buka di Google Maps'}</a>` : ''}
              </div>`
                  : ''
              }
              ${hours ? `<div class="info-row"><span class="info-label">${en ? 'Operating Hours' : 'Jam Operasional'}</span><span class="info-value">${hours}</span></div>` : ''}
              <div class="info-row"><span class="info-label">${en ? 'Order WhatsApp' : 'WhatsApp Pemesanan'}</span><span class="info-value tabular">${waDisplay}</span></div>
              ${igClean ? `<div class="info-row"><span class="info-label">Instagram</span><a href="https://instagram.com/${escapeHtml(igClean)}" target="_blank" rel="noopener noreferrer" class="info-link">@${escapeHtml(igClean)}</a></div>` : ''}
            </aside>
          </div>
        </section>
      </div>
    </main>

    <footer class="site-footer">
      <div class="container footer-inner">
        <span class="footer-credit">Generate and Powered by <a href="https://rakitendw.web.id" target="_blank" rel="noopener noreferrer">RakitenDW.web.id</a> &copy; ${year} ${title}. ${en ? 'All rights reserved.' : 'Seluruh hak cipta dilindungi.'}</span>
      </div>
    </footer>

    <a href="#" class="wa-float" data-wa-general aria-label="Chat via WhatsApp"><span>${waFloatLabel}</span></a>

    ${
      showCart
        ? `<div id="drawer-backdrop" class="drawer-backdrop"></div>
    <aside id="cart-drawer" class="cart-drawer" aria-label="${en ? 'Shopping Cart' : 'Keranjang Belanja'}">
      <div class="drawer-header">
        <h2>${en ? 'Order Cart' : 'Keranjang Pesanan'} <span data-cart-count>(0)</span></h2>
        <button type="button" class="icon-btn" data-close-cart aria-label="${en ? 'Close cart' : 'Tutup keranjang'}">&times;</button>
      </div>
      <div class="drawer-content">
        <div id="cart-items"></div>
        <div class="checkout-fields">
          ${site.whatsapp.includeCustomerName ? `<div class="field-group"><label for="cust-name">${en ? 'Customer Name' : 'Nama Pemesan'}</label><input id="cust-name" type="text" placeholder="${en ? 'Example: Budi Santoso' : 'Contoh: Budi Santoso'}" /></div>` : ''}
          ${site.whatsapp.includeDeliveryAddress ? `<div class="field-group"><label for="cust-address">${en ? 'Delivery Address / Store Pickup' : 'Alamat Pengiriman / Ambil di Toko'}</label><textarea id="cust-address" rows="2" placeholder="${en ? 'Enter your full address or write Store Pickup' : 'Tuliskan alamat lengkap atau tulis Ambil di Toko'}"></textarea></div>` : ''}
          ${paymentOptionsHtml ? `<div class="field-group"><label for="cust-payment">${en ? 'Payment Option' : 'Pilihan Pembayaran'}</label><select id="cust-payment">${paymentOptionsHtml}</select></div><div id="drawer-payment-preview" class="drawer-payment-box" hidden></div>` : ''}
          ${site.whatsapp.includeNotes ? `<div class="field-group"><label for="cust-notes">${en ? 'Additional Notes (Optional)' : 'Catatan Tambahan (Opsional)'}</label><input id="cust-notes" type="text" placeholder="${en ? 'Example: No ice / deliver at 12 PM' : 'Contoh: Tanpa es / kirim jam 12 siang'}" /></div>` : ''}
        </div>
      </div>
      <div class="drawer-footer">
        <div class="subtotal-row"><span>${en ? 'Estimated Total' : 'Estimasi Total'}</span><strong id="cart-subtotal">Rp 0</strong></div>
        <button id="wa-checkout-btn" type="button" class="btn btn-wa">${en ? 'Send Order to WhatsApp' : 'Kirim Pesanan ke WhatsApp'}</button>
      </div>
    </aside>`
        : ''
    }

    <div id="site-toast" class="toast" role="status" aria-live="polite"></div>
    ${scriptBlock}
  </body>
</html>
`;
}

/* ==================== CORPORATE GENERATOR ==================== */
function generateCorporateScriptJs(site: CorporateSiteData, previewMode = false): string {
  const payload = {
    companyName: site.companyName || 'Perusahaan Kami',
    phone: normalizeWhatsAppNumber(site.whatsapp.phoneNumber),
    greetingMessage:
      site.whatsapp.greetingMessage ||
      'Halo Tim {nama_perusahaan}, kami ingin mendiskusikan kebutuhan proyek berikut:',
    previewMode,
  };

  return `/* RakitenDW Jalur Corporate — Formulir Penawaran & Konsultasi WhatsApp Bisnis */
(function () {
  const CORP = ${safeJsonForScript(payload)};
  const form = document.getElementById('corp-inquiry-form');
  const toastEl = document.getElementById('site-toast');

  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  function openWhatsApp(message) {
    if (!CORP.phone) {
      showToast('Nomor WhatsApp bisnis belum diatur.');
      return;
    }
    const url = 'https://wa.me/' + CORP.phone + '?text=' + encodeURIComponent(message);
    if (CORP.previewMode && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'rakitendw-wa-exec', phone: CORP.phone, message: message, url: url }, '*');
      showToast('Simulasi pesan WhatsApp ditampilkan di Contoh Hasil');
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Membuka WhatsApp Bisnis...');
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const pic = (document.getElementById('corp-pic')?.value || '').trim();
      const org = (document.getElementById('corp-org')?.value || '').trim();
      const topic = (document.getElementById('corp-topic')?.value || '').trim();
      const brief = (document.getElementById('corp-brief')?.value || '').trim();

      if (!pic) {
        showToast('Mohon isi nama PIC / penanggung jawab terlebih dahulu.');
        return;
      }

      const greeting = (CORP.greetingMessage || 'Halo Tim {nama_perusahaan},').replace(
        /\\{nama_perusahaan\\}|\\{nama_usaha\\}/gi,
        CORP.companyName
      );

      const lines = [greeting, '', 'Nama PIC: ' + pic];
      if (org) lines.push('Perusahaan / Instansi: ' + org);
      if (topic) lines.push('Topik Layanan: ' + topic);
      if (brief) lines.push('Ringkasan Kebutuhan: ' + brief);
      lines.push('', 'Terima kasih.');

      openWhatsApp(lines.join('\\n'));
    });
  }

  document.querySelectorAll('[data-wa-general]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openWhatsApp('Halo Tim ' + CORP.companyName + ', kami ingin menjadwalkan diskusi awal mengenai layanan Anda.');
    });
  });

  const pageViews = Array.from(document.querySelectorAll('[data-page]'));
  const validPages = pageViews.map((el) => el.getAttribute('data-page')).filter(Boolean);

  function setActivePage(pageId, options) {
    const opts = options || {};
    const targetPage = validPages.includes(pageId) ? pageId : (validPages[0] || 'beranda');
    pageViews.forEach((view) => {
      view.classList.toggle('active', view.getAttribute('data-page') === targetPage);
    });
    document.querySelectorAll('[data-nav-page]').forEach((link) => {
      link.classList.toggle('active', link.getAttribute('data-nav-page') === targetPage);
    });
    if (!opts.keepScroll) {
      window.scrollTo({ top: 0, behavior: opts.instant ? 'instant' : 'smooth' });
    }
    if (!CORP.previewMode && !opts.skipHash) {
      try {
        history.replaceState(null, '', '#' + targetPage);
      } catch (e) {}
    }
    if (CORP.previewMode && !opts.silent && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'rakitendw-page-changed', page: targetPage }, '*');
    }
  }

  document.querySelectorAll('[data-go-page]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const target = el.getAttribute('data-go-page');
      if (target) setActivePage(target);
    });
  });

  if (!CORP.previewMode) {
    window.addEventListener('hashchange', () => {
      const hashPage = (window.location.hash || '').replace(/^#/, '');
      if (hashPage && validPages.includes(hashPage)) {
        setActivePage(hashPage, { skipHash: true, instant: true });
      }
    });
  }

  if (CORP.previewMode && window.parent && window.parent !== window) {
    let scrollRaf = 0;
    window.addEventListener('scroll', () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        window.parent.postMessage({ type: 'rakitendw-scroll', y: window.scrollY }, '*');
      });
    }, { passive: true });

    window.addEventListener('message', (ev) => {
      const msg = ev.data || {};
      if (msg.type === 'rakitendw-scroll-to' && typeof msg.y === 'number') {
        window.scrollTo(0, msg.y);
      } else if (msg.type === 'rakitendw-focus-section' && typeof msg.sectionId === 'string') {
        const pageMap = {
          beranda: 'beranda',
          layanan: 'layanan',
          'studi-kasus': 'studi-kasus',
          tentang: 'penawaran',
          penawaran: 'penawaran',
        };
        const mapped = pageMap[msg.sectionId] || msg.sectionId;
        setActivePage(mapped, { instant: Boolean(msg.instant), keepScroll: Boolean(msg.keepScroll), silent: Boolean(msg.silent) });
      }
    });
  }

  const initialHash = !CORP.previewMode ? (window.location.hash || '').replace(/^#/, '') : '';
  setActivePage(validPages.includes(initialHash) ? initialHash : 'beranda', { instant: true, skipHash: true, silent: true });
})();
`;
}

function generateCorporateIndexHtml(
  site: CorporateSiteData,
  options: {
    inlineCss?: string;
    inlineJs?: string;
    heroImageHref?: string;
    logoImageHref?: string;
    servicesForHtml?: CorporateService[];
    lang?: 'id' | 'en';
  }
): string {
  const en = options.lang === 'en';
  const t = resolveEffectiveThemeTokens(site);
  const bodyClass = buildBodyClassAttr(site);
  const name = escapeHtml(site.companyName || (en ? 'Your Company' : 'Perusahaan Anda'));
  const industry = escapeHtml(site.industry || (en ? 'Corporate Services' : 'Layanan Korporasi'));
  const metaParts = [
    site.headquarters ? escapeHtml(site.headquarters) : '',
    site.foundedYear ? `${en ? 'Est.' : 'Berdiri'} ${escapeHtml(site.foundedYear)}` : '',
    site.credentials ? escapeHtml(site.credentials) : '',
  ]
    .filter(Boolean)
    .join(' &middot; ');

  const headline = escapeHtml(
    site.headline ||
      (en
        ? 'Professional and measurable solutions for your business growth'
        : 'Solusi profesional dan terukur untuk pertumbuhan bisnis Anda')
  );
  const subheadline = escapeHtml(site.subheadline || '');
  const about = escapeHtml(site.about || '');
  const ctaLabel = escapeHtml(site.ctaLabel || (en ? 'Schedule Consultation' : 'Jadwalkan Konsultasi'));
  const waDisplay = escapeHtml(formatWhatsAppDisplay(site.whatsapp.phoneNumber));
  const waFloatLabel = escapeHtml(
    site.whatsapp.floatingButtonText || (en ? 'Consult via WA' : 'Konsultasi via WA')
  );
  const heroHref = sanitizeUrl(options.heroImageHref ?? site.heroImage ?? '', true);
  const logoHref = sanitizeUrl(options.logoImageHref ?? site.logoImage ?? '', true);
  const linkedinHref = sanitizeUrl(site.linkedinUrl);

  const metricsHtml = (site.metrics || [])
    .filter((m) => m.value.trim() || m.label.trim())
    .slice(0, 3)
    .map(
      (m) => `
          <div>
            <div class="metric-value">${escapeHtml(m.value)}</div>
            <div class="metric-label">${escapeHtml(m.label)}</div>
            ${m.context ? `<div class="metric-context">${escapeHtml(m.context)}</div>` : ''}
          </div>`
    )
    .join('');

  const servicesSource = options.servicesForHtml ?? site.services ?? [];
  const servicesHtml = servicesSource
    .filter((s) => s.title.trim())
    .map((s, idx) => {
      const serviceImgHref = sanitizeUrl(s.image || '', true);
      return `
          <div class="numbered-row${serviceImgHref ? ' has-media' : ''}">
            <div class="row-index">${String(idx + 1).padStart(2, '0')}.</div>
            ${
              serviceImgHref
                ? `<div class="service-media"><img src="${escapeHtml(serviceImgHref)}" alt="${en ? 'Activity' : 'Kegiatan'} ${escapeHtml(s.title)}" loading="lazy" referrerpolicy="no-referrer" /></div>`
                : ''
            }
            <div>
              <h3 class="card-title">${escapeHtml(s.title)}</h3>
              <p class="card-desc" style="margin-bottom:0">${escapeHtml(s.scope)}</p>
            </div>
            <div>
              <span class="info-label">${en ? 'Key Deliverables' : 'Keluaran Utama'}</span>
              <p class="row-deliverable">${escapeHtml(s.deliverable || (en ? 'Structured reporting and advisory according to agreement.' : 'Laporan & pendampingan terstruktur sesuai kesepakatan.'))}</p>
            </div>
          </div>`;
    })
    .join('');

  const casesHtml = (site.caseStudies || [])
    .filter((c) => c.clientName.trim())
    .map(
      (c) => `
          <article class="case-card">
            <div class="meta-quiet">${escapeHtml(c.sector || (en ? 'Corporate Client' : 'Klien Korporasi'))}</div>
            <h3 class="card-title">${escapeHtml(c.clientName)}</h3>
            ${c.outcomeMetric ? `<div class="case-metric">${escapeHtml(c.outcomeMetric)}</div>` : ''}
            <p class="card-desc" style="margin-bottom:0">${escapeHtml(c.summary)}</p>
          </article>`
    )
    .join('');

  const topics =
    site.whatsapp.inquiryTopics.length > 0
      ? site.whatsapp.inquiryTopics
      : site.services.map((s) => s.title).filter(Boolean);
  const topicOptionsHtml = (topics.length > 0 ? topics : [en ? 'General Consultation' : 'Konsultasi Umum'])
    .map((topic) => `<option value="${escapeHtml(topic)}">${escapeHtml(topic)}</option>`)
    .join('');

  const stylesBlock = options.inlineCss
    ? `<style>\n${options.inlineCss}\n</style>`
    : `<link rel="stylesheet" href="styles.css" />`;
  const scriptBlock = options.inlineJs
    ? `<script>\n${options.inlineJs}\n</script>`
    : `<script src="script.js" defer></script>`;

  const year = new Date().getFullYear();

  return `<!doctype html>
<html lang="${en ? 'en' : 'id'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${name} — ${industry}</title>
    <meta name="description" content="${subheadline || headline}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="${t.googleFontUrl}" rel="stylesheet" />
    ${stylesBlock}
  </head>
  <body class="${bodyClass}">
    <header class="site-header">
      <div class="container header-inner">
        <a href="#beranda" class="brand-mark" data-go-page="beranda">
          ${logoHref ? `<img src="${escapeHtml(logoHref)}" alt="Logo ${name}" class="brand-logo" referrerpolicy="no-referrer" />` : ''}
          <span>${name}</span>
        </a>
        <nav class="site-nav" aria-label="${en ? 'Company navigation' : 'Navigasi perusahaan'}">
          <a href="#beranda" data-go-page="beranda" data-nav-page="beranda" class="active">${en ? 'Home' : 'Beranda'}</a>
          <a href="#layanan" data-go-page="layanan" data-nav-page="layanan">${en ? 'Services' : 'Layanan'}</a>
          <a href="#studi-kasus" data-go-page="studi-kasus" data-nav-page="studi-kasus">${en ? 'Case Studies' : 'Studi Kasus'}</a>
          <a href="#penawaran" data-go-page="penawaran" data-nav-page="penawaran">${en ? 'About &amp; Contact' : 'Tentang &amp; Kontak'}</a>
        </nav>
        <a href="#penawaran" class="header-cta" data-go-page="penawaran">${ctaLabel}</a>
      </div>
      <nav class="mobile-nav" aria-label="${en ? 'Page navigation' : 'Navigasi halaman'}">
        <div class="mobile-nav-inner">
          <a href="#beranda" data-go-page="beranda" data-nav-page="beranda" class="active">${en ? 'Home' : 'Beranda'}</a>
          <a href="#layanan" data-go-page="layanan" data-nav-page="layanan">${en ? 'Services' : 'Layanan'}</a>
          <a href="#studi-kasus" data-go-page="studi-kasus" data-nav-page="studi-kasus">${en ? 'Case Studies' : 'Studi Kasus'}</a>
          <a href="#penawaran" data-go-page="penawaran" data-nav-page="penawaran">${en ? 'About &amp; Contact' : 'Tentang &amp; Kontak'}</a>
        </div>
      </nav>
    </header>

    <main>
      <!-- Halaman 1: Beranda -->
      <div class="page-view active" data-page="beranda">
        <section class="hero">
          <div class="container hero-grid${heroHref ? '' : ' hero-single'}">
            <div class="hero-copy">
              <p class="eyebrow">${industry}</p>
              <h1 class="hero-title">${headline}</h1>
              ${subheadline ? `<p class="hero-desc">${subheadline}</p>` : ''}
              ${metaParts ? `<p class="meta-line">${metaParts}</p>` : ''}
              <div class="hero-actions">
                <a href="#penawaran" class="btn btn-primary" data-go-page="penawaran">${ctaLabel}</a>
                <a href="#layanan" class="btn btn-secondary" data-go-page="layanan">${en ? 'Explore Capabilities' : 'Lihat Kapabilitas'}</a>
              </div>
            </div>
            ${heroHref ? `<div class="hero-media"><img src="${escapeHtml(heroHref)}" alt="${name}" referrerpolicy="no-referrer" /></div>` : ''}
          </div>
        </section>

        ${
          metricsHtml
            ? `<section class="band-section" aria-label="${en ? 'Measurable track record' : 'Rekam jejak terukur'}">
          <div class="container three-col-grid">${metricsHtml}</div>
        </section>`
            : ''
        }

        <section class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <p class="eyebrow">${en ? 'Profile Overview' : 'Ringkasan Profil'}</p>
                <h2 class="section-title">${en ? 'About' : 'Tentang'} ${name}</h2>
              </div>
              <a href="#layanan" class="btn btn-secondary btn-sm" data-go-page="layanan">${en ? 'Explore Services &rarr;' : 'Jelajahi Layanan &rarr;'}</a>
            </div>
            <p class="prose-text">${about || subheadline}</p>
          </div>
        </section>
      </div>

      <!-- Halaman 2: Layanan -->
      <div class="page-view" data-page="layanan">
        <section id="layanan" class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <p class="eyebrow">${en ? 'Core Capabilities' : 'Kapabilitas Inti'}</p>
                <h1 class="section-title">${en ? 'Services &amp; Scope of Work' : 'Layanan &amp; Ruang Lingkup Kerja'}</h1>
                <p class="section-subtitle">${en ? 'Structured methodology with measurable deliverables at every stage of the project.' : 'Pendekatan terstruktur dengan keluaran terukur di setiap tahapan proyek.'}</p>
              </div>
            </div>
            <div class="numbered-list">${servicesHtml || `<p class="card-desc">${en ? 'Add your company services in the Corporate questionnaire.' : 'Tambahkan layanan perusahaan Anda pada kuesioner Corporate.'}</p>`}</div>
            <div class="page-footer-cta">
              <a href="#penawaran" class="btn btn-primary" data-go-page="penawaran">${ctaLabel}</a>
              <a href="#studi-kasus" class="btn btn-secondary" data-go-page="studi-kasus">${en ? 'View Case Studies' : 'Lihat Studi Kasus'}</a>
            </div>
          </div>
        </section>
      </div>

      <!-- Halaman 3: Studi Kasus -->
      <div class="page-view" data-page="studi-kasus">
        <section id="studi-kasus" class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <p class="eyebrow">${en ? 'Proven Impact' : 'Bukti Kinerja'}</p>
                <h1 class="section-title">${en ? 'Selected Case Studies &amp; Projects' : 'Studi Kasus &amp; Proyek Terpilih'}</h1>
                <p class="section-subtitle">${en ? 'Tangible impact and project achievements with our corporate clients.' : 'Dampak nyata dan pencapaian proyek bersama klien korporasi kami.'}</p>
              </div>
            </div>
            ${
              casesHtml
                ? `<div class="card-grid-3">${casesHtml}</div>`
                : `<p class="card-desc">${en ? 'Add project case studies in the Corporate Questionnaire to showcase them on this page.' : 'Tambahkan studi kasus proyek pada Kuesioner Corporate untuk menampilkannya di halaman ini.'}</p>`
            }
            <div class="page-footer-cta">
              <a href="#penawaran" class="btn btn-primary" data-go-page="penawaran">${en ? 'Discuss Your Project' : 'Diskusikan Proyek Anda'}</a>
            </div>
          </div>
        </section>
      </div>

      <!-- Halaman 4: Tentang & Kontak / Penawaran -->
      <div class="page-view" data-page="penawaran">
        <section id="tentang" class="section">
          <div class="container split-grid">
            <div>
              <p class="eyebrow">${en ? 'Company Profile' : 'Profil Perusahaan'}</p>
              <h1 class="section-title">${en ? 'About' : 'Tentang'} ${name}</h1>
              <p class="prose-text">${about || subheadline}</p>
              <div class="info-list" style="margin-top:1.75rem">
                ${site.address ? `<div class="info-row"><span class="info-label">${en ? 'Headquarters' : 'Kantor Pusat'}</span><span class="info-value">${escapeHtml(site.address)}</span></div>` : ''}
                ${site.operatingHours ? `<div class="info-row"><span class="info-label">${en ? 'Business Hours' : 'Jam Kerja'}</span><span class="info-value">${escapeHtml(site.operatingHours)}</span></div>` : ''}
                ${site.email ? `<div class="info-row"><span class="info-label">${en ? 'Official Email' : 'Email Resmi'}</span><a href="mailto:${escapeHtml(site.email)}" class="info-link">${escapeHtml(site.email)}</a></div>` : ''}
                <div class="info-row"><span class="info-label">${en ? 'Business WhatsApp' : 'WhatsApp Bisnis'}</span><span class="info-value tabular">${waDisplay}</span></div>
                ${linkedinHref ? `<div class="info-row"><span class="info-label">LinkedIn</span><a href="${escapeHtml(linkedinHref)}" target="_blank" rel="noopener noreferrer" class="info-link">${en ? 'View Company Profile' : 'Lihat Profil Perusahaan'}</a></div>` : ''}
              </div>
            </div>

            <div id="penawaran" class="inquiry-box">
              <div>
                <h2 class="card-title" style="font-size:1.2rem">${ctaLabel}</h2>
                <p class="meta-quiet" style="margin-bottom:0">${en ? 'Fill in the brief details below to connect directly with our team via Business WhatsApp.' : 'Isi detail singkat di bawah ini untuk langsung terhubung ke tim kami via WhatsApp Bisnis.'}</p>
              </div>
              <form id="corp-inquiry-form" style="display:grid;gap:0.9rem">
                <div class="field-group">
                  <label for="corp-pic">${en ? 'Full Name / PIC' : 'Nama Lengkap / PIC'}</label>
                  <input id="corp-pic" type="text" required placeholder="${en ? 'Example: Hendra Wijaya' : 'Contoh: Hendra Wijaya'}" />
                </div>
                <div class="field-group">
                  <label for="corp-org">${en ? 'Company / Organization Name' : 'Nama Perusahaan / Instansi'}</label>
                  <input id="corp-org" type="text" placeholder="${en ? 'Example: PT Maju Bersama' : 'Contoh: PT Maju Bersama'}" />
                </div>
                <div class="field-group">
                  <label for="corp-topic">${en ? 'Service Topic' : 'Topik Layanan'}</label>
                  <select id="corp-topic">${topicOptionsHtml}</select>
                </div>
                <div class="field-group">
                  <label for="corp-brief">${en ? 'Project Brief' : 'Ringkasan Kebutuhan Proyek'}</label>
                  <textarea id="corp-brief" rows="3" placeholder="${en ? 'Briefly describe your scope, location, or target timeline...' : 'Jelaskan singkat ruang lingkup, lokasi, atau target jadwal Anda...'}"></textarea>
                </div>
                <button type="submit" class="btn btn-wa">${en ? 'Send Inquiry via WhatsApp' : 'Kirim Permintaan via WhatsApp'}</button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>

    <footer class="site-footer">
      <div class="container footer-inner">
        <span class="footer-credit">Generate and Powered by <a href="https://rakitendw.web.id" target="_blank" rel="noopener noreferrer">RakitenDW.web.id</a> &copy; ${year} ${name}. ${en ? 'All rights reserved.' : 'Seluruh hak cipta dilindungi.'}</span>
      </div>
    </footer>

    <a href="#" class="wa-float" data-wa-general aria-label="${en ? 'WhatsApp Consultation' : 'Konsultasi WhatsApp'}"><span>${waFloatLabel}</span></a>
    <div id="site-toast" class="toast" role="status" aria-live="polite"></div>
    ${scriptBlock}
  </body>
</html>
`;
}

/* ==================== PERSONAL BRANDING GENERATOR ==================== */
function generatePersonalScriptJs(
  site: PersonalSiteData,
  worksForScript: PersonalSiteData['works'],
  previewMode = false
): string {
  const payload = {
    fullName: site.fullName || 'Profil Personal',
    phone: normalizeWhatsAppNumber(site.whatsapp.phoneNumber),
    greetingMessage:
      site.whatsapp.greetingMessage ||
      'Halo {nama_personal}, saya melihat website profil Anda dan ingin berdiskusi tentang:',
    previewMode,
    works: worksForScript.map((w) => ({
      id: w.id,
      title: w.title,
      category: w.category || 'Karya',
      year: w.year || '',
      role: w.role || '',
      summary: w.summary || '',
      outcome: w.outcome || '',
      image: w.image || '',
      linkUrl: sanitizeUrl(w.linkUrl || ''),
    })),
  };

  return `/* RakitenDW Jalur Personal Branding — Filter Karya & Kolaborasi WhatsApp */
(function () {
  const PROFILE = ${safeJsonForScript(payload)};
  let activeCategory = 'Semua';

  const worksGrid = document.getElementById('works-grid');
  const filterTabs = document.getElementById('works-filter-tabs');
  const form = document.getElementById('personal-collab-form');
  const toastEl = document.getElementById('site-toast');

  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  function openWhatsApp(message) {
    if (!PROFILE.phone) {
      showToast('Nomor WhatsApp belum diatur.');
      return;
    }
    const url = 'https://wa.me/' + PROFILE.phone + '?text=' + encodeURIComponent(message);
    if (PROFILE.previewMode && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'rakitendw-wa-exec', phone: PROFILE.phone, message: message, url: url }, '*');
      showToast('Simulasi pesan WhatsApp ditampilkan di Contoh Hasil');
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Membuka WhatsApp...');
  }

  function renderWorkFilters() {
    if (!filterTabs) return;
    const cats = ['Semua'];
    PROFILE.works.forEach((w) => {
      const c = w.category || 'Karya';
      if (!cats.includes(c)) cats.push(c);
    });
    filterTabs.textContent = '';
    if (cats.length <= 2) return;
    cats.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-btn' + (cat === activeCategory ? ' active' : '');
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        activeCategory = cat;
        renderWorkFilters();
        renderWorks();
      });
      filterTabs.appendChild(btn);
    });
  }

  function renderWorks() {
    if (!worksGrid) return;
    const list = PROFILE.works.filter(
      (w) => activeCategory === 'Semua' || (w.category || 'Karya') === activeCategory
    );
    worksGrid.textContent = '';

    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-catalog';
      empty.textContent = 'Belum ada karya pada kategori ini.';
      worksGrid.appendChild(empty);
      return;
    }

    list.forEach((w) => {
      const card = document.createElement('article');
      card.className = 'work-card';

      if (w.image) {
        const thumb = document.createElement('div');
        thumb.className = 'work-thumb';
        const img = document.createElement('img');
        img.src = w.image;
        img.alt = w.title;
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        thumb.appendChild(img);
        card.appendChild(thumb);
      }

      const body = document.createElement('div');
      body.className = 'work-body';

      const meta = document.createElement('div');
      meta.className = 'meta-quiet tabular';
      meta.textContent = [w.category, w.year, w.role].filter(Boolean).join(' · ');

      const title = document.createElement('h3');
      title.className = 'card-title';
      title.textContent = w.title;

      const summary = document.createElement('p');
      summary.className = 'card-desc';
      summary.textContent = w.summary;

      body.appendChild(meta);
      body.appendChild(title);
      body.appendChild(summary);

      if (w.outcome) {
        const out = document.createElement('div');
        out.className = 'case-metric';
        out.style.fontSize = '0.9rem';
        out.style.marginBottom = w.linkUrl ? '0.75rem' : '0';
        out.textContent = w.outcome;
        body.appendChild(out);
      }

      if (w.linkUrl) {
        const a = document.createElement('a');
        a.href = w.linkUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className = 'info-link';
        a.style.fontSize = '0.88rem';
        a.textContent = 'Lihat detail karya';
        body.appendChild(a);
      }

      card.appendChild(body);
      worksGrid.appendChild(card);
    });
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const sender = (document.getElementById('pers-name')?.value || '').trim();
      const type = (document.getElementById('pers-type')?.value || '').trim();
      const note = (document.getElementById('pers-note')?.value || '').trim();

      if (!sender) {
        showToast('Mohon tuliskan nama Anda terlebih dahulu.');
        return;
      }

      const greeting = (PROFILE.greetingMessage || 'Halo {nama_personal},').replace(
        /\\{nama_personal\\}|\\{nama_usaha\\}/gi,
        PROFILE.fullName
      );
      const lines = [greeting, '', 'Nama: ' + sender];
      if (type) lines.push('Bentuk Kerja Sama: ' + type);
      if (note) lines.push('Pesan Singkat: ' + note);
      lines.push('', 'Terima kasih.');

      openWhatsApp(lines.join('\\n'));
    });
  }

  document.querySelectorAll('[data-wa-general]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openWhatsApp('Halo ' + PROFILE.fullName + ', saya melihat website profil Anda dan ingin menyapa.');
    });
  });

  const pageViews = Array.from(document.querySelectorAll('[data-page]'));
  const validPages = pageViews.map((el) => el.getAttribute('data-page')).filter(Boolean);

  function setActivePage(pageId, options) {
    const opts = options || {};
    const targetPage = validPages.includes(pageId) ? pageId : (validPages[0] || 'beranda');
    pageViews.forEach((view) => {
      view.classList.toggle('active', view.getAttribute('data-page') === targetPage);
    });
    document.querySelectorAll('[data-nav-page]').forEach((link) => {
      link.classList.toggle('active', link.getAttribute('data-nav-page') === targetPage);
    });
    if (!opts.keepScroll) {
      window.scrollTo({ top: 0, behavior: opts.instant ? 'instant' : 'smooth' });
    }
    if (!PROFILE.previewMode && !opts.skipHash) {
      try {
        history.replaceState(null, '', '#' + targetPage);
      } catch (e) {}
    }
    if (PROFILE.previewMode && !opts.silent && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'rakitendw-page-changed', page: targetPage }, '*');
    }
  }

  document.querySelectorAll('[data-go-page]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const target = el.getAttribute('data-go-page');
      if (target) setActivePage(target);
    });
  });

  if (!PROFILE.previewMode) {
    window.addEventListener('hashchange', () => {
      const hashPage = (window.location.hash || '').replace(/^#/, '');
      if (hashPage && validPages.includes(hashPage)) {
        setActivePage(hashPage, { skipHash: true, instant: true });
      }
    });
  }

  if (PROFILE.previewMode && window.parent && window.parent !== window) {
    let scrollRaf = 0;
    window.addEventListener('scroll', () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        window.parent.postMessage({ type: 'rakitendw-scroll', y: window.scrollY }, '*');
      });
    }, { passive: true });

    window.addEventListener('message', (ev) => {
      const msg = ev.data || {};
      if (msg.type === 'rakitendw-scroll-to' && typeof msg.y === 'number') {
        window.scrollTo(0, msg.y);
      } else if (msg.type === 'rakitendw-focus-section' && typeof msg.sectionId === 'string') {
        const pageMap = {
          beranda: 'beranda',
          keahlian: 'beranda',
          karya: 'karya',
          pengalaman: 'pengalaman',
          kolaborasi: 'kolaborasi',
        };
        const mapped = pageMap[msg.sectionId] || msg.sectionId;
        setActivePage(mapped, { instant: Boolean(msg.instant), keepScroll: Boolean(msg.keepScroll), silent: Boolean(msg.silent) });
      }
    });
  }

  const initialHash = !PROFILE.previewMode ? (window.location.hash || '').replace(/^#/, '') : '';
  renderWorkFilters();
  renderWorks();
  setActivePage(validPages.includes(initialHash) ? initialHash : 'beranda', { instant: true, skipHash: true, silent: true });
})();
`;
}

function generatePersonalIndexHtml(
  site: PersonalSiteData,
  options: {
    inlineCss?: string;
    inlineJs?: string;
    portraitHref?: string;
    logoImageHref?: string;
    lang?: 'id' | 'en';
  }
): string {
  const en = options.lang === 'en';
  const t = resolveEffectiveThemeTokens(site);
  const bodyClass = buildBodyClassAttr(site);
  const fullName = escapeHtml(site.fullName || (en ? 'Your Name' : 'Nama Anda'));
  const roleTitle = escapeHtml(site.roleTitle || (en ? 'Professional & Creator' : 'Profesional & Kreator'));
  const metaLine = [site.location, site.availability]
    .filter((v) => v && v.trim())
    .map((v) => escapeHtml(v))
    .join(' &middot; ');
  const headline = escapeHtml(
    site.headline ||
      (en
        ? 'Building meaningful work with a structured approach'
        : 'Membangun karya bermakna dengan pendekatan terukur')
  );
  const bio = escapeHtml(site.bio || '');
  const ctaLabel = escapeHtml(site.ctaLabel || (en ? "Let's Collaborate" : 'Ajak Berkolaborasi'));
  const waDisplay = escapeHtml(formatWhatsAppDisplay(site.whatsapp.phoneNumber));
  const waFloatLabel = escapeHtml(
    site.whatsapp.floatingButtonText || (en ? 'Contact via WA' : 'Hubungi via WA')
  );
  const portraitHref = sanitizeUrl(options.portraitHref ?? site.portraitImage ?? '', true);
  const logoHref = sanitizeUrl(options.logoImageHref ?? site.logoImage ?? '', true);
  const linkedinHref = sanitizeUrl(site.linkedinUrl);
  const portfolioHref = sanitizeUrl(site.portfolioUrl);
  const igClean = (site.instagramHandle || '').replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');

  const focusHtml = (site.focusAreas || [])
    .filter((f) => f.title.trim() || f.description.trim())
    .slice(0, 3)
    .map(
      (f) => `
          <div class="highlight-item">
            <h3>${escapeHtml(f.title)}</h3>
            <p>${escapeHtml(f.description)}</p>
          </div>`
    )
    .join('');

  const skillsLine = (site.skills || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => escapeHtml(s))
    .join(' &middot; ');

  const experienceHtml = (site.experiences || [])
    .filter((ex) => ex.role.trim() || ex.organization.trim())
    .map(
      (ex) => `
          <div class="timeline-row">
            <div class="timeline-period">${escapeHtml(ex.period)}</div>
            <div>
              <h3 class="card-title" style="margin-bottom:0.2rem">${escapeHtml(ex.role)} — ${escapeHtml(ex.organization)}</h3>
              <p class="card-desc" style="margin-bottom:0">${escapeHtml(ex.highlight)}</p>
            </div>
          </div>`
    )
    .join('');

  const collabOptions = (
    site.whatsapp.collaborationTypes.length > 0
      ? site.whatsapp.collaborationTypes
      : en
        ? ['Project Collaboration', 'Consultation', 'Speaking Invitation']
        : ['Kolaborasi Proyek', 'Konsultasi', 'Undangan Pembicara']
  )
    .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
    .join('');

  const stylesBlock = options.inlineCss
    ? `<style>\n${options.inlineCss}\n</style>`
    : `<link rel="stylesheet" href="styles.css" />`;
  const scriptBlock = options.inlineJs
    ? `<script>\n${options.inlineJs}\n</script>`
    : `<script src="script.js" defer></script>`;

  const year = new Date().getFullYear();

  return `<!doctype html>
<html lang="${en ? 'en' : 'id'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${fullName} — ${roleTitle}</title>
    <meta name="description" content="${bio || headline}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="${t.googleFontUrl}" rel="stylesheet" />
    ${stylesBlock}
  </head>
  <body class="${bodyClass}">
    <header class="site-header">
      <div class="container header-inner">
        <a href="#beranda" class="brand-mark" data-go-page="beranda">
          ${logoHref ? `<img src="${escapeHtml(logoHref)}" alt="${fullName}" class="brand-logo" referrerpolicy="no-referrer" />` : ''}
          <span>${fullName}</span>
        </a>
        <nav class="site-nav" aria-label="${en ? 'Profile navigation' : 'Navigasi profil'}">
          <a href="#beranda" data-go-page="beranda" data-nav-page="beranda" class="active">${en ? 'Home' : 'Beranda'}</a>
          <a href="#karya" data-go-page="karya" data-nav-page="karya">${en ? 'Works' : 'Karya'}</a>
          <a href="#pengalaman" data-go-page="pengalaman" data-nav-page="pengalaman">${en ? 'Experience' : 'Pengalaman'}</a>
          <a href="#kolaborasi" data-go-page="kolaborasi" data-nav-page="kolaborasi">${en ? 'Contact' : 'Kontak'}</a>
        </nav>
        <a href="#kolaborasi" class="header-cta" data-go-page="kolaborasi">${ctaLabel}</a>
      </div>
      <nav class="mobile-nav" aria-label="${en ? 'Page navigation' : 'Navigasi halaman'}">
        <div class="mobile-nav-inner">
          <a href="#beranda" data-go-page="beranda" data-nav-page="beranda" class="active">${en ? 'Home' : 'Beranda'}</a>
          <a href="#karya" data-go-page="karya" data-nav-page="karya">${en ? 'Works' : 'Karya'}</a>
          <a href="#pengalaman" data-go-page="pengalaman" data-nav-page="pengalaman">${en ? 'Experience' : 'Pengalaman'}</a>
          <a href="#kolaborasi" data-go-page="kolaborasi" data-nav-page="kolaborasi">${en ? 'Contact' : 'Kontak'}</a>
        </div>
      </nav>
    </header>

    <main>
      <!-- Halaman 1: Beranda -->
      <div class="page-view active" data-page="beranda">
        <section class="hero">
          <div class="container hero-grid${portraitHref ? '' : ' hero-single'}">
            <div class="hero-copy">
              <p class="eyebrow">${roleTitle}</p>
              <h1 class="hero-title">${headline}</h1>
              ${bio ? `<p class="hero-desc">${bio}</p>` : ''}
              ${metaLine ? `<p class="meta-line">${metaLine}</p>` : ''}
              <div class="hero-actions">
                <a href="#kolaborasi" class="btn btn-primary" data-go-page="kolaborasi">${ctaLabel}</a>
                <a href="#karya" class="btn btn-secondary" data-go-page="karya">${en ? 'View Selected Works' : 'Lihat Karya Terpilih'}</a>
              </div>
            </div>
            ${portraitHref ? `<div class="hero-media"><img src="${escapeHtml(portraitHref)}" alt="${en ? 'Portrait of' : 'Potret'} ${fullName}" referrerpolicy="no-referrer" /></div>` : ''}
          </div>
        </section>

        ${
          focusHtml || skillsLine
            ? `<section id="keahlian" class="band-section" aria-label="${en ? 'Focus and skills' : 'Fokus dan keahlian'}">
          <div class="container">
            ${focusHtml ? `<div class="three-col-grid">${focusHtml}</div>` : ''}
            ${skillsLine ? `<div class="skills-inline"><strong>${en ? 'Core Skills:' : 'Keahlian Inti:'}</strong> ${skillsLine}</div>` : ''}
          </div>
        </section>`
            : ''
        }
      </div>

      <!-- Halaman 2: Karya -->
      <div class="page-view" data-page="karya">
        <section id="karya" class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <p class="eyebrow">${en ? 'Portfolio' : 'Portofolio'}</p>
                <h1 class="section-title">${en ? 'Selected Works &amp; Projects' : 'Karya &amp; Proyek Terpilih'}</h1>
              </div>
              <div id="works-filter-tabs" class="filter-tabs" role="tablist" aria-label="${en ? 'Work category filter' : 'Filter kategori karya'}"></div>
            </div>
            <div id="works-grid" class="card-grid-3"></div>
            <div class="page-footer-cta">
              <a href="#kolaborasi" class="btn btn-primary" data-go-page="kolaborasi">${en ? 'Discuss Collaboration' : 'Diskusikan Kolaborasi'}</a>
              <a href="#pengalaman" class="btn btn-secondary" data-go-page="pengalaman">${en ? 'View Experience' : 'Lihat Pengalaman'}</a>
            </div>
          </div>
        </section>
      </div>

      <!-- Halaman 3: Pengalaman -->
      <div class="page-view" data-page="pengalaman">
        <section id="pengalaman" class="section">
          <div class="container">
            <div class="section-header">
              <div>
                <p class="eyebrow">${en ? 'Track Record' : 'Rekam Jejak'}</p>
                <h1 class="section-title">${en ? 'Career Journey' : 'Perjalanan Karier'}</h1>
              </div>
            </div>
            ${
              experienceHtml
                ? `<div class="numbered-list">${experienceHtml}</div>`
                : `<p class="card-desc">${en ? 'Add your career history in the Personal Branding Questionnaire to showcase it on this page.' : 'Tambahkan riwayat karier pada Kuesioner Personal Branding untuk menampilkannya di halaman ini.'}</p>`
            }
            ${skillsLine ? `<div class="skills-inline" style="margin-top:2rem"><strong>${en ? 'Core Skills:' : 'Keahlian Inti:'}</strong> ${skillsLine}</div>` : ''}
            <div class="page-footer-cta">
              <a href="#kolaborasi" class="btn btn-primary" data-go-page="kolaborasi">${ctaLabel}</a>
            </div>
          </div>
        </section>
      </div>

      <!-- Halaman 4: Kontak & Kolaborasi -->
      <div class="page-view" data-page="kolaborasi">
        <section id="kolaborasi" class="section">
          <div class="container split-grid">
            <div>
              <p class="eyebrow">${en ? "Let's Connect" : 'Mari Terhubung'}</p>
              <h1 class="section-title">${ctaLabel}</h1>
              <p class="prose-text">${en ? 'Open for project discussions, consultation sessions, or speaking invitations. Reach out directly via WhatsApp or the network links below.' : 'Terbuka untuk diskusi proyek, sesi konsultasi, maupun undangan berbagi pengalaman. Anda dapat menghubungi langsung melalui WhatsApp atau tautan jejaring berikut.'}</p>
              <div class="info-list" style="margin-top:1.75rem">
                <div class="info-row"><span class="info-label">${en ? 'Direct WhatsApp' : 'WhatsApp Langsung'}</span><span class="info-value tabular">${waDisplay}</span></div>
                ${site.email ? `<div class="info-row"><span class="info-label">Email</span><a href="mailto:${escapeHtml(site.email)}" class="info-link">${escapeHtml(site.email)}</a></div>` : ''}
                ${linkedinHref ? `<div class="info-row"><span class="info-label">LinkedIn</span><a href="${escapeHtml(linkedinHref)}" target="_blank" rel="noopener noreferrer" class="info-link">${en ? 'Open LinkedIn Profile' : 'Buka Profil LinkedIn'}</a></div>` : ''}
                ${igClean ? `<div class="info-row"><span class="info-label">Instagram</span><a href="https://instagram.com/${escapeHtml(igClean)}" target="_blank" rel="noopener noreferrer" class="info-link">@${escapeHtml(igClean)}</a></div>` : ''}
                ${portfolioHref ? `<div class="info-row"><span class="info-label">${en ? 'Other Portfolio' : 'Portofolio Lainnya'}</span><a href="${escapeHtml(portfolioHref)}" target="_blank" rel="noopener noreferrer" class="info-link">${en ? 'Visit Link' : 'Kunjungi Tautan'}</a></div>` : ''}
              </div>
            </div>

            <div class="inquiry-box">
              <div>
                <h2 class="card-title" style="font-size:1.15rem">${en ? 'Send a Quick Message' : 'Kirim Pesan Singkat'}</h2>
                <p class="meta-quiet" style="margin-bottom:0">${en ? `Your message will be sent neatly directly to ${fullName}'s WhatsApp.` : `Pesan akan diteruskan rapi langsung ke WhatsApp ${fullName}.`}</p>
              </div>
              <form id="personal-collab-form" style="display:grid;gap:0.9rem">
                <div class="field-group">
                  <label for="pers-name">${en ? 'Your Name' : 'Nama Anda'}</label>
                  <input id="pers-name" type="text" required placeholder="${en ? 'Example: Dinda Larasati' : 'Contoh: Dinda Larasati'}" />
                </div>
                <div class="field-group">
                  <label for="pers-type">${en ? 'Collaboration Type' : 'Bentuk Kerja Sama'}</label>
                  <select id="pers-type">${collabOptions}</select>
                </div>
                <div class="field-group">
                  <label for="pers-note">${en ? 'Message / Discussion Topic' : 'Pesan / Topik Diskusi'}</label>
                  <textarea id="pers-note" rows="3" placeholder="${en ? 'Briefly describe the project or topic you would like to discuss...' : 'Ceritakan singkat proyek atau topik yang ingin dibahas...'}"></textarea>
                </div>
                <button type="submit" class="btn btn-wa">${en ? 'Continue to WhatsApp' : 'Lanjutkan ke WhatsApp'}</button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>

    <footer class="site-footer">
      <div class="container footer-inner">
        <span class="footer-credit">Generate and Powered by <a href="https://rakitendw.web.id" target="_blank" rel="noopener noreferrer">RakitenDW.web.id</a> &copy; ${year} ${fullName}. ${en ? 'All rights reserved.' : 'Seluruh hak cipta dilindungi.'}</span>
      </div>
    </footer>

    <a href="#" class="wa-float" data-wa-general aria-label="Chat via WhatsApp"><span>${waFloatLabel}</span></a>
    <div id="site-toast" class="toast" role="status" aria-live="polite"></div>
    ${scriptBlock}
  </body>
</html>
`;
}

/* ==================== UNIFIED BUNDLE & ZIP PACKAGING ==================== */

function generateReadmeTxt(site: AnySiteData, assetNames: string[]): string {
  const brand = getSiteTitle(site);
  const trackLabel =
    site.track === 'corporate'
      ? 'Corporate / Profil Perusahaan'
      : site.track === 'personal'
        ? 'Personal Branding & Portofolio'
        : 'UMKM & Katalog Order WhatsApp';
  const wa = formatWhatsAppDisplay(site.whatsapp.phoneNumber);
  const assetsSection =
    assetNames.length > 0
      ? assetNames.map((n) => `  - ${n}`).join('\n')
      : '  (Tidak ada berkas gambar terpisah)';

  return `============================================================
PANDUAN WEBSITE RAKITENDW — ${brand.toUpperCase()}
Jalur: ${trackLabel}
============================================================

Website statis ini siap langsung dibuka di browser maupun diunggah
ke layanan hosting gratis/berbayar dan sudah terkoneksi ke WhatsApp (${wa}).

ISI PAKET ZIP:
  - index.html         (Halaman utama website)
  - styles.css         (Tampilan, tipografi, dan tata letak responsif)
  - script.js          (Interaktivitas halaman & tautan otomatis WhatsApp)
  - PANDUAN-UPLOAD.txt (File panduan ini)
${assetsSection}

CARA MEMBUKA DI KOMPUTER:
  1. Ekstrak (Unzip) seluruh isi paket ini ke satu folder.
  2. Klik dua kali file "index.html" untuk membukanya langsung di browser.

CARA MENGONLINEKAN GRATIS (~1 MENIT):
  Opsi 1 — Netlify Drop:
  1. Buka https://app.netlify.com/drop
  2. Tarik (drag & drop) folder hasil ekstrak ke kotak unggahan.
  3. Tautan website langsung aktif dan siap dibagikan!

  Opsi 2 — Hosting / cPanel:
  1. Masuk ke File Manager > folder public_html.
  2. Unggah seluruh berkas (index.html, styles.css, script.js, dan folder assets).
`;
}

interface ImageAssetPlan {
  source: string;
  zipPath: string;
}

interface PlannedExportBundle {
  html: string;
  css: string;
  js: string;
  readme: string;
  assets: ImageAssetPlan[];
}

interface BundleOptions {
  previewMode: boolean;
  inlineAll: boolean;
  resolvedImageMap?: Map<string, string>;
  lang?: 'id' | 'en';
}

function buildPlannedBundle(site: AnySiteData, options: BundleOptions): PlannedExportBundle {
  const { previewMode, inlineAll, resolvedImageMap, lang = 'id' } = options;
  const sourceToZip = new Map<string, string>();
  const assets: ImageAssetPlan[] = [];

  const registerAsset = (source: string | undefined, baseName: string): string | undefined => {
    const clean = sanitizeUrl(source || '', true);
    if (!clean) return undefined;
    if (inlineAll) {
      const resolved = resolvedImageMap?.get(clean) ?? clean;
      return resolvePreviewAssetUrl(resolved, previewMode);
    }
    if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;

    const existing = sourceToZip.get(clean);
    if (existing) return existing;

    let ext = 'jpg';
    if (clean.startsWith('data:image/png')) ext = 'png';
    else if (clean.startsWith('data:image/webp')) ext = 'webp';
    else if (clean.startsWith('data:image/gif')) ext = 'gif';
    else if (clean.startsWith('data:image/svg+xml')) ext = 'svg';
    else if (clean.startsWith('data:image/avif')) ext = 'avif';
    else if (clean.toLowerCase().endsWith('.png')) ext = 'png';
    else if (clean.toLowerCase().endsWith('.webp')) ext = 'webp';
    else if (clean.toLowerCase().endsWith('.gif')) ext = 'gif';
    else if (clean.toLowerCase().endsWith('.svg')) ext = 'svg';
    else if (clean.toLowerCase().endsWith('.avif')) ext = 'avif';

    const zipPath = `assets/${baseName}.${ext}`;
    sourceToZip.set(clean, zipPath);
    assets.push({ source: clean, zipPath });
    return zipPath;
  };

  const backgroundPath = registerAsset(site.backgroundImage, 'background');
  const css = generateSharedStylesCss(site, backgroundPath);

  if (site.track === 'corporate') {
    const logoPath = registerAsset(site.logoImage, 'logo');
    const heroPath = registerAsset(site.heroImage, 'hero');
    const mappedServices = (site.services || []).map((s, idx) => ({
      ...s,
      image: registerAsset(s.image, `layanan-${idx + 1}`),
    }));
    (site.caseStudies || []).forEach((c, idx) => {
      if (c.image) registerAsset(c.image, `kasus-${idx + 1}`);
    });
    const js = generateCorporateScriptJs(site, previewMode);
    const html = generateCorporateIndexHtml(site, {
      inlineCss: inlineAll ? css : undefined,
      inlineJs: inlineAll ? js : undefined,
      heroImageHref: heroPath,
      logoImageHref: logoPath,
      servicesForHtml: mappedServices,
      lang,
    });
    const readme = generateReadmeTxt(site, assets.map((a) => a.zipPath));
    return { html, css, js, readme, assets };
  }

  if (site.track === 'personal') {
    const logoPath = registerAsset(site.logoImage, 'logo');
    const portraitPath = registerAsset(site.portraitImage, 'portrait');
    const mappedWorks = site.works.map((w, idx) => ({
      ...w,
      image: registerAsset(w.image, `karya-${idx + 1}`),
    }));
    const js = generatePersonalScriptJs(site, mappedWorks, previewMode);
    const html = generatePersonalIndexHtml(site, {
      inlineCss: inlineAll ? css : undefined,
      inlineJs: inlineAll ? js : undefined,
      portraitHref: portraitPath,
      logoImageHref: logoPath,
      lang,
    });
    const readme = generateReadmeTxt(site, assets.map((a) => a.zipPath));
    return { html, css, js, readme, assets };
  }

  // UMKM track
  const logoPath = registerAsset(site.logoImage, 'logo');
  const heroPath = registerAsset(site.heroImage, 'hero');
  const qrisPath = registerAsset(site.paymentInfo?.qrisImage, 'qris');
  const mappedProducts = site.products.map((p, idx) => ({
    ...p,
    image: registerAsset(p.image, `produk-${idx + 1}`),
  }));
  const js = generateUmkmScriptJs(site, mappedProducts, qrisPath, previewMode);
  const html = generateUmkmIndexHtml(site, {
    inlineCss: inlineAll ? css : undefined,
    inlineJs: inlineAll ? js : undefined,
    heroImageHref: heroPath,
    logoImageHref: logoPath,
    qrisImageHref: qrisPath,
    lang,
  });
  const readme = generateReadmeTxt(site, assets.map((a) => a.zipPath));
  return { html, css, js, readme, assets };
}

export function buildPreviewSrcDoc(site: AnySiteData, lang: 'id' | 'en' = 'id'): string {
  return buildPlannedBundle(site, { previewMode: true, inlineAll: true, lang }).html;
}

export function buildLandingOnlyPreviewSrcDoc(site: AnySiteData, lang: 'id' | 'en' = 'id'): string {
  const en = lang === 'en';
  const t = resolveEffectiveThemeTokens(site);
  const isCorporate = site.track === 'corporate';
  const landingCustomBgUrl = site.backgroundImage
    ? sanitizeCssUrlValue(resolvePreviewAssetUrl(sanitizeUrl(site.backgroundImage, true), true))
    : '';

  let brandName = '';
  let navItems: string[] = [];
  let headerCta = '';
  let eyebrow = '';
  let headline = '';
  let description = '';
  let primaryCta = '';
  let secondaryCta = '';
  let heroImage = '';
  let heroObjectPosition = 'center';
  let bottomItems: Array<{ label: string; value: string }> = [];

  if (site.track === 'corporate') {
    brandName = site.companyName || (en ? 'Your Company' : 'Perusahaan Anda');
    navItems = en ? ['Services', 'Case Studies', 'Contact'] : ['Layanan', 'Studi Kasus', 'Kontak'];
    headerCta = en ? 'Consult' : 'Konsultasi';
    eyebrow = [site.industry, site.foundedYear ? `${en ? 'Since' : 'Sejak'} ${site.foundedYear}` : '']
      .filter(Boolean)
      .join(' · ');
    headline =
      site.headline ||
      (en ? 'Strategic Partner for Your Business Transformation' : 'Mitra Strategis Transformasi Bisnis Anda');
    description = site.subheadline || site.about || '';
    primaryCta =
      site.ctaLabel ||
      site.whatsapp.floatingButtonText ||
      (en ? 'Discuss via WhatsApp' : 'Diskusi via WhatsApp');
    secondaryCta = en ? 'View Services' : 'Lihat Layanan';
    heroImage = resolvePreviewAssetUrl(sanitizeUrl(site.heroImage || '', true), true);
    bottomItems = site.metrics.slice(0, 3).map((m) => ({
      value: m.value,
      label: m.label,
    }));
  } else if (site.track === 'personal') {
    brandName = site.fullName || (en ? 'Your Name' : 'Nama Anda');
    navItems = en ? ['Works', 'Experience', 'Contact'] : ['Karya', 'Pengalaman', 'Kontak'];
    headerCta = en ? 'Collaborate' : 'Kolaborasi';
    eyebrow = [site.roleTitle, site.location].filter(Boolean).join(' · ');
    headline =
      site.headline ||
      (en
        ? 'Helping Organizations Build Impactful Digital Products'
        : 'Membantu Organisasi Membangun Produk Digital Berdampak');
    description = site.bio || '';
    primaryCta =
      site.ctaLabel ||
      site.whatsapp.floatingButtonText ||
      (en ? 'Contact via WhatsApp' : 'Hubungi via WhatsApp');
    secondaryCta = en ? 'View Portfolio' : 'Lihat Portofolio';
    heroImage = resolvePreviewAssetUrl(sanitizeUrl(site.portraitImage || '', true), true);
    heroObjectPosition = 'center top';
    bottomItems = site.focusAreas.slice(0, 3).map((item) => ({
      value: item.title,
      label: item.description,
    }));
  } else {
    brandName = site.businessName || (en ? 'Your Business' : 'Usaha Anda');
    navItems = en ? ['Catalog', 'About', 'Contact'] : ['Katalog', 'Tentang', 'Kontak'];
    headerCta = en ? 'Order WA' : 'Pesan WA';
    eyebrow = [site.businessCategory, site.operatingHours].filter(Boolean).join(' · ');
    headline =
      site.tagline ||
      (en ? 'Curated Quality Products, Ready to Order Today' : 'Produk Pilihan Berkualitas, Siap Dipesan Hari Ini');
    description = site.shortDescription || site.story || '';
    primaryCta =
      site.whatsapp.floatingButtonText || (en ? 'Order via WhatsApp' : 'Pesan via WhatsApp');
    secondaryCta = en ? 'View Catalog' : 'Lihat Katalog';
    heroImage = resolvePreviewAssetUrl(sanitizeUrl(site.heroImage || '', true), true);
    bottomItems = site.highlights.slice(0, 3).map((item) => ({
      value: item.title,
      label: item.description,
    }));
  }

  const navHtml = navItems.map((item) => `<span class="lp-nav-item">${escapeHtml(item)}</span>`).join('');
  const bottomHtml = bottomItems
    .map(
      (item) => `
      <div class="lp-stat">
        <div class="lp-stat-val">${escapeHtml(item.value)}</div>
        <div class="lp-stat-lbl">${escapeHtml(item.label)}</div>
      </div>`
    )
    .join('');

  return `<!doctype html>
<html lang="${en ? 'en' : 'id'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(brandName)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="${t.googleFontUrl}" rel="stylesheet" />
  <style>
    :root {
      --bg: ${t.bg};
      --surface: ${t.surface};
      --surface-muted: ${t.surfaceMuted};
      --ink: ${t.ink};
      --ink-muted: ${t.inkMuted};
      --border: ${t.border};
      --accent: ${t.accent};
      --accent-contrast: ${t.accentContrast};
      --header-bg: ${t.headerBg};
      --header-ink: ${t.headerInk};
      --header-ink-muted: ${t.headerInkMuted};
      --header-cta-bg: ${t.headerCtaBg};
      --header-cta-ink: ${t.headerCtaInk};
      --wa-bg: ${t.waBg};
      --radius: ${t.radius};
      --radius-lg: ${t.radiusLg};
      --font-display: ${t.fontDisplay};
      --font-body: ${t.fontBody};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      height: 100%;
      width: 100%;
      overflow: hidden;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--font-body);
      -webkit-font-smoothing: antialiased;
      user-select: none;
      pointer-events: none;
    }
    .lp-shell {
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      ${
        landingCustomBgUrl
          ? `background-image: linear-gradient(${hexToRgba(t.bg, t.isDark ? 0.68 : 0.66)}, ${hexToRgba(t.bg, t.isDark ? 0.78 : 0.76)}), url("${landingCustomBgUrl}"); background-size: cover; background-position: center;`
          : ''
      }
    }
    .lp-header {
      height: 56px;
      padding: 0 28px;
      background: var(--header-bg);
      color: var(--header-ink);
      border-bottom: 2px solid var(--accent);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-shrink: 0;
    }
    .lp-brand {
      font-family: var(--font-display);
      font-size: 16px;
      font-weight: 600;
      color: var(--header-ink);
      letter-spacing: -0.02em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 45%;
    }
    .lp-nav {
      display: flex;
      align-items: center;
      gap: 20px;
    }
    .lp-nav-item {
      font-size: 12px;
      font-weight: 500;
      color: var(--header-ink-muted);
      white-space: nowrap;
    }
    .lp-header-cta {
      padding: 7px 14px;
      border-radius: var(--radius);
      background: var(--header-cta-bg);
      color: var(--header-cta-ink);
      font-size: 11.5px;
      font-weight: 600;
      white-space: nowrap;
    }
    .lp-hero {
      flex: 1;
      min-height: 0;
      padding: 24px 28px;
      display: grid;
      grid-template-columns: 1.08fr 0.92fr;
      align-items: center;
      gap: 28px;
    }
    .lp-copy {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
    }
    .lp-eyebrow {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--accent);
      letter-spacing: 0.01em;
    }
    .lp-headline {
      font-family: var(--font-display);
      font-size: clamp(1.45rem, 2.8vw, 2.25rem);
      font-weight: 600;
      line-height: 1.12;
      letter-spacing: -0.025em;
      color: var(--ink);
    }
    .lp-desc {
      font-size: 13px;
      line-height: 1.55;
      color: var(--ink-muted);
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .lp-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-top: 6px;
    }
    .lp-btn-primary {
      display: inline-flex;
      align-items: center;
      padding: 10px 16px;
      border-radius: var(--radius);
      background: var(--wa-bg);
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
    }
    .lp-btn-secondary {
      display: inline-flex;
      align-items: center;
      padding: 10px 15px;
      border-radius: var(--radius);
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--ink);
      font-size: 12px;
      font-weight: 600;
    }
    .lp-media {
      height: 100%;
      max-height: 360px;
      width: 100%;
      border-radius: var(--radius-lg);
      overflow: hidden;
      background: var(--surface-muted);
      border: 1px solid var(--border);
    }
    .lp-media img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: ${heroObjectPosition};
      display: block;
    }
    .lp-strip {
      padding: 16px 28px;
      background: ${isCorporate ? 'var(--header-bg)' : 'var(--surface)'};
      border-top: 1px solid ${isCorporate ? 'var(--accent)' : 'var(--border)'};
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 18px;
      flex-shrink: 0;
    }
    .lp-stat {
      min-width: 0;
      ${isCorporate ? 'border-left: 1px solid rgba(255,255,255,0.14); padding-left: 14px;' : ''}
    }
    ${isCorporate ? '.lp-stat:first-child { border-left: none; padding-left: 0; }' : ''}
    .lp-stat-val {
      font-family: var(--font-display);
      font-size: ${isCorporate ? '17px' : '15px'};
      font-weight: 600;
      color: ${isCorporate ? t.headerAccent : 'var(--accent)'};
      line-height: 1.2;
    }
    .lp-stat-lbl {
      margin-top: 3px;
      font-size: 11.5px;
      line-height: 1.35;
      color: ${isCorporate ? 'var(--header-ink-muted)' : 'var(--ink-muted)'};
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .lp-footer {
      padding: 8px 28px;
      background: var(--bg);
      border-top: 1px solid var(--border);
      text-align: center;
      font-size: 11px;
      color: var(--ink-muted);
      flex-shrink: 0;
    }
    .lp-footer a {
      color: var(--accent);
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    @media (max-width: 600px) {
      .lp-header { padding: 0 16px; }
      .lp-nav { display: none; }
      .lp-hero {
        grid-template-columns: 1fr;
        padding: 18px 16px;
        gap: 16px;
      }
      .lp-media { max-height: 190px; }
      .lp-strip { padding: 12px 16px; gap: 10px; }
      .lp-footer { padding: 8px 16px; }
    }
  </style>
</head>
<body>
  <div class="lp-shell">
    <header class="lp-header">
      <div class="lp-brand">${escapeHtml(brandName)}</div>
      <div class="lp-nav">${navHtml}</div>
      <div class="lp-header-cta">${escapeHtml(headerCta)}</div>
    </header>
    <main class="lp-hero">
      <div class="lp-copy">
        ${eyebrow ? `<div class="lp-eyebrow">${escapeHtml(eyebrow)}</div>` : ''}
        <h1 class="lp-headline">${escapeHtml(headline)}</h1>
        ${description ? `<p class="lp-desc">${escapeHtml(description)}</p>` : ''}
        <div class="lp-actions">
          <span class="lp-btn-primary">${escapeHtml(primaryCta)}</span>
          <span class="lp-btn-secondary">${escapeHtml(secondaryCta)}</span>
        </div>
      </div>
      <div class="lp-media">
        ${heroImage ? `<img src="${escapeHtml(heroImage)}" alt="${escapeHtml(brandName)}" />` : ''}
      </div>
    </main>
    ${bottomHtml ? `<section class="lp-strip">${bottomHtml}</section>` : ''}
    <footer class="lp-footer">
      Generate and Powered by <a href="https://rakitendw.web.id" target="_blank" rel="noopener noreferrer">RakitenDW.web.id</a> &copy; ${new Date().getFullYear()} ${escapeHtml(brandName)}. ${en ? 'All rights reserved.' : 'Seluruh hak cipta dilindungi.'}
    </footer>
  </div>
</body>
</html>`;
}

export function getZipTextFiles(site: AnySiteData): {
  textFiles: GeneratedTextFile[];
  assetPaths: string[];
} {
  const bundle = buildPlannedBundle(site, { previewMode: false, inlineAll: false });
  const encoder = new TextEncoder();
  const textFiles: GeneratedTextFile[] = [
    { path: 'index.html', content: bundle.html, language: 'html', bytes: encoder.encode(bundle.html).length },
    { path: 'styles.css', content: bundle.css, language: 'css', bytes: encoder.encode(bundle.css).length },
    { path: 'script.js', content: bundle.js, language: 'javascript', bytes: encoder.encode(bundle.js).length },
    { path: 'PANDUAN-UPLOAD.txt', content: bundle.readme, language: 'text', bytes: encoder.encode(bundle.readme).length },
  ];

  return {
    textFiles,
    assetPaths: bundle.assets.map((a) => a.zipPath),
  };
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  const match = /^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const binary = atob(match[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function arrayBufferToDataUrl(buf: ArrayBuffer, mimeType: string): string {
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x2000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const safeMime = mimeType && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';
  return `data:${safeMime};base64,${btoa(binary)}`;
}

function sanitizeReadableZipSegment(input: string, fallback: string): string {
  const cleaned = (input || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function buildUserZipFilename(
  websiteName: string,
  packageTypeLabel: string
): string {
  const sitePart = sanitizeReadableZipSegment(websiteName, 'Website');
  const packagePart = sanitizeReadableZipSegment(packageTypeLabel, 'Paket');
  return `${sitePart}-${packagePart}.zip`;
}

function buildPortableSiteForJson(
  site: AnySiteData,
  sourceToZipPath: Map<string, string>
): AnySiteData {
  const mapAsset = (src?: string): string | undefined => {
    if (!src) return src;
    const clean = sanitizeUrl(src, true);
    return sourceToZipPath.get(clean) ?? sourceToZipPath.get(src) ?? src;
  };

  if (site.track === 'corporate') {
    return {
      ...site,
      heroImage: mapAsset(site.heroImage),
      logoImage: mapAsset(site.logoImage),
      backgroundImage: mapAsset(site.backgroundImage),
      services: site.services.map((s) => ({ ...s, image: mapAsset(s.image) })),
      caseStudies: site.caseStudies.map((c) => ({ ...c, image: mapAsset(c.image) })),
    };
  }

  if (site.track === 'personal') {
    return {
      ...site,
      portraitImage: mapAsset(site.portraitImage),
      logoImage: mapAsset(site.logoImage),
      backgroundImage: mapAsset(site.backgroundImage),
      works: site.works.map((w) => ({ ...w, image: mapAsset(w.image) })),
    };
  }

  return {
    ...site,
    heroImage: mapAsset(site.heroImage),
    logoImage: mapAsset(site.logoImage),
    backgroundImage: mapAsset(site.backgroundImage),
    products: site.products.map((p) => ({ ...p, image: mapAsset(p.image) })),
    paymentInfo: site.paymentInfo
      ? {
          ...site.paymentInfo,
          qrisImage: mapAsset(site.paymentInfo.qrisImage),
        }
      : undefined,
  };
}

const TARGET_MAX_ZIP_BYTES = Math.floor(3.6 * 1024 * 1024);

async function compactDataUrlForZip(
  dataUrl: string,
  maxWidth: number,
  quality: number
): Promise<string> {
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    !dataUrl.startsWith('data:image/') ||
    dataUrl.startsWith('data:image/svg+xml') ||
    dataUrl.startsWith('data:image/gif')
  ) {
    return dataUrl;
  }

  // Skip already-compact images (~160 KB raw) unless aggressive pass requested
  const approxBytes = Math.floor((dataUrl.length * 3) / 4);
  if (approxBytes <= 160 * 1024 && maxWidth >= 1200) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, maxWidth / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function exportSiteToZip(
  site: AnySiteData,
  customWaNumber?: string,
  customCompanyName?: string,
  paymentProofJpg?: Blob,
  invoicePdf?: { blob: Blob; filename: string },
  options?: {
    overrideFilename?: string;
    extraTextFiles?: Array<{ name: string; content: string }>;
    professionalRevision?: ProfessionalRevisionZipMeta;
    lang?: 'id' | 'en';
  }
): Promise<{
  blob: Blob;
  filename: string;
  proofFilename?: string;
  invoiceFilename?: string;
  fileCount: number;
  totalBytes: number;
}> {
  const { default: JSZip } = await import('jszip');
  const exportLang = options?.lang ?? 'id';
  const separateBundle = buildPlannedBundle(site, {
    previewMode: false,
    inlineAll: false,
    lang: exportLang,
  });
  const resolvedImageMap = new Map<string, string>();
  const sourceToZipPath = new Map<string, string>();
  const assetBytesMap = new Map<string, Uint8Array>();

  for (const asset of separateBundle.assets) {
    sourceToZipPath.set(asset.source, asset.zipPath);
    try {
      if (asset.source.startsWith('data:image/')) {
        const compacted = await compactDataUrlForZip(asset.source, 1280, 0.78);
        resolvedImageMap.set(asset.source, compacted);
        const bytes = dataUrlToUint8Array(compacted) || dataUrlToUint8Array(asset.source);
        if (bytes) {
          assetBytesMap.set(asset.zipPath, bytes);
        }
      } else if (asset.source.startsWith('/')) {
        const resp = await fetch(asset.source);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          const mime = resp.headers.get('content-type')?.split(';')[0] || 'image/jpeg';
          const rawDataUrl = arrayBufferToDataUrl(buf, mime);
          const compacted = await compactDataUrlForZip(rawDataUrl, 1280, 0.78);
          resolvedImageMap.set(asset.source, compacted);
          const bytes = dataUrlToUint8Array(compacted) || new Uint8Array(buf);
          assetBytesMap.set(asset.zipPath, bytes);
        }
      }
    } catch {
      // Gracefully skip unreadable asset
    }
  }

  // Generate 100% self-contained index.html (inline CSS, JS, and embedded images)
  // so opening index.html directly via Android Files (content://), iOS, or file:// works identically to web hosting
  const standaloneBundle = buildPlannedBundle(site, {
    previewMode: false,
    inlineAll: true,
    resolvedImageMap,
    lang: exportLang,
  });

  const nameSource = (customCompanyName ?? getSiteTitle(site)).trim() || getSiteTitle(site);
  const defaultPackageLabel =
    site.track === 'corporate' ? 'Paket-Professional' : 'Paket-Website';
  const filename =
    options?.overrideFilename?.trim() || buildUserZipFilename(nameSource, defaultPackageLabel);
  const proofFilename = filename.replace(/\.zip$/i, '.jpg');

  const portableSite = buildPortableSiteForJson(site, sourceToZipPath);
  const portableJsonText = JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      site: portableSite,
      ...(options?.professionalRevision
        ? { professionalRevision: options.professionalRevision }
        : {}),
    },
    null,
    2
  );
  const proofBytes = paymentProofJpg ? await paymentProofJpg.arrayBuffer() : null;
  const invoiceBytes = invoicePdf ? await invoicePdf.blob.arrayBuffer() : null;

  const buildArchiveBlob = async (
    htmlContent: string,
    assetsToWrite: Map<string, Uint8Array>
  ): Promise<{ blob: Blob; fileCount: number }> => {
    const zip = new JSZip();
    for (const [zipPath, bytes] of assetsToWrite.entries()) {
      zip.file(zipPath, bytes);
    }
    zip.file('index.html', htmlContent);
    zip.file('styles.css', separateBundle.css);
    zip.file('script.js', separateBundle.js);
    zip.file('PANDUAN-UPLOAD.txt', separateBundle.readme);
    zip.file('rakitendw-data.json', portableJsonText);

    let extraFiles = 1;
    if (proofBytes) {
      zip.file(proofFilename, proofBytes);
      extraFiles += 1;
    }
    if (invoicePdf && invoiceBytes) {
      zip.file(invoicePdf.filename, invoiceBytes);
      extraFiles += 1;
    }
    if (options?.extraTextFiles) {
      for (const extra of options.extraTextFiles) {
        if (extra.name.trim()) {
          zip.file(extra.name.trim(), extra.content);
          extraFiles += 1;
        }
      }
    }

    const blob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
    });
    return { blob, fileCount: 4 + assetsToWrite.size + extraFiles };
  };

  let built = await buildArchiveBlob(standaloneBundle.html, assetBytesMap);

  // If duplicating images inside standalone index.html pushes ZIP above serverless upload ceiling,
  // switch index.html to separateBundle.html (referencing styles.css, script.js, and assets/*)
  if (built.blob.size > TARGET_MAX_ZIP_BYTES) {
    built = await buildArchiveBlob(separateBundle.html, assetBytesMap);
  }

  // If still above ceiling (e.g. many large photos), apply a tighter visual compression pass to assets/*
  if (built.blob.size > TARGET_MAX_ZIP_BYTES && typeof document !== 'undefined') {
    const tighterMap = new Map<string, Uint8Array>();
    for (const asset of separateBundle.assets) {
      const currentDataUrl = resolvedImageMap.get(asset.source);
      if (currentDataUrl) {
        const tighterUrl = await compactDataUrlForZip(currentDataUrl, 960, 0.68);
        const bytes = dataUrlToUint8Array(tighterUrl) || assetBytesMap.get(asset.zipPath);
        if (bytes) tighterMap.set(asset.zipPath, bytes);
      } else {
        const existing = assetBytesMap.get(asset.zipPath);
        if (existing) tighterMap.set(asset.zipPath, existing);
      }
    }
    built = await buildArchiveBlob(separateBundle.html, tighterMap);
  }

  return {
    blob: built.blob,
    filename,
    proofFilename: paymentProofJpg ? proofFilename : undefined,
    invoiceFilename: invoicePdf?.filename,
    fileCount: built.fileCount,
    totalBytes: built.blob.size,
  };
}
