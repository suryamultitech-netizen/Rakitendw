import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Globe, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { THEMES } from '../data/presets';
import { inspectWebsiteInspirationWithGemini } from '../lib/geminiClient';
import type { SiteInspirationStyle, ThemeId, WebsiteTrack } from '../types/site';
import { BackgroundUploadCard } from './BackgroundUploadCard';

interface ThemeAndBackgroundPickerProps {
  heading: string;
  track?: WebsiteTrack;
  selectedTheme: ThemeId;
  backgroundImage?: string;
  inspirationStyle?: SiteInspirationStyle;
  onSelectTheme: (themeId: ThemeId) => void;
  onUploadBackground: (e: ChangeEvent<HTMLInputElement>) => void;
  onClearBackground: () => void;
  onApplyInspiration?: (style: SiteInspirationStyle) => void;
  onClearInspiration?: () => void;
}

const MOOD_LABELS: Record<SiteInspirationStyle['visualMood'], string> = {
  'executive-editorial': 'Eksekutif Editorial',
  'minimal-modern': 'Minimalis Modern',
  'bold-contemporary': 'Kontemporer Tegas',
  'warm-luxury': 'Elegan Hangat',
};

const LAYOUT_LABELS: Record<SiteInspirationStyle['layoutStyle'], string> = {
  'split-hero': 'Hero Split Seimbang',
  'editorial-centered': 'Hero Editorial Tengah',
  'asymmetric-showcase': 'Hero Asimetris Visual',
};

export function ThemeAndBackgroundPicker({
  heading,
  track = 'umkm',
  selectedTheme,
  backgroundImage,
  inspirationStyle,
  onSelectTheme,
  onUploadBackground,
  onClearBackground,
  onApplyInspiration,
  onClearInspiration,
}: ThemeAndBackgroundPickerProps) {
  const [urlInput, setUrlInput] = useState(inspirationStyle?.sourceUrl ?? '');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setUrlInput(inspirationStyle?.sourceUrl ?? '');
  }, [inspirationStyle?.sourceUrl]);

  async function handleAnalyzeInspiration(e: FormEvent) {
    e.preventDefault();
    if (!onApplyInspiration || isAnalyzing) return;
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMsg('Masukkan alamat website inspirasi terlebih dahulu (mis. mckinsey.com).');
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      const style = await inspectWebsiteInspirationWithGemini(trimmed, track);
      onApplyInspiration(style);
      setUrlInput(style.sourceUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal membaca gaya website tersebut. Periksa alamat website lalu coba lagi.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Website Inspiration URL Adapter */}
      {onApplyInspiration && (
        <div className="p-4 sm:p-5 rounded-xl border border-slate-300 bg-slate-950 text-white space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Inspirasi Website</span>
              </p>
              <h3 className="mt-1 text-sm sm:text-base font-semibold text-white">
                Tiru Gaya &amp; Nuansa dari Alamat Website Favorit Anda
              </h3>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Masukkan alamat website referensi (contoh:{' '}
                <span className="font-mono text-amber-200">mckinsey.com</span>,{' '}
                <span className="font-mono text-amber-200">stripe.com</span>, atau website perusahaan
                impian Anda). Seluruh warna, tipografi, sudut, dan tata letak template langsung
                menyesuaikan secara otomatis.
              </p>
            </div>
          </div>

          <form onSubmit={handleAnalyzeInspiration} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Globe
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="https://contoh-perusahaan.com"
                disabled={isAnalyzing}
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white/10 text-white placeholder:text-slate-400 border border-white/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-300"
              />
            </div>
            <button
              type="submit"
              disabled={isAnalyzing || !urlInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-950 bg-amber-300 hover:bg-amber-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Menganalisis Gaya...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Terapkan Gaya Website</span>
                </>
              )}
            </button>
          </form>

          {errorMsg && (
            <p className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/30 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          {inspirationStyle && (
            <div className="p-3.5 rounded-lg bg-white/8 border border-white/15 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-200 truncate">
                    Gaya Aktif: {inspirationStyle.siteName}
                  </p>
                  <p className="text-[11px] font-mono text-slate-300 truncate">
                    {inspirationStyle.sourceUrl}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {[
                    inspirationStyle.bg,
                    inspirationStyle.headerBg,
                    inspirationStyle.accent,
                    inspirationStyle.ink,
                  ].map((hex, i) => (
                    <span
                      key={`${hex}-${i}`}
                      className="w-4 h-4 rounded-full border border-white/40"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {inspirationStyle.styleSummary}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-300">
                <span>
                  {MOOD_LABELS[inspirationStyle.visualMood]} ·{' '}
                  {LAYOUT_LABELS[inspirationStyle.layoutStyle]}
                </span>
                {onClearInspiration && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearInspiration();
                      setErrorMsg(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-white/10 hover:bg-white/20 rounded-md cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Kembali ke Tema Standar</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Standard 10 Themes */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="block text-sm font-semibold text-slate-900">{heading}</span>
          <span className="text-xs text-slate-500 tabular-nums">
            {inspirationStyle ? 'Pilih tema standar untuk mengganti inspirasi' : `${THEMES.length} pilihan`}
          </span>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {THEMES.map((theme) => {
            const selected = !inspirationStyle && selectedTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  onSelectTheme(theme.id);
                  setErrorMsg(null);
                }}
                className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  selected
                    ? 'border-teal-700 bg-teal-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 truncate">
                    {theme.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                    {theme.swatches.map((hex, idx) => (
                      <span
                        key={`${theme.id}-${idx}`}
                        className="w-3.5 h-3.5 rounded-full border border-slate-300"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{theme.subtitle}</p>
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="font-mono truncate">{theme.fontLabel}</span>
                  <span className="shrink-0">{theme.tone === 'dark' ? 'Gelap' : 'Terang'}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Website Background Upload */}
      <div className="pt-5 border-t border-slate-200">
        <BackgroundUploadCard
          backgroundImage={backgroundImage}
          selectedTheme={selectedTheme}
          title="Foto Background Website (Opsional)"
          description="Unggah gambar latar belakang sendiri untuk digunakan pada seluruh halaman website. Jika tidak diunggah, website otomatis memakai background standar tema pilihan Anda."
          onUpload={onUploadBackground}
          onClear={onClearBackground}
        />
      </div>
    </div>
  );
}
