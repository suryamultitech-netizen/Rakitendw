import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileDown,
  KeyRound,
  Loader2,
  MessageCircle,
  Printer,
  RefreshCw,
  Send,
} from 'lucide-react';
import type { PaymentCompletionSummary } from './ZipInspectorPanel';
import brandLogoTransparent from '../assets/images/rakitendw-logo-transparent.png';
import {
  buildInvoiceFilenameFromZip,
  downloadInvoicePdf,
  generateInvoicePdfBlob,
  printInvoiceDocument,
} from '../lib/invoicePdf';
import { uploadZipToDriveClient } from '../lib/driveUploader';
import { useLanguage } from '../context/LanguageContext';

interface PaymentThankYouScreenProps {
  summary: PaymentCompletionSummary;
  onBackToHome: () => void;
}

export function PaymentThankYouScreen({
  summary,
  onBackToHome,
}: PaymentThankYouScreenProps) {
  const { isEnglish } = useLanguage();
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isRetryingDrive, setIsRetryingDrive] = useState(false);
  const [waNotifOpened, setWaNotifOpened] = useState(false);
  const [showNotifPreview, setShowNotifPreview] = useState(false);
  const [copiedProCode, setCopiedProCode] = useState(false);
  const [driveState, setDriveState] = useState(() => ({
    uploaded: summary.driveUploaded,
    filename: summary.driveFilename || summary.zipFilename,
    folder: summary.driveFolder || 'Web studio',
    excelUpdated: summary.excelUpdated,
    excelFilename: summary.excelFilename,
    spreadsheetError: summary.spreadsheetError,
    error: summary.driveError,
  }));

  const customerGreeting =
    summary.customerName && summary.customerName.trim().length > 0
      ? summary.customerName.trim()
      : null;

  async function handleRetryDriveUpload() {
    if (!summary.retryDrivePayload || isRetryingDrive) return;
    setIsRetryingDrive(true);
    try {
      const uploadRes = await uploadZipToDriveClient(
        summary.retryDrivePayload,
        isEnglish ? 'en' : 'id'
      );
      setDriveState({
        uploaded: uploadRes.ok,
        filename: uploadRes.filename,
        folder: uploadRes.folderName,
        excelUpdated: uploadRes.spreadsheetUpdated,
        excelFilename: uploadRes.excelFilename,
        spreadsheetError: uploadRes.spreadsheetError,
        error: uploadRes.ok ? undefined : uploadRes.error,
      });
    } finally {
      setIsRetryingDrive(false);
    }
  }

  async function handleDownloadInvoicePdf() {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      if (summary.invoicePdfBlob) {
        const filename =
          summary.invoiceFilename || buildInvoiceFilenameFromZip(summary.invoiceData.zipFilename);
        downloadInvoicePdf(summary.invoicePdfBlob, filename);
        return;
      }
      const generated = await generateInvoicePdfBlob(summary.invoiceData);
      downloadInvoicePdf(generated.blob, generated.filename);
    } finally {
      setIsDownloadingPdf(false);
    }
  }

  function handlePrintInvoice() {
    printInvoiceDocument(summary.invoiceData);
  }

  function handleCopyProCode() {
    if (!summary.professionalRevisionCode) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(summary.professionalRevisionCode);
    }
    setCopiedProCode(true);
    window.setTimeout(() => setCopiedProCode(false), 2200);
  }

  return (
    <div className="min-h-screen w-full thankyou-appreciation-bg flex flex-col justify-between px-4 sm:px-6 lg:px-10 py-10 sm:py-14 text-[#0B1220]">
      <main className="flex-1 flex flex-col items-center justify-center w-full max-w-3xl mx-auto">
        {/* Commanding Frameless Brand Lockup */}
        <div className="flex flex-col items-center text-center">
          <img
            src={brandLogoTransparent}
            alt="Logo RakitenDW.web.id"
            referrerPolicy="no-referrer"
            className="h-24 sm:h-32 md:h-36 w-auto object-contain select-none pointer-events-none drop-shadow-[0_12px_22px_rgba(11,26,51,0.18)]"
          />

          <p
            className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0B1B34]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Rakiten<span className="brand-text-gradient">DW.web.id</span>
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
            {isEnglish ? 'Thank you for trusting ' : 'Terima kasih telah mempercayai '}
            <span className="brand-text-gradient">RakitenDW.web.id</span>
          </h1>

          <p className="mt-3.5 text-sm sm:text-base text-slate-700 leading-relaxed max-w-xl">
            {isEnglish ? (
              <>
                {customerGreeting ? (
                  <>
                    Our sincere appreciation to{' '}
                    <strong className="text-[#0B1B34]">{customerGreeting}</strong>.{' '}
                  </>
                ) : null}
                {summary.isFreeProfessionalRevision
                  ? `Your free revision request using your ${summary.professionalRevisionPlanLabel || 'Official Plan'} quota has been received and your updated website files are stored in our team system.`
                  : 'Your payment confirmation has been received and all form inputs have been cleared automatically.'}{' '}
                Our team will promptly process{' '}
                {summary.checkoutType === 'revision'
                  ? 'your website revision request'
                  : `your ${summary.planSummary} order${summary.domain ? ` (${summary.domain})` : ''}`}
                .
              </>
            ) : (
              <>
                {customerGreeting ? (
                  <>
                    Apresiasi tulus kami untuk{' '}
                    <strong className="text-[#0B1B34]">{customerGreeting}</strong>.{' '}
                  </>
                ) : null}
                {summary.isFreeProfessionalRevision
                  ? `Pengajuan revisi gratis menggunakan kuota ${summary.professionalRevisionPlanLabel || 'Paket Resmi'} Anda telah kami terima dan berkas website terbaru telah tersimpan ke sistem tim kami.`
                  : 'Konfirmasi pembayaran Anda telah kami terima dengan baik dan seluruh isian formulir telah dibersihkan secara otomatis.'}{' '}
                Tim kami segera memproses{' '}
                {summary.checkoutType === 'revision'
                  ? 'permintaan revisi website Anda'
                  : `pesanan ${summary.planSummary}${summary.domain ? ` (${summary.domain})` : ''}`}
                .
              </>
            )}
          </p>
        </div>

        {/* Rich Multi-Toned Appreciation & Support Folio */}
        <section
          aria-label={
            isEnglish
              ? 'Order confirmation summary and admin notification'
              : 'Ringkasan konfirmasi dan notifikasi admin'
          }
          className="mt-8 w-full rounded-3xl overflow-hidden bg-white/88 backdrop-blur-md border border-[#1B5DA8]/15 shadow-[0_32px_80px_-42px_rgba(11,26,51,0.34)]"
        >
          <div className="h-1 w-full brand-accent-bar" aria-hidden="true" />

          {/* Structured Order Confirmation Details */}
          <div className="px-6 sm:px-10 py-6 sm:py-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
              <div className="space-y-0.5 text-left">
                <p className="text-xs font-semibold text-[#1B5DA8]">
                  {isEnglish ? 'Order Confirmation Summary' : 'Ringkasan Konfirmasi Pesanan'} ·{' '}
                  <span className="text-emerald-800">
                    {summary.isFreeProfessionalRevision
                      ? isEnglish
                        ? `Free · ${summary.professionalRevisionPlanLabel || 'Official Revision'} Quota`
                        : `Gratis · Kuota ${summary.professionalRevisionPlanLabel || 'Revisi Resmi'}`
                      : isEnglish
                        ? 'Payment Confirmed'
                        : 'Pembayaran Terkonfirmasi'}
                  </span>
                </p>
                <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {isEnglish ? 'Invoice No.:' : 'No. Invoice:'} {summary.invoiceData.invoiceNumber}
                </p>
              </div>

              {/* Invoice Print & Download PDF Buttons ONLY (Download ZIP intentionally removed) */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrintInvoice}
                  title={isEnglish ? 'Print Invoice' : 'Cetak Invoice'}
                  aria-label="Print Invoice PDF"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#0B1B34] bg-slate-100 hover:bg-slate-200/85 border border-slate-200/90 rounded-xl transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#1B5DA8]"
                >
                  <Printer className="w-4 h-4 text-[#1B5DA8] shrink-0" aria-hidden="true" />
                  <span>{isEnglish ? 'Print Invoice' : 'Cetak Invoice'}</span>
                </button>
                <button
                  type="button"
                  disabled={isDownloadingPdf}
                  onClick={() => void handleDownloadInvoicePdf()}
                  title={isEnglish ? 'Download Invoice as PDF' : 'Unduh Invoice dalam format PDF'}
                  aria-label="Download Invoice PDF"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#1B5DA8] hover:bg-[#154A8A] disabled:opacity-70 rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-[0_8px_18px_-10px_rgba(27,93,168,0.75)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5DA8]"
                >
                  {isDownloadingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isEnglish ? 'Download PDF' : 'Unduh PDF'}</span>
                </button>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
              <div className="space-y-0.5">
                <dt className="text-[11px] font-medium text-slate-500">
                  {isEnglish ? 'Category & Plan' : 'Kategori & Paket'}
                </dt>
                <dd className="text-xs sm:text-sm font-bold text-[#0B1B34]">
                  {summary.trackName} · {summary.planSummary}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[11px] font-medium text-slate-500">
                  {summary.domain
                    ? isEnglish
                      ? 'Selected Domain'
                      : 'Domain Pilihan'
                    : isEnglish
                      ? 'Website Name'
                      : 'Nama Website'}
                </dt>
                <dd className="text-xs sm:text-sm font-bold text-[#0B1B34] font-mono truncate">
                  {summary.domain || summary.siteTitle}
                </dd>
              </div>
              <div className="space-y-0.5 sm:text-right">
                <dt className="text-[11px] font-medium text-slate-500">
                  {isEnglish ? 'Total Payment' : 'Total Pembayaran'}
                </dt>
                <dd className="text-sm sm:text-base font-extrabold text-[#1B5DA8] font-mono tabular-nums">
                  {summary.totalFormatted}
                </dd>
              </div>
            </dl>

            {/* Special Revision Code Card (Ekonomis 3 Thn 5x / Pro 1 Thn 5x / Pro 3 Thn 20x) */}
            {summary.professionalRevisionCode && (
              <div className="p-4 sm:p-5 rounded-2xl bg-[#0B1B34] border border-amber-400/55 text-white text-left space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-300">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isEnglish ? 'Special Revision Code' : 'Kode Khusus Revisi'} ·{' '}
                      {summary.professionalRevisionPlanLabel ||
                        (isEnglish ? 'Professional Plan' : 'Paket Professional')}
                    </span>
                  </p>
                  <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                    {isEnglish ? 'Remaining Quota:' : 'Sisa Kuota:'}{' '}
                    {summary.professionalRevisionRemaining ?? 0} /{' '}
                    {summary.professionalRevisionMax ?? 5}x {isEnglish ? 'Free' : 'Gratis'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                  <code className="text-sm sm:text-base font-extrabold tracking-wide text-white font-mono break-all">
                    {summary.professionalRevisionCode}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyProCode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1B34] bg-amber-300 hover:bg-amber-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedProCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isEnglish ? 'Copied' : 'Tersalin'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isEnglish ? 'Copy Code' : 'Salin Kode'}</span>
                      </>
                    )}
                  </button>
                </div>

                {summary.professionalRevisionValiditySummary && (
                  <p className="text-[11px] font-semibold text-sky-200">
                    {isEnglish ? 'Validity Period:' : 'Masa Berlaku:'}{' '}
                    {summary.professionalRevisionValiditySummary}
                  </p>
                )}

                <p className="text-xs text-slate-300 leading-relaxed">
                  {summary.professionalRevisionIsExpired
                    ? isEnglish
                      ? `The free revision code validity period for ${summary.professionalRevisionPlanLabel || 'your plan'} has expired. Subsequent revisions follow regular rates.`
                      : `Masa berlaku kode revisi gratis ${summary.professionalRevisionPlanLabel || ''} telah berakhir. Revisi selanjutnya mengikuti tarif reguler.`
                    : (summary.professionalRevisionRemaining ?? 0) > 0
                      ? isEnglish
                        ? 'This code is automatically printed on the PDF Invoice inside your ZIP file and tracks your remaining quota and validity period. When submitting your next revision, simply upload the ZIP file or enter this code so the builder displays your remaining quota and validity status.'
                        : 'Kode ini otomatis tercetak pada Invoice PDF di dalam file ZIP Anda dan menyimpan sisa kuota serta masa berlakunya. Saat mengajukan revisi berikutnya, cukup unggah file ZIP atau masukkan kode ini agar builder langsung menampilkan sisa kuota & status masa berlakunya.'
                      : isEnglish
                        ? `All ${summary.professionalRevisionMax ?? 5}x free revisions for ${summary.professionalRevisionPlanLabel || 'your plan'} have been used. Subsequent revisions follow regular rates.`
                        : `Seluruh kuota ${summary.professionalRevisionMax ?? 5}x revisi gratis ${summary.professionalRevisionPlanLabel || ''} telah digunakan. Revisi selanjutnya mengikuti tarif reguler.`}
                </p>
              </div>
            )}

            {/* Official WhatsApp Admin Notification Block (via Registered WA) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/85 border border-emerald-200 text-left space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-bold text-emerald-950 uppercase tracking-wide">
                    {isEnglish
                      ? 'Notify RakitenDW Admin via WhatsApp'
                      : 'Notifikasi ke WhatsApp Admin RakitenDW'}
                  </p>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    {isEnglish ? (
                      <>
                        Send an automatic notification from your registered WhatsApp (
                        <strong className="font-mono tabular-nums">
                          {summary.formattedWa || '-'}
                        </strong>
                        ) to Admin (<strong className="font-mono">+62 812-3044-7408</strong>) so
                        your order &amp; files are verified right away.
                      </>
                    ) : (
                      <>
                        Kirim notifikasi otomatis dari WhatsApp terdaftar Anda (
                        <strong className="font-mono tabular-nums">
                          {summary.formattedWa || '-'}
                        </strong>
                        ) ke Admin (<strong className="font-mono">+62 812-3044-7408</strong>) agar
                        pesanan &amp; berkas Anda segera diverifikasi.
                      </>
                    )}
                  </p>
                </div>
                {waNotifOpened && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 bg-emerald-100 border border-emerald-300 rounded-lg shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEnglish ? 'Notification Opened' : 'Notifikasi Dibuka'}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={summary.adminNotificationWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setWaNotifOpened(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors shadow-[0_8px_18px_-10px_rgba(15,122,72,0.7)] whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {waNotifOpened
                      ? isEnglish
                        ? 'Resend Notification to Admin WA'
                        : 'Kirim Ulang Notifikasi ke WA Admin'
                      : isEnglish
                        ? 'Send Notification to Admin WA'
                        : 'Kirim Notifikasi ke WA Admin'}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => setShowNotifPreview((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300/90 hover:bg-emerald-100/70 rounded-xl transition-colors cursor-pointer"
                >
                  <span>
                    {showNotifPreview
                      ? isEnglish
                        ? 'Hide Message Preview'
                        : 'Sembunyikan Isi Pesan'
                      : isEnglish
                        ? 'View Notification Text'
                        : 'Lihat Isi Notifikasi'}
                  </span>
                  {showNotifPreview ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {showNotifPreview && (
                <pre className="p-3 rounded-xl bg-white border border-emerald-200 text-[11px] font-mono text-slate-800 whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
                  {summary.adminNotificationText}
                </pre>
              )}
            </div>

            {(summary.receiptNumber ||
              summary.invoiceFilename ||
              (driveState.uploaded && driveState.filename)) && (
              <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] font-mono text-slate-600">
                {summary.receiptNumber && (
                  <span>
                    {isEnglish ? 'Receipt No.:' : 'No. Resi:'} {summary.receiptNumber}
                  </span>
                )}
                {driveState.uploaded && driveState.filename ? (
                  <span className="text-emerald-800">
                    {isEnglish
                      ? `Files saved automatically to team system (${driveState.folder}): `
                      : `Berkas tersimpan otomatis di sistem tim (${driveState.folder}): `}
                    {driveState.filename}
                    {summary.invoiceFilename
                      ? isEnglish
                        ? ` (includes ${summary.invoiceFilename})`
                        : ` (termasuk ${summary.invoiceFilename})`
                      : ''}
                    {driveState.excelUpdated && driveState.excelFilename
                      ? ` · ${driveState.excelFilename}`
                      : ''}
                  </span>
                ) : summary.invoiceFilename ? (
                  <span className="text-slate-600">Invoice PDF: {summary.invoiceFilename}</span>
                ) : null}
              </div>
            )}

            {driveState.uploaded && driveState.spreadsheetError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-left text-xs text-amber-950 leading-relaxed"
              >
                <p className="font-semibold">
                  {isEnglish
                    ? 'Order files saved, but Excel log requires Apps Script permission:'
                    : 'Berkas pesanan tersimpan, namun catatan Excel perlu izin Apps Script:'}
                </p>
                <p className="mt-0.5 text-amber-900">{driveState.spreadsheetError}</p>
              </div>
            )}

            {!driveState.uploaded && driveState.error && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-left text-xs text-amber-950 leading-relaxed space-y-3"
              >
                <div>
                  <p className="font-semibold text-amber-950">
                    {isEnglish
                      ? `Order files not yet uploaded to Google Drive (${driveState.folder}):`
                      : `Berkas pesanan belum masuk ke Google Drive (${driveState.folder}):`}
                  </p>
                  <p className="mt-1 text-amber-900">{driveState.error}</p>
                </div>
                {summary.retryDrivePayload && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isRetryingDrive}
                      onClick={() => void handleRetryDriveUpload()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5DA8] hover:bg-[#154A8A] disabled:opacity-70 rounded-lg transition-colors cursor-pointer"
                    >
                      {isRetryingDrive ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isRetryingDrive
                          ? isEnglish
                            ? 'Resending...'
                            : 'Mengirim Ulang...'
                          : isEnglish
                            ? 'Resend to Google Drive'
                            : 'Kirim Ulang ke Google Drive'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Rich Royal Sapphire Support Band */}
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
                  {isEnglish ? 'Have any questions?' : 'Jika ada yang ditanyakan'}
                </h2>
                <p className="text-xs sm:text-sm text-sky-100/90 leading-relaxed">
                  {isEnglish
                    ? 'Our team is ready to assist you until your website is live and meets your expectations. Feel free to reach out on WhatsApp anytime.'
                    : 'Tim kami siap mendampingi Anda sampai website benar-benar online dan sesuai harapan. Jangan sungkan untuk langsung menyapa kami melalui WhatsApp.'}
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
                  <span>{isEnglish ? 'Contact Us' : 'Hubungi Kami'}</span>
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
            <span>{isEnglish ? 'Back to Home' : 'Kembali ke Halaman Utama'}</span>
          </button>
        </div>
      </main>

      <footer className="mt-8 text-center text-xs text-slate-500">
        &copy; 2026 Powered by RakitenDW
      </footer>
    </div>
  );
}
