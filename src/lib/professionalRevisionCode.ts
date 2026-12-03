export const MAX_PROFESSIONAL_FREE_REVISIONS = 5;
export const MAX_EKONOMIS_3Y_FREE_REVISIONS = 5;
export const MAX_PROFESSIONAL_3Y_FREE_REVISIONS = 20;

export type RevisionQuotaTier = 'pro-1y' | 'eko-3y' | 'pro-3y';
export type RevisionPlanId = 'ekonomis' | 'professional';
export type RevisionDurationYears = 1 | 3;

interface TierConfig {
  tier: RevisionQuotaTier;
  codeTag: 'PRO1' | 'EKO3' | 'PRO3';
  planId: RevisionPlanId;
  durationYears: RevisionDurationYears;
  maxCount: number;
  planLabel: string;
  planLabelEn: string;
  shortLabel: string;
  shortLabelEn: string;
}

const TIER_CONFIGS: Record<RevisionQuotaTier, TierConfig> = {
  'pro-1y': {
    tier: 'pro-1y',
    codeTag: 'PRO1',
    planId: 'professional',
    durationYears: 1,
    maxCount: MAX_PROFESSIONAL_FREE_REVISIONS,
    planLabel: 'Paket Professional (1 Tahun)',
    planLabelEn: 'Professional Package (1 Year)',
    shortLabel: 'Pro 1 Tahun',
    shortLabelEn: 'Pro 1 Year',
  },
  'eko-3y': {
    tier: 'eko-3y',
    codeTag: 'EKO3',
    planId: 'ekonomis',
    durationYears: 3,
    maxCount: MAX_EKONOMIS_3Y_FREE_REVISIONS,
    planLabel: 'Paket Ekonomis (3 Tahun)',
    planLabelEn: 'Economy Package (3 Years)',
    shortLabel: 'Ekonomis 3 Tahun',
    shortLabelEn: 'Economy 3 Years',
  },
  'pro-3y': {
    tier: 'pro-3y',
    codeTag: 'PRO3',
    planId: 'professional',
    durationYears: 3,
    maxCount: MAX_PROFESSIONAL_3Y_FREE_REVISIONS,
    planLabel: 'Paket Professional (3 Tahun)',
    planLabelEn: 'Professional Package (3 Years)',
    shortLabel: 'Pro 3 Tahun',
    shortLabelEn: 'Pro 3 Years',
  },
};

const TAG_TO_TIER: Record<string, RevisionQuotaTier> = {
  PRO1: 'pro-1y',
  EKO3: 'eko-3y',
  PRO3: 'pro-3y',
};

const CODE_INTEGRITY_SALT_V1 = 'RDW-PRO-REV-2026-V1';
const CODE_INTEGRITY_SALT_V2 = 'RDW-REV-2026-V2';
const LOCAL_USAGE_STORAGE_KEY = 'rakitendw_pro_revision_usage_v1';

// Legacy V1 (Professional 1 Tahun, 5x gratis, tanpa tanggal kedaluwarsa tersemat)
const V1_CODE_PATTERN = /\bRDW-PRO-([A-Z0-9]{6})-R([0-5])-([0-5])X-([A-F0-9]{4})\b/g;
const V1_EXACT_REGEX = /^RDW-PRO-([A-Z0-9]{6})-R([0-5])-([0-5])X-([A-F0-9]{4})$/;

// V2 (PRO1=5x/1thn, EKO3=5x/3thn, PRO3=20x/3thn, dengan tanggal berlaku E{YYYYMMDD})
const V2_CODE_PATTERN =
  /\bRDW-(PRO1|PRO3|EKO3)-([A-Z0-9]{6})-U(\d{1,2})-S(\d{1,2})-E(\d{8})-([A-F0-9]{4})\b/g;
const V2_EXACT_REGEX =
  /^RDW-(PRO1|PRO3|EKO3)-([A-Z0-9]{6})-U(\d{1,2})-S(\d{1,2})-E(\d{8})-([A-F0-9]{4})$/;

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface ProfessionalRevisionCodeInfo {
  code: string;
  tier: RevisionQuotaTier;
  planId: RevisionPlanId;
  durationYears: RevisionDurationYears;
  planLabel: string;
  planLabelEn: string;
  shortLabel: string;
  shortLabelEn: string;
  seriesId: string;
  usedCount: number;
  remainingCount: number;
  maxCount: number;
  expiresYmd: string | null;
  expiresAtIso: string | null;
  expiresDateFormatted: string;
  expiresDateFormattedEn: string;
  daysRemaining: number | null;
  validitySummary: string;
  validitySummaryEn: string;
  isExpired: boolean;
  isExhausted: boolean;
  isEligible: boolean;
}

