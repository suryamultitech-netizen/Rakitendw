export interface DomainTldOption {
  tld: string;
  group: 'umum' | 'institusi' | 'profesional';
  description: string;
  descriptionEn: string;
  requiresDocument?: boolean;
}

export const EKONOMIS_TLD_OPTIONS: readonly DomainTldOption[] = [
  {
    tld: 'my.id',
    group: 'umum',
    description: 'Ringkas untuk personal, UMKM & usaha berkembang',
    descriptionEn: 'Compact domain for personal brands, SMEs & growing businesses',
  },
  {
    tld: 'web.id',
    group: 'umum',
    description: 'Website usaha, komunitas & profil online Indonesia',
    descriptionEn: 'Business websites, communities & Indonesian online profiles',
  },
  {
    tld: 'biz.id',
    group: 'umum',
    description: 'Khusus bisnis, toko online & katalog UMKM',
    descriptionEn: 'Built for businesses, online stores & SME product catalogs',
  },
  {
    tld: 'xyz',
    group: 'umum',
    description: 'Simpel, kreatif & populer untuk brand modern',
    descriptionEn: 'Simple, creative & popular choice for modern brands',
  },
  {
    tld: 'ai.id',
    group: 'umum',
    description: 'Inovatif, teknologi & identitas digital Indonesia',
    descriptionEn: 'Innovative, tech-forward & digital identity for Indonesia',
  },
  {
    tld: 'sch.id',
    group: 'institusi',
    description: 'Khusus institusi/organisasi resmi dengan syarat dokumen (Sekolah)',
    descriptionEn: 'Official educational institutions with document verification (Schools)',
    requiresDocument: true,
  },
  {
    tld: 'ac.id',
    group: 'institusi',
    description: 'Khusus institusi/organisasi resmi dengan syarat dokumen (Perguruan Tinggi)',
    descriptionEn: 'Official higher education institutions with document verification (Universities)',
    requiresDocument: true,
  },
  {
    tld: 'or.id',
    group: 'institusi',
    description: 'Khusus institusi/organisasi resmi dengan syarat dokumen (Organisasi/Yayasan)',
    descriptionEn: 'Official organizations or foundations with document verification',
    requiresDocument: true,
  },
  {
    tld: 'ponpes.id',
    group: 'institusi',
    description: 'Khusus institusi/organisasi resmi dengan syarat dokumen (Pondok Pesantren)',
    descriptionEn: 'Official Islamic boarding schools with document verification (Pesantren)',
    requiresDocument: true,
  },
] as const;

export const PROFESSIONAL_TLD_OPTIONS: readonly DomainTldOption[] = [
  {
    tld: 'com',
    group: 'profesional',
    description: 'Standar bisnis & komersial paling populer di dunia',
    descriptionEn: 'The world’s most recognized global business & commercial standard',
  },
  {
    tld: 'id',
    group: 'profesional',
    description: 'Domain resmi Indonesia yang ringkas & prestisius',
    descriptionEn: 'Prestigious, short official Indonesian top-level domain',
  },
  {
    tld: 'net',
    group: 'profesional',
    description: 'Profesional untuk teknologi, jaringan & layanan bisnis',
    descriptionEn: 'Professional choice for tech, networks & business services',
  },
  {
    tld: 'co.id',
    group: 'profesional',
    description: 'Identitas resmi perusahaan & badan usaha di Indonesia',
    descriptionEn: 'Official corporate & registered company domain in Indonesia',
  },
  {
    tld: 'online',
    group: 'profesional',
    description: 'Modern, mudah diingat & fleksibel untuk semua bisnis digital',
    descriptionEn: 'Modern, memorable & versatile for any digital business',
  },
] as const;

export const EKONOMIS_TLDS = [
  'my.id',
  'web.id',
  'biz.id',
  'xyz',
  'ai.id',
  'sch.id',
  'ac.id',
  'or.id',
  'ponpes.id',
] as const;

export const PROFESSIONAL_TLDS = ['com', 'id', 'net', 'co.id', 'online'] as const;

