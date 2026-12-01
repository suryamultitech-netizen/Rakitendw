import { ArrowLeft, CheckCircle2, MessageCircle } from 'lucide-react';
import type { PaymentCompletionSummary } from './ZipInspectorPanel';

const BRAND_LOGO_PATH = '/assets/aistudio/image_9a12fb6c_b55c4b37.jpg';

interface PaymentThankYouScreenProps {
  summary: PaymentCompletionSummary;
  onBackToHome: () => void;
}

export function PaymentThankYouScreen({
  summary,
  onBackToHome,
}: PaymentThankYouScreenProps) {
  return (
    <div className="min-h-screen w-full flex flex-col bg-[#F5F7FA] text-[#0B1220]">
      {/* Minimal Brand Header */}
      <header className="w-full px-6 py-5 flex items-center justify-center border-b border-slate-200/80 bg-white">
        <div className="inline-flex items-center gap-2.5">
          <img
            src={BRAND_LOGO_PATH}
            alt="RakitenDW.id"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-slate-200"
          />
          <span
            className="text-base font-bold tracking-tight text-[#0B1220]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            RakitenDW.id
          </span>
        </div>
      </header>

      {/* Full-Screen Centered Confirmation Canvas */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center shadow-[0_20px_50px_-32px_rgba(11,18,32,0.22)]">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
          </div>

          <h1
            className="mt-6 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1220] text-balance"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Terima kasih telah mempercayai RakitenDW.id
          </h1>

          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-md mx-auto">
            Konfirmasi pembayaran Anda telah kami terima dan seluruh isian formulir telah
            dibersihkan secara otomatis. Tim kami akan segera memproses{' '}
            {summary.checkoutType === 'revision'
              ? 'permintaan revisi website Anda'
              : `pesanan ${summary.planSummary}${summary.domain ? ` (${summary.domain})` : ''}`}
            .
          </p>

          {/* Quiet Order Reference Metadata */}
          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <span>{summary.trackName}</span>
              <span aria-hidden="true">·</span>
              <span>{summary.planSummary}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-700 font-semibold">
                {summary.totalFormatted}
              </span>
            </div>
            {summary.receiptNumber && (
              <p className="font-mono text-[11px] text-slate-600">
                No. Resi: {summary.receiptNumber}
              </p>
            )}
            {summary.driveUploaded && summary.driveFilename && (
              <p className="font-mono text-[11px] text-teal-800">
                Berkas tersimpan: {summary.driveFilename}
                {summary.excelUpdated && summary.excelFilename
                  ? ` · ${summary.excelFilename}`
                  : ''}
              </p>
            )}
            {!summary.driveUploaded && summary.driveError && (
              <p className="text-[11px] text-amber-800 max-w-md mx-auto leading-relaxed">
                Catatan sinkronisasi Drive: {summary.driveError}
              </p>
            )}
          </div>

          {/* Support Section: "Jika ada yang ditanyakan" + "Hubungi Kami" Button */}
          <div className="mt-8 pt-7 border-t border-slate-200 space-y-4">
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-semibold text-[#0B1220]">
                Jika ada yang ditanyakan
              </p>
              <p className="text-xs sm:text-sm text-slate-500">
                Silakan hubungi tim kami langsung melalui WhatsApp untuk bantuan lebih lanjut.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <a
                href={summary.contactWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Hubungi Kami</span>
              </a>
            </div>
          </div>

          <div className="mt-7 pt-5 border-t border-slate-100">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1B5DA8] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kembali ke Halaman Utama</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="py-4 px-6 text-center text-xs text-slate-500 border-t border-slate-200/80 bg-white">
        &copy; {new Date().getFullYear()} RakitenDW.id · Seluruh hak cipta dilindungi.
      </footer>
    </div>
  );
}
