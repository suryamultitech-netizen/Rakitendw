import { useId, type ChangeEvent } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface BannerUploadCardProps {
  imageUrl?: string;
  title?: string;
  description?: string;
  emptyLabel?: string;
  aspectClass?: 'aspect-16/9' | 'aspect-4/3';
  onUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}

export function BannerUploadCard({
  imageUrl,
  title,
  description,
  emptyLabel,
  aspectClass = 'aspect-16/9',
  onUpload,
  onClear,
}: BannerUploadCardProps) {
  const { isEnglish } = useLanguage();
  const inputId = useId();
  const resolvedTitle = title ?? (isEnglish ? 'Main Banner Photo' : 'Foto Banner Utama');
  const resolvedDescription =
    description ??
    (isEnglish
      ? 'Upload a photo from your device (JPG, PNG, WebP) to replace the main website banner.'
      : 'Unggah file foto dari perangkat Anda (JPG, PNG, WebP) untuk mengganti gambar banner utama website.');
  const resolvedEmptyLabel =
    emptyLabel ??
    (isEnglish
      ? 'No banner photo yet — click to select an image file'
      : 'Belum ada foto banner — klik untuk memilih file gambar');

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

        {imageUrl ? (
          <div
            className={`relative ${aspectClass} rounded-lg overflow-hidden border border-slate-200 bg-slate-100`}
          >
            <img
              src={imageUrl}
              alt={`${isEnglish ? 'Preview of' : 'Pratinjau'} ${resolvedTitle.toLowerCase()}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <label
            htmlFor={inputId}
            className={`${aspectClass} rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 hover:border-teal-700 hover:bg-teal-50/35 transition-colors flex flex-col items-center justify-center gap-1.5 px-4 text-center cursor-pointer`}
          >
            <ImagePlus className="w-5 h-5 text-teal-700" aria-hidden="true" />
            <span className="text-xs font-medium text-slate-600">{resolvedEmptyLabel}</span>
            <span className="text-[11px] text-slate-400">
              {isEnglish ? 'JPG, PNG, or WebP format' : 'Format JPG, PNG, atau WebP'}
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
            {imageUrl
              ? isEnglish
                ? 'Replace Banner Photo'
                : 'Ganti Foto Banner'
              : isEnglish
                ? 'Upload Banner Photo'
                : 'Unggah Foto Banner'}
          </span>
        </label>
        {imageUrl && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEnglish ? 'Remove' : 'Hapus'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