export type EkonomisDomainTld = (typeof EKONOMIS_TLDS)[number];
export type ProfessionalDomainTld = (typeof PROFESSIONAL_TLDS)[number];
export type AllowedDomainTld = string;

const EKONOMIS_TLD_SET = new Set<string>(EKONOMIS_TLDS);
const PROFESSIONAL_TLD_SET = new Set<string>(PROFESSIONAL_TLDS);
const INSTITUTIONAL_TLD_SET = new Set<string>(['sch.id', 'ac.id', 'or.id', 'ponpes.id']);
const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;
const VALID_TLD_REGEX = /^[a-z]{2,24}(?:\.[a-z]{2,12})?$/;
const CACHE_TTL_MS = 60 * 1000;

export function isEkonomisTld(rawTld: string): boolean {
  const clean = rawTld.trim().toLowerCase().replace(/^\.+/, '');
  return EKONOMIS_TLD_SET.has(clean);
}

export function isProfessionalTld(rawTld: string): boolean {
  const clean = rawTld.trim().toLowerCase().replace(/^\.+/, '');
  return PROFESSIONAL_TLD_SET.has(clean);
}

export function isInstitutionalTld(rawTld: string): boolean {
  const clean = rawTld.trim().toLowerCase().replace(/^\.+/, '');
  return INSTITUTIONAL_TLD_SET.has(clean);
}

export function isValidTldFormat(rawTld: string): boolean {
  const clean = rawTld.trim().toLowerCase().replace(/^\.+/, '');
  return VALID_TLD_REGEX.test(clean);
}

const domainCache = new Map<
  string,
  { available: boolean; source: string; expiresAt: number }
>();

export interface DomainAvailabilityResult {
  domain: string;
  name: string;
  tld: AllowedDomainTld;
  available: boolean;
  source: string;
  suggestions: string[];
}

function buildDomainSuggestions(label: string, tld: AllowedDomainTld): string[] {
  const base = label.replace(/-+$/g, '').slice(0, 50);
  const candidates = [`${base}id`, `${base}-official`, `${base}group`, `web-${base}`]
    .map((c) => c.replace(/^-+|-+$/g, '').replace(/--+/g, '-'))
    .filter((c) => c !== label && DOMAIN_LABEL_REGEX.test(c) && !c.startsWith('xn--'));
  return Array.from(new Set(candidates))
    .slice(0, 3)
    .map((c) => `${c}.${tld}`);
}

function resolveRdapEndpoint(domain: string, tld: string): { url: string; source: string } {
  if (tld === 'id' || tld.endsWith('.id')) {
    return {
      url: `https://rdap.pandi.id/rdap/domain/${encodeURIComponent(domain)}`,
      source: 'PANDI RDAP',
    };
  }
  if (tld === 'com' || tld === 'net') {
    return {
      url: `https://rdap.verisign.com/${tld}/v1/domain/${encodeURIComponent(domain)}`,
      source: 'Verisign RDAP',
    };
  }
  if (tld === 'online' || tld === 'xyz') {
    return {
      url: `https://rdap.centralnic.com/${tld}/domain/${encodeURIComponent(domain)}`,
      source: 'CentralNic RDAP',
    };
  }
  return {
    url: `https://rdap.org/domain/${encodeURIComponent(domain)}`,
    source: 'IANA RDAP',
  };
}

async function fetchWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/rdap+json, application/json' },
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(id);
  }
}