export interface ProfessionalRevisionZipMeta {
  plan: RevisionPlanId;
  tier?: RevisionQuotaTier;
  durationYears?: RevisionDurationYears;
  code: string;
  seriesId: string;
  usedCount: number;
  maxCount: number;
  expiresYmd?: string | null;
  expiresAtIso?: string | null;
  domain?: string;
  updatedAt: string;
}

export function getFreeRevisionQuotaForPlan(
  planId: RevisionPlanId,
  billingCycle: '1-tahun' | '3-tahun'
): {
  tier: RevisionQuotaTier;
  maxCount: number;
  durationYears: RevisionDurationYears;
  planLabel: string;
  shortLabel: string;
} | null {
  if (planId === 'ekonomis') {
    if (billingCycle === '3-tahun') {
      const cfg = TIER_CONFIGS['eko-3y'];
      return {
        tier: cfg.tier,
        maxCount: cfg.maxCount,
        durationYears: cfg.durationYears,
        planLabel: cfg.planLabel,
        shortLabel: cfg.shortLabel,
      };
    }
    return null;
  }

  const cfg = billingCycle === '3-tahun' ? TIER_CONFIGS['pro-3y'] : TIER_CONFIGS['pro-1y'];
  return {
    tier: cfg.tier,
    maxCount: cfg.maxCount,
    durationYears: cfg.durationYears,
    planLabel: cfg.planLabel,
    shortLabel: cfg.shortLabel,
  };
}

function hashChecksumHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + ((h1 >>> 16) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  const mixed = ((h1 ^ (h2 >>> 11)) >>> 0) & 0xffff;
  return mixed.toString(16).toUpperCase().padStart(4, '0');
}

function computeChecksumV1(seriesId: string, usedCount: number, remainingCount: number): string {
  return hashChecksumHex(
    `${CODE_INTEGRITY_SALT_V1}|${seriesId}|${usedCount}|${remainingCount}|${MAX_PROFESSIONAL_FREE_REVISIONS}`
  );
}

function computeChecksumV2(
  codeTag: string,
  seriesId: string,
  usedCount: number,
  remainingCount: number,
  maxCount: number,
  expiresYmd: string
): string {
  return hashChecksumHex(
    `${CODE_INTEGRITY_SALT_V2}|${codeTag}|${seriesId}|${usedCount}|${remainingCount}|${maxCount}|${expiresYmd}`
  );
}

