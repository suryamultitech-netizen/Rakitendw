import { useId, type ChangeEvent } from 'react';
import { ImagePlus, RotateCcw, Upload } from 'lucide-react';
import { THEMES } from '../data/presets';
import { useLanguage } from '../context/LanguageContext';
import type { ThemeId } from '../types/site';

interface BackgroundUploadCardProps {
  backgroundImage?: string;
  selectedTheme: ThemeId;
  title?: string;
  description?: string;
  onUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}

export function BackgroundUploadCard({
  backgroundImage,
  selectedTheme,
  title,
  description,
  onUpload,
  onClear,
}: BackgroundUploadCardProps) {
  const { isEnglish } = useLanguage();
  const inputId = useId();
  const activeThemeMeta = THEMES.find((t) => t.id === selectedTheme) ?? THEMES[0];
  const resolvedTitle = title ?? (isEnglish ? 'Website Background Photo' : 'Foto Background Website');
  const resolvedDescription =
    description ??
    (isEnglish
      ? 'Upload a photo from your device to use as the background across all website pages.'
      : 'Unggah file foto dari perangkat Anda untuk latar belakang seluruh halaman website.');

  return (
    <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col justify-between gap-3">
      <div className="space-y-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{resolvedTitle}</p>
          <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{resolvedDescription}</p>
        </div>

        <input
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={onUpload}
          className="hidden"
        />

        {backgroundImage ? (
          <div className="relative aspect-16/9 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
            <img
              src={backgroundImage}
              alt={isEnglish ? 'Website background photo preview' : 'Pratinjau foto background website'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  activeThemeMeta.tone === 'dark'
                    ? 'linear-gradient(rgba(17,19,23,0.42), rgba(17,19,23,0.58))'
                    : 'linear-gradient(rgba(255,255,255,0.40), rgba(255,255,255,0.56))',
              }}
            />
            <span
              className={`absolute bottom-2 left-2.5 right-2.5 text-[11px] font-semibold truncate ${
                activeThemeMeta.tone === 'dark' ? 'text-white' : 'text-slate-900'
              }`}
            >
              {isEnglish
                ? 'Custom background active (included in ZIP)'
                : 'Background kustom aktif (ikut dikemas di ZIP)'}
            </span>
          </div>
        ) : (
          <label
            htmlFor={inputId}
            className="aspect-16/9 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 hover:border-teal-700 hover:bg-teal-50/35 transition-colors flex flex-col items-center justify-center gap-1 px-4 text-center cursor-pointer"
          >
            <ImagePlus className="w-5 h-5 text-teal-700" aria-hidden="true" />
            <span className="text-xs font-medium text-slate-700">
              {isEnglish ? 'Click to upload background photo' : 'Klik untuk unggah foto background'}
            </span>
            <span className="text-[11px] text-slate-500">
              {isEnglish ? 'Default' : 'Standar'}: {activeThemeMeta.name} · JPG, PNG, WebP
            </span>
          </label>
        )}
      </div>

      <div className="flex items-center gap-2">
        <label
          htmlFor={inputId}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {backgroundImage
              ? isEnglish
                ? 'Replace Background Photo'
                : 'Ganti Foto Background'
              : isEnglish
                ? 'Upload Background Photo'
                : 'Unggah Foto Background'}
          </span>
        </label>
        {backgroundImage && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEnglish ? 'Default' : 'Standar'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
