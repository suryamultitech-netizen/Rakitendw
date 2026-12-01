import { CORPORATE_PRESETS, PERSONAL_PRESETS, UMKM_PRESETS } from '../data/presets';

const SAMPLE_VALUES = new Set<string>();

function collectPresetStrings(node: unknown): void {
  if (typeof node === 'string') {
    const trimmed = node.trim();
    if (trimmed.length > 0) {
      SAMPLE_VALUES.add(trimmed);
    }
    return;
  }
  if (typeof node === 'number') {
    if (Number.isFinite(node) && node !== 0) {
      SAMPLE_VALUES.add(String(node));
    }
    return;
  }
  if (Array.isArray(node)) {
    // Also capture comma-separated list inputs (e.g. skills, inquiryTopics)
    if (node.length > 0 && node.every((item) => typeof item === 'string')) {
      const joined = (node as string[]).map((s) => s.trim()).filter(Boolean).join(', ');
      if (joined) SAMPLE_VALUES.add(joined);
    }
    for (const item of node) {
      collectPresetStrings(item);
    }
    return;
  }
  if (node && typeof node === 'object') {
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      if (key === 'id' || key === 'track' || key === 'theme' || key.endsWith('Image') || key === 'image' || key === 'avatarImage' || key === 'qrisImage') {
        continue;
      }
      collectPresetStrings(val);
    }
  }
}

let initialized = false;

function ensureInitialized(): void {
  if (initialized) return;
  initialized = true;
  for (const preset of UMKM_PRESETS) collectPresetStrings(preset.data);
  for (const preset of CORPORATE_PRESETS) collectPresetStrings(preset.data);
  for (const preset of PERSONAL_PRESETS) collectPresetStrings(preset.data);
}

export function isPresetSampleValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  ensureInitialized();
  return SAMPLE_VALUES.has(trimmed);
}