function randomSeriesId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function isValidYmd(ymd: string): boolean {
  if (!/^\d{8}$/.test(ymd)) return false;
  const year = Number.parseInt(ymd.slice(0, 4), 10);
  const month = Number.parseInt(ymd.slice(4, 6), 10);
  const day = Number.parseInt(ymd.slice(6, 8), 10);
  if (year < 2020 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

export function computeExpiryYmd(
  durationYears: RevisionDurationYears,
  startDate = new Date()
): string {
  const targetYear = startDate.getFullYear() + durationYears;
  const targetMonth = startDate.getMonth();
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const targetDay = Math.min(startDate.getDate(), lastDayOfTargetMonth);
  const yyyy = String(targetYear).padStart(4, '0');
  const mm = String(targetMonth + 1).padStart(2, '0');
  const dd = String(targetDay).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

function formatYmdIndonesian(ymd: string): string {
  const year = Number.parseInt(ymd.slice(0, 4), 10);
  const month = Number.parseInt(ymd.slice(4, 6), 10);
  const day = Number.parseInt(ymd.slice(6, 8), 10);
  const monthName = MONTHS_ID[month - 1] ?? String(month).padStart(2, '0');
  return `${String(day).padStart(2, '0')} ${monthName} ${year}`;
}

function formatYmdEnglish(ymd: string): string {
  const year = Number.parseInt(ymd.slice(0, 4), 10);
  const month = Number.parseInt(ymd.slice(4, 6), 10);
  const day = Number.parseInt(ymd.slice(6, 8), 10);
  const monthName = MONTHS_EN[month - 1] ?? String(month).padStart(2, '0');
  return `${monthName} ${String(day).padStart(2, '0')}, ${year}`;
}

function formatRemainingDurationId(daysRemaining: number): string {
  if (daysRemaining <= 0) return '0 hari';
  const formattedDays = daysRemaining.toLocaleString('id-ID');
  if (daysRemaining >= 365) {
    const years = Math.floor(daysRemaining / 365);
    const months = Math.floor((daysRemaining % 365) / 30);
    return months > 0
      ? `±${years} tahun ${months} bulan (${formattedDays} hari lagi)`
      : `±${years} tahun (${formattedDays} hari lagi)`;
  }
  if (daysRemaining >= 30) {
    const months = Math.floor(daysRemaining / 30);
    return `±${months} bulan (${formattedDays} hari lagi)`;
  }
  return `${formattedDays} hari lagi`;
}

function formatRemainingDurationEn(daysRemaining: number): string {
  if (daysRemaining <= 0) return '0 days';
  const formattedDays = daysRemaining.toLocaleString('en-US');
  if (daysRemaining >= 365) {
    const years = Math.floor(daysRemaining / 365);
    const months = Math.floor((daysRemaining % 365) / 30);
    const yrLabel = years === 1 ? 'year' : 'years';
    const moLabel = months === 1 ? 'month' : 'months';
    return months > 0
      ? `~${years} ${yrLabel} ${months} ${moLabel} (${formattedDays} days left)`
      : `~${years} ${yrLabel} (${formattedDays} days left)`;
  }
  if (daysRemaining >= 30) {
    const months = Math.floor(daysRemaining / 30);
    const moLabel = months === 1 ? 'month' : 'months';
    return `~${months} ${moLabel} (${formattedDays} days left)`;
  }
  return `${formattedDays} ${daysRemaining === 1 ? 'day' : 'days'} left`;
}

function evaluateExpiry(
  expiresYmd: string | null,
  now = new Date()
): {
  expiresAtIso: string | null;
  expiresDateFormatted: string;
  expiresDateFormattedEn: string;
  daysRemaining: number | null;
  isExpired: boolean;
  validitySummary: string;
  validitySummaryEn: string;
} {
  if (!expiresYmd || !isValidYmd(expiresYmd)) {
    return {
      expiresAtIso: null,
      expiresDateFormatted: 'Selama kuota tersedia',
      expiresDateFormattedEn: 'While quota remains',
      daysRemaining: null,
      isExpired: false,
      validitySummary: 'Masih berlaku selama sisa kuota revisi tersedia',
      validitySummaryEn: 'Valid while remaining revision quota is available',
    };
  }

  const year = Number.parseInt(expiresYmd.slice(0, 4), 10);
  const month = Number.parseInt(expiresYmd.slice(4, 6), 10);
  const day = Number.parseInt(expiresYmd.slice(6, 8), 10);
  const endOfExpiryDay = new Date(year, month - 1, day, 23, 59, 59, 999);
  const diffMs = endOfExpiryDay.getTime() - now.getTime();
  const formattedDate = formatYmdIndonesian(expiresYmd);
  const formattedDateEn = formatYmdEnglish(expiresYmd);

  if (diffMs < 0) {
    return {
      expiresAtIso: endOfExpiryDay.toISOString(),
      expiresDateFormatted: formattedDate,
      expiresDateFormattedEn: formattedDateEn,
      daysRemaining: 0,
      isExpired: true,
      validitySummary: `Masa berlaku berakhir pada ${formattedDate}`,
      validitySummaryEn: `Validity expired on ${formattedDateEn}`,
    };
  }

  const daysRemaining = Math.max(1, Math.ceil(diffMs / 86_400_000));
  return {
    expiresAtIso: endOfExpiryDay.toISOString(),
    expiresDateFormatted: formattedDate,
    expiresDateFormattedEn: formattedDateEn,
    daysRemaining,
    isExpired: false,
    validitySummary: `Masih berlaku s/d ${formattedDate} (${formatRemainingDurationId(daysRemaining)})`,
    validitySummaryEn: `Valid until ${formattedDateEn} (${formatRemainingDurationEn(daysRemaining)})`,
  };
}

export function buildRevisionCode(
  tier: RevisionQuotaTier,
  seriesId: string,
  usedCount: number,
  expiresYmd: string | null
): ProfessionalRevisionCodeInfo {
  const cfg = TIER_CONFIGS[tier];
  const cleanSeries = seriesId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6).padEnd(6, 'X');
  const clampedUsed = Math.max(0, Math.min(cfg.maxCount, Math.round(usedCount)));
  const remainingCount = cfg.maxCount - clampedUsed;

  const isLegacyV1 = tier === 'pro-1y' && !expiresYmd;
  const normalizedExpiresYmd = isLegacyV1
    ? null
    : expiresYmd && isValidYmd(expiresYmd)
      ? expiresYmd
      : computeExpiryYmd(cfg.durationYears);

  const code =
    isLegacyV1 || !normalizedExpiresYmd
      ? `RDW-PRO-${cleanSeries}-R${clampedUsed}-${remainingCount}X-${computeChecksumV1(
          cleanSeries,
          clampedUsed,
          remainingCount
        )}`
      : `RDW-${cfg.codeTag}-${cleanSeries}-U${clampedUsed}-S${remainingCount}-E${normalizedExpiresYmd}-${computeChecksumV2(
          cfg.codeTag,
          cleanSeries,
          clampedUsed,
          remainingCount,
          cfg.maxCount,
          normalizedExpiresYmd
        )}`;

  const expiry = evaluateExpiry(normalizedExpiresYmd);
  const isExhausted = remainingCount <= 0;

  return {
    code,
    tier: cfg.tier,
    planId: cfg.planId,
    durationYears: cfg.durationYears,
    planLabel: cfg.planLabel,
    planLabelEn: cfg.planLabelEn,
    shortLabel: cfg.shortLabel,
    shortLabelEn: cfg.shortLabelEn,
    seriesId: cleanSeries,
    usedCount: clampedUsed,
    remainingCount,
    maxCount: cfg.maxCount,
    expiresYmd: normalizedExpiresYmd,
    expiresAtIso: expiry.expiresAtIso,
    expiresDateFormatted: expiry.expiresDateFormatted,
    expiresDateFormattedEn: expiry.expiresDateFormattedEn,
    daysRemaining: expiry.daysRemaining,
    validitySummary: expiry.validitySummary,
    validitySummaryEn: expiry.validitySummaryEn,
    isExpired: expiry.isExpired,
    isExhausted,
    isEligible: !expiry.isExpired && !isExhausted,
  };
}

export function buildProfessionalRevisionCode(
  seriesId: string,
  usedCount: number
): ProfessionalRevisionCodeInfo {
  return buildRevisionCode('pro-1y', seriesId, usedCount, null);
}

export function createInitialRevisionCodeForPlan(
  planId: RevisionPlanId,
  billingCycle: '1-tahun' | '3-tahun',
  issuedDate = new Date()
): ProfessionalRevisionCodeInfo | null {
  const quota = getFreeRevisionQuotaForPlan(planId, billingCycle);
  if (!quota) return null;
  const expiresYmd = computeExpiryYmd(quota.durationYears, issuedDate);
  return buildRevisionCode(quota.tier, randomSeriesId(), 0, expiresYmd);
}

export function createInitialProfessionalRevisionCode(
  billingCycle: '1-tahun' | '3-tahun' = '1-tahun'
): ProfessionalRevisionCodeInfo {
  const tier: RevisionQuotaTier = billingCycle === '3-tahun' ? 'pro-3y' : 'pro-1y';
  const cfg = TIER_CONFIGS[tier];
  const expiresYmd = computeExpiryYmd(cfg.durationYears);
  return buildRevisionCode(tier, randomSeriesId(), 0, expiresYmd);
}

function readLocalUsageMap(): Record<string, number> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(LOCAL_USAGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        result[key] = Math.max(0, Math.min(MAX_PROFESSIONAL_3Y_FREE_REVISIONS, Math.round(val)));
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function recordProfessionalRevisionUsage(
  seriesId: string,
  usedCount: number,
  tier: RevisionQuotaTier = 'pro-1y'
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cleanSeries = seriesId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleanSeries.length !== 6) return;
    const maxForTier = TIER_CONFIGS[tier].maxCount;
    const storageKey = `${TIER_CONFIGS[tier].codeTag}:${cleanSeries}`;
    const map = readLocalUsageMap();
    const prev = Math.max(map[storageKey] ?? 0, tier === 'pro-1y' ? (map[cleanSeries] ?? 0) : 0);
    const next = Math.max(prev, Math.min(maxForTier, Math.round(usedCount)));
    map[storageKey] = next;
    if (tier === 'pro-1y') {
      map[cleanSeries] = next;
    }
    localStorage.setItem(LOCAL_USAGE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or restricted context
  }
}

export function parseAndVerifyProfessionalCode(
  rawCode: string,
  applyLocalUsageFloor = true
): ProfessionalRevisionCodeInfo | null {
  const normalized = (rawCode || '').trim().toUpperCase().replace(/\s+/g, '');

  // 1. Try V2 format (PRO1, EKO3, PRO3 with embedded expiry date E{YYYYMMDD})
  const v2Match = V2_EXACT_REGEX.exec(normalized);
  if (v2Match) {
    const codeTag = v2Match[1];
    const seriesId = v2Match[2];
    const usedFromCode = Number.parseInt(v2Match[3], 10);
    const remainingFromCode = Number.parseInt(v2Match[4], 10);
    const expiresYmd = v2Match[5];
    const providedCheck = v2Match[6];

    const tier = TAG_TO_TIER[codeTag];
    if (!tier || !isValidYmd(expiresYmd)) return null;

    const cfg = TIER_CONFIGS[tier];
    if (usedFromCode < 0 || remainingFromCode < 0 || usedFromCode + remainingFromCode !== cfg.maxCount) {
      return null;
    }

    const expectedCheck = computeChecksumV2(
      codeTag,
      seriesId,
      usedFromCode,
      remainingFromCode,
      cfg.maxCount,
      expiresYmd
    );
    if (providedCheck !== expectedCheck) {
      return null;
    }

    let effectiveUsed = usedFromCode;
    if (applyLocalUsageFloor) {
      const localMap = readLocalUsageMap();
      const recordedUsed = localMap[`${codeTag}:${seriesId}`] ?? 0;
      if (recordedUsed > effectiveUsed) {
        effectiveUsed = Math.min(cfg.maxCount, recordedUsed);
      }
    }

    return buildRevisionCode(tier, seriesId, effectiveUsed, expiresYmd);
  }

  // 2. Backwards-compatible V1 format (RDW-PRO-XXXXXX-R0-5X-XXXX)
  const v1Match = V1_EXACT_REGEX.exec(normalized);
  if (!v1Match) return null;

  const seriesId = v1Match[1];
  const usedFromCode = Number.parseInt(v1Match[2], 10);
  const remainingFromCode = Number.parseInt(v1Match[3], 10);
  const providedCheck = v1Match[4];

  if (usedFromCode + remainingFromCode !== MAX_PROFESSIONAL_FREE_REVISIONS) {
    return null;
  }

  const expectedCheck = computeChecksumV1(seriesId, usedFromCode, remainingFromCode);
  if (providedCheck !== expectedCheck) {
    return null;
  }

  let effectiveUsed = usedFromCode;
  if (applyLocalUsageFloor) {
    const localMap = readLocalUsageMap();
    const recordedUsed = Math.max(localMap[`PRO1:${seriesId}`] ?? 0, localMap[seriesId] ?? 0);
    if (recordedUsed > effectiveUsed) {
      effectiveUsed = Math.min(MAX_PROFESSIONAL_FREE_REVISIONS, recordedUsed);
    }
  }

  return buildRevisionCode('pro-1y', seriesId, effectiveUsed, null);
}

export function advanceProfessionalRevisionCode(
  current: ProfessionalRevisionCodeInfo,
  revisionsConsumed: number
): ProfessionalRevisionCodeInfo {
  const step = Math.max(1, Math.min(current.remainingCount, Math.round(revisionsConsumed)));
  const next = buildRevisionCode(
    current.tier,
    current.seriesId,
    current.usedCount + step,
    current.expiresYmd
  );
  recordProfessionalRevisionUsage(next.seriesId, next.usedCount, next.tier);
  return next;
}

export function extractValidProfessionalCodeFromText(
  text: string
): ProfessionalRevisionCodeInfo | null {
  if (!text) return null;
  const upper = text.toUpperCase();
  const candidates: string[] = [];

  for (const m of upper.matchAll(V2_CODE_PATTERN)) {
    candidates.push(m[0]);
  }
  for (const m of upper.matchAll(V1_CODE_PATTERN)) {
    candidates.push(m[0]);
  }

  let best: ProfessionalRevisionCodeInfo | null = null;
  for (const raw of candidates) {
    const verified = parseAndVerifyProfessionalCode(raw, true);
    if (!verified) continue;
    // Prefer highest usedCount if multiple codes exist in historical text
    if (!best || verified.usedCount > best.usedCount) {
      best = verified;
    }
  }
  return best;
}
