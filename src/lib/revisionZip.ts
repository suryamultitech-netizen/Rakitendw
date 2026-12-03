import type JSZip from 'jszip';
import type {
  AnySiteData,
  BankAccountItem,
  CorporateCaseStudy,
  CorporateMetric,
  CorporateSiteData,
  CorporateService,
  HighlightItem,
  OrderMode,
  PaymentMethod,
  PersonalExperienceItem,
  PersonalSiteData,
  PersonalWorkItem,
  ProductItem,
  ThemeId,
  UmkmSiteData,
  WebsiteTrack,
} from '../types/site';
import { exportSiteToZip, getSiteItemSummary, normalizeWhatsAppNumber } from './siteGenerator';
import {
  extractValidProfessionalCodeFromText,
  parseAndVerifyProfessionalCode,
  type ProfessionalRevisionCodeInfo,
  type ProfessionalRevisionZipMeta,
} from './professionalRevisionCode';

export const MAX_REVISION_ZIP_BYTES = 25 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 400;

export interface InspectedRevisionZip {
  file: File;
  originalFilename: string;
  sizeBytes: number;
  fileCount: number;
  hasIndexHtml: boolean;
  detectedWebsiteName: string;
  detectedTrack: WebsiteTrack;
  detectedWaDigits: string;
  extractedSite: AnySiteData;
  extractionSource: 'json' | 'html-js';
  extractedSummary: string;
  detectedProfessionalRevision?: ProfessionalRevisionCodeInfo;
}

const VALID_THEME_IDS: ReadonlySet<ThemeId> = new Set<ThemeId>([
  'stone-atelier',
  'botanical-craft',
  'espresso-warm',
  'midnight-boutique',
  'ocean-corporate',
  'terracotta-studio',
  'royal-navy-gold',
  'nordic-slate',
  'rose-editorial',
  'forest-obsidian',
]);

const THEME_COLOR_SIGNATURES: Array<{ id: ThemeId; bg: string; accent: string }> = [
  { id: 'stone-atelier', bg: '#fafaf9', accent: '#0f766e' },
  { id: 'botanical-craft', bg: '#f6f7f4', accent: '#2f6f4e' },
  { id: 'espresso-warm', bg: '#f8f5f1', accent: '#8c4a27' },
  { id: 'midnight-boutique', bg: '#111317', accent: '#c89b54' },
  { id: 'ocean-corporate', bg: '#f5f8fc', accent: '#1d4ed8' },
  { id: 'terracotta-studio', bg: '#faf5f0', accent: '#b44b2a' },
  { id: 'royal-navy-gold', bg: '#0b1526', accent: '#d4a853' },
  { id: 'nordic-slate', bg: '#f3f6f8', accent: '#0369a1' },
  { id: 'rose-editorial', bg: '#fbf7f8', accent: '#9d174d' },
  { id: 'forest-obsidian', bg: '#0d1714', accent: '#22a06b' },
];

const VALID_PAYMENT_METHODS: ReadonlySet<PaymentMethod> = new Set<PaymentMethod>([
  'Transfer Bank',
  'QRIS',
  'COD (Bayar di Tempat)',
  'E-Wallet',
]);

function createEmptyUmkmSite(): UmkmSiteData {
  return {
    track: 'umkm',
    businessName: '',
    businessCategory: '',
    tagline: '',
    shortDescription: '',
    story: '',
    heroImage: undefined,
    logoImage: undefined,
    backgroundImage: undefined,
    highlights: [],
    products: [],
    address: '',
    operatingHours: '',
    instagramHandle: '',
    mapsUrl: '',
    theme: 'stone-atelier',
    whatsapp: {
      phoneNumber: '',
      orderMode: 'cart-and-quick',
      greetingMessage: '',
      includeCustomerName: true,
      includeDeliveryAddress: true,
      includeNotes: true,
      paymentMethods: ['Transfer Bank', 'QRIS'],
      floatingButtonText: 'Chat WhatsApp',
    },
    paymentInfo: {
      qrisImage: undefined,
      qrisLabel: '',
      bankAccounts: [],
      paymentNote: '',
    },
  };
}

function createEmptyCorporateSite(): CorporateSiteData {
  return {
    track: 'corporate',
    companyName: '',
    industry: '',
    foundedYear: '',
    headquarters: '',
    credentials: '',
    headline: '',
    subheadline: '',
    about: '',
    heroImage: undefined,
    logoImage: undefined,
    backgroundImage: undefined,
    metrics: [],
    services: [],
    caseStudies: [],
    address: '',
    operatingHours: '',
    email: '',
    linkedinUrl: '',
    ctaLabel: 'Ajukan Penawaran',
    theme: 'ocean-corporate',
    whatsapp: {
      phoneNumber: '',
      greetingMessage: '',
      floatingButtonText: 'Konsultasi',
      inquiryTopics: [],
    },
  };
}

function createEmptyPersonalSite(): PersonalSiteData {
  return {
    track: 'personal',
    fullName: '',
    roleTitle: '',
    location: '',
    availability: '',
    headline: '',
    bio: '',
    portraitImage: undefined,
    logoImage: undefined,
    backgroundImage: undefined,
    focusAreas: [],
    skills: [],
    works: [],
    experiences: [],
    email: '',
    linkedinUrl: '',
    instagramHandle: '',
    portfolioUrl: '',
    ctaLabel: 'Ajak Berkolaborasi',
    theme: 'stone-atelier',
    whatsapp: {
      phoneNumber: '',
      greetingMessage: '',
      floatingButtonText: 'Hubungi Saya',
      collaborationTypes: [],
    },
  };
}

function isJunkZipEntry(entryName: string): boolean {
  const normalized = entryName.replace(/\\/g, '/');
  const lower = normalized.toLowerCase();
  if (lower.startsWith('__macosx/') || lower.includes('/__macosx/')) return true;
  const base = lower.split('/').pop() || '';
  if (base === '.ds_store' || base === 'thumbs.db' || base === 'desktop.ini' || base.startsWith('._')) {
    return true;
  }
  return false;
}

function isSafeRelativeZipPath(entryName: string): boolean {
  if (!entryName || entryName.startsWith('/') || entryName.startsWith('\\')) return false;
  if (entryName.includes('\0')) return false;
  const normalized = entryName.replace(/\\/g, '/');
  const segments = normalized.split('/');
  return !segments.some((seg) => seg === '..');
}

