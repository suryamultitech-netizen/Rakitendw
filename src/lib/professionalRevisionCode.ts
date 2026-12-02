export const MAX_PROFESSIONAL_FREE_REVISIONS = 5;

const CODE_INTEGRITY_SALT = 'RDW-PRO-REV-2026-V1';
const LOCAL_USAGE_STORAGE_KEY = 'rakitendw_pro_revision_usage_v1';
const CODE_PATTERN = /\bRDW-PRO-([A-Z0-9]{6})-R([0-5])-([0-5])X-([A-F0-9]{4})\b/g;
const EXACT_CODE_REGEX = /^RDW-PRO-([A-Z0-9]{6})-R([0-5])-([0-5])X-([A-F0-9]{4})$/;

export interface ProfessionalRevisionCodeInfo {
  code: string;
  seriesId: string;
  usedCount: number;
  remainingCount: number;
  maxCount: number;
  isExhausted: boolean;
}

export interface ProfessionalRevisionZipMeta {
  plan: 'professional';
  code: string;
  seriesId: string;
  usedCount: number;
  maxCount: number;
  domain?: string;
  updatedAt: string;
}

function computeChecksumHex(seriesId: string, usedCount: number, remainingCount: number): string {
  const input = `${CODE_INTEGRITY_SALT}|${seriesId}|${usedCount}|${remainingCount}|${MAX_PROFESSIONAL_FREE_REVISIONS}`;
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

export function buildProfessionalRevisionCode(
  seriesId: string,
  usedCount: number
): ProfessionalRevisionCodeInfo {
  const cleanSeries = seriesId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6).padEnd(6, 'X');
  const clampedUsed = Math.max(0, Math.min(MAX_PROFESSIONAL_FREE_REVISIONS, Math.round(usedCount)));
  const remainingCount = MAX_PROFESSIONAL_FREE_REVISIONS - clampedUsed;
  const check = computeChecksumHex(cleanSeries, clampedUsed, remainingCount);
  const code = `RDW-PRO-${cleanSeries}-R${clampedUsed}-${remainingCount}X-${check}`;
  return {
    code,
    seriesId: cleanSeries,
    usedCount: clampedUsed,
    remainingCount,
    maxCount: MAX_PROFESSIONAL_FREE_REVISIONS,
    isExhausted: remainingCount <= 0,
  };
}

export function createInitialProfessionalRevisionCode(): ProfessionalRevisionCodeInfo {
  return buildProfessionalRevisionCode(randomSeriesId(), 0);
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
        result[key] = Math.max(0, Math.min(MAX_PROFESSIONAL_FREE_REVISIONS, Math.round(val)));
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function recordProfessionalRevisionUsage(seriesId: string, usedCount: number): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cleanSeries = seriesId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleanSeries.length !== 6) return;
    const map = readLocalUsageMap();
    const prev = map[cleanSeries] ?? 0;
    const next = Math.max(prev, Math.min(MAX_PROFESSIONAL_FREE_REVISIONS, Math.round(usedCount)));
    map[cleanSeries] = next;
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
  const match = EXACT_CODE_REGEX.exec(normalized);
  if (!match) return null;

  const seriesId = match[1];
  const usedFromCode = Number.parseInt(match[2], 10);
  const remainingFromCode = Number.parseInt(match[3], 10);
  const providedCheck = match[4];

  if (usedFromCode + remainingFromCode !== MAX_PROFESSIONAL_FREE_REVISIONS) {
    return null;
  }

  const expectedCheck = computeChecksumHex(seriesId, usedFromCode, remainingFromCode);
  if (providedCheck !== expectedCheck) {
    return null;
  }

  let effectiveUsed = usedFromCode;
  if (applyLocalUsageFloor) {
    const localMap = readLocalUsageMap();
    const recordedUsed = localMap[seriesId] ?? 0;
    if (recordedUsed > effectiveUsed) {
      effectiveUsed = recordedUsed;
    }
  }

  return buildProfessionalRevisionCode(seriesId, effectiveUsed);
}

export function advanceProfessionalRevisionCode(
  current: ProfessionalRevisionCodeInfo,
  revisionsConsumed: number
): ProfessionalRevisionCodeInfo {
  const step = Math.max(1, Math.min(current.remainingCount, Math.round(revisionsConsumed)));
  const next = buildProfessionalRevisionCode(current.seriesId, current.usedCount + step);
  recordProfessionalRevisionUsage(next.seriesId, next.usedCount);
  return next;
}

export function extractValidProfessionalCodeFromText(
  text: string
): ProfessionalRevisionCodeInfo | null {
  if (!text) return null;
  const matches = text.toUpperCase().matchAll(CODE_PATTERN);
  let best: ProfessionalRevisionCodeInfo | null = null;
  for (const m of matches) {
    const verified = parseAndVerifyProfessionalCode(m[0], true);
    if (!verified) continue;
    // Prefer highest usedCount if multiple codes exist in historical text
    if (!best || verified.usedCount > best.usedCount) {
      best = verified;
    }
  }
  return best;
}
