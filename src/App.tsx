import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, X } from 'lucide-react';
import type {
  ActiveWorkspaceTab,
  AnySiteData,
  CorporateSiteData,
  PersonalSiteData,
  UmkmSiteData,
  WebsiteTrack,
} from './types/site';
import {
  CORPORATE_PRESETS,
  LEGACY_IMAGE_PATH_MAP,
  PERSONAL_PRESETS,
  TRACK_BY_ID,
  UMKM_PRESETS,
} from './data/presets';
import { getSiteTitle } from './lib/siteGenerator';
import { isPresetSampleValue } from './lib/sampleText';
import { LandingSelector } from './components/LandingSelector';
import { TopBar } from './components/TopBar';
import { BottomFreezeBar } from './components/BottomFreezeBar';

const PdfUploadPanel = lazy(() =>
  import('./components/PdfUploadPanel').then((m) => ({ default: m.PdfUploadPanel }))
);
const StatementsForm = lazy(() =>
  import('./components/StatementsForm').then((m) => ({ default: m.StatementsForm }))
);
const CorporateQuestionnaire = lazy(() =>
  import('./components/CorporateQuestionnaire').then((m) => ({ default: m.CorporateQuestionnaire }))
);
const PersonalQuestionnaire = lazy(() =>
  import('./components/PersonalQuestionnaire').then((m) => ({ default: m.PersonalQuestionnaire }))
);
const WhatsAppSettingsPanel = lazy(() =>
  import('./components/WhatsAppSettingsPanel').then((m) => ({ default: m.WhatsAppSettingsPanel }))
);
const ZipInspectorPanel = lazy(() =>
  import('./components/ZipInspectorPanel').then((m) => ({ default: m.ZipInspectorPanel }))
);
const LivePreviewPane = lazy(() =>
  import('./components/LivePreviewPane').then((m) => ({ default: m.LivePreviewPane }))
);

function WorkspacePanelFallback() {
  return (
    <div className="py-12 flex items-center justify-center text-xs text-slate-500">
      Memuat ruang kerja...
    </div>
  );
}

const STORAGE_KEYS: Record<WebsiteTrack, string> = {
  umkm: 'rakitendw_draft_umkm_v2',
  corporate: 'rakitendw_draft_corporate_v2',
  personal: 'rakitendw_draft_personal_v2',
};

function parseRouteFromPath(pathname: string): WebsiteTrack | null {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase();
  if (normalized === '/umkm') return 'umkm';
  if (normalized === '/corporate') return 'corporate';
  if (normalized === '/personal') return 'personal';
  return null;
}

function loadDraft<T extends AnySiteData>(track: WebsiteTrack, fallback: T): T {
  try {
    let raw = localStorage.getItem(STORAGE_KEYS[track]);
    if (raw) {
      if (raw.includes('/src/assets/images/')) {
        for (const [legacyPath, nextPath] of Object.entries(LEGACY_IMAGE_PATH_MAP)) {
          raw = raw.split(legacyPath).join(nextPath);
        }
      }
      const parsed = JSON.parse(raw) as Partial<T>;
      if (parsed && parsed.track === track && parsed.whatsapp) {
        const merged = {
          ...fallback,
          ...parsed,
          whatsapp: {
            ...fallback.whatsapp,
            ...(parsed.whatsapp as Record<string, unknown>),
          },
        } as T;
        if (merged.track === 'umkm' && fallback.track === 'umkm' && !merged.paymentInfo) {
          merged.paymentInfo = fallback.paymentInfo;
        }
        return merged;
      }
    }
  } catch {
    // Fallback to default preset
  }
  return fallback;
}

