import { ArrowLeft, CheckCircle2, MessageCircle } from 'lucide-react';
import type { PaymentCompletionSummary } from './ZipInspectorPanel';
import brandLogoTransparent from '../assets/images/rakitendw-logo-transparent.png';

interface PaymentThankYouScreenProps {
  summary: PaymentCompletionSummary;
  onBackToHome: () => void;
}

export function PaymentThankYouScreen({
  summary,
  onBackToHome,
}: PaymentThankYouScreenProps) {
  const customerGreeting =
    summary.customerName && summary.customerName.trim().length > 0
      ? summary.customerName.trim()
      : null;

  return (
    <div className="min-h-screen w-full thankyou-appreciation-bg flex flex-col justify-between px-4 sm:px-6 lg:px-10 py-10 sm:py-14 text-[#0B1220]">
      {/* Full-Screen Elegant Appreciation Canvas (No Header) */}
      <main className="flex-1 flex flex-col items-center justify-center w-full max-w-3xl mx-auto">
        {/* Commanding Frameless Brand Lockup — Integrated Directly Into Page */}
        <div className="flex flex-col items-center text-center">
          <img
            src={brandLogoTransparent}
            alt="Logo RakitenDW.id"
            referrerPolicy="no-referrer"
            className="h-24 sm:h-32 md:h-36 w-auto object-contain select-none pointer-events-none drop-shadow-[0_12px_22px_rgba(11,26,51,0.18)]"
          />

          <p
            className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0B1B34]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Rakiten<span className="brand-text-gradient">DW.id</span>
          </p>

          <div className="mt-6 flex items-center justify-center gap-3.5">
            <span
              className="h-px w-14 sm:w-20 bg-gradient-to-r from-transparent via-[#1B5DA8]/45 to-[#1B5DA8]/70"
              aria-hidden="true"
            />
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0F7A48] to-[#0D9488] text-white flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(15,122,72,0.55)]">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <span
              className="h-px w-14 sm:w-20 bg-gradient-to-l from-transparent via-[#F16A1B]/45 to-[#F16A1B]/70"
              aria-hidden="true"
            />
          </div>

          <h1
            className="mt-5 text-2xl sm:text-[2.35rem] font-extrabold tracking-tight text-[#0B1B34] leading-[1.14] text-balance max-w-2xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Terima kasih telah mempercayai{' '}
            <span className="brand-text-gradient">RakitenDW.id</span>
          </h1>

          <p className="mt-3.5 text-sm sm:text-base text-slate-700 leading-relaxed max-w-xl">
            {customerGreeting ? (
              <>
                Apresiasi tulus kami untuk <strong className="text-[#0B1B34]">{customerGreeting}</strong>.{' '}
              </>
            ) : null}
            Konfirmasi pembayaran Anda telah kami terima dengan baik dan seluruh isian formulir telah
            dibersihkan secara otomatis. Tim kami segera memproses{' '}
            {summary.checkoutType === 'revision'
              ? 'permintaan revisi website Anda'
              : `pesanan ${summary.planSummary}${summary.domain ? ` (${summary.domain})` : ''}`}
            .
          </p>
        </div>

        {/* Rich Multi-Toned Appreciation & Support Folio */}
        <section
          aria-label="Ringkasan konfirmasi dan bantuan pelanggan"
          className="mt-8 w-full rounded-3xl overflow-hidden bg-white/88 backdrop-blur-md border border-[#1B5DA8]/15 shadow-[0_32px_80px_-42px_rgba(11,26,51,0.34)]"
        >
          <div className="h-1 w-full brand-accent-bar" aria-hidden="true" />

          {/* Structured Order Confirmation Details */}
          <div className="px-6 sm:px-10 py-6 sm:py-7">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200/80">
              <span className="text-xs font-semibold text-[#1B5DA8]">
                Ringkasan Konfirmasi Pesanan
              </span>
              <span className="text-xs font-medium text-emerald-800">
                Pembayaran Terkonfirmasi
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
              <div className="space-y-0.5">
                <dt className="text-[11px] font-medium text-slate-500">Kategori &amp; Paket</dt>
                <dd className="text-xs sm:text-sm font-bold text-[#0B1B34]">
                  {summary.trackName} · {summary.planSummary}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[11px] font-medium text-slate-500">
                  {summary.domain ? 'Domain Pilihan' : 'Nama Website'}
                </dt>
                <dd className="text-xs sm:text-sm font-bold text-[#0B1B34] font-mono truncate">
                  {summary.domain || summary.siteTitle}
                </dd>
              </div>
              <div className="space-y-0.5 sm:text-right">
                <dt className="text-[11px] font-medium text-slate-500">Total Pembayaran</dt>
                <dd className="text-sm sm:text-base font-extrabold text-[#1B5DA8] font-mono tabular-nums">
                  {summary.totalFormatted}
                </dd>
              </div>
            </dl>

            {(summary.receiptNumber || (summary.driveUploaded && summary.driveFilename)) && (
              <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] font-mono text-slate-600">
                {summary.receiptNumber && <span>No. Resi: {summary.receiptNumber}</span>}
                {summary.driveUploaded && summary.driveFilename && (
                  <span className="text-emerald-800">
                    Berkas tersimpan: {summary.driveFilename}
                    {summary.excelUpdated && summary.excelFilename
                      ? ` · ${summary.excelFilename}`
                      : ''}
                  </span>
                )}
              </div>
            )}

            {summary.driveUploaded && summary.spreadsheetError && (
              <div
                role="alert"
                className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-left text-xs text-amber-950 leading-relaxed"
              >
                <p className="font-semibold">
                  File ZIP tersimpan, namun catatan Excel perlu izin Apps Script:
                </p>
                <p className="mt-0.5 text-amber-900">{summary.spreadsheetError}</p>
              </div>
            )}

            {!summary.driveUploaded && summary.driveError && (
              <div
                role="alert"
                className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-left text-xs text-amber-950 leading-relaxed"
              >
                <p className="font-semibold text-amber-950">
                  Berkas belum masuk ke Google Drive (Web studio):
                </p>
                <p className="mt-1 text-amber-900">{summary.driveError}</p>
              </div>
            )}
          </div>

          {/* Rich Royal Sapphire Support Band: "Jika ada yang ditanyakan" + "Hubungi Kami" */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#0B1B36] via-[#133261] to-[#1B5294] px-6 sm:px-10 py-7 sm:py-8 text-center text-white">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-16 w-60 h-60 rounded-full bg-[#F16A1B]/25 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 w-60 h-60 rounded-full bg-[#38BDF8]/20 blur-3xl"
            />

            <div className="relative z-10 max-w-lg mx-auto space-y-4">
              <div className="space-y-1.5">
                <h2
                  className="text-lg sm:text-xl font-bold tracking-tight text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Jika ada yang ditanyakan
                </h2>
                <p className="text-xs sm:text-sm text-sky-100/90 leading-relaxed">
                  Tim kami siap mendampingi Anda sampai website benar-benar online dan sesuai
                  harapan. Jangan sungkan untuk langsung menyapa kami melalui WhatsApp.
                </p>
              </div>

              <div className="pt-1 flex items-center justify-center">
                <a
                  href={summary.contactWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 min-h-[48px] text-sm font-bold text-[#0B1B34] bg-gradient-to-r from-[#FF9F43] via-[#FFB347] to-[#F59E0B] hover:from-[#FFA952] hover:to-[#FBBF24] rounded-xl transition-[transform,filter] duration-150 hover:-translate-y-px active:scale-[0.98] whitespace-nowrap shadow-[0_14px_30px_-12px_rgba(245,158,11,0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB347]"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Hubungi Kami</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-7">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#1B5DA8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Halaman Utama</span>
          </button>
        </div>
      </main>

      <footer className="mt-8 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} RakitenDW.id · Seluruh hak cipta dilindungi.
      </footer>
    </div>
  );
}
