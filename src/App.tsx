import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, FolderArchive, PencilLine, X } from 'lucide-react';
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
  PERSONAL_PRESETS,
  TRACK_BY_ID,
  UMKM_PRESETS,
} from './data/presets';
import { getSiteTitle } from './lib/siteGenerator';
import { isPresetSampleValue } from './lib/sampleText';
import { LandingSelector } from './components/LandingSelector';
import { IntroPosterScreen } from './components/IntroPosterScreen';
import { TopBar } from './components/TopBar';
import { BottomFreezeBar } from './components/BottomFreezeBar';
import { PaymentThankYouScreen } from './components/PaymentThankYouScreen';
import type { PaymentCompletionSummary } from './components/ZipInspectorPanel';
import type { InspectedRevisionZip } from './lib/revisionZip';
import { useLanguage } from './context/LanguageContext';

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
  const { isEnglish } = useLanguage();
  return (
    <div className="py-12 flex items-center justify-center text-xs text-slate-500">
      {isEnglish ? 'Loading workspace...' : 'Memuat ruang kerja...'}
    </div>
  );
}

const LEGACY_STORAGE_KEYS: readonly string[] = [
  'rakitendw_draft_umkm_v2',
  'rakitendw_draft_corporate_v2',
  'rakitendw_draft_personal_v2',
];

function clearStoredDrafts() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

function clonePreset<T>(data: T): T {
  try {
    return structuredClone(data);
  } catch {
    return JSON.parse(JSON.stringify(data)) as T;
  }
}

function parseRouteFromPath(pathname: string): WebsiteTrack | null {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase();
  if (normalized === '/umkm') return 'umkm';
  if (normalized === '/corporate') return 'corporate';
  if (normalized === '/personal') return 'personal';
  return null;
}

