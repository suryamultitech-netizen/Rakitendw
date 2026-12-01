export type AllowedDomainTld = 'biz.id' | 'my.id' | 'id' | 'com';

const ALLOWED_TLDS = new Set<AllowedDomainTld>(['biz.id', 'my.id', 'id', 'com']);
const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;
const CACHE_TTL_MS = 60 * 1000;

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
  const candidates = [`${base}id`, `${base}-official`, `${base}store`, `web-${base}`]
    .map((c) => c.replace(/^-+|-+$/g, '').replace(/--+/g, '-'))
    .filter((c) => c !== label && DOMAIN_LABEL_REGEX.test(c) && !c.startsWith('xn--'));
  return Array.from(new Set(candidates))
    .slice(0, 3)
    .map((c) => `${c}.${tld}`);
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

async function checkDnsOverHttpsFallback(domain: string): Promise<boolean | null> {
  try {
    const resp = await fetchWithTimeout(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=NS`,
      5000
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as { Answer?: unknown[] };
    if (Array.isArray(json.Answer) && json.Answer.length > 0) {
      return false; // Definitely taken
    }
    return null;
  } catch {
    return null;
  }
}

export async function checkDomainAvailabilityClient(
  rawName: string,
  rawTld: string
): Promise<DomainAvailabilityResult> {
  const tld = rawTld.trim().toLowerCase().replace(/^\.+/, '') as AllowedDomainTld;
  if (!ALLOWED_TLDS.has(tld)) {
    throw new Error('Ekstensi domain harus salah satu dari .biz.id, .my.id, .id, atau .com.');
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

  const rdapBase =
    tld === 'com'
      ? 'https://rdap.verisign.com/com/v1/domain/'
      : 'https://rdap.pandi.id/rdap/domain/';
  const rdapUrl = `${rdapBase}${encodeURIComponent(domain)}`;
  const sourceLabel = tld === 'com' ? 'Verisign RDAP' : 'PANDI RDAP';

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

  // Fallback to Google DNS-over-HTTPS if RDAP is transiently busy
  const dohTaken = await checkDnsOverHttpsFallback(domain);
  if (dohTaken === false) {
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

  throw new Error(
    'Server pengecekan domain registri sedang sibuk. Silakan tekan tombol Cek Domain beberapa saat lagi.'
  );
}