export default function App() {
  const [activeTrack, setActiveTrack] = useState<WebsiteTrack | null>(() =>
    parseRouteFromPath(window.location.pathname)
  );
  const [activeTab, setActiveTab] = useState<ActiveWorkspaceTab>('statements');

  // Independent draft state per website track
  const [umkmSite, setUmkmSite] = useState<UmkmSiteData>(() =>
    loadDraft('umkm', UMKM_PRESETS[0].data)
  );
  const [corporateSite, setCorporateSite] = useState<CorporateSiteData>(() =>
    loadDraft('corporate', CORPORATE_PRESETS[0].data)
  );
  const [personalSite, setPersonalSite] = useState<PersonalSiteData>(() =>
    loadDraft('personal', PERSONAL_PRESETS[0].data)
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewFocus, setPreviewFocus] = useState<{ sectionId: string; seq: number } | null>(null);
  const editorSectionRef = useRef<HTMLElement>(null);

  function focusPreviewSection(sectionId: string) {
    setPreviewFocus((prev) => ({ sectionId, seq: (prev?.seq ?? 0) + 1 }));
  }

  // Mark untouched preset example values in form inputs/textareas as gray until user edits them
  useEffect(() => {
    const root = editorSectionRef.current;
    if (!root) return;

    const TEXT_INPUT_TYPES = new Set(['', 'text', 'tel', 'email', 'url', 'search', 'number']);

    const syncField = (el: HTMLInputElement | HTMLTextAreaElement) => {
      if (el instanceof HTMLInputElement && !TEXT_INPUT_TYPES.has((el.type || '').toLowerCase())) {
        return;
      }
      if (isPresetSampleValue(el.value)) {
        el.dataset.sample = 'true';
      } else {
        delete el.dataset.sample;
      }
    };

    const syncAll = () => {
      const fields = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        'input, textarea'
      );
      fields.forEach(syncField);
    };

    const handleInput = (e: Event) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        syncField(target);
      }
    };

    syncAll();
    const rafId = window.requestAnimationFrame(syncAll);
    root.addEventListener('input', handleInput, true);
    const observer = new MutationObserver(() => syncAll());
    observer.observe(root, { childList: true, subtree: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      root.removeEventListener('input', handleInput, true);
      observer.disconnect();
    };
  }, [activeTrack, activeTab, umkmSite, corporateSite, personalSite]);

  // Sync browser back/forward navigation
  useEffect(() => {
    function onPopState() {
      setActiveTrack(parseRouteFromPath(window.location.pathname));
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Persist independent drafts per track
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.umkm, JSON.stringify(umkmSite));
    } catch {
      // Ignore storage quota errors
    }
  }, [umkmSite]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.corporate, JSON.stringify(corporateSite));
    } catch {
      // Ignore storage quota errors
    }
  }, [corporateSite]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.personal, JSON.stringify(personalSite));
    } catch {
      // Ignore storage quota errors
    }
  }, [personalSite]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  function navigateToTrack(
    track: WebsiteTrack | null,
    initialOptions?: { name?: string; theme?: UmkmSiteData['theme'] }
  ) {
    if (track && initialOptions) {
      if (track === 'umkm') {
        setUmkmSite((prev) => ({
          ...prev,
          businessName: initialOptions.name || prev.businessName,
          theme: initialOptions.theme || prev.theme,
        }));
      } else if (track === 'corporate') {
        setCorporateSite((prev) => ({
          ...prev,
          companyName: initialOptions.name || prev.companyName,
          theme: initialOptions.theme || prev.theme,
        }));
      } else if (track === 'personal') {
        setPersonalSite((prev) => ({
          ...prev,
          fullName: initialOptions.name || prev.fullName,
          theme: initialOptions.theme || prev.theme,
        }));
      }
    }

    const nextPath = track ? TRACK_BY_ID[track].route : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ track }, '', nextPath);
    }
    setActiveTrack(track);
    setActiveTab('statements');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  if (!activeTrack) {
    return (
      <LandingSelector
        onSelectTrack={(track, initialOptions) => navigateToTrack(track, initialOptions)}
      />
    );
  }

  const currentSite: AnySiteData =
    activeTrack === 'corporate'
      ? corporateSite
      : activeTrack === 'personal'
        ? personalSite
        : umkmSite;

  function setCurrentSite(next: AnySiteData) {
    if (next.track === 'corporate') setCorporateSite(next);
    else if (next.track === 'personal') setPersonalSite(next);
    else setUmkmSite(next);
  }

  function handleApplyPreset(presetId: string) {
    if (activeTrack === 'corporate') {
      const found = CORPORATE_PRESETS.find((p) => p.id === presetId);
      if (found) {
        setCorporateSite(found.data);
        setToastMessage(`Contoh "${found.label}" berhasil dimuat.`);
      }
      return;
    }
    if (activeTrack === 'personal') {
      const found = PERSONAL_PRESETS.find((p) => p.id === presetId);
      if (found) {
        setPersonalSite(found.data);
        setToastMessage(`Contoh "${found.label}" berhasil dimuat.`);
      }
      return;
    }
    const found = UMKM_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setUmkmSite(found.data);
      setToastMessage(`Contoh "${found.label}" berhasil dimuat.`);
    }
  }

  const trackMeta = TRACK_BY_ID[activeTrack];
  const workspaceTabs: { id: ActiveWorkspaceTab; num: string; label: string }[] = [
    { id: 'pdf', num: '01', label: 'Unggah PDF' },
    { id: 'statements', num: '02', label: `Kuesioner ${trackMeta.name}` },
    { id: 'whatsapp', num: '03', label: 'WhatsApp' },
    { id: 'zip', num: '04', label: 'Finalisasi' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0B1220]">
      <TopBar onBackToLanding={() => navigateToTrack(null)} />

      <main className="flex-1 max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12">
        {/* Left Independent Track Studio Editor */}
        <section
          ref={editorSectionRef}
          aria-label={`Ruang kerja ${trackMeta.name}`}
          className="lg:col-span-5 xl:col-span-5 px-4 sm:px-6 lg:px-8 py-5 lg:py-6 lg:h-[calc(100vh-6.15rem)] lg:overflow-y-auto bg-white"
        >
          {/* Context Bar (Track Switcher Buttons Removed) */}
          <div className="mb-4 pb-3.5 border-b border-slate-200/80 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigateToTrack(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1B5DA8] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ganti Kategori</span>
            </button>

            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="font-mono font-bold text-[#F16A1B] tabular-nums">
                {trackMeta.indexLabel}
              </span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-bold text-[#0B1220] truncate" style={{ fontFamily: 'var(--font-display)' }}>
                Ruang Kerja {trackMeta.name}
              </span>
            </div>
          </div>

          {/* Iconic Numbered Workspace Step Rail */}
          <div className="mb-6">
            <div
              role="tablist"
              aria-label="Tahapan penyusunan website"
              className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 p-1.5 rounded-xl bg-[#F1F5F9] border border-slate-200/80 overflow-x-auto"
            >
              {workspaceTabs.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(item.id);
                      if (item.id === 'whatsapp') {
                        if (activeTrack === 'corporate') focusPreviewSection('penawaran');
                        else if (activeTrack === 'personal') focusPreviewSection('kolaborasi');
                        else focusPreviewSection('pembayaran');
                      }
                    }}
                    className={`flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-[background-color,color,box-shadow] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B5DA8] ${
                      active
                        ? 'bg-[#0B1220] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#0B1220] hover:bg-white/80'
                    }`}
                  >
                    <span
                      className={`font-mono text-[11px] font-bold tabular-nums ${
                        active ? 'text-[#FF8A47]' : 'text-[#1B5DA8]'
                      }`}
                    >
                      {item.num}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Suspense fallback={<WorkspacePanelFallback />}>
            {activeTab === 'pdf' && (
              <PdfUploadPanel
                currentSite={currentSite}
                onApplyExtractedSite={(nextSite) => {
                  setCurrentSite(nextSite);
                  setToastMessage(
                    `Data "${getSiteTitle(nextSite)}" berhasil diekstrak ke jalur ${trackMeta.name}.`
                  );
                }}
                onGoToStatements={() => setActiveTab('statements')}
                onGoToWhatsApp={() => setActiveTab('whatsapp')}
              />
            )}

            {activeTab === 'statements' && activeTrack === 'umkm' && (
              <StatementsForm
                site={umkmSite}
                onChange={setUmkmSite}
                onApplyPreset={handleApplyPreset}
                onFocusPreviewSection={focusPreviewSection}
              />
            )}

            {activeTab === 'statements' && activeTrack === 'corporate' && (
              <CorporateQuestionnaire
                site={corporateSite}
                onChange={setCorporateSite}
                onApplyPreset={handleApplyPreset}
                onFocusPreviewSection={focusPreviewSection}
              />
            )}

            {activeTab === 'statements' && activeTrack === 'personal' && (
              <PersonalQuestionnaire
                site={personalSite}
                onChange={setPersonalSite}
                onApplyPreset={handleApplyPreset}
                onFocusPreviewSection={focusPreviewSection}
              />
            )}

            {activeTab === 'whatsapp' && (
              <WhatsAppSettingsPanel site={currentSite} onChange={setCurrentSite} />
            )}

            {activeTab === 'zip' && <ZipInspectorPanel site={currentSite} />}
          </Suspense>
        </section>

        {/* Right Live Preview Studio Stage */}
        <section
          aria-label={`Contoh Hasil website ${trackMeta.name}`}
          className="lg:col-span-7 xl:col-span-7 lg:sticky lg:top-[62px] lg:h-[calc(100vh-6.15rem)]"
        >
          <Suspense fallback={<WorkspacePanelFallback />}>
            <LivePreviewPane site={currentSite} focusTarget={previewFocus} />
          </Suspense>
        </section>
      </main>

      {/* Frozen Obsidian Bottom Attribution Bar */}
      <BottomFreezeBar />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] bg-[#0B1220] text-white border border-white/12 px-4 py-3 rounded-xl shadow-xl flex items-center justify-between gap-3 text-xs sm:text-sm"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#FF8A47] shrink-0" aria-hidden="true" />
            <span className="truncate">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Tutup notifikasi"
            className="text-slate-400 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