function guessSiteNameFromZipFilename(filename: string): string {
  const stem = filename.replace(/\.zip$/i, '').trim();
  if (!stem) return '';
  const cleaned = stem
    .replace(/^(?:62|0)\d{8,14}[-_]+/, '')
    .replace(/(?:[-_]+revisi)+$/i, '')
    .replace(/[-_]+(?:umkm|corporate|personal)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ')
    .slice(0, 90);
}

function extractTitleFromHtml(html: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!match) return '';
  const raw = match[1]
    .replace(/\s+/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
  if (!raw) return '';
  const primarySegment = raw.split(/\s+[—–|·]\s+/)[0]?.trim() || raw;
  return primarySegment.slice(0, 90);
}

function detectTrackFromZip(
  filename: string,
  htmlText?: string,
  scriptText?: string
): WebsiteTrack {
  const combined = `${scriptText || ''}\n${htmlText || ''}`;
  if (/\b(?:const|let|var)\s+CORP\s*=\s*\{/.test(combined)) return 'corporate';
  if (/\b(?:const|let|var)\s+PROFILE\s*=\s*\{/.test(combined)) return 'personal';
  if (/\b(?:const|let|var)\s+SITE\s*=\s*\{/.test(combined)) return 'umkm';

  if (htmlText) {
    const lowerHtml = htmlText.toLowerCase();
    if (
      lowerHtml.includes('id="corp-inquiry-form"') ||
      lowerHtml.includes('id="penawaran"') ||
      lowerHtml.includes('id="studi-kasus"') ||
      lowerHtml.includes('profil perusahaan')
    ) {
      return 'corporate';
    }
    if (
      lowerHtml.includes('id="personal-collab-form"') ||
      lowerHtml.includes('id="kolaborasi"') ||
      lowerHtml.includes('id="pengalaman"') ||
      lowerHtml.includes('rekam jejak')
    ) {
      return 'personal';
    }
    if (
      lowerHtml.includes('id="cart-drawer"') ||
      lowerHtml.includes('id="catalog-grid"') ||
      lowerHtml.includes('id="pembayaran"')
    ) {
      return 'umkm';
    }
  }

  const stem = (filename || '')
    .trim()
    .replace(/\.zip$/i, '')
    .replace(/(?:[-_\s]+revisi)+$/i, '')
    .toLowerCase();

  if (/(?:^|[-_\s.])corporate(?:$|[-_\s.])/.test(stem) || stem.endsWith('corporate')) {
    return 'corporate';
  }
  if (
    /(?:^|[-_\s.])personal(?:[-_\s.]?branding)?(?:$|[-_\s.])/.test(stem) ||
    stem.endsWith('personal')
  ) {
    return 'personal';
  }
  if (/(?:^|[-_\s.])umkm(?:$|[-_\s.])/.test(stem) || stem.endsWith('umkm')) {
    return 'umkm';
  }

  return 'umkm';
}

function detectWaFromZip(filename: string, htmlText?: string, scriptText?: string): string {
  const combinedScript = `${scriptText || ''}\n${htmlText || ''}`;
  const phoneJsonMatch = /"phone(?:Number)?"\s*:\s*"((?:62|0)?\d{8,15})"/i.exec(combinedScript);
  if (phoneJsonMatch?.[1]) {
    return normalizeWhatsAppNumber(phoneJsonMatch[1]);
  }

  const cleanName = (filename || '').trim().replace(/^.*[\\/]/, '');
  const prefixMatch = /^((?:62|0)\d{8,14})(?:[-_\s.]|$)/.exec(cleanName);
  if (prefixMatch?.[1]) {
    return normalizeWhatsAppNumber(prefixMatch[1]);
  }

  if (htmlText) {
    const waMatch = /wa\.me\/(62\d{8,14})/i.exec(htmlText);
    if (waMatch?.[1]) {
      return waMatch[1];
    }
  }

  return '';
}

function uint8ToDataUrl(bytes: Uint8Array, mimeType: string): string {
  const chunks: string[] = [];
  const chunkSize = 0x2000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return `data:${mimeType};base64,${btoa(chunks.join(''))}`;
}

function guessImageMime(path: string): string | null {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.ico')) return 'image/x-icon';
  return null;
}

function cleanRefPath(rawPath: string): string {
  let cleaned = (rawPath || '').trim().replace(/\\/g, '/');
  cleaned = cleaned.split('#')[0]?.split('?')[0] || '';
  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    // Keep original if malformed percent-encoding
  }
  return cleaned.replace(/^\.\//, '').replace(/^\/+/, '');
}

function normalizeAssetKey(rawPath: string): string {
  const cleaned = cleanRefPath(rawPath);
  const assetsIdx = cleaned.toLowerCase().indexOf('assets/');
  return assetsIdx >= 0 ? cleaned.slice(assetsIdx).toLowerCase() : cleaned.toLowerCase();
}

function fileBasename(path: string): string {
  const cleaned = cleanRefPath(path).toLowerCase();
  const parts = cleaned.split('/');
  return parts[parts.length - 1] || '';
}

function fileStem(path: string): string {
  const base = fileBasename(path);
  return base.replace(/\.[^.]+$/, '');
}

function isLikelyPaymentProofImage(normalizedPath: string, zipStemLower: string): boolean {
  const lower = normalizedPath.toLowerCase();
  const inMediaFolder = /(?:^|\/)(?:assets|images|img|foto|media|uploads)\//.test(lower);
  if (inMediaFolder) return false;
  const stem = fileStem(lower);
  if (!stem) return false;
  if (zipStemLower && (stem === zipStemLower || stem === `${zipStemLower}-revisi`)) {
    return true;
  }
  if (/^(?:62|0)\d{8,14}[-_]/.test(stem)) return true;
  if (/(?:bukti|resi|payment[-_]?proof|qris[-_]?rakiten|invoice)/i.test(stem)) return true;
  return false;
}

async function buildZipImageAssetMap(
  entries: JSZip.JSZipObject[],
  zipFilename: string
): Promise<{ assetMap: Map<string, string>; uniqueImageCount: number }> {
  const assetMap = new Map<string, string>();
  const zipStemLower = (zipFilename || '')
    .trim()
    .replace(/^.*[\\/]/, '')
    .replace(/\.zip$/i, '')
    .toLowerCase();
  let uniqueImageCount = 0;

  for (const entry of entries) {
    if (isJunkZipEntry(entry.name)) continue;
    const normalized = entry.name.replace(/\\/g, '/');
    const lower = normalized.toLowerCase();
    const mime = guessImageMime(lower);
    if (!mime) continue;
    if (isLikelyPaymentProofImage(normalized, zipStemLower)) continue;

    try {
      const bytes = await entry.async('uint8array');
      if (bytes.length > 0 && bytes.length <= 10 * 1024 * 1024) {
        const dataUrl = uint8ToDataUrl(bytes, mime);
        uniqueImageCount += 1;

        const fullKey = cleanRefPath(normalized).toLowerCase();
        const assetsKey = normalizeAssetKey(normalized);
        const baseKey = fileBasename(normalized);
        const stemKey = fileStem(normalized);

        if (fullKey) assetMap.set(fullKey, dataUrl);
        if (assetsKey) assetMap.set(assetsKey, dataUrl);
        if (baseKey && !assetMap.has(baseKey)) assetMap.set(baseKey, dataUrl);
        if (stemKey && !assetMap.has(`stem:${stemKey}`)) {
          assetMap.set(`stem:${stemKey}`, dataUrl);
        }
      }
    } catch {
      // Skip unreadable image asset
    }
  }

  return { assetMap, uniqueImageCount };
}

function resolveImageFromMap(
  rawRef: string | undefined,
  assetMap: Map<string, string>,
  fallbackStems?: string[]
): string | undefined {
  const trimmed = (rawRef || '').trim();
  if (trimmed) {
    if (trimmed.startsWith('data:image/')) return trimmed;

    const fullKey = cleanRefPath(trimmed).toLowerCase();
    const assetsKey = normalizeAssetKey(trimmed);
    const baseKey = fileBasename(trimmed);
    const stemKey = fileStem(trimmed);

    const directHit =
      assetMap.get(fullKey) ||
      assetMap.get(assetsKey) ||
      assetMap.get(baseKey) ||
      (stemKey ? assetMap.get(`stem:${stemKey}`) : undefined);
    if (directHit) return directHit;

    if (
      /^https?:\/\//i.test(trimmed) ||
      trimmed.startsWith('/images/') ||
      trimmed.startsWith('/assets/')
    ) {
      return trimmed;
    }
  }

  if (fallbackStems && fallbackStems.length > 0) {
    for (const prefix of fallbackStems) {
      const lowerPrefix = prefix.toLowerCase();
      const byStem = assetMap.get(`stem:${lowerPrefix}`);
      if (byStem) return byStem;
      const targetPrefix = `assets/${lowerPrefix}.`;
      for (const [k, v] of assetMap.entries()) {
        if (k.startsWith(targetPrefix)) return v;
      }
    }
  }

  return undefined;
}

function extractBalancedJsonObject(
  source: string,
  constName: 'SITE' | 'CORP' | 'PROFILE'
): Record<string, unknown> | null {
  if (!source) return null;
  const regex = new RegExp(`(?:\\b(?:const|let|var)\\s+|\\bwindow\\.)${constName}\\s*=\\s*\\{`);
  const match = regex.exec(source);
  if (!match) return null;

  const startIdx = match.index + match[0].length - 1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIdx; i < source.length; i += 1) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        const jsonSlice = source.slice(startIdx, i + 1);
        try {
          const parsed = JSON.parse(jsonSlice);
          if (parsed && typeof parsed === 'object') {
            return parsed as Record<string, unknown>;
          }
        } catch {
          return null;
        }
        return null;
      }
    }
  }

  return null;
}

