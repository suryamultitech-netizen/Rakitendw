import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Monitor,
  RotateCw,
  Smartphone,
  X,
} from 'lucide-react';
import type { AnySiteData, WebsiteTrack } from '../types/site';
import { TRACK_BY_ID } from '../data/presets';
import { useLanguage } from '../context/LanguageContext';
import {
  buildPreviewSrcDoc,
  formatWhatsAppDisplay,
  getSiteItemSummary,
  getSiteTitle,
} from '../lib/siteGenerator';

interface LivePreviewPaneProps {
  site: AnySiteData;
  focusTarget?: { sectionId: string; seq: number } | null;
}

interface ExecutedWhatsAppPreview {
  phone: string;
  message: string;
  url: string;
}

const TRACK_PAGES: Record<WebsiteTrack, Array<{ id: string; labelId: string; labelEn: string }>> = {
  umkm: [
    { id: 'beranda', labelId: 'Beranda', labelEn: 'Home' },
    { id: 'katalog', labelId: 'Katalog', labelEn: 'Catalog' },
    { id: 'pembayaran', labelId: 'Pembayaran', labelEn: 'Payment' },
    { id: 'tentang', labelId: 'Tentang & Kontak', labelEn: 'About & Contact' },
  ],
  corporate: [
    { id: 'beranda', labelId: 'Beranda', labelEn: 'Home' },
    { id: 'layanan', labelId: 'Layanan', labelEn: 'Services' },
    { id: 'studi-kasus', labelId: 'Studi Kasus', labelEn: 'Case Studies' },
    { id: 'penawaran', labelId: 'Tentang & Kontak', labelEn: 'About & Contact' },
  ],
  personal: [
    { id: 'beranda', labelId: 'Beranda', labelEn: 'Home' },
    { id: 'karya', labelId: 'Karya', labelEn: 'Works' },
    { id: 'pengalaman', labelId: 'Pengalaman', labelEn: 'Experience' },
    { id: 'kolaborasi', labelId: 'Kontak & Kolaborasi', labelEn: 'Contact & Collab' },
  ],
};

