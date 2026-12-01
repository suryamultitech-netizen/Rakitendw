import type { ChangeEvent } from 'react';
import { THEMES } from '../data/presets';
import type { ThemeId } from '../types/site';
import { BackgroundUploadCard } from './BackgroundUploadCard';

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