function detectThemeFromCss(cssText: string, fallback: ThemeId): ThemeId {
  if (!cssText) return fallback;
  const bgMatch = /--bg\s*:\s*(#[0-9a-fA-F]{3,6})/i.exec(cssText);
  const accentMatch = /--accent\s*:\s*(#[0-9a-fA-F]{3,6})/i.exec(cssText);
  const bg = bgMatch?.[1]?.toLowerCase() || '';
  const accent = accentMatch?.[1]?.toLowerCase() || '';

  if (bg && accent) {
    const exact = THEME_COLOR_SIGNATURES.find((sig) => sig.bg === bg && sig.accent === accent);
    if (exact) return exact.id;
  }
  if (accent) {
    const byAccent = THEME_COLOR_SIGNATURES.find((sig) => sig.accent === accent);
    if (byAccent) return byAccent.id;
  }
  if (bg) {
    const byBg = THEME_COLOR_SIGNATURES.find((sig) => sig.bg === bg);
    if (byBg) return byBg.id;
  }
  return fallback;
}

function extractBackgroundFromCss(
  cssText: string,
  assetMap: Map<string, string>
): string | undefined {
  if (cssText) {
    const patterns = [
      /body::before[\s\S]*?background-image\s*:[^;]*url\(\s*["']?([^"')]+)["']?\s*\)/i,
      /(?:^|\n)\s*body\s*\{[^}]*background(?:-image)?\s*:[^;]*url\(\s*["']?([^"')]+)["']?\s*\)/i,
      /(?:^|\n)\s*html\s*\{[^}]*background(?:-image)?\s*:[^;]*url\(\s*["']?([^"')]+)["']?\s*\)/i,
    ];
    for (const pat of patterns) {
      const match = pat.exec(cssText);
      if (match?.[1]) {
        const resolved = resolveImageFromMap(match[1], assetMap);
        if (resolved) return resolved;
      }
    }
  }
  return resolveImageFromMap(undefined, assetMap, ['background', 'bg']);
}

function textOf(el: Element | null | undefined): string {
  return (el?.textContent || '').replace(/\s+/g, ' ').trim();
}

function parseRupiahNumber(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const val = Number.parseInt(digits, 10);
  return Number.isFinite(val) ? Math.max(0, val) : 0;
}

function findInfoRowMap(root: ParentNode | null): Map<string, { value: string; href: string }> {
  const map = new Map<string, { value: string; href: string }>();
  if (!root) return map;
  const rows = root.querySelectorAll('.info-row');
  rows.forEach((row) => {
    const label = textOf(row.querySelector('.info-label')).toLowerCase();
    if (!label) return;
    const valueEl = row.querySelector('.info-value');
    const linkEl = row.querySelector<HTMLAnchorElement>('a.info-link, a[href]');
    const value = textOf(valueEl) || textOf(linkEl);
    const href = linkEl?.getAttribute('href') || '';
    map.set(label, { value, href });
  });
  return map;
}

function pickBestImageRef(
  primary: unknown,
  secondary: unknown,
  assetMap: Map<string, string>,
  fallbackStems?: string[]
): string | undefined {
  const p = typeof primary === 'string' ? primary.trim() : '';
  const s = typeof secondary === 'string' ? secondary.trim() : '';

  if (p.startsWith('data:image/')) return p;
  if (s.startsWith('data:image/')) return s;

  const resolvedP = resolveImageFromMap(p || undefined, assetMap);
  if (resolvedP) return resolvedP;

  const resolvedS = resolveImageFromMap(s || undefined, assetMap);
  if (resolvedS) return resolvedS;

  if (fallbackStems && fallbackStems.length > 0) {
    return resolveImageFromMap(undefined, assetMap, fallbackStems);
  }
  return undefined;
}

function hydrateSiteFromCanonicalJson(
  rawSite: Record<string, unknown>,
  assetMap: Map<string, string>,
  inlineFallbackDoc?: Document | null,
  inlineFallbackCss?: string,
  inlineFallbackScript?: string
): AnySiteData | null {
  const track = rawSite.track;
  if (track !== 'umkm' && track !== 'corporate' && track !== 'personal') {
    return null;
  }

  const validTheme = (t: unknown, fallback: ThemeId): ThemeId =>
    typeof t === 'string' && VALID_THEME_IDS.has(t as ThemeId) ? (t as ThemeId) : fallback;

  const domHeroSrc =
    inlineFallbackDoc?.querySelector<HTMLImageElement>('.hero-media img')?.getAttribute('src') || '';
  const domLogoSrc =
    inlineFallbackDoc?.querySelector<HTMLImageElement>('.brand-logo')?.getAttribute('src') || '';
  const cssBgFallback = inlineFallbackCss
    ? extractBackgroundFromCss(inlineFallbackCss, assetMap)
    : undefined;

  if (track === 'corporate') {
    const base = createEmptyCorporateSite();
    const raw = rawSite as Partial<CorporateSiteData>;
    const merged: CorporateSiteData = {
      ...base,
      ...raw,
      track: 'corporate',
    };
    merged.theme = validTheme(merged.theme, base.theme);
    merged.heroImage =
      resolveImageFromMap(merged.heroImage, assetMap, merged.heroImage ? ['hero', 'banner'] : undefined) ||
      (merged.heroImage ? resolveImageFromMap(domHeroSrc, assetMap) : undefined) ||
      resolveImageFromMap(undefined, assetMap, ['hero', 'banner']);
    merged.logoImage =
      resolveImageFromMap(merged.logoImage, assetMap, merged.logoImage ? ['logo'] : undefined) ||
      (merged.logoImage ? resolveImageFromMap(domLogoSrc, assetMap) : undefined) ||
      resolveImageFromMap(undefined, assetMap, ['logo']);
    merged.backgroundImage =
      resolveImageFromMap(
        merged.backgroundImage,
        assetMap,
        merged.backgroundImage ? ['background', 'bg'] : undefined
      ) ||
      cssBgFallback ||
      resolveImageFromMap(undefined, assetMap, ['background', 'bg']);

    const domServiceImgs = inlineFallbackDoc
      ? Array.from(inlineFallbackDoc.querySelectorAll<HTMLImageElement>('#layanan .service-media img')).map(
          (img) => img.getAttribute('src') || ''
        )
      : [];

    merged.services = Array.isArray(raw.services)
      ? raw.services.map((s, i) => ({
          id: s?.id || `cs-zip-${i + 1}`,
          title: s?.title || '',
          scope: s?.scope || '',
          deliverable: s?.deliverable || '',
          image:
            resolveImageFromMap(s?.image, assetMap) ||
            (s?.image ? resolveImageFromMap(domServiceImgs[i], assetMap) : undefined),
        }))
      : [];

    merged.caseStudies = Array.isArray(raw.caseStudies)
      ? raw.caseStudies.map((c, i) => ({
          id: c?.id || `cc-zip-${i + 1}`,
          clientName: c?.clientName || '',
          sector: c?.sector || '',
          outcomeMetric: c?.outcomeMetric || '',
          summary: c?.summary || '',
          image: resolveImageFromMap(c?.image, assetMap),
        }))
      : [];

    merged.metrics = Array.isArray(raw.metrics)
      ? raw.metrics.map((m, i) => ({
          id: m?.id || `cm-zip-${i + 1}`,
          value: m?.value || '',
          label: m?.label || '',
          context: m?.context || '',
        }))
      : [];

    merged.whatsapp = {
      ...base.whatsapp,
      ...(raw.whatsapp || {}),
      inquiryTopics: Array.isArray(raw.whatsapp?.inquiryTopics) ? raw.whatsapp.inquiryTopics : [],
    };
    return merged;
  }

  if (track === 'personal') {
    const base = createEmptyPersonalSite();
    const raw = rawSite as Partial<PersonalSiteData>;
    const inlineProfile = inlineFallbackScript
      ? extractBalancedJsonObject(inlineFallbackScript, 'PROFILE')
      : null;
    const inlineWorks = Array.isArray(inlineProfile?.works)
      ? (inlineProfile.works as Array<Record<string, unknown>>)
      : [];

    const merged: PersonalSiteData = {
      ...base,
      ...raw,
      track: 'personal',
    };
    merged.theme = validTheme(merged.theme, base.theme);
    merged.portraitImage =
      resolveImageFromMap(
        merged.portraitImage,
        assetMap,
        merged.portraitImage ? ['portrait', 'hero', 'banner'] : undefined
      ) ||
      (merged.portraitImage ? resolveImageFromMap(domHeroSrc, assetMap) : undefined) ||
      resolveImageFromMap(undefined, assetMap, ['portrait', 'hero', 'banner']);
    merged.logoImage =
      resolveImageFromMap(merged.logoImage, assetMap, merged.logoImage ? ['logo'] : undefined) ||
      (merged.logoImage ? resolveImageFromMap(domLogoSrc, assetMap) : undefined) ||
      resolveImageFromMap(undefined, assetMap, ['logo']);
    merged.backgroundImage =
      resolveImageFromMap(
        merged.backgroundImage,
        assetMap,
        merged.backgroundImage ? ['background', 'bg'] : undefined
      ) ||
      cssBgFallback ||
      resolveImageFromMap(undefined, assetMap, ['background', 'bg']);

    merged.works = Array.isArray(raw.works)
      ? raw.works.map((w, i) => ({
          id: w?.id || `pw-zip-${i + 1}`,
          title: w?.title || '',
          category: w?.category || '',
          year: w?.year || '',
          role: w?.role || '',
          summary: w?.summary || '',
          outcome: w?.outcome || '',
          image: pickBestImageRef(w?.image, inlineWorks[i]?.image, assetMap),
          linkUrl: w?.linkUrl || '',
        }))
      : [];

    merged.experiences = Array.isArray(raw.experiences)
      ? raw.experiences.map((ex, i) => ({
          id: ex?.id || `pe-zip-${i + 1}`,
          period: ex?.period || '',
          role: ex?.role || '',
          organization: ex?.organization || '',
          highlight: ex?.highlight || '',
        }))
      : [];

    merged.focusAreas = Array.isArray(raw.focusAreas)
      ? raw.focusAreas.map((fa, i) => ({
          id: fa?.id || `pf-zip-${i + 1}`,
          title: fa?.title || '',
          description: fa?.description || '',
        }))
      : [];

    merged.skills = Array.isArray(raw.skills)
      ? raw.skills.map((s) => String(s || '').trim()).filter(Boolean)
      : [];

    merged.whatsapp = {
      ...base.whatsapp,
      ...(raw.whatsapp || {}),
      collaborationTypes: Array.isArray(raw.whatsapp?.collaborationTypes)
        ? raw.whatsapp.collaborationTypes
        : [],
    };
    return merged;
  }

  // UMKM track
  const base = createEmptyUmkmSite();
  const raw = rawSite as Partial<UmkmSiteData>;
  const inlineSite = inlineFallbackScript
    ? extractBalancedJsonObject(inlineFallbackScript, 'SITE')
    : null;
  const inlineProducts = Array.isArray(inlineSite?.products)
    ? (inlineSite.products as Array<Record<string, unknown>>)
    : [];
  const inlinePayment =
    inlineSite?.payment && typeof inlineSite.payment === 'object'
      ? (inlineSite.payment as Record<string, unknown>)
      : null;

  const merged: UmkmSiteData = {
    ...base,
    ...raw,
    track: 'umkm',
  };
  merged.theme = validTheme(merged.theme, base.theme);
  merged.heroImage =
    resolveImageFromMap(merged.heroImage, assetMap, merged.heroImage ? ['hero', 'banner'] : undefined) ||
    (merged.heroImage ? resolveImageFromMap(domHeroSrc, assetMap) : undefined) ||
    resolveImageFromMap(undefined, assetMap, ['hero', 'banner']);
  merged.logoImage =
    resolveImageFromMap(merged.logoImage, assetMap, merged.logoImage ? ['logo'] : undefined) ||
    (merged.logoImage ? resolveImageFromMap(domLogoSrc, assetMap) : undefined) ||
    resolveImageFromMap(undefined, assetMap, ['logo']);
  merged.backgroundImage =
    resolveImageFromMap(
      merged.backgroundImage,
      assetMap,
      merged.backgroundImage ? ['background', 'bg'] : undefined
    ) ||
    cssBgFallback ||
    resolveImageFromMap(undefined, assetMap, ['background', 'bg']);

  merged.products = Array.isArray(raw.products)
    ? raw.products.map((p, i) => ({
        id: p?.id || `prod-zip-${i + 1}`,
        name: p?.name || '',
        category: p?.category || '',
        price: Number.isFinite(Number(p?.price)) ? Math.max(0, Math.round(Number(p?.price))) : 0,
        unit: p?.unit || 'pcs',
        description: p?.description || '',
        image: pickBestImageRef(p?.image, inlineProducts[i]?.image, assetMap),
        featured: Boolean(p?.featured),
      }))
    : [];

  merged.highlights = Array.isArray(raw.highlights)
    ? raw.highlights.map((h, i) => ({
        id: h?.id || `hl-zip-${i + 1}`,
        title: h?.title || '',
        description: h?.description || '',
      }))
    : [];

  merged.whatsapp = {
    ...base.whatsapp,
    ...(raw.whatsapp || {}),
    paymentMethods: Array.isArray(raw.whatsapp?.paymentMethods)
      ? raw.whatsapp.paymentMethods
      : base.whatsapp.paymentMethods,
  };

  const domQrisSrc =
    inlineFallbackDoc?.querySelector<HTMLImageElement>('.qris-frame img')?.getAttribute('src') || '';
  const rawPayment = raw.paymentInfo;
  merged.paymentInfo = {
    qrisImage:
      pickBestImageRef(rawPayment?.qrisImage, inlinePayment?.qrisImage, assetMap) ||
      (rawPayment?.qrisImage ? resolveImageFromMap(domQrisSrc, assetMap) : undefined) ||
      resolveImageFromMap(undefined, assetMap, ['qris']),
    qrisLabel: rawPayment?.qrisLabel || '',
    bankAccounts: Array.isArray(rawPayment?.bankAccounts)
      ? rawPayment.bankAccounts.map((acc, i) => ({
          id: acc?.id || `bank-zip-${i + 1}`,
          bankName: acc?.bankName || '',
          accountNumber: acc?.accountNumber || '',
          accountHolder: acc?.accountHolder || '',
        }))
      : [],
    paymentNote: rawPayment?.paymentNote || '',
  };

  return merged;
}

function parseUmkmFromDomAndScript(
  doc: Document,
  cssText: string,
  inlineScript: string,
  externalScript: string,
  assetMap: Map<string, string>,
  fallbackName: string,
  fallbackWa: string
): UmkmSiteData {
  const base = createEmptyUmkmSite();
  const inlinePayload = extractBalancedJsonObject(inlineScript, 'SITE');
  const externalPayload = extractBalancedJsonObject(externalScript, 'SITE');
  const sitePayload = inlinePayload || externalPayload;

  const brandName =
    (typeof sitePayload?.businessName === 'string' && sitePayload.businessName.trim()) ||
    textOf(doc.querySelector('.brand-mark span')) ||
    textOf(doc.querySelector('.brand-mark')) ||
    fallbackName;

  const businessCategory = textOf(doc.querySelector('.hero .eyebrow'));
  const tagline = textOf(doc.querySelector('.hero-title')) || textOf(doc.querySelector('h1'));
  const shortDescription = textOf(doc.querySelector('.hero-desc'));
  const rawStory =
    textOf(doc.querySelector('#tentang .prose-text')) ||
    textOf(doc.querySelector('[data-page="tentang"] .prose-text'));
  const defaultGeneratedStory =
    'Kami berkomitmen memberikan produk terbaik dan pelayanan yang ramah untuk setiap pelanggan.';
  const story = rawStory === defaultGeneratedStory ? '' : rawStory;

  const heroImgSrc =
    doc.querySelector<HTMLImageElement>('.hero-media img, .hero img')?.getAttribute('src') || '';
  const logoImgSrc =
    doc.querySelector<HTMLImageElement>('.brand-logo, header .brand-mark img')?.getAttribute('src') ||
    '';
  const heroImage = resolveImageFromMap(heroImgSrc, assetMap, ['hero', 'banner']);
  const logoImage = resolveImageFromMap(logoImgSrc, assetMap, ['logo']);
  const backgroundImage = extractBackgroundFromCss(cssText, assetMap);

  const highlights: HighlightItem[] = [];
  const highlightNodes =
    doc.querySelectorAll('.band-section .highlight-item').length > 0
      ? doc.querySelectorAll('.band-section .highlight-item')
      : doc.querySelectorAll('.highlight-item');
  highlightNodes.forEach((el, idx) => {
    const title = textOf(el.querySelector('h3'));
    const description = textOf(el.querySelector('p'));
    if (title || description) {
      highlights.push({ id: `hl-zip-${idx + 1}`, title, description });
    }
  });

  let products: ProductItem[] = [];
  const inlineProducts = Array.isArray(inlinePayload?.products)
    ? (inlinePayload.products as Array<Record<string, unknown>>)
    : null;
  const externalProducts = Array.isArray(externalPayload?.products)
    ? (externalPayload.products as Array<Record<string, unknown>>)
    : null;
  const primaryProducts = inlineProducts || externalProducts;

  if (primaryProducts && primaryProducts.length > 0) {
    products = primaryProducts.map((item, idx) => {
      const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const altRec =
        inlineProducts && externalProducts && externalProducts[idx]
          ? externalProducts[idx]
          : undefined;
      return {
        id: typeof rec.id === 'string' && rec.id ? rec.id : `prod-zip-${idx + 1}`,
        name: typeof rec.name === 'string' ? rec.name : '',
        category: typeof rec.category === 'string' ? rec.category : '',
        price: Number.isFinite(Number(rec.price)) ? Math.max(0, Math.round(Number(rec.price))) : 0,
        unit: typeof rec.unit === 'string' && rec.unit ? rec.unit : 'pcs',
        description: typeof rec.description === 'string' ? rec.description : '',
        image: pickBestImageRef(rec.image, altRec?.image, assetMap),
        featured: Boolean(rec.featured),
      };
    });
  } else {
    // Fallback DOM scraping for static/customized product cards
    doc.querySelectorAll('.product-card').forEach((card, idx) => {
      const name = textOf(card.querySelector('.card-title, h3'));
      const category = textOf(card.querySelector('.meta-quiet, .product-cat'));
      const priceText = textOf(card.querySelector('.price, .product-price'));
      const description = textOf(card.querySelector('.card-desc, p'));
      const imgSrc = card.querySelector<HTMLImageElement>('img')?.getAttribute('src') || '';
      if (name || description) {
        products.push({
          id: `prod-zip-${idx + 1}`,
          name,
          category,
          price: parseRupiahNumber(priceText),
          unit: 'pcs',
          description,
          image: resolveImageFromMap(imgSrc, assetMap, [`produk-${idx + 1}`]),
          featured: Boolean(card.closest('.featured-slider-track')),
        });
      }
    });
  }

  const infoMap = findInfoRowMap(doc.querySelector('#kontak') || doc.querySelector('#tentang'));
  const addressEntry = infoMap.get('alamat');
  const hoursEntry = infoMap.get('jam operasional');
  const igEntry = infoMap.get('instagram');
  const waRowEntry = infoMap.get('whatsapp pemesanan');

  let instagramHandle = igEntry?.value || '';
  if (!instagramHandle) {
    const igLink = doc.querySelector<HTMLAnchorElement>('a[href*="instagram.com/"]');
    const igHref = igLink?.getAttribute('href') || '';
    const igMatch = /instagram\.com\/([^/?#]+)/i.exec(igHref);
    if (igMatch?.[1]) instagramHandle = `@${igMatch[1]}`;
  }

  let mapsUrl = addressEntry?.href || '';
  if (!mapsUrl) {
    const mapLink = doc.querySelector<HTMLAnchorElement>(
      'a[href*="maps.google"], a[href*="goo.gl/maps"], a[href*="maps.app.goo.gl"]'
    );
    mapsUrl = mapLink?.getAttribute('href') || '';
  }

  const phoneRaw =
    (typeof sitePayload?.phone === 'string' && sitePayload.phone) ||
    (typeof externalPayload?.phone === 'string' && externalPayload.phone) ||
    fallbackWa ||
    waRowEntry?.value ||
    '';
  const phoneNumber = normalizeWhatsAppNumber(phoneRaw);

  const orderMode: OrderMode =
    sitePayload?.orderMode === 'quick-only' ||
    externalPayload?.orderMode === 'quick-only' ||
    !doc.getElementById('cart-drawer')
      ? 'quick-only'
      : 'cart-and-quick';

  const greetingMessage =
    (typeof sitePayload?.greetingMessage === 'string' && sitePayload.greetingMessage.trim()) ||
    (typeof externalPayload?.greetingMessage === 'string' &&
      externalPayload.greetingMessage.trim()) ||
    '';
  const floatingButtonText =
    textOf(doc.querySelector('.wa-float span')) || base.whatsapp.floatingButtonText;

  const paymentOptions: PaymentMethod[] = [];
  doc.querySelectorAll<HTMLOptionElement>('#cust-payment option').forEach((opt) => {
    const val = (opt.value || textOf(opt)) as PaymentMethod;
    if (VALID_PAYMENT_METHODS.has(val) && !paymentOptions.includes(val)) {
      paymentOptions.push(val);
    }
  });

  const inlinePayment =
    inlinePayload?.payment && typeof inlinePayload.payment === 'object'
      ? (inlinePayload.payment as Record<string, unknown>)
      : null;
  const externalPayment =
    externalPayload?.payment && typeof externalPayload.payment === 'object'
      ? (externalPayload.payment as Record<string, unknown>)
      : null;
  const rawPayment = inlinePayment || externalPayment;

  const domQrisSrc =
    doc.querySelector<HTMLImageElement>('.qris-frame img')?.getAttribute('src') || '';
  const qrisImage =
    pickBestImageRef(inlinePayment?.qrisImage, externalPayment?.qrisImage, assetMap) ||
    resolveImageFromMap(domQrisSrc, assetMap, ['qris']);

  const qrisLabel =
    (typeof rawPayment?.qrisLabel === 'string' && rawPayment.qrisLabel.trim()) ||
    textOf(doc.querySelector('.qris-label')) ||
    '';

  let bankAccounts: BankAccountItem[] = [];
  if (Array.isArray(rawPayment?.bankAccounts)) {
    bankAccounts = rawPayment.bankAccounts.map((acc, idx) => {
      const rec = (acc && typeof acc === 'object' ? acc : {}) as Record<string, unknown>;
      return {
        id: `bank-zip-${idx + 1}`,
        bankName: typeof rec.bankName === 'string' ? rec.bankName : '',
        accountNumber: typeof rec.accountNumber === 'string' ? rec.accountNumber : '',
        accountHolder: typeof rec.accountHolder === 'string' ? rec.accountHolder : '',
      };
    });
  } else {
    doc.querySelectorAll('.bank-item').forEach((el, idx) => {
      const bankName = textOf(el.querySelector('.bank-name'));
      const accountNumber = textOf(el.querySelector('.bank-number'));
      const accountHolder = textOf(el.querySelector('.bank-holder')).replace(/^a\.n\.\s*/i, '');
      if (bankName || accountNumber) {
        bankAccounts.push({
          id: `bank-zip-${idx + 1}`,
          bankName,
          accountNumber,
          accountHolder,
        });
      }
    });
  }

  const domPaymentNote = textOf(doc.querySelector('#pembayaran > .container > .payment-note'));
  const isDefaultPaymentHint =
    domPaymentNote.startsWith('Gambar QRIS belum diunggah') ||
    domPaymentNote.startsWith('Belum ada rekening bank');
  const paymentNote =
    (typeof rawPayment?.paymentNote === 'string' && rawPayment.paymentNote.trim()) ||
    (isDefaultPaymentHint ? '' : domPaymentNote);

  const hasCartDrawer = Boolean(doc.getElementById('cart-drawer'));

  return {
    track: 'umkm',
    businessName: brandName,
    businessCategory,
    tagline,
    shortDescription,
    story,
    heroImage,
    logoImage,
    backgroundImage,
    highlights,
    products,
    address: addressEntry?.value || '',
    operatingHours: hoursEntry?.value || '',
    instagramHandle,
    mapsUrl,
    theme: detectThemeFromCss(cssText, base.theme),
    whatsapp: {
      phoneNumber,
      orderMode,
      greetingMessage,
      includeCustomerName: hasCartDrawer ? Boolean(doc.getElementById('cust-name')) : true,
      includeDeliveryAddress: hasCartDrawer ? Boolean(doc.getElementById('cust-address')) : true,
      includeNotes: hasCartDrawer ? Boolean(doc.getElementById('cust-notes')) : true,
      paymentMethods: paymentOptions.length > 0 ? paymentOptions : base.whatsapp.paymentMethods,
      floatingButtonText,
    },
    paymentInfo: {
      qrisImage,
      qrisLabel,
      bankAccounts,
      paymentNote,
    },
  };
}

function parseCorporateFromDomAndScript(
  doc: Document,
  cssText: string,
  inlineScript: string,
  externalScript: string,
  assetMap: Map<string, string>,
  fallbackName: string,
  fallbackWa: string
): CorporateSiteData {
  const base = createEmptyCorporateSite();
  const inlinePayload = extractBalancedJsonObject(inlineScript, 'CORP');
  const externalPayload = extractBalancedJsonObject(externalScript, 'CORP');
  const corpPayload = inlinePayload || externalPayload;

  const companyName =
    (typeof corpPayload?.companyName === 'string' && corpPayload.companyName.trim()) ||
    textOf(doc.querySelector('.brand-mark span')) ||
    textOf(doc.querySelector('.brand-mark')) ||
    fallbackName;

  const industry = textOf(doc.querySelector('.hero .eyebrow'));
  const headline = textOf(doc.querySelector('.hero-title')) || textOf(doc.querySelector('h1'));
  const subheadline = textOf(doc.querySelector('.hero-desc'));
  const about =
    textOf(doc.querySelector('#tentang .prose-text')) ||
    textOf(doc.querySelector('[data-page="tentang"] .prose-text')) ||
    textOf(doc.querySelector('[data-page="beranda"] .prose-text'));

  let headquarters = '';
  let foundedYear = '';
  let credentials = '';
  const metaLine = textOf(doc.querySelector('.hero .meta-line'));
  if (metaLine) {
    const parts = metaLine
      .split(/\s*[·•]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    const remaining: string[] = [];
    for (const part of parts) {
      const yearMatch = /^Berdiri\s+(.+)$/i.exec(part);
      if (yearMatch?.[1]) {
        foundedYear = yearMatch[1].trim();
      } else {
        remaining.push(part);
      }
    }
    if (remaining.length >= 1) headquarters = remaining[0];
    if (remaining.length >= 2) credentials = remaining.slice(1).join(' · ');
  }

  const heroImgSrc =
    doc.querySelector<HTMLImageElement>('.hero-media img, .hero img')?.getAttribute('src') || '';
  const logoImgSrc =
    doc.querySelector<HTMLImageElement>('.brand-logo, header .brand-mark img')?.getAttribute('src') ||
    '';
  const heroImage = resolveImageFromMap(heroImgSrc, assetMap, ['hero', 'banner']);
  const logoImage = resolveImageFromMap(logoImgSrc, assetMap, ['logo']);
  const backgroundImage = extractBackgroundFromCss(cssText, assetMap);

  const metrics: CorporateMetric[] = [];
  const metricContainers =
    doc.querySelectorAll('.band-section .three-col-grid > div').length > 0
      ? doc.querySelectorAll('.band-section .three-col-grid > div')
      : doc.querySelectorAll('.three-col-grid > div');
  metricContainers.forEach((el, idx) => {
    const value = textOf(el.querySelector('.metric-value'));
    const label = textOf(el.querySelector('.metric-label'));
    const context = textOf(el.querySelector('.metric-context'));
    if (value || label) {
      metrics.push({ id: `cm-zip-${idx + 1}`, value, label, context });
    }
  });

  const services: CorporateService[] = [];
  const serviceRows =
    doc.querySelectorAll('#layanan .numbered-row').length > 0
      ? doc.querySelectorAll('#layanan .numbered-row')
      : doc.querySelectorAll('.numbered-row');
  serviceRows.forEach((el, idx) => {
    const title = textOf(el.querySelector('.card-title'));
    const scope = textOf(el.querySelector('.card-desc'));
    const rawDeliverable = textOf(el.querySelector('.row-deliverable'));
    const deliverable =
      rawDeliverable === 'Laporan & pendampingan terstruktur sesuai kesepakatan.'
        ? ''
        : rawDeliverable;
    const imgSrc =
      el.querySelector<HTMLImageElement>('.service-media img, img')?.getAttribute('src') || '';
    if (title || scope) {
      services.push({
        id: `cs-zip-${idx + 1}`,
        title,
        scope,
        deliverable,
        image: resolveImageFromMap(imgSrc, assetMap, imgSrc ? [`layanan-${idx + 1}`] : undefined),
      });
    }
  });

  const caseStudies: CorporateCaseStudy[] = [];
  const caseCards =
    doc.querySelectorAll('#studi-kasus .case-card').length > 0
      ? doc.querySelectorAll('#studi-kasus .case-card')
      : doc.querySelectorAll('.case-card');
  caseCards.forEach((el, idx) => {
    const sector = textOf(el.querySelector('.meta-quiet'));
    const clientName = textOf(el.querySelector('.card-title'));
    const outcomeMetric = textOf(el.querySelector('.case-metric'));
    const summary = textOf(el.querySelector('.card-desc'));
    const imgSrc = el.querySelector<HTMLImageElement>('img')?.getAttribute('src') || '';
    if (clientName || summary) {
      caseStudies.push({
        id: `cc-zip-${idx + 1}`,
        clientName,
        sector,
        outcomeMetric,
        summary,
        image: resolveImageFromMap(imgSrc, assetMap, imgSrc ? [`kasus-${idx + 1}`] : undefined),
      });
    }
  });

  const infoMap = findInfoRowMap(doc.querySelector('#tentang .info-list') || doc.querySelector('#tentang'));
  const address = infoMap.get('kantor pusat')?.value || '';
  const operatingHours = infoMap.get('jam kerja')?.value || '';

  let email = infoMap.get('email resmi')?.value || '';
  if (!email) {
    const mailLink = doc.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');
    email = (mailLink?.getAttribute('href') || '').replace(/^mailto:/i, '').trim();
  }

  let linkedinUrl = infoMap.get('linkedin')?.href || '';
  if (!linkedinUrl) {
    const liLink = doc.querySelector<HTMLAnchorElement>('a[href*="linkedin.com"]');
    linkedinUrl = liLink?.getAttribute('href') || '';
  }

  const waRow = infoMap.get('whatsapp bisnis')?.value || '';
  const phoneRaw =
    (typeof corpPayload?.phone === 'string' && corpPayload.phone) ||
    (typeof externalPayload?.phone === 'string' && externalPayload.phone) ||
    fallbackWa ||
    waRow ||
    '';
  const phoneNumber = normalizeWhatsAppNumber(phoneRaw);

  const ctaLabel = textOf(doc.querySelector('.header-cta')) || base.ctaLabel;
  const floatingButtonText =
    textOf(doc.querySelector('.wa-float span')) || base.whatsapp.floatingButtonText;
  const greetingMessage =
    (typeof corpPayload?.greetingMessage === 'string' && corpPayload.greetingMessage.trim()) ||
    (typeof externalPayload?.greetingMessage === 'string' &&
      externalPayload.greetingMessage.trim()) ||
    '';

  const inquiryTopics: string[] = [];
  doc.querySelectorAll<HTMLOptionElement>('#corp-topic option').forEach((opt) => {
    const val = (opt.value || textOf(opt)).trim();
    if (val && !inquiryTopics.includes(val)) inquiryTopics.push(val);
  });

  return {
    track: 'corporate',
    companyName,
    industry,
    foundedYear,
    headquarters,
    credentials,
    headline,
    subheadline,
    about,
    heroImage,
    logoImage,
    backgroundImage,
    metrics,
    services,
    caseStudies,
    address,
    operatingHours,
    email,
    linkedinUrl,
    ctaLabel,
    theme: detectThemeFromCss(cssText, base.theme),
    whatsapp: {
      phoneNumber,
      greetingMessage,
      floatingButtonText,
      inquiryTopics,
    },
  };
}

function parsePersonalFromDomAndScript(
  doc: Document,
  cssText: string,
  inlineScript: string,
  externalScript: string,
  assetMap: Map<string, string>,
  fallbackName: string,
  fallbackWa: string
): PersonalSiteData {
  const base = createEmptyPersonalSite();
  const inlinePayload = extractBalancedJsonObject(inlineScript, 'PROFILE');
  const externalPayload = extractBalancedJsonObject(externalScript, 'PROFILE');
  const profilePayload = inlinePayload || externalPayload;

  const fullName =
    (typeof profilePayload?.fullName === 'string' && profilePayload.fullName.trim()) ||
    textOf(doc.querySelector('.brand-mark span')) ||
    textOf(doc.querySelector('.brand-mark')) ||
    fallbackName;

  const roleTitle = textOf(doc.querySelector('.hero .eyebrow'));
  const headline = textOf(doc.querySelector('.hero-title')) || textOf(doc.querySelector('h1'));
  const bio = textOf(doc.querySelector('.hero-desc'));

  let location = '';
  let availability = '';
  const metaLine = textOf(doc.querySelector('.hero .meta-line'));
  if (metaLine) {
    const parts = metaLine
      .split(/\s*[·•]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 1) location = parts[0];
    if (parts.length >= 2) availability = parts.slice(1).join(' · ');
  }

  const portraitSrc =
    doc.querySelector<HTMLImageElement>('.hero-media img, .hero img')?.getAttribute('src') || '';
  const logoSrc =
    doc.querySelector<HTMLImageElement>('.brand-logo, header .brand-mark img')?.getAttribute('src') ||
    '';
  const portraitImage = resolveImageFromMap(portraitSrc, assetMap, ['portrait', 'hero', 'banner']);
  const logoImage = resolveImageFromMap(logoSrc, assetMap, ['logo']);
  const backgroundImage = extractBackgroundFromCss(cssText, assetMap);

  const focusAreas: HighlightItem[] = [];
  const focusNodes =
    doc.querySelectorAll('#keahlian .highlight-item').length > 0
      ? doc.querySelectorAll('#keahlian .highlight-item')
      : doc.querySelectorAll('.highlight-item');
  focusNodes.forEach((el, idx) => {
    const title = textOf(el.querySelector('h3'));
    const description = textOf(el.querySelector('p'));
    if (title || description) {
      focusAreas.push({ id: `pf-zip-${idx + 1}`, title, description });
    }
  });

  const skillsEl = doc.querySelector('.skills-inline');
  const skillsRaw = textOf(skillsEl).replace(/^Keahlian Inti:\s*/i, '');
  const skills = skillsRaw
    ? skillsRaw
        .split(/\s*[·•]\s*/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  let works: PersonalWorkItem[] = [];
  const inlineWorks = Array.isArray(inlinePayload?.works)
    ? (inlinePayload.works as Array<Record<string, unknown>>)
    : null;
  const externalWorks = Array.isArray(externalPayload?.works)
    ? (externalPayload.works as Array<Record<string, unknown>>)
    : null;
  const primaryWorks = inlineWorks || externalWorks;

  if (primaryWorks && primaryWorks.length > 0) {
    works = primaryWorks.map((item, idx) => {
      const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const altRec =
        inlineWorks && externalWorks && externalWorks[idx] ? externalWorks[idx] : undefined;
      return {
        id: typeof rec.id === 'string' && rec.id ? rec.id : `pw-zip-${idx + 1}`,
        title: typeof rec.title === 'string' ? rec.title : '',
        category: typeof rec.category === 'string' ? rec.category : '',
        year: typeof rec.year === 'string' ? rec.year : '',
        role: typeof rec.role === 'string' ? rec.role : '',
        summary: typeof rec.summary === 'string' ? rec.summary : '',
        outcome: typeof rec.outcome === 'string' ? rec.outcome : '',
        image: pickBestImageRef(rec.image, altRec?.image, assetMap),
        linkUrl: typeof rec.linkUrl === 'string' ? rec.linkUrl : '',
      };
    });
  } else {
    doc.querySelectorAll('.work-card').forEach((card, idx) => {
      const title = textOf(card.querySelector('.card-title, h3'));
      const meta = textOf(card.querySelector('.meta-quiet'));
      const [categoryPart = '', yearPart = ''] = meta.split(/\s*[·•]\s*/);
      const summary = textOf(card.querySelector('.card-desc, p'));
      const outcome = textOf(card.querySelector('.work-outcome'));
      const imgSrc = card.querySelector<HTMLImageElement>('img')?.getAttribute('src') || '';
      const linkUrl = card.querySelector<HTMLAnchorElement>('a[href]')?.getAttribute('href') || '';
      if (title || summary) {
        works.push({
          id: `pw-zip-${idx + 1}`,
          title,
          category: categoryPart.trim(),
          year: yearPart.trim(),
          role: '',
          summary,
          outcome,
          image: resolveImageFromMap(imgSrc, assetMap, [`karya-${idx + 1}`]),
          linkUrl,
        });
      }
    });
  }

  const experiences: PersonalExperienceItem[] = [];
  const expRows =
    doc.querySelectorAll('#pengalaman .timeline-row').length > 0
      ? doc.querySelectorAll('#pengalaman .timeline-row')
      : doc.querySelectorAll('.timeline-row');
  expRows.forEach((el, idx) => {
    const period = textOf(el.querySelector('.timeline-period'));
    const titleRaw = textOf(el.querySelector('.card-title'));
    const [rolePart, ...orgParts] = titleRaw.split(/\s+[—–-]\s+/);
    const role = (rolePart || '').trim();
    const organization = orgParts.join(' — ').trim();
    const highlight = textOf(el.querySelector('.card-desc'));
    if (role || organization || period) {
      experiences.push({
        id: `pe-zip-${idx + 1}`,
        period,
        role,
        organization,
        highlight,
      });
    }
  });

  const infoMap = findInfoRowMap(
    doc.querySelector('#kolaborasi .info-list') || doc.querySelector('#kolaborasi')
  );
  let email = infoMap.get('email')?.value || '';
  if (!email) {
    const mailLink = doc.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');
    email = (mailLink?.getAttribute('href') || '').replace(/^mailto:/i, '').trim();
  }
  let linkedinUrl = infoMap.get('linkedin')?.href || '';
  if (!linkedinUrl) {
    const liLink = doc.querySelector<HTMLAnchorElement>('a[href*="linkedin.com"]');
    linkedinUrl = liLink?.getAttribute('href') || '';
  }
  let instagramHandle = infoMap.get('instagram')?.value || '';
  if (!instagramHandle) {
    const igLink = doc.querySelector<HTMLAnchorElement>('a[href*="instagram.com/"]');
    const igHref = igLink?.getAttribute('href') || '';
    const igMatch = /instagram\.com\/([^/?#]+)/i.exec(igHref);
    if (igMatch?.[1]) instagramHandle = `@${igMatch[1]}`;
  }
  const portfolioUrl = infoMap.get('portofolio lainnya')?.href || '';
  const waRow = infoMap.get('whatsapp langsung')?.value || '';

  const phoneRaw =
    (typeof profilePayload?.phone === 'string' && profilePayload.phone) ||
    (typeof externalPayload?.phone === 'string' && externalPayload.phone) ||
    fallbackWa ||
    waRow ||
    '';
  const phoneNumber = normalizeWhatsAppNumber(phoneRaw);

  const ctaLabel = textOf(doc.querySelector('.header-cta')) || base.ctaLabel;
  const floatingButtonText =
    textOf(doc.querySelector('.wa-float span')) || base.whatsapp.floatingButtonText;
  const greetingMessage =
    (typeof profilePayload?.greetingMessage === 'string' &&
      profilePayload.greetingMessage.trim()) ||
    (typeof externalPayload?.greetingMessage === 'string' &&
      externalPayload.greetingMessage.trim()) ||
    '';

  const collaborationTypes: string[] = [];
  doc.querySelectorAll<HTMLOptionElement>('#pers-type option').forEach((opt) => {
    const val = (opt.value || textOf(opt)).trim();
    if (val && !collaborationTypes.includes(val)) collaborationTypes.push(val);
  });

  return {
    track: 'personal',
    fullName,
    roleTitle,
    location,
    availability,
    headline,
    bio,
    portraitImage,
    logoImage,
    backgroundImage,
    focusAreas,
    skills,
    works,
    experiences,
    email,
    linkedinUrl,
    instagramHandle,
    portfolioUrl,
    ctaLabel,
    theme: detectThemeFromCss(cssText, base.theme),
    whatsapp: {
      phoneNumber,
      greetingMessage,
      floatingButtonText,
      collaborationTypes,
    },
  };
}

function countLoadedImagesInSite(site: AnySiteData): number {
  let count = 0;
  if (site.logoImage) count += 1;
  if (site.backgroundImage) count += 1;
  if (site.track === 'umkm') {
    if (site.heroImage) count += 1;
    if (site.paymentInfo?.qrisImage) count += 1;
    for (const p of site.products) {
      if (p.image) count += 1;
    }
  } else if (site.track === 'corporate') {
    if (site.heroImage) count += 1;
    for (const s of site.services) {
      if (s.image) count += 1;
    }
    for (const c of site.caseStudies) {
      if (c.image) count += 1;
    }
  } else {
    if (site.portraitImage) count += 1;
    for (const w of site.works) {
      if (w.image) count += 1;
    }
  }
  return count;
}

interface ArchiveInspectionPayload {
  archive: JSZip;
  entries: JSZip.JSZipObject[];
  sourceName: string;
}

async function resolveWorkingArchive(
  JSZipLib: typeof JSZip,
  outerArchive: JSZip,
  originalFilename: string,
  lang: 'id' | 'en' = 'id'
): Promise<ArchiveInspectionPayload> {
  const en = lang === 'en';
  const outerEntries = Object.values(outerArchive.files).filter(
    (entry) => !entry.dir && !isJunkZipEntry(entry.name)
  );
  if (outerEntries.length === 0) {
    throw new Error(
      en
        ? 'The ZIP file does not contain any website files.'
        : 'File ZIP tidak berisi berkas website apa pun.'
    );
  }
  if (outerEntries.length > MAX_ZIP_ENTRIES) {
    throw new Error(
      en
        ? 'Too many files inside the ZIP archive to process.'
        : 'Jumlah berkas di dalam ZIP terlalu banyak untuk diproses.'
    );
  }

  for (const entry of outerEntries) {
    if (!isSafeRelativeZipPath(entry.name)) {
      throw new Error(
        en
          ? 'Invalid path structure inside the ZIP file. Please use the original ZIP file from Admin.'
          : 'Struktur path di dalam file ZIP tidak valid. Gunakan file ZIP asli dari Admin.'
      );
    }
  }

  const hasWebPayload = outerEntries.some((entry) => {
    const lower = entry.name.replace(/\\/g, '/').toLowerCase();
    return (
      lower === 'rakitendw-data.json' ||
      lower.endsWith('/rakitendw-data.json') ||
      lower.endsWith('.html') ||
      lower.endsWith('.htm')
    );
  });

  if (hasWebPayload) {
    return { archive: outerArchive, entries: outerEntries, sourceName: originalFilename };
  }

  // Auto-unpack 1 level deep if the user uploaded a wrapper ZIP containing the actual website .zip
  const innerZipEntry = outerEntries.find((entry) => entry.name.toLowerCase().endsWith('.zip'));
  if (innerZipEntry) {
    try {
      const innerBytes = await innerZipEntry.async('uint8array');
      const innerArchive = await JSZipLib.loadAsync(innerBytes);
      const innerEntries = Object.values(innerArchive.files).filter(
        (entry) => !entry.dir && !isJunkZipEntry(entry.name)
      );
      if (innerEntries.length > 0 && innerEntries.length <= MAX_ZIP_ENTRIES) {
        for (const entry of innerEntries) {
          if (!isSafeRelativeZipPath(entry.name)) {
            throw new Error(
              en
                ? 'Invalid path structure inside the nested ZIP archive.'
                : 'Struktur path di dalam arsip ZIP bersarang tidak valid.'
            );
          }
        }
        return { archive: innerArchive, entries: innerEntries, sourceName: innerZipEntry.name };
      }
    } catch {
      // Fall through to validation error below
    }
  }

  return { archive: outerArchive, entries: outerEntries, sourceName: originalFilename };
}

export async function inspectRevisionZipFile(
  file: File,
  lang: 'id' | 'en' = 'id'
): Promise<InspectedRevisionZip> {
  const en = lang === 'en';
  if (!file || file.size < 22) {
    throw new Error(
      en
        ? 'The ZIP file is empty or corrupted. Please choose the website ZIP file sent by Admin via WA.'
        : 'File ZIP kosong atau rusak. Pilih file ZIP website yang dikirimkan Admin via WA.'
    );
  }

  const lowerName = file.name.toLowerCase();
  const isZipType =
    lowerName.endsWith('.zip') ||
    file.type === 'application/zip' ||
    file.type === 'application/x-zip-compressed' ||
    file.type === 'multipart/x-zip';
  if (!isZipType) {
    throw new Error(
      en
        ? 'File must be a .zip archive sent by Admin via WhatsApp.'
        : 'Format berkas harus berupa file .zip yang dikirimkan Admin lewat WhatsApp.'
    );
  }

  if (file.size > MAX_REVISION_ZIP_BYTES) {
    throw new Error(
      en
        ? 'ZIP file size exceeds the 25 MB maximum limit.'
        : 'Ukuran file ZIP melebihi batas maksimal 25 MB.'
    );
  }

  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const validSignature =
    head[0] === 0x50 &&
    head[1] === 0x4b &&
    ((head[2] === 0x03 && head[3] === 0x04) || (head[2] === 0x05 && head[3] === 0x06));
  if (!validSignature) {
    throw new Error(
      en
        ? 'The selected file is not a valid ZIP archive. Please upload the original .zip file from Admin.'
        : 'Berkas yang dipilih bukan arsip ZIP yang valid. Pastikan Anda mengunggah file .zip asli dari Admin.'
    );
  }

  const { default: JSZip } = await import('jszip');
  let outerArchive: JSZip;
  try {
    outerArchive = await JSZip.loadAsync(file);
  } catch {
    throw new Error(
      en
        ? 'Unable to open the ZIP file (it may be corrupted or password-protected).'
        : 'File ZIP tidak dapat dibuka (mungkin rusak atau terkunci kata sandi).'
    );
  }

  const { archive, entries, sourceName } = await resolveWorkingArchive(
    JSZip,
    outerArchive,
    file.name,
    lang
  );

  let indexEntryName: string | null = null;
  let fallbackHtmlEntryName: string | null = null;
  const cssEntryNames: string[] = [];
  const jsEntryNames: string[] = [];
  const pdfEntryNames: string[] = [];
  let dataJsonEntryName: string | null = null;

  for (const entry of entries) {
    const normalized = entry.name.replace(/\\/g, '/').toLowerCase();
    if (normalized === 'index.html' || normalized.endsWith('/index.html')) {
      if (!indexEntryName || normalized === 'index.html') indexEntryName = entry.name;
    } else if (normalized.endsWith('.html') || normalized.endsWith('.htm')) {
      if (!fallbackHtmlEntryName) fallbackHtmlEntryName = entry.name;
    } else if (normalized.endsWith('.css')) {
      if (normalized === 'styles.css' || normalized.endsWith('/styles.css')) {
        cssEntryNames.unshift(entry.name);
      } else {
        cssEntryNames.push(entry.name);
      }
    } else if (normalized.endsWith('.js')) {
      if (normalized === 'script.js' || normalized.endsWith('/script.js')) {
        jsEntryNames.unshift(entry.name);
      } else {
        jsEntryNames.push(entry.name);
      }
    } else if (normalized.endsWith('.pdf')) {
      if (normalized.includes('invoice')) {
        pdfEntryNames.unshift(entry.name);
      } else {
        pdfEntryNames.push(entry.name);
      }
    } else if (
      normalized === 'rakitendw-data.json' ||
      normalized.endsWith('/rakitendw-data.json')
    ) {
      if (!dataJsonEntryName || normalized === 'rakitendw-data.json') {
        dataJsonEntryName = entry.name;
      }
    }
  }

  const chosenHtmlEntry = indexEntryName || fallbackHtmlEntryName;
  if (!dataJsonEntryName && !chosenHtmlEntry) {
    throw new Error(
      en
        ? 'This ZIP file does not contain website files (index.html) or RakitenDW data that can be loaded into the builder. Please upload the original website ZIP from Admin.'
        : 'File ZIP ini tidak berisi berkas website (index.html) atau data RakitenDW yang bisa dimuat ke builder. Pastikan Anda mengunggah file ZIP website asli dari Admin.'
    );
  }

  const [indexHtmlText, cssParts, jsParts, dataJsonText, assetResult] = await Promise.all([
    chosenHtmlEntry ? archive.file(chosenHtmlEntry)?.async('string').catch(() => '') : Promise.resolve(''),
    Promise.all(
      cssEntryNames.map((name) => archive.file(name)?.async('string').catch(() => '') || '')
    ),
    Promise.all(
      jsEntryNames.map((name) => archive.file(name)?.async('string').catch(() => '') || '')
    ),
    dataJsonEntryName
      ? archive.file(dataJsonEntryName)?.async('string').catch(() => '')
      : Promise.resolve(''),
    buildZipImageAssetMap(entries, sourceName),
  ]);

  const safeHtml = indexHtmlText || '';
  const safeCss = cssParts.filter(Boolean).join('\n');
  const safeScript = jsParts.filter(Boolean).join('\n');
  const { assetMap, uniqueImageCount } = assetResult;

  let parsedDoc: Document | null = null;
  let inlineStyles = '';
  let inlineScripts = '';
  if (safeHtml && typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      parsedDoc = parser.parseFromString(safeHtml, 'text/html');
      inlineStyles = Array.from(parsedDoc.querySelectorAll('style'))
        .map((s) => s.textContent || '')
        .join('\n');
      inlineScripts = Array.from(parsedDoc.querySelectorAll('script'))
        .map((s) => s.textContent || '')
        .join('\n');
    } catch {
      parsedDoc = null;
    }
  }

  const combinedCss = `${inlineStyles}\n${safeCss}`;
  let detectedWebsiteName = safeHtml ? extractTitleFromHtml(safeHtml) : '';
  if (!detectedWebsiteName) {
    detectedWebsiteName = guessSiteNameFromZipFilename(sourceName || file.name);
  }

  let detectedTrack = detectTrackFromZip(sourceName || file.name, safeHtml, safeScript);
  let detectedWaDigits = detectWaFromZip(sourceName || file.name, safeHtml, safeScript);

  let extractedSite: AnySiteData | null = null;
  let extractionSource: 'json' | 'html-js' = 'html-js';
  let detectedProfessionalRevision: ProfessionalRevisionCodeInfo | undefined;

  // 1. Canonical rakitendw-data.json (100% lossless round-trip, zero preset leakage)
  if (dataJsonText) {
    try {
      const parsed = JSON.parse(dataJsonText) as
        | { site?: Record<string, unknown>; professionalRevision?: { code?: string } }
        | Record<string, unknown>;
      if (
        parsed &&
        typeof parsed === 'object' &&
        'professionalRevision' in parsed &&
        parsed.professionalRevision &&
        typeof parsed.professionalRevision === 'object' &&
        typeof (parsed.professionalRevision as { code?: unknown }).code === 'string'
      ) {
        const verified = parseAndVerifyProfessionalCode(
          (parsed.professionalRevision as { code: string }).code
        );
        if (verified) {
          detectedProfessionalRevision = verified;
        }
      }
      const rawSite =
        parsed &&
        typeof parsed === 'object' &&
        'site' in parsed &&
        parsed.site &&
        typeof parsed.site === 'object'
          ? (parsed.site as Record<string, unknown>)
          : (parsed as Record<string, unknown>);
      const hydrated = hydrateSiteFromCanonicalJson(
        rawSite,
        assetMap,
        parsedDoc,
        combinedCss,
        inlineScripts || safeScript
      );
      if (hydrated) {
        extractedSite = hydrated;
        detectedTrack = hydrated.track;
        extractionSource = 'json';
      }
    } catch {
      // Fall through to HTML + JS parser
    }
  }

  // Detect Professional special revision code from Invoice PDF inside the ZIP (if not yet found in JSON)
  if (!detectedProfessionalRevision && pdfEntryNames.length > 0) {
    for (const pdfName of pdfEntryNames) {
      try {
        const pdfBytes = await archive.file(pdfName)?.async('uint8array');
        if (!pdfBytes || pdfBytes.length === 0) continue;
        const latin1Text = new TextDecoder('latin1').decode(pdfBytes);
        const found = extractValidProfessionalCodeFromText(latin1Text);
        if (found) {
          detectedProfessionalRevision = found;
          break;
        }
      } catch {
        // Ignore unreadable PDF
      }
    }
  }

  // 2. Legacy ZIP path: parse index.html + styles.css + script.js + assets/* (zero preset leakage)
  if (!extractedSite && parsedDoc) {
    try {
      if (detectedTrack === 'corporate') {
        extractedSite = parseCorporateFromDomAndScript(
          parsedDoc,
          combinedCss,
          inlineScripts,
          safeScript,
          assetMap,
          detectedWebsiteName,
          detectedWaDigits
        );
      } else if (detectedTrack === 'personal') {
        extractedSite = parsePersonalFromDomAndScript(
          parsedDoc,
          combinedCss,
          inlineScripts,
          safeScript,
          assetMap,
          detectedWebsiteName,
          detectedWaDigits
        );
      } else {
        extractedSite = parseUmkmFromDomAndScript(
          parsedDoc,
          combinedCss,
          inlineScripts,
          safeScript,
          assetMap,
          detectedWebsiteName,
          detectedWaDigits
        );
      }
      extractionSource = 'html-js';
    } catch {
      extractedSite = null;
    }
  }

  if (!extractedSite) {
    throw new Error(
      en
        ? 'Website data inside the ZIP file could not be read. Please upload a complete ZIP archive generated by RakitenDW.'
        : 'Data website di dalam file ZIP tidak dapat dibaca. Pastikan Anda mengunggah file ZIP hasil RakitenDW yang utuh.'
    );
  }

  // Sync detected website name & WA digits from extracted site
  if (extractedSite.track === 'corporate' && extractedSite.companyName) {
    detectedWebsiteName = extractedSite.companyName;
  } else if (extractedSite.track === 'personal' && extractedSite.fullName) {
    detectedWebsiteName = extractedSite.fullName;
  } else if (extractedSite.track === 'umkm' && extractedSite.businessName) {
    detectedWebsiteName = extractedSite.businessName;
  }
  const siteWaNorm = normalizeWhatsAppNumber(extractedSite.whatsapp.phoneNumber || '');
  if (siteWaNorm) {
    detectedWaDigits = siteWaNorm;
  }

  const itemSummary = getSiteItemSummary(extractedSite, lang);
  const totalLoadedImages = Math.max(countLoadedImagesInSite(extractedSite), uniqueImageCount);
  const extractedSummary =
    totalLoadedImages > 0
      ? `${itemSummary} · ${totalLoadedImages} ${en ? 'photos loaded' : 'foto dimuat'}`
      : itemSummary;

  return {
    file,
    originalFilename: file.name,
    sizeBytes: file.size,
    fileCount: entries.length,
    hasIndexHtml: Boolean(chosenHtmlEntry),
    detectedWebsiteName,
    detectedTrack,
    detectedWaDigits,
    extractedSite,
    extractionSource,
    extractedSummary,
    detectedProfessionalRevision,
  };
}

export function buildRevisionZipFilename(originalFilename: string): string {
  const cleanName = (originalFilename || '')
    .trim()
    .replace(/^.*[\\/]/, '')
    .replace(/[\r\n\t\0<>:"|?*]+/g, '')
    .trim();
  const stem = cleanName.replace(/\.zip$/i, '').trim() || 'website';
  return `${stem}-revisi.zip`;
}

export interface BuildRevisionZipOptions {
  site: AnySiteData;
  waDigits: string;
  websiteName: string;
  customerName: string;
  trackName: string;
  revisionCount: number;
  revisionNotes: string;
  receiptNumber: string;
  paymentMethod: string;
  totalFormatted: string;
  paymentProofJpg?: Blob;
  invoicePdf?: { blob: Blob; filename: string };
  professionalRevision?: ProfessionalRevisionZipMeta;
  overrideFilename?: string;
  lang?: 'id' | 'en';
}

export async function buildRevisionSubmissionZip(
  sourceZipFile: File,
  options: BuildRevisionZipOptions
): Promise<{
  blob: Blob;
  filename: string;
  proofFilename: string;
  invoiceFilename?: string;
}> {
  const filename =
    options.overrideFilename?.trim() || buildRevisionZipFilename(sourceZipFile.name);
  const proofFilename = options.paymentProofJpg
    ? filename.replace(/\.zip$/i, '.jpg')
    : 'GRATIS-KUOTA-REVISI';

  const isEn = options.lang === 'en';
  const notesContent = isEn
    ? [
        '=== WEBSITE REVISION REQUEST — RakitenDW.web.id ===',
        `Submitted At      : ${new Date().toLocaleString('en-US')}`,
        `Customer Name     : ${options.customerName || '-'}`,
        `WhatsApp Number   : +${options.waDigits || '-'}`,
        `Website Name      : ${options.websiteName || '-'}`,
        `Category Track    : ${options.trackName}`,
        `Revision Count    : ${options.revisionCount}x Changes`,
        `Total Payment     : ${options.totalFormatted}`,
        `Payment Method    : ${options.paymentMethod}`,
        `Receipt Number    : ${options.receiptNumber || '-'}`,
        ...(options.professionalRevision
          ? [
              `Special Rev. Code : ${options.professionalRevision.code}`,
              `Quota Package     : ${
                options.professionalRevision.plan === 'ekonomis'
                  ? `Ekonomis Plan (${options.professionalRevision.durationYears ?? 3} Years)`
                  : `Professional Plan (${options.professionalRevision.durationYears ?? 1} Year${(options.professionalRevision.durationYears ?? 1) > 1 ? 's' : ''})`
              }`,
              `Quota Used        : ${options.professionalRevision.usedCount} / ${options.professionalRevision.maxCount} (${Math.max(0, options.professionalRevision.maxCount - options.professionalRevision.usedCount)}x remaining)`,
              ...(options.professionalRevision.expiresAtIso
                ? [`Valid Until       : ${options.professionalRevision.expiresAtIso.slice(0, 10)}`]
                : []),
            ]
          : []),
        `Source ZIP File   : ${sourceZipFile.name}`,
        `Payment Proof     : ${proofFilename}`,
        ...(options.invoicePdf ? [`Invoice PDF File  : ${options.invoicePdf.filename}`] : []),
        '',
        'Requested Revision Notes:',
        options.revisionNotes.trim() ||
          '(Changes have already been applied directly to the generated website files inside this ZIP package)',
        '',
      ].join('\n')
    : [
        '=== PERMINTAAN REVISI WEBSITE — RakitenDW.web.id ===',
        `Waktu Pengajuan   : ${new Date().toLocaleString('id-ID')}`,
        `Nama Pemesan      : ${options.customerName || '-'}`,
        `No. WhatsApp      : +${options.waDigits || '-'}`,
        `Nama Website      : ${options.websiteName || '-'}`,
        `Kategori Jalur    : ${options.trackName}`,
        `Jumlah Perubahan  : ${options.revisionCount}x Perubahan`,
        `Total Pembayaran  : ${options.totalFormatted}`,
        `Metode Pembayaran : ${options.paymentMethod}`,
        `Nomor Resi        : ${options.receiptNumber || '-'}`,
        ...(options.professionalRevision
          ? [
              `Kode Khusus Revisi: ${options.professionalRevision.code}`,
              `Paket Kuota       : ${
                options.professionalRevision.plan === 'ekonomis'
                  ? `Paket Ekonomis (${options.professionalRevision.durationYears ?? 3} Tahun)`
                  : `Paket Professional (${options.professionalRevision.durationYears ?? 1} Tahun)`
              }`,
              `Kuota Terpakai    : ${options.professionalRevision.usedCount} / ${options.professionalRevision.maxCount} (Sisa ${Math.max(0, options.professionalRevision.maxCount - options.professionalRevision.usedCount)}x)`,
              ...(options.professionalRevision.expiresAtIso
                ? [`Masa Berlaku s/d  : ${options.professionalRevision.expiresAtIso.slice(0, 10)}`]
                : []),
            ]
          : []),
        `File ZIP Sumber   : ${sourceZipFile.name}`,
        `Bukti Pembayaran  : ${proofFilename}`,
        ...(options.invoicePdf ? [`File Invoice PDF  : ${options.invoicePdf.filename}`] : []),
        '',
        'Catatan Perubahan yang Diminta:',
        options.revisionNotes.trim() ||
          '(Perubahan sudah diterapkan langsung pada berkas website hasil builder di dalam paket ZIP ini)',
        '',
      ].join('\n');

  const result = await exportSiteToZip(
    options.site,
    options.waDigits,
    options.websiteName,
    options.paymentProofJpg,
    options.invoicePdf,
    {
      overrideFilename: filename,
      extraTextFiles: [{ name: 'CATATAN-REVISI.txt', content: notesContent }],
      professionalRevision: options.professionalRevision,
      lang: options.lang,
    }
  );

  return {
    blob: result.blob,
    filename: result.filename,
    proofFilename: result.proofFilename || proofFilename,
    invoiceFilename: result.invoiceFilename,
  };
}
