import type { ChangeEvent } from 'react';
import { ImagePlus, RotateCcw } from 'lucide-react';
import { THEMES } from '../data/presets';
import type { ThemeId } from '../types/site';

interface ThemeAndBackgroundPickerProps {
  heading: string;
  selectedTheme: ThemeId;
  backgroundImage?: string;
  onSelectTheme: (themeId: ThemeId) => void;
  onUploadBackground: (e: ChangeEvent<HTMLInputElement>) => void;
  onClearBackground: () => void;
}

export function ThemeAndBackgroundPicker({
  heading,
  selectedTheme,
  backgroundImage,
  onSelectTheme,
  onUploadBackground,
  onClearBackground,
}: ThemeAndBackgroundPickerProps) {
  const activeThemeMeta = THEMES.find((t) => t.id === selectedTheme) ?? THEMES[0];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="block text-sm font-semibold text-slate-900">{heading}</span>
          <span className="text-xs text-slate-500 tabular-nums">{THEMES.length} pilihan</span>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {THEMES.map((theme) => {
            const selected = selectedTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme.id)}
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
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Background Website (Opsional)
              </p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Unggah gambar latar belakang sendiri untuk digunakan pada seluruh halaman hasil website. Jika tidak diunggah, website otomatis memakai background standar dari nuansa visual <span className="font-medium text-slate-700">{activeThemeMeta.name}</span>.
              </p>
            </div>
          </div>

          {backgroundImage ? (
            <div className="relative aspect-16/9 max-h-52 w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src={backgroundImage}
                alt="Pratinjau background website"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    activeThemeMeta.tone === 'dark'
                      ? 'linear-gradient(rgba(17,19,23,0.48), rgba(17,19,23,0.62))'
                      : 'linear-gradient(rgba(255,255,255,0.45), rgba(255,255,255,0.60))',
                }}
              />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs font-medium">
                <span
                  className={
                    activeThemeMeta.tone === 'dark' ? 'text-white' : 'text-slate-900'
                  }
                >
                  Background kustom aktif (ikut dikemas dalam paket ZIP)
                </span>
              </div>
            </div>
          ) : (
            <div className="py-5 px-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center gap-1">
              <span className="text-xs font-medium text-slate-700">
                Menggunakan background template standar ({activeThemeMeta.name})
              </span>
              <span className="text-[11px] text-slate-500">
                Format JPG, PNG, atau WebP — disarankan gambar lanskap (16:9) agar tampilan rapi
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200/80 transition-colors cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{backgroundImage ? 'Ganti Background' : 'Unggah Background'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={onUploadBackground}
                className="hidden"
              />
            </label>
            {backgroundImage && (
              <button
                type="button"
                onClick={onClearBackground}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Gunakan Standar</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
