import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, FileCheck2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { DomainTldOption } from '../lib/domainChecker';

interface DomainExtensionDropdownProps {
  planName: string;
  options: readonly DomainTldOption[];
  value: string;
  onFocus?: () => void;
  onChange: (nextTld: string) => void;
}

export function DomainExtensionDropdown({
  planName,
  options,
  value,
  onFocus,
  onChange,
}: DomainExtensionDropdownProps) {
  const { isEnglish } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const umumOptions = options.filter((opt) => opt.group === 'umum');
  const institusiOptions = options.filter((opt) => opt.group === 'institusi');
  const profesionalOptions = options.filter((opt) => opt.group === 'profesional');

  function renderOptionButton(opt: DomainTldOption) {
    const selected = opt.tld === value;
    return (
      <button
        key={opt.tld}
        type="button"
        role="option"
        aria-selected={selected}
        onClick={() => {
          onChange(opt.tld);
          setOpen(false);
        }}
        className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-start justify-between gap-3 cursor-pointer ${
          selected
            ? 'bg-teal-50 text-teal-950 ring-1 ring-teal-600/30'
            : 'text-slate-900 hover:bg-slate-100/90'
        }`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold font-mono tracking-tight text-slate-950">
              .{opt.tld}
            </span>
            {opt.requiresDocument && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-900 bg-amber-100/90 border border-amber-300/70 px-1.5 py-0.5 rounded">
                <FileCheck2 className="w-3 h-3 shrink-0 text-amber-800" aria-hidden="true" />
                <span>{isEnglish ? 'Document required' : 'Syarat dokumen'}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 leading-snug">
            {isEnglish ? opt.descriptionEn : opt.description}
          </p>
        </div>

        <span
          className={`mt-1 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
            selected ? 'bg-teal-700 text-white' : 'text-transparent'
          }`}
          aria-hidden="true"
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
      </button>
    );
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={isEnglish ? `Choose domain extension for ${planName}` : `Pilih ekstensi domain ${planName}`}
        onFocus={onFocus}
        onClick={() => {
          onFocus?.();
          setOpen((prev) => !prev);
        }}
        className={`h-full min-w-[118px] px-3.5 py-2.5 inline-flex items-center justify-between gap-2 text-sm font-bold font-mono text-slate-900 bg-slate-100/90 hover:bg-slate-200/70 border-l border-slate-300 rounded-r-lg transition-colors cursor-pointer focus:outline-none ${
          open ? 'bg-teal-50 text-teal-950' : ''
        }`}
      >
        <span>.{value}</span>
        <ChevronDown
          className={`w-4 h-4 text-slate-600 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-teal-800' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={isEnglish ? `${planName} domain extension list` : `Daftar ekstensi domain ${planName}`}
          className="absolute right-0 top-full mt-2 z-40 w-[min(350px,calc(100vw-3rem))] rounded-xl bg-white border border-slate-200 shadow-[0_22px_48px_-14px_rgba(11,18,32,0.32)] overflow-hidden"
        >
          <div className="px-3.5 py-2.5 bg-[#0B1A33] text-white flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wide">
              {isEnglish ? 'Select Domain Extension' : 'Pilih Ekstensi Domain'} · {planName}
            </span>
            <span className="text-[11px] font-mono text-sky-200">
              {options.length} {isEnglish ? 'options' : 'pilihan'}
            </span>
          </div>

          <div className="max-h-[340px] overflow-y-auto p-2 space-y-2.5">
            {umumOptions.length > 0 && (
              <div className="space-y-1">
                <p className="px-2.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {isEnglish ? 'General Extensions' : 'Ekstensi Umum'} ({umumOptions.length})
                </p>
                <div className="space-y-1">{umumOptions.map(renderOptionButton)}</div>
              </div>
            )}

            {institusiOptions.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-slate-200">
                <p className="px-2.5 pt-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  {isEnglish
                    ? 'Official Institutions / Organizations (Document Required)'
                    : 'Khusus Institusi / Organisasi Resmi (Syarat Dokumen)'}
                </p>
                <div className="space-y-1">{institusiOptions.map(renderOptionButton)}</div>
              </div>
            )}

            {profesionalOptions.length > 0 && (
              <div className="space-y-1">
                <p className="px-2.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {isEnglish ? 'Professional Extensions' : 'Ekstensi Profesional'} ({profesionalOptions.length})
                </p>
                <div className="space-y-1">{profesionalOptions.map(renderOptionButton)}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
