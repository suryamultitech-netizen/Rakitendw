export const EKONOMIS_TLDS = [
  'my.id',
  'web.id',
  'biz.id',
  'sch.id',
  'ac.id',
  'or.id',
  'ponpes.id',
  'online',
  'cloud',
  'site',
] as const;

export type EkonomisDomainTld = (typeof EKONOMIS_TLDS)[number];

export const PROFESSIONAL_TLD_GROUPS: ReadonlyArray<{
  label: string;
  tlds: readonly string[];
}> = [
  {
    label: 'Populer & Korporasi',
    tlds: ['com', 'id', 'co.id', 'net', 'org', 'co', 'company', 'group', 'holdings', 'corp'],
  },
  {
    label: 'Teknologi & Modern',
    tlds: ['io', 'ai', 'app', 'dev', 'tech', 'digital', 'systems', 'solutions', 'network', 'software'],
  },
  {
    label: 'Bisnis, Agensi & Profesi',
    tlds: [
      'agency',
      'studio',
      'consulting',
      'pro',
      'capital',
      'ventures',
      'partners',
      'law',
      'clinic',
      'store',
      'shop',
      'biz',
      'info',
      'media',
      'news',
      'tv',
    ],
  },
  {
    label: 'Global & Regional',
    tlds: ['global', 'international', 'asia', 'me', 'xyz', 'cc', 'sg', 'us', 'uk', 'au', 'jp'],
  },
];

export const PROFESSIONAL_TLDS: readonly string[] = PROFESSIONAL_TLD_GROUPS.flatMap(
  (group) => group.tlds
);

export type AllowedDomainTld = string;

const EKONOMIS_TLD_SET = new Set<string>(EKONOMIS_TLDS);
const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;
const VALID_TLD_REGEX = /^[a-z]{2,24}(?:\.[a-z]{2,12})?$/;
const CACHE_TTL_MS = 60 * 1000;

export function isEkonomisTld(rawTld: string): boolean {
  const clean = rawTld.trim().toLowerCase().replace(/^\.+/, '');
  return EKONOMIS_TLD_SET.has(clean);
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
  if (tld === 'org') {
    return {
      url: `https://rdap.publicinterestregistry.org/rdap/domain/${encodeURIComponent(domain)}`,
      source: 'PIR RDAP',
    };
  }
  if (
    tld === 'online' ||
    tld === 'site' ||
    tld === 'store' ||
    tld === 'tech' ||
    tld === 'space' ||
    tld === 'press'
  ) {
    return {
      url: `https://rdap.centralnic.com/${tld}/domain/${encodeURIComponent(domain)}`,
      source: 'CentralNic RDAP',
    };
  }
  if (tld === 'app' || tld === 'dev') {
    return {
      url: `https://pubapi.registry.google/rdap/domain/${encodeURIComponent(domain)}`,
      source: 'Google Registry RDAP',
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
  planScope?: 'ekonomis' | 'professional'
): Promise<DomainAvailabilityResult> {
  const tld = rawTld.trim().toLowerCase().replace(/^\.+/, '');
  if (!isValidTldFormat(tld)) {
    throw new Error('Format ekstensi domain tidak valid (contoh: com, id, co.id, my.id, online).');
  }

  if (planScope === 'ekonomis' && !isEkonomisTld(tld)) {
    throw new Error(
      'Paket Ekonomis hanya mendukung ekstensi .my.id, .web.id, .biz.id, .sch.id, .ac.id, .or.id, .ponpes.id, .online, .cloud, atau .site.'
    );
  }
  if (planScope === 'professional' && isEkonomisTld(tld)) {
    throw new Error(
      `Ekstensi .${tld} termasuk dalam Paket Ekonomis. Untuk Paket Professional, pilih ekstensi domain premium selain daftar Ekonomis (mis. .com, .id, .co.id, .net, .org, .io, .ai).`
    );
  }

  const name = rawName.trim().toLowerCase();
  if (!name || name.length < 3 || name.length > 63) {
    throw new Error('Nama domain harus terdiri dari 3 hingga 63 karakter.');
  }
  if (!DOMAIN_LABEL_REGEX.test(name) || name.startsWith('xn--') || name.includes('--')) {
    throw new Error(
      'Nama domain hanya boleh berisi huruf kecil (a-z), angka (0-9), dan tanda hubung (-) di tengah.'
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
    'Server pengecekan domain registri sedang sibuk. Silakan tekan tombol Cek Domain beberapa saat lagi.'
  );
}