async function checkDnsOverHttpsFallback(domain: string): Promise<'taken' | 'available' | null> {
  try {
    const resp = await fetchWithTimeout(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=NS`,
      5000
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as { Status?: number; Answer?: unknown[]; Authority?: unknown[] };
    if (Array.isArray(json.Answer) && json.Answer.length > 0) {
      return 'taken';
    }
    if (json.Status === 3) {
      // NXDOMAIN: domain does not exist in DNS
      return 'available';
    }
    return null;
  } catch {
    return null;
  }
}

export async function checkDomainAvailabilityClient(
  rawName: string,
  rawTld: string,
  planScope?: 'ekonomis' | 'professional',
  lang: 'id' | 'en' = 'id'
): Promise<DomainAvailabilityResult> {
  const en = lang === 'en';
  const tld = rawTld.trim().toLowerCase().replace(/^\.+/, '');
  if (!isValidTldFormat(tld)) {
    throw new Error(
      en
        ? 'Invalid domain extension format (e.g., my.id, com, id, net, co.id).'
        : 'Format ekstensi domain tidak valid (contoh: my.id, com, id, net, co.id).'
    );
  }

  if (planScope === 'ekonomis' && !isEkonomisTld(tld)) {
    throw new Error(
      en
        ? 'The Economy Plan supports .my.id, .web.id, .biz.id, .xyz, .ai.id, .sch.id, .ac.id, .or.id, and .ponpes.id.'
        : 'Paket Ekonomis mendukung ekstensi .my.id, .web.id, .biz.id, .xyz, .ai.id, .sch.id, .ac.id, .or.id, dan .ponpes.id.'
    );
  }
  if (planScope === 'professional' && !isProfessionalTld(tld)) {
    throw new Error(
      en
        ? 'The Professional Plan supports .com, .id, .net, .co.id, and .online.'
        : 'Paket Profesional mendukung ekstensi domain .com, .id, .net, .co.id, dan .online.'
    );
  }

  const name = rawName.trim().toLowerCase();
  if (!name || name.length < 3 || name.length > 63) {
    throw new Error(
      en
        ? 'Domain name must be between 3 and 63 characters long.'
        : 'Nama domain harus terdiri dari 3 hingga 63 karakter.'
    );
  }
  if (!DOMAIN_LABEL_REGEX.test(name) || name.startsWith('xn--') || name.includes('--')) {
    throw new Error(
      en
        ? 'Domain names may only contain lowercase letters (a-z), numbers (0-9), and hyphens (-) in the middle.'
        : 'Nama domain hanya boleh berisi huruf kecil (a-z), angka (0-9), dan tanda hubung (-) di tengah.'
    );
  }

  const domain = `${name}.${tld}`;
  const now = Date.now();
  const cached = domainCache.get(domain);
  if (cached && cached.expiresAt > now) {
    return {
      domain,
      name,
      tld,
      available: cached.available,
      source: cached.source,
      suggestions: cached.available ? [] : buildDomainSuggestions(name, tld),
    };
  }

  const { url: rdapUrl, source: sourceLabel } = resolveRdapEndpoint(domain, tld);

  let status: number | null = null;
  try {
    const resp = await fetchWithTimeout(rdapUrl, 6500);
    status = resp.status;
  } catch {
    status = null;
  }

  if (status === 404) {
    domainCache.set(domain, { available: true, source: sourceLabel, expiresAt: now + CACHE_TTL_MS });
    return {
      domain,
      name,
      tld,
      available: true,
      source: sourceLabel,
      suggestions: [],
    };
  }

  if (status === 200) {
    domainCache.set(domain, { available: false, source: sourceLabel, expiresAt: now + CACHE_TTL_MS });
    return {
      domain,
      name,
      tld,
      available: false,
      source: sourceLabel,
      suggestions: buildDomainSuggestions(name, tld),
    };
  }

  // Fallback to Google DNS-over-HTTPS if RDAP is transiently busy or CORS-restricted for a TLD
  const dohStatus = await checkDnsOverHttpsFallback(domain);
  if (dohStatus === 'taken') {
    domainCache.set(domain, { available: false, source: 'DNS Lookup', expiresAt: now + CACHE_TTL_MS });
    return {
      domain,
      name,
      tld,
      available: false,
      source: 'DNS Lookup',
      suggestions: buildDomainSuggestions(name, tld),
    };
  }
  if (dohStatus === 'available') {
    domainCache.set(domain, { available: true, source: 'DNS Lookup', expiresAt: now + CACHE_TTL_MS });
    return {
      domain,
      name,
      tld,
      available: true,
      source: 'DNS Lookup',
      suggestions: [],
    };
  }

  throw new Error(
    en
      ? 'The domain registry lookup server is busy right now. Please click Check Domain again shortly.'
      : 'Server pengecekan domain registri sedang sibuk. Silakan tekan tombol Cek Domain beberapa saat lagi.'
  );
}