export default function App() {
  const { isEnglish } = useLanguage();
  const [activeTrack, setActiveTrack] = useState<WebsiteTrack | null>(() =>
    parseRouteFromPath(window.location.pathname)
  );
  const [showIntroPoster, setShowIntroPoster] = useState<boolean>(
    () => parseRouteFromPath(window.location.pathname) === null
  );
  const [activeTab, setActiveTab] = useState<ActiveWorkspaceTab>('statements');
  const [sessionResetKey, setSessionResetKey] = useState(0);
  const [completedPayment, setCompletedPayment] = useState<PaymentCompletionSummary | null>(null);
  const [initialCheckoutView, setInitialCheckoutView] = useState<'domain' | 'revision'>('domain');
  const [initialRevisionZip, setInitialRevisionZip] = useState<InspectedRevisionZip | null>(null);

  // Fresh clean state on every newly opened page (never restored from previous sessions)
  const [umkmSite, setUmkmSite] = useState<UmkmSiteData>(() => clonePreset(UMKM_PRESETS[0].data));
  const [corporateSite, setCorporateSite] = useState<CorporateSiteData>(() =>
    clonePreset(CORPORATE_PRESETS[0].data)
  );
  const [personalSite, setPersonalSite] = useState<PersonalSiteData>(() =>
    clonePreset(PERSONAL_PRESETS[0].data)
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewFocus, setPreviewFocus] = useState<{ sectionId: string; seq: number } | null>(null);
  const editorSectionRef = useRef<HTMLElement>(null);

  function resetAllInputs() {
    clearStoredDrafts();
    setUmkmSite(clonePreset(UMKM_PRESETS[0].data));
    setCorporateSite(clonePreset(CORPORATE_PRESETS[0].data));
    setPersonalSite(clonePreset(PERSONAL_PRESETS[0].data));
    setPreviewFocus(null);
    setToastMessage(null);
    setInitialCheckoutView('domain');
    setInitialRevisionZip(null);
    setSessionResetKey((k) => k + 1);
  }

  // Wipe any previously stored drafts when opening a new page
  useEffect(() => {
    clearStoredDrafts();
  }, []);

  function focusPreviewSection(sectionId: string) {
    setPreviewFocus((prev) => ({ sectionId, seq: (prev?.seq ?? 0) + 1 }));
  }

  // Mark untouched preset example values in form inputs/textareas as gray until user edits them.
  // Never stamp sample styling while editing a user's uploaded Revision ZIP.
  useEffect(() => {
    const root = editorSectionRef.current;
    if (!root) return;

    const TEXT_INPUT_TYPES = new Set(['', 'text', 'tel', 'email', 'url', 'search', 'number']);
    const suppressSampleStyling = Boolean(initialRevisionZip);

    const syncField = (el: HTMLInputElement | HTMLTextAreaElement) => {
      if (el instanceof HTMLInputElement && !TEXT_INPUT_TYPES.has((el.type || '').toLowerCase())) {
        return;
      }
      if (suppressSampleStyling) {
        delete el.dataset.sample;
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
  }, [activeTrack, activeTab, umkmSite, corporateSite, personalSite, initialRevisionZip]);

  // Sync browser back/forward navigation and clear inputs on page change
  useEffect(() => {
    function onPopState() {
      const nextTrack = parseRouteFromPath(window.location.pathname);
      setCompletedPayment(null);
      resetAllInputs();
      setActiveTrack(nextTrack);
      setShowIntroPoster(nextTrack === null);
      setActiveTab('statements');
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  function navigateToTrack(
    track: WebsiteTrack | null,
    initialOptions?: { name?: string; theme?: UmkmSiteData['theme']; showIntro?: boolean }
  ) {
    setCompletedPayment(null);
    setShowIntroPoster(track === null ? Boolean(initialOptions?.showIntro) : false);
    clearStoredDrafts();

    const freshUmkm = clonePreset(UMKM_PRESETS[0].data);
    const freshCorporate = clonePreset(CORPORATE_PRESETS[0].data);
    const freshPersonal = clonePreset(PERSONAL_PRESETS[0].data);

    if (track && initialOptions) {
      if (track === 'umkm') {
        if (initialOptions.name) freshUmkm.businessName = initialOptions.name;
        if (initialOptions.theme) freshUmkm.theme = initialOptions.theme;
      } else if (track === 'corporate') {
        if (initialOptions.name) freshCorporate.companyName = initialOptions.name;
        if (initialOptions.theme) freshCorporate.theme = initialOptions.theme;
      } else if (track === 'personal') {
        if (initialOptions.name) freshPersonal.fullName = initialOptions.name;
        if (initialOptions.theme) freshPersonal.theme = initialOptions.theme;
      }
    }

    setUmkmSite(freshUmkm);
    setCorporateSite(freshCorporate);
    setPersonalSite(freshPersonal);
    setPreviewFocus(null);
    setToastMessage(null);
    setInitialCheckoutView('domain');
    setInitialRevisionZip(null);
    setSessionResetKey((k) => k + 1);

    const nextPath = track ? TRACK_BY_ID[track].route : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ track }, '', nextPath);
    }
    setActiveTrack(track);
    setActiveTab('statements');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function applyExtractedRevisionZip(
    inspectedZip: InspectedRevisionZip,
    openTab: ActiveWorkspaceTab
  ) {
    const extracted = inspectedZip.extractedSite;
    const targetTrack = extracted.track;
    setCompletedPayment(null);
    setShowIntroPoster(false);
    clearStoredDrafts();

    const freshUmkm = clonePreset(UMKM_PRESETS[0].data);
    const freshCorporate = clonePreset(CORPORATE_PRESETS[0].data);
    const freshPersonal = clonePreset(PERSONAL_PRESETS[0].data);

    if (extracted.track === 'umkm') {
      setUmkmSite(clonePreset(extracted));
      setCorporateSite(freshCorporate);
      setPersonalSite(freshPersonal);
    } else if (extracted.track === 'corporate') {
      setUmkmSite(freshUmkm);
      setCorporateSite(clonePreset(extracted));
      setPersonalSite(freshPersonal);
    } else {
      setUmkmSite(freshUmkm);
      setCorporateSite(freshCorporate);
      setPersonalSite(clonePreset(extracted));
    }

    setPreviewFocus(null);
    setInitialCheckoutView('revision');
    setInitialRevisionZip(inspectedZip);
    setSessionResetKey((k) => k + 1);

    const nextPath = TRACK_BY_ID[targetTrack].route;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ track: targetTrack }, '', nextPath);
    }
    setActiveTrack(targetTrack);
    setActiveTab(openTab);
    setToastMessage(
      isEnglish
        ? `Data "${inspectedZip.detectedWebsiteName || TRACK_BY_ID[targetTrack].name}" (${inspectedZip.extractedSummary}) loaded into the builder.`
        : `Data "${inspectedZip.detectedWebsiteName || TRACK_BY_ID[targetTrack].name}" (${inspectedZip.extractedSummary}) berhasil dimuat ke builder.`
    );
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function handleStartRevisionFromZip(inspectedZip: InspectedRevisionZip) {
    applyExtractedRevisionZip(inspectedZip, 'statements');
  }

  function handleRevisionZipLoadedInWorkspace(inspectedZip: InspectedRevisionZip) {
    applyExtractedRevisionZip(inspectedZip, 'statements');
  }

  function handlePaymentCompleted(summary: PaymentCompletionSummary) {
    resetAllInputs();
    setCompletedPayment(summary);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  if (completedPayment) {
    return (
      <PaymentThankYouScreen
        summary={completedPayment}
        onBackToHome={() => navigateToTrack(null, { showIntro: true })}
      />
    );
  }

  if (!activeTrack) {
    if (showIntroPoster) {
      return (
        <IntroPosterScreen
          key={`intro-${sessionResetKey}`}
          onEnter={() => {
            setShowIntroPoster(false);
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
        />
      );
    }

    return (
      <LandingSelector
        key={sessionResetKey}
        onBackToIntro={() => {
          setShowIntroPoster(true);
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
        onSelectTrack={(track, initialOptions) => navigateToTrack(track, initialOptions)}
        onStartRevision={handleStartRevisionFromZip}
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
        setCorporateSite(clonePreset(found.data));
        setToastMessage(
          isEnglish
            ? `Sample "${found.label}" loaded successfully.`
            : `Contoh "${found.label}" berhasil dimuat.`
        );
      }
      return;
    }
    if (activeTrack === 'personal') {
      const found = PERSONAL_PRESETS.find((p) => p.id === presetId);
      if (found) {
        setPersonalSite(clonePreset(found.data));
        setToastMessage(
          isEnglish
            ? `Sample "${found.label}" loaded successfully.`
            : `Contoh "${found.label}" berhasil dimuat.`
        );
      }
      return;
    }
    const found = UMKM_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setUmkmSite(clonePreset(found.data));
      setToastMessage(
        isEnglish
          ? `Sample "${found.label}" loaded successfully.`
          : `Contoh "${found.label}" berhasil dimuat.`
      );
    }
  }

  const trackMeta = TRACK_BY_ID[activeTrack];
  const trackDisplayName = isEnglish
    ? activeTrack === 'umkm'
      ? 'SME'
      : activeTrack === 'corporate'
        ? 'Corporate'
        : 'Personal Branding'
    : trackMeta.name;
  const isRevisionMode = Boolean(initialRevisionZip) || initialCheckoutView === 'revision';
  const workspaceTabs: { id: ActiveWorkspaceTab; num: string; label: string }[] = [
    {
      id: 'pdf',
      num: '01',
      label:
        activeTrack === 'personal'
          ? 'PDF / LinkedIn'
          : isEnglish
            ? 'Upload PDF'
            : 'Unggah PDF',
    },
    {
      id: 'statements',
      num: '02',
      label: isEnglish ? `${trackDisplayName} Form` : `Kuesioner ${trackDisplayName}`,
    },
    { id: 'whatsapp', num: '03', label: 'WhatsApp' },
    {
      id: 'zip',
      num: '04',
      label: isRevisionMode
        ? isEnglish
          ? 'Revision Checkout'
          : 'Pembayaran Revisi'
        : isEnglish
          ? 'Finalize'
          : 'Finalisasi',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0B1220]">
      <TopBar
        activeTrack={activeTrack}
        onBackToLanding={() => navigateToTrack(null, { showIntro: true })}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12">
        {/* Left Independent Track Studio Editor */}
        <section
          ref={editorSectionRef}
          aria-label={
            isEnglish ? `${trackDisplayName} Workspace` : `Ruang kerja ${trackDisplayName}`
          }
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
              <span>{isEnglish ? 'Change Category' : 'Ganti Kategori'}</span>
            </button>

            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="font-mono font-bold text-[#F16A1B] tabular-nums">
                {trackMeta.indexLabel}
              </span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-bold text-[#0B1220] truncate" style={{ fontFamily: 'var(--font-display)' }}>
                {isEnglish ? `${trackDisplayName} Studio` : `Ruang Kerja ${trackDisplayName}`}
              </span>
            </div>
          </div>

          {/* Active Revision Mode Context Bar */}
          {initialRevisionZip && (
            <div className="mb-4 p-3.5 rounded-xl bg-gradient-to-r from-[#0B1A33] to-[#153668] text-white border border-[#1B5DA8]/40 space-y-2.5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-[#FF9F43] shrink-0 mt-0.5">
                    <FolderArchive className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#FF9F43]">
                      {isEnglish
                        ? 'Website Revision Mode · ZIP Data Loaded into Builder'
                        : 'Mode Revisi Website · Data ZIP Dimuat ke Builder'}
                    </p>
                    <p className="text-xs font-mono font-semibold text-white truncate">
                      {initialRevisionZip.originalFilename}
                    </p>
                    <p className="mt-0.5 text-[11px] text-sky-100/85 leading-snug">
                      {isEnglish
                        ? `${initialRevisionZip.extractedSummary} — update text, products, banner, or background freely, then proceed to revision checkout.`
                        : `${initialRevisionZip.extractedSummary} — ubah teks, produk, banner, atau background sesuka Anda, lalu lanjutkan ke pembayaran revisi.`}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {activeTab === 'zip' ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('statements')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1220] bg-white hover:bg-sky-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEnglish ? 'Edit Website Data in Builder' : 'Edit Data Website di Builder'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('zip')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#F16A1B] hover:bg-[#DC5A0E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {isEnglish
                        ? 'Done Editing · Proceed to Revision Checkout'
                        : 'Selesai Edit · Lanjut Pembayaran Revisi'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Iconic Numbered Workspace Step Rail */}
          <div className="mb-6">
            <div
              role="tablist"
              aria-label={isEnglish ? 'Website creation steps' : 'Tahapan penyusunan website'}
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
                key={`pdf-${sessionResetKey}`}
                currentSite={currentSite}
                onApplyExtractedSite={(nextSite) => {
                  setCurrentSite(nextSite);
                  setToastMessage(
                    isEnglish
                      ? `Data "${getSiteTitle(nextSite)}" extracted into the ${trackDisplayName} track.`
                      : `Data "${getSiteTitle(nextSite)}" berhasil diekstrak ke jalur ${trackDisplayName}.`
                  );
                }}
                onGoToStatements={() => setActiveTab('statements')}
                onGoToWhatsApp={() => setActiveTab('whatsapp')}
              />
            )}

            {activeTab === 'statements' && activeTrack === 'umkm' && (
              <StatementsForm
                key={`umkm-${sessionResetKey}`}
                site={umkmSite}
                onChange={setUmkmSite}
                onApplyPreset={handleApplyPreset}
                onFocusPreviewSection={focusPreviewSection}
              />
            )}

            {activeTab === 'statements' && activeTrack === 'corporate' && (
              <CorporateQuestionnaire
                key={`corp-${sessionResetKey}`}
                site={corporateSite}
                onChange={setCorporateSite}
                onApplyPreset={handleApplyPreset}
                onFocusPreviewSection={focusPreviewSection}
              />
            )}

            {activeTab === 'statements' && activeTrack === 'personal' && (
              <PersonalQuestionnaire
                key={`pers-${sessionResetKey}`}
                site={personalSite}
                onChange={setPersonalSite}
                onApplyPreset={handleApplyPreset}
                onFocusPreviewSection={focusPreviewSection}
              />
            )}

            {activeTab === 'whatsapp' && (
              <WhatsAppSettingsPanel
                key={`wa-${sessionResetKey}`}
                site={currentSite}
                onChange={setCurrentSite}
              />
            )}

            {activeTab === 'zip' && (
              <ZipInspectorPanel
                key={`zip-${sessionResetKey}`}
                site={currentSite}
                initialCheckoutView={initialCheckoutView}
                initialRevisionZip={initialRevisionZip}
                onRevisionZipLoaded={handleRevisionZipLoadedInWorkspace}
                onGoToStatements={() => setActiveTab('statements')}
                onGoToWhatsApp={() => {
                  setActiveTab('whatsapp');
                  if (activeTrack === 'corporate') focusPreviewSection('penawaran');
                  else if (activeTrack === 'personal') focusPreviewSection('kolaborasi');
                  else focusPreviewSection('pembayaran');
                }}
                onPaymentCompleted={handlePaymentCompleted}
              />
            )}
          </Suspense>
        </section>

        {/* Right Live Preview Studio Stage */}
        <section
          aria-label={
            isEnglish
              ? `${trackDisplayName} Website Live Preview`
              : `Contoh Hasil website ${trackDisplayName}`
          }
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
            aria-label={isEnglish ? 'Dismiss notification' : 'Tutup notifikasi'}
            className="text-slate-400 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