export function LivePreviewPane({ site, focusTarget }: LivePreviewPaneProps) {
  const { lang, isEnglish } = useLanguage();
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [reloadTick, setReloadTick] = useState(0);
  const [activePage, setActivePage] = useState<string>('beranda');
  const [waExecution, setWaExecution] = useState<ExecutedWhatsAppPreview | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const activePageRef = useRef<string>('beranda');
  const lastScrollYRef = useRef(0);

  const pages = TRACK_PAGES[site.track];
  const srcDoc = useMemo(() => buildPreviewSrcDoc(site, lang), [site, lang]);
  const trackMeta = TRACK_BY_ID[site.track];
  const siteTitle = getSiteTitle(site);
  const itemSummary = getSiteItemSummary(site, lang);

  const getPageLabel = (page: { labelId: string; labelEn: string }) =>
    isEnglish ? page.labelEn : page.labelId;

  // Reset active page & scroll when switching website tracks
  useEffect(() => {
    activePageRef.current = 'beranda';
    setActivePage('beranda');
    lastScrollYRef.current = 0;
    setWaExecution(null);
  }, [site.track]);

  // Listen for page changes, scroll sync, and live WhatsApp execution from the iframe
  useEffect(() => {
    function handleMessage(ev: MessageEvent) {
      if (!iframeRef.current || ev.source !== iframeRef.current.contentWindow) return;
      const data = ev.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'rakitendw-scroll' && typeof data.y === 'number') {
        lastScrollYRef.current = Math.max(0, data.y);
      } else if (data.type === 'rakitendw-page-changed' && typeof data.page === 'string') {
        activePageRef.current = data.page;
        setActivePage(data.page);
        lastScrollYRef.current = 0;
      } else if (
        data.type === 'rakitendw-wa-exec' &&
        typeof data.phone === 'string' &&
        typeof data.message === 'string' &&
        typeof data.url === 'string' &&
        data.url.startsWith('https://wa.me/')
      ) {
        setWaExecution({
          phone: data.phone,
          message: data.message,
          url: data.url,
        });
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  function switchPreviewPage(pageId: string) {
    activePageRef.current = pageId;
    setActivePage(pageId);
    lastScrollYRef.current = 0;
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage({ type: 'rakitendw-focus-section', sectionId: pageId }, '*');
    }
  }

  // Auto-switch active page inside Live Preview when user clicks a matching tab on the left
  useEffect(() => {
    if (!focusTarget?.sectionId) return;
    const targetId = focusTarget.sectionId;
    if (pages.some((p) => p.id === targetId)) {
      activePageRef.current = targetId;
      setActivePage(targetId);
      lastScrollYRef.current = 0;
    }
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage({ type: 'rakitendw-focus-section', sectionId: targetId }, '*');
    }
  }, [focusTarget, pages]);

  function handleIframeLoad() {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;

    const desiredPage = activePageRef.current || 'beranda';
    if (desiredPage !== 'beranda') {
      win.postMessage(
        {
          type: 'rakitendw-focus-section',
          sectionId: desiredPage,
          instant: true,
          keepScroll: lastScrollYRef.current > 0,
          silent: true,
        },
        '*'
      );
    }

    if (lastScrollYRef.current > 0) {
      win.postMessage({ type: 'rakitendw-scroll-to', y: lastScrollYRef.current }, '*');
    }
  }

  async function handleCopyExecutedMessage() {
    if (!waExecution) return;
    try {
      await navigator.clipboard.writeText(waExecution.message);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  }

  const activePageMeta = pages.find((p) => p.id === activePage);
  const activePageLabel = activePageMeta ? getPageLabel(activePageMeta) : isEnglish ? 'Home' : 'Beranda';

  return (
    <div className="relative flex flex-col h-full preview-canvas-grid border-t lg:border-t-0 lg:border-l border-slate-200/80">
      {/* Top Studio Bar: Obsidian Control Header */}
      <div className="px-4 sm:px-5 h-12 bg-[#0B1220] text-white border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0 truncate">
          <span
            className="font-bold text-[#FF8A47] whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isEnglish ? 'Live Preview' : 'Contoh Hasil'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-white truncate">{siteTitle}</span>
          <span className="hidden sm:inline" aria-hidden="true">·</span>
          <span className="hidden sm:inline tabular-nums whitespace-nowrap text-slate-300">
            {itemSummary}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 bg-white/10 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              aria-label={isEnglish ? 'Desktop Preview' : 'Pratinjau Desktop'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewport === 'desktop'
                  ? 'bg-white text-[#0B1220] shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              aria-label={isEnglish ? 'Mobile Preview' : 'Pratinjau Ponsel'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewport === 'mobile'
                  ? 'bg-white text-[#0B1220] shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEnglish ? 'Mobile' : 'Ponsel'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              lastScrollYRef.current = 0;
              setWaExecution(null);
              setReloadTick((n) => n + 1);
            }}
            title={isEnglish ? 'Reload Live Preview' : 'Muat ulang Contoh Hasil'}
            aria-label={isEnglish ? 'Reload Live Preview' : 'Muat ulang Contoh Hasil'}
            className="p-1.5 text-slate-300 hover:text-[#FF8A47] rounded-md hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interactive All-Pages Switcher Bar (2-way synced with Website Navbar) */}
      <div className="px-4 sm:px-5 py-2 bg-white/90 backdrop-blur-sm border-b border-slate-200/80 flex items-center gap-3 overflow-x-auto shrink-0">
        <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
          {isEnglish ? 'Active Page:' : 'Halaman Aktif:'}
        </span>
        <div
          role="tablist"
          aria-label={isEnglish ? 'Select Live Preview page' : 'Pilih halaman Contoh Hasil'}
          className="flex items-center gap-1.5"
        >
          {pages.map((page) => {
            const isCurrent = activePage === page.id;
            return (
              <button
                key={page.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => switchPreviewPage(page.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isCurrent
                    ? 'bg-[#1B5DA8] text-white shadow-xs'
                    : 'bg-slate-100/80 text-slate-700 hover:bg-slate-200/75 hover:text-[#0B1220]'
                }`}
              >
                {getPageLabel(page)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sculptural Device / Browser Preview Stage */}
      <div className="flex-1 overflow-auto p-3 sm:p-4 flex justify-center items-start">
        <div
          className={`flex flex-col bg-[#0B1220] border border-[#1E293B] overflow-hidden shadow-[0_24px_50px_-24px_rgba(11,18,32,0.45)] transition-[width,border-radius] duration-200 ${
            viewport === 'mobile'
              ? 'w-[392px] max-w-full h-[720px] rounded-[28px] p-2'
              : 'w-full h-[600px] lg:h-[calc(100vh-14.15rem)] rounded-2xl'
          }`}
        >
          {viewport === 'mobile' ? (
            <div className="flex items-center justify-center py-1.5 shrink-0" aria-hidden="true">
              <span className="w-16 h-1 rounded-full bg-white/20" />
            </div>
          ) : (
            <div className="shrink-0 px-3.5 py-2 bg-[#0F172A] border-b border-white/10 flex items-center justify-between gap-3 text-[11px]">
              <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                <span className="w-2 h-2 rounded-full bg-white/20" />
                <span className="w-2 h-2 rounded-full bg-white/20" />
                <span className="w-2 h-2 rounded-full bg-white/20" />
              </div>
              <span className="font-mono text-slate-300 truncate">
                RakitenDW.web.id<span className="text-[#FF8A47]">{trackMeta.route}</span>
              </span>
              <span className="text-slate-400 whitespace-nowrap shrink-0">
                {activePageLabel}
              </span>
            </div>
          )}

          <div
            className={`flex-1 min-h-0 bg-white overflow-hidden ${
              viewport === 'mobile' ? 'rounded-[20px]' : ''
            }`}
          >
            <iframe
              ref={iframeRef}
              key={reloadTick}
              title={isEnglish ? `${trackMeta.name} Website Live Preview` : `Contoh Hasil Website ${trackMeta.name}`}
              srcDoc={srcDoc}
              onLoad={handleIframeLoad}
              allow="clipboard-write"
              sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
              className="w-full h-full border-0 bg-white"
            />
          </div>
        </div>
      </div>

      {/* Live WhatsApp Execution Drawer inside Live Preview */}
      {waExecution && (
        <div
          role="dialog"
          aria-label={isEnglish ? 'WhatsApp message preview' : 'Hasil eksekusi pesan WhatsApp'}
          className="absolute inset-x-4 sm:inset-x-6 bottom-4 z-20 max-w-lg ml-auto rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden"
        >
          <div className="px-4 py-3 bg-[#0F7A43] text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  {isEnglish ? 'WhatsApp Simulation' : 'Eksekusi WhatsApp'} · {formatWhatsAppDisplay(waExecution.phone)}
                </p>
                <p className="text-[11px] text-emerald-100 truncate">
                  {isEnglish
                    ? 'Message automatically formatted from your input'
                    : 'Pesan otomatis terbentuk sesuai input Anda'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWaExecution(null)}
              aria-label={isEnglish ? 'Close WhatsApp simulation' : 'Tutup simulasi WhatsApp'}
              className="p-1 text-emerald-100 hover:text-white rounded-md cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 bg-[#ECE5DD] max-h-64 overflow-y-auto">
            <div className="rounded-xl bg-[#DCF8C6] px-3.5 py-2.5 text-slate-900 shadow-2xs">
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed">
                {waExecution.message}
              </pre>
            </div>
          </div>

          <div className="px-4 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleCopyExecutedMessage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 border border-slate-200 rounded-lg cursor-pointer"
            >
              {copiedMsg ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#1B5DA8]" aria-hidden="true" />
                  <span>{isEnglish ? 'Copied' : 'Tersalin'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEnglish ? 'Copy Text' : 'Salin Teks'}</span>
                </>
              )}
            </button>

            <a
              href={waExecution.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F7A43] hover:bg-[#0C6537] rounded-lg transition-colors"
            >
              <span>{isEnglish ? 'Open in WhatsApp' : 'Buka di WhatsApp'}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
