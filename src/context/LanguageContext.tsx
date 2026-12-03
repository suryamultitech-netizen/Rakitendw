import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type AppLanguage = 'id' | 'en';

const STORAGE_KEY = 'rakitendw_lang_override';

interface LanguageContextValue {
  lang: AppLanguage;
  isIndonesian: boolean;
  isEnglish: boolean;
  hasManualOverride: boolean;
  detectedCountry: string | null;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readStoredOverride(): AppLanguage | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'id' || val === 'en') return val;
    return null;
  } catch {
    return null;
  }
}

function getInitialFallbackLanguage(): AppLanguage {
  const stored = readStoredOverride();
  if (stored) return stored;
  try {
    const navLang = (navigator.language || '').toLowerCase();
    if (navLang.startsWith('id') || navLang.startsWith('in')) {
      return 'id';
    }
    if (navLang) {
      return 'en';
    }
  } catch {
    // Ignore navigator access errors
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [hasManualOverride, setHasManualOverride] = useState<boolean>(() =>
    readStoredOverride() !== null
  );
  const [lang, setLangState] = useState<AppLanguage>(() => getInitialFallbackLanguage());
  const [detectedCountry, setDetectedCountry] = useState<string | null>(null);

  // Keep <html lang="..."> and browser tab title synced with active UI language
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'en'
        ? 'RakitenDW — SME, Corporate & Personal Branding Website Builder'
        : 'RakitenDW — Pembuat Website UMKM, Corporate & Personal Branding';
  }, [lang]);

  // Auto-detect country from user IP on initial load unless user manually selected a language
  useEffect(() => {
    if (readStoredOverride() !== null) return;

    let cancelled = false;
    const controller = new AbortController();

    fetch('/api/locale', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { countryCode?: string | null; language?: string } | null) => {
        if (cancelled || !data) return;
        // Re-check localStorage in case user clicked language toggle while request was in flight
        if (readStoredOverride() !== null) return;
        if (typeof data.countryCode === 'string' && data.countryCode.trim()) {
          setDetectedCountry(data.countryCode.trim().toUpperCase());
        }
        if (data.language === 'id' || data.language === 'en') {
          setLangState(data.language);
        }
      })
      .catch(() => {
        // Keep fallback language silently if offline
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  function setLang(next: AppLanguage) {
    setLangState(next);
    setHasManualOverride(true);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  function toggleLang() {
    setLang(lang === 'id' ? 'en' : 'id');
  }

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isIndonesian: lang === 'id',
        isEnglish: lang === 'en',
        hasManualOverride,
        detectedCountry,
        setLang,
        toggleLang,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'id',
      isIndonesian: true,
      isEnglish: false,
      hasManualOverride: false,
      detectedCountry: null,
      setLang: () => undefined,
      toggleLang: () => undefined,
    };
  }
  return ctx;
}
