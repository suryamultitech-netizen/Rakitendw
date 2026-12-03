import brandLogoTransparent from '../assets/images/rakitendw-logo-transparent.png';

export interface InvoiceData {
  invoiceNumber: string;
  issuedAtIso: string;
  checkoutType: 'domain' | 'revision';
  customerName: string;
  customerWaFormatted: string;
  siteTitle: string;
  trackName: string;
  planSummary: string;
  domain?: string;
  itemDescription: string;
  quantityLabel: string;
  unitPriceFormatted: string;
  totalFormatted: string;
  paymentMethod: string;
  receiptNumber: string;
  revisionNotes?: string;
  zipFilename: string;
  professionalRevisionCode?: string;
  professionalRevisionPlanLabel?: string;
  professionalRevisionUsed?: number;
  professionalRevisionRemaining?: number;
  professionalRevisionMax?: number;
  professionalRevisionExpiresLabel?: string;
  professionalRevisionValiditySummary?: string;
  professionalRevisionIsExpired?: boolean;
  isFreeProfessionalRevision?: boolean;
  language?: 'id' | 'en';
}

export function generateInvoiceNumber(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `INV-RDW-${yyyy}${mm}${dd}-${suffix}`;
}

export function buildInvoiceFilenameFromZip(zipFilename: string): string {
  const clean = (zipFilename || 'website.zip')
    .trim()
    .replace(/^.*[\\/]/, '')
    .replace(/[\r\n\t\0<>:"|?*]+/g, '')
    .replace(/\.zip$/i, '')
    .trim();
  return `Invoice-${clean || 'RakitenDW'}.pdf`;
}

function formatInvoiceDate(iso: string, lang: 'id' | 'en' = 'id'): string {
  const locale = lang === 'en' ? 'en-US' : 'id-ID';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toLocaleString(locale, {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return parsed.toLocaleString(locale, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function loadLogoDataUrl(): Promise<{ dataUrl: string; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || 206;
        const h = img.naturalHeight || 168;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ dataUrl: canvas.toDataURL('image/png'), width: w, height: h });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = brandLogoTransparent;
  });
}

export async function generateInvoicePdfBlob(
  data: InvoiceData
): Promise<{ blob: Blob; filename: string }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // Embed special revision code in uncompressed PDF properties so ZIP scanner reads it reliably
  doc.setProperties({
    title: `Invoice ${data.invoiceNumber} - RakitenDW.web.id`,
    subject: data.professionalRevisionCode
      ? `Kode Khusus Revisi ${data.professionalRevisionPlanLabel || 'RakitenDW'}: ${data.professionalRevisionCode}`
      : `Invoice Resmi RakitenDW.web.id (${data.siteTitle})`,
    author: 'RakitenDW.web.id',
    keywords: data.professionalRevisionCode
      ? `RakitenDW ${data.professionalRevisionPlanLabel || ''} ${data.professionalRevisionCode} revisi`
      : 'RakitenDW Invoice',
  });

  const isEn = data.language === 'en';
  const lang: 'id' | 'en' = isEn ? 'en' : 'id';
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;
  const issuedDateText = formatInvoiceDate(data.issuedAtIso, lang);

  // Top dual brand accent bar (Cobalt -> Flame Orange)
  doc.setFillColor(27, 93, 168);
  doc.rect(0, 0, pageWidth * 0.65, 3.5, 'F');
  doc.setFillColor(241, 106, 27);
  doc.rect(pageWidth * 0.65, 0, pageWidth * 0.35, 3.5, 'F');

  // Header Brand Lockup (Left)
  let headerLeftX = marginX;
  const logoInfo = await loadLogoDataUrl();
  if (logoInfo) {
    const logoH = 15;
    const logoW = (logoInfo.width / logoInfo.height) * logoH;
    doc.addImage(logoInfo.dataUrl, 'PNG', marginX, 14, logoW, logoH);
    headerLeftX = marginX + logoW + 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(11, 27, 52);
  doc.text('RakitenDW.web.id', headerLeftX, 21.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    isEn
      ? 'Professional Website Creation, Hosting & Domain Services'
      : 'Layanan Pembuatan Website, Hosting & Domain Profesional',
    headerLeftX,
    26.8
  );
  doc.text('WhatsApp: +62 812-3044-7408  |  RakitenDW.web.id', headerLeftX, 31.2);

  // Header Invoice Title & Paid Stamp (Right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(27, 93, 168);
  doc.text('INVOICE', pageWidth - marginX, 20.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(data.invoiceNumber, pageWidth - marginX, 25.8, { align: 'right' });
  doc.text(`${isEn ? 'Date' : 'Tanggal'}: ${issuedDateText}`, pageWidth - marginX, 30.2, {
    align: 'right',
  });

  // Verified Paid Stamp
  const badgeW = 46;
  const badgeH = 7;
  const badgeX = pageWidth - marginX - badgeW;
  const badgeY = 33.5;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.35);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.8, 1.8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(6, 95, 70);
  const freeRevisionStampLabel = data.professionalRevisionPlanLabel
    ?.toLowerCase()
    .includes('ekonomis')
    ? isEn
      ? 'FREE · ECO 3Y QUOTA'
      : 'GRATIS · KUOTA EKO 3T'
    : isEn
      ? 'FREE · PRO QUOTA'
      : 'GRATIS · KUOTA PRO';
  doc.text(
    data.isFreeProfessionalRevision
      ? freeRevisionStampLabel
      : isEn
        ? 'PAID · VERIFIED'
        : 'LUNAS · TERVERIFIKASI',
    badgeX + badgeW / 2,
    badgeY + 4.7,
    { align: 'center' }
  );

  // Divider line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(marginX, 45, pageWidth - marginX, 45);

  // Two-column Customer & Payment Details Card
  const infoY = 51;
  const colGap = 8;
  const colW = (contentWidth - colGap) / 2;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, infoY, colW, 38, 2.5, 2.5, 'FD');
  doc.roundedRect(marginX + colW + colGap, infoY, colW, 38, 2.5, 2.5, 'FD');

  // Left box: Billed To
  let ly = infoY + 6.5;
  const lx = marginX + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(27, 93, 168);
  doc.text(isEn ? 'BILLED TO' : 'DITAGIHKAN KEPADA', lx, ly);

  ly += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(11, 27, 52);
  doc.text(doc.splitTextToSize(data.customerName || '-', colW - 9)[0] || '-', lx, ly);

  ly += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`WhatsApp : ${data.customerWaFormatted || '-'}`, lx, ly);

  ly += 5;
  doc.text(
    `Website   : ${doc.splitTextToSize(data.domain || data.siteTitle || '-', colW - 26)[0] || '-'}`,
    lx,
    ly
  );

  ly += 5;
  doc.text(`${isEn ? 'Category ' : 'Kategori '} : ${data.trackName}`, lx, ly);

  // Right box: Payment Details
  let ry = infoY + 6.5;
  const rx = marginX + colW + colGap + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(27, 93, 168);
  doc.text(isEn ? 'PAYMENT DETAILS' : 'DETAIL PEMBAYARAN', rx, ry);

  ry += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const methodLines = doc.splitTextToSize(
    `${isEn ? 'Method' : 'Metode'} : ${data.paymentMethod || '-'}`,
    colW - 9
  );
  doc.text(methodLines.slice(0, 2), rx, ry);
  ry += methodLines.length > 1 ? 9.5 : 5.5;

  doc.text(
    `${isEn ? 'Receipt ' : 'No. Resi'} : ${doc.splitTextToSize(data.receiptNumber || '-', colW - 24)[0] || '-'}`,
    rx,
    ry
  );

  ry += 5.2;
  doc.text(
    `${isEn ? 'ZIP File ' : 'Paket ZIP'} : ${doc.splitTextToSize(data.zipFilename || '-', colW - 24)[0] || '-'}`,
    rx,
    ry
  );

  // Billing Table
  let tableY = infoY + 46;
  const colDescW = contentWidth * 0.5;
  const colQtyW = contentWidth * 0.16;
  const colUnitW = contentWidth * 0.17;

  // Table header
  doc.setFillColor(11, 27, 52);
  doc.roundedRect(marginX, tableY, contentWidth, 9.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(isEn ? 'Service Description' : 'Deskripsi Layanan', marginX + 4, tableY + 6.2);
  doc.text(isEn ? 'Duration / Qty' : 'Durasi / Qty', marginX + colDescW + 2, tableY + 6.2);
  doc.text(isEn ? 'Price' : 'Harga', marginX + colDescW + colQtyW + colUnitW - 2, tableY + 6.2, {
    align: 'right',
  });
  doc.text('Subtotal', marginX + contentWidth - 4, tableY + 6.2, { align: 'right' });

  tableY += 9.5;
  const descLines = doc.splitTextToSize(data.itemDescription, colDescW - 8);
  const subDetail =
    data.checkoutType === 'domain'
      ? isEn
        ? `Domain: ${data.domain || '-'} · Includes hosting, domain & complete ZIP package`
        : `Domain: ${data.domain || '-'} · Termasuk hosting, domain & file ZIP lengkap`
      : isEn
        ? `Website revision service · Source & updated files packaged inside ZIP`
        : `Layanan revisi website · Berkas sumber & revisi tersimpan dalam paket ZIP`;
  const subLines = doc.splitTextToSize(subDetail, colDescW - 8);
  const rowHeight = Math.max(18, descLines.length * 4.5 + subLines.length * 4 + 9);

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.rect(marginX, tableY, contentWidth, rowHeight, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(descLines, marginX + 4, tableY + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(subLines, marginX + 4, tableY + 6.5 + descLines.length * 4.6 + 1);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(data.quantityLabel, marginX + colDescW + 2, tableY + 7);
  doc.text(data.unitPriceFormatted, marginX + colDescW + colQtyW + colUnitW - 2, tableY + 7, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(11, 27, 52);
  doc.text(data.totalFormatted, marginX + contentWidth - 4, tableY + 7, { align: 'right' });

  tableY += rowHeight + 5;

  // Summary Total Box (Right Aligned)
  const totalBoxW = 84;
  const totalBoxX = pageWidth - marginX - totalBoxW;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(totalBoxX, tableY, totalBoxW, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal', totalBoxX + 4.5, tableY + 6.5);
  doc.text(data.totalFormatted, totalBoxX + totalBoxW - 4.5, tableY + 6.5, { align: 'right' });

  doc.setDrawColor(203, 213, 225);
  doc.line(totalBoxX + 4, tableY + 10, totalBoxX + totalBoxW - 4, tableY + 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(27, 93, 168);
  doc.text(isEn ? 'TOTAL PAID' : 'TOTAL DIBAYAR', totalBoxX + 4.5, tableY + 17);
  doc.text(data.totalFormatted, totalBoxX + totalBoxW - 4.5, tableY + 17, { align: 'right' });

  let cursorY = tableY + 28;

  // Dedicated Special Revision Code Box (Paket Ekonomis 3 Thn 5x / Pro 1 Thn 5x / Pro 3 Thn 20x)
  if (data.professionalRevisionCode) {
    const maxRev = data.professionalRevisionMax ?? 5;
    const usedRev = data.professionalRevisionUsed ?? 0;
    const remRev = data.professionalRevisionRemaining ?? Math.max(0, maxRev - usedRev);
    const planLabelText =
      data.professionalRevisionPlanLabel || (isEn ? 'Professional Plan' : 'Paket Professional');
    const expiresLabelText =
      data.professionalRevisionExpiresLabel ||
      (isEn ? 'While quota remains active' : 'Selama kuota tersedia');
    const isExpiredFlag = Boolean(data.professionalRevisionIsExpired);
    const proStatusText = isEn
      ? isExpiredFlag
        ? `The free revision code for ${planLabelText} expired on ${expiresLabelText} (used ${usedRev}/${maxRev}). Subsequent revisions use standard ${data.trackName} rates.`
        : remRev > 0
          ? `Remaining Free Revision Quota: ${remRev} of ${maxRev} revisions (used ${usedRev}/${maxRev}) · Valid until ${expiresLabelText}. Upload this ZIP or enter the code above in the Website Revision menu to submit free revisions.`
          : `All free revision quota for ${planLabelText} has been used (${usedRev}/${maxRev}). Subsequent revisions use standard ${data.trackName} rates.`
      : isExpiredFlag
        ? `Masa berlaku kode revisi gratis ${planLabelText} telah berakhir pada ${expiresLabelText} (terpakai ${usedRev}/${maxRev}). Revisi berikutnya menggunakan tarif reguler kategori ${data.trackName}.`
        : remRev > 0
          ? `Sisa Kuota Revisi Gratis: ${remRev} dari ${maxRev} kali (terpakai ${usedRev}/${maxRev}) · Berlaku s/d ${expiresLabelText}. Unggah file ZIP ini atau masukkan kode di atas pada menu Revisi Website untuk mengecek sisa masa gratis & revisi tanpa pembayaran.`
          : `Kuota revisi gratis ${planLabelText} telah habis terpakai (${usedRev}/${maxRev}). Revisi berikutnya menggunakan tarif reguler kategori ${data.trackName}.`;
    const proDescLines = doc.splitTextToSize(proStatusText, contentWidth - 10);
    const proBoxH = Math.max(30, 19 + proDescLines.length * 4.2);

    doc.setFillColor(11, 27, 52);
    doc.setDrawColor(212, 168, 83);
    doc.setLineWidth(0.6);
    doc.roundedRect(marginX, cursorY, contentWidth, proBoxH, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(231, 194, 120);
    doc.text(
      isEn
        ? `SPECIAL REVISION CODE — ${planLabelText.toUpperCase()} (MAX ${maxRev}X FREE)`
        : `KODE KHUSUS REVISI ${planLabelText.toUpperCase()} (MAKS. ${maxRev}X GRATIS)`,
      marginX + 5,
      cursorY + 6.5
    );

    doc.setFont('courier', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text(data.professionalRevisionCode, marginX + 5, cursorY + 13.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(203, 213, 225);
    doc.text(proDescLines, marginX + 5, cursorY + 19.8);

    cursorY += proBoxH + 6;
  }

  // Optional Revision Notes Section
  if (data.checkoutType === 'revision' && data.revisionNotes && data.revisionNotes.trim()) {
    const noteLines = doc.splitTextToSize(data.revisionNotes.trim(), contentWidth - 10);
    const noteBoxH = Math.max(16, noteLines.length * 4.2 + 10);
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(253, 230, 138);
    doc.roundedRect(marginX, cursorY, contentWidth, noteBoxH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(146, 64, 14);
    doc.text(isEn ? 'Customer Revision Notes:' : 'Catatan Revisi Pelanggan:', marginX + 5, cursorY + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(120, 53, 15);
    doc.text(noteLines.slice(0, 4), marginX + 5, cursorY + 11.2);

    cursorY += noteBoxH + 6;
  }

  // Gratitude & Electronic Authenticity Box
  const gratitudeY = Math.min(Math.max(cursorY + 2, 195), pageHeight - 48);
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(marginX, gratitudeY, contentWidth, 24, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(11, 27, 52);
  doc.text(
    isEn
      ? 'Thank you for trusting RakitenDW.web.id'
      : 'Terima kasih telah mempercayai RakitenDW.web.id',
    marginX + 5,
    gratitudeY + 7
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  const thanksBody = isEn
    ? 'This invoice is issued electronically as valid official confirmation and is automatically bundled inside your order ZIP file. For any inquiries, contact our team via WhatsApp at +62 812-3044-7408.'
    : 'Invoice ini diterbitkan secara elektronik sebagai bukti konfirmasi resmi yang sah dan ikut tersimpan di dalam file ZIP pesanan Anda. Jika ada pertanyaan, hubungi tim kami melalui WhatsApp +62 812-3044-7408.';
  doc.text(doc.splitTextToSize(thanksBody, contentWidth - 10), marginX + 5, gratitudeY + 12.5);

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, pageHeight - 18, pageWidth - marginX, pageHeight - 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    isEn
      ? `RakitenDW.web.id · Official Invoice ${data.invoiceNumber} · Generated electronically`
      : `RakitenDW.web.id · Invoice Resmi ${data.invoiceNumber} · Dicetak/diunduh secara elektronik`,
    pageWidth / 2,
    pageHeight - 12,
    { align: 'center' }
  );

  const blob = doc.output('blob');
  const filename = buildInvoiceFilenameFromZip(data.zipFilename);
  return { blob, filename };
}

export function downloadInvoicePdf(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function escapeHtml(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printInvoiceDocument(data: InvoiceData): void {
  const isEn = data.language === 'en';
  const lang: 'id' | 'en' = isEn ? 'en' : 'id';
  const issuedDateText = formatInvoiceDate(data.issuedAtIso, lang);
  const subDetail =
    data.checkoutType === 'domain'
      ? isEn
        ? `Domain: ${data.domain || '-'} · Includes hosting, domain & complete ZIP package`
        : `Domain: ${data.domain || '-'} · Termasuk hosting, domain & file ZIP lengkap`
      : isEn
        ? `Website revision service · Source & updated files packaged inside ZIP`
        : `Layanan revisi website · Berkas sumber & revisi tersimpan dalam paket ZIP`;

  const proCodeBlock = data.professionalRevisionCode
    ? (() => {
        const maxRev = data.professionalRevisionMax ?? 5;
        const usedRev = data.professionalRevisionUsed ?? 0;
        const remRev = data.professionalRevisionRemaining ?? Math.max(0, maxRev - usedRev);
        const planLabelText =
          data.professionalRevisionPlanLabel || (isEn ? 'Professional Plan' : 'Paket Professional');
        const expiresLabelText =
          data.professionalRevisionExpiresLabel ||
          (isEn ? 'While quota remains active' : 'Selama kuota tersedia');
        const isExpiredFlag = Boolean(data.professionalRevisionIsExpired);
        const note = isEn
          ? isExpiredFlag
            ? `The free revision code for ${escapeHtml(planLabelText)} expired on <strong>${escapeHtml(expiresLabelText)}</strong> (used ${usedRev}/${maxRev}). Subsequent revisions use standard ${escapeHtml(data.trackName)} rates.`
            : remRev > 0
              ? `Remaining Free Revision Quota: <strong>${remRev} of ${maxRev} revisions</strong> (used ${usedRev}/${maxRev}) · Valid until <strong>${escapeHtml(expiresLabelText)}</strong>. Upload this ZIP or enter the special code when revising to check remaining free quota &amp; submit free revisions.`
              : `All free revision quota for ${escapeHtml(planLabelText)} has been used (${usedRev}/${maxRev}). Subsequent revisions use standard ${escapeHtml(data.trackName)} rates.`
          : isExpiredFlag
            ? `Masa berlaku kode revisi gratis ${escapeHtml(planLabelText)} telah berakhir pada <strong>${escapeHtml(expiresLabelText)}</strong> (terpakai ${usedRev}/${maxRev}). Revisi berikutnya menggunakan tarif reguler kategori ${escapeHtml(data.trackName)}.`
            : remRev > 0
              ? `Sisa Kuota Revisi Gratis: <strong>${remRev} dari ${maxRev} kali</strong> (terpakai ${usedRev}/${maxRev}) · Berlaku s/d <strong>${escapeHtml(expiresLabelText)}</strong>. Unggah file ZIP atau masukkan kode khusus ini saat revisi untuk mengecek sisa masa gratis &amp; revisi tanpa pembayaran.`
              : `Kuota revisi gratis ${escapeHtml(planLabelText)} telah habis terpakai (${usedRev}/${maxRev}). Revisi berikutnya menggunakan tarif reguler kategori ${escapeHtml(data.trackName)}.`;
        return `<div class="pro-code-box">
          <div class="pro-code-label">${
            isEn
              ? `SPECIAL REVISION CODE — ${escapeHtml(planLabelText.toUpperCase())} (MAX ${maxRev}X FREE)`
              : `KODE KHUSUS REVISI ${escapeHtml(planLabelText.toUpperCase())} (MAKS. ${maxRev}X GRATIS)`
          }</div>
          <div class="pro-code-val">${escapeHtml(data.professionalRevisionCode)}</div>
          <div class="pro-code-desc">${note}</div>
        </div>`;
      })()
    : '';

  const revisionBlock =
    data.checkoutType === 'revision' && data.revisionNotes?.trim()
      ? `<div class="notes-box">
          <div class="notes-title">${isEn ? 'Customer Revision Notes' : 'Catatan Revisi Pelanggan'}</div>
          <div class="notes-body">${escapeHtml(data.revisionNotes.trim())}</div>
        </div>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${escapeHtml(data.invoiceNumber)} - RakitenDW.web.id</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0b1b34;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .accent-bar {
      height: 5px;
      width: 100%;
      background: linear-gradient(90deg, #1b5da8 0%, #1b5da8 65%, #f16a1b 65%, #f16a1b 100%);
      margin-bottom: 22px;
      border-radius: 3px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      padding-bottom: 18px;
      border-bottom: 1px solid #e2e8f0;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand img {
      height: 52px;
      width: auto;
      object-fit: contain;
    }
    .brand-title {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #0b1b34;
    }
    .brand-title span { color: #1b5da8; }
    .brand-sub {
      font-size: 11px;
      color: #475569;
      margin-top: 2px;
      line-height: 1.45;
    }
    .inv-meta {
      text-align: right;
    }
    .inv-title {
      font-size: 22px;
      font-weight: 800;
      color: #1b5da8;
      letter-spacing: 0.04em;
    }
    .inv-num {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
      color: #334155;
      margin-top: 4px;
    }
    .inv-date {
      font-size: 11px;
      color: #64748b;
      margin-top: 2px;
    }
    .paid-stamp {
      display: inline-block;
      margin-top: 8px;
      padding: 4px 12px;
      border-radius: 6px;
      background: #ecfdf5;
      border: 1px solid #10b981;
      color: #065f46;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-top: 20px;
    }
    .info-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px 16px;
    }
    .box-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #1b5da8;
      margin-bottom: 8px;
    }
    .customer-name {
      font-size: 14px;
      font-weight: 700;
      color: #0b1b34;
      margin-bottom: 6px;
    }
    .meta-row {
      font-size: 11.5px;
      color: #334155;
      line-height: 1.65;
      word-break: break-word;
    }
    .meta-row strong { color: #0f172a; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 22px;
    }
    thead th {
      background: #0b1b34;
      color: #ffffff;
      font-size: 11px;
      font-weight: 700;
      text-align: left;
      padding: 10px 12px;
    }
    thead th.num { text-align: right; }
    tbody td {
      padding: 14px 12px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 12px;
      vertical-align: top;
    }
    tbody td.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .item-title { font-weight: 700; color: #0f172a; font-size: 13px; }
    .item-sub { font-size: 11px; color: #64748b; margin-top: 4px; }
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }
    .totals-box {
      width: 280px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 16px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #475569;
      padding: 4px 0;
    }
    .totals-row.grand {
      margin-top: 6px;
      padding-top: 8px;
      border-top: 1px solid #cbd5e1;
      font-size: 14px;
      font-weight: 800;
      color: #1b5da8;
    }
    .notes-box {
      margin-top: 18px;
      padding: 12px 14px;
      border-radius: 8px;
      background: #fffbeb;
      border: 1px solid #fde68a;
    }
    .pro-code-box {
      margin-top: 18px;
      padding: 14px 16px;
      border-radius: 10px;
      background: #0b1b34;
      border: 1.5px solid #d4a853;
      color: #ffffff;
    }
    .pro-code-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #e7c278;
    }
    .pro-code-val {
      margin-top: 6px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 18px;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: #ffffff;
    }
    .pro-code-desc {
      margin-top: 6px;
      font-size: 11px;
      line-height: 1.5;
      color: #cbd5e1;
    }
    .notes-title { font-size: 11px; font-weight: 700; color: #92400e; margin-bottom: 4px; }
    .notes-body { font-size: 11.5px; color: #78350f; line-height: 1.5; white-space: pre-wrap; }
    .thanks-box {
      margin-top: 26px;
      padding: 14px 16px;
      border-radius: 10px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
    }
    .thanks-title { font-size: 12.5px; font-weight: 700; color: #0b1b34; }
    .thanks-body { font-size: 11px; color: #334155; margin-top: 4px; line-height: 1.55; }
    .footer {
      margin-top: 32px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 10.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="accent-bar"></div>
  <div class="header">
    <div class="brand">
      <img src="${escapeHtml(brandLogoTransparent)}" alt="Logo RakitenDW.web.id" />
      <div>
        <div class="brand-title">Rakiten<span>DW.web.id</span></div>
        <div class="brand-sub">
          ${
            isEn
              ? 'Professional Website Creation, Hosting &amp; Domain Services'
              : 'Layanan Pembuatan Website, Hosting &amp; Domain Profesional'
          }<br />
          WhatsApp: +62 812-3044-7408 · RakitenDW.web.id
        </div>
      </div>
    </div>
    <div class="inv-meta">
      <div class="inv-title">INVOICE</div>
      <div class="inv-num">${escapeHtml(data.invoiceNumber)}</div>
      <div class="inv-date">${isEn ? 'Date' : 'Tanggal'}: ${escapeHtml(issuedDateText)}</div>
      <div class="paid-stamp">${
        data.isFreeProfessionalRevision
          ? data.professionalRevisionPlanLabel?.toLowerCase().includes('ekonomis')
            ? isEn
              ? 'FREE · ECO 3Y QUOTA'
              : 'GRATIS · KUOTA EKO 3T'
            : isEn
              ? 'FREE · PRO QUOTA'
              : 'GRATIS · KUOTA PRO'
          : isEn
            ? 'PAID · VERIFIED'
            : 'LUNAS · TERVERIFIKASI'
      }</div>
    </div>
  </div>

  <div class="grid-2">
    <div class="info-box">
      <div class="box-label">${isEn ? 'BILLED TO' : 'DITAGIHKAN KEPADA'}</div>
      <div class="customer-name">${escapeHtml(data.customerName || '-')}</div>
      <div class="meta-row"><strong>WhatsApp:</strong> ${escapeHtml(data.customerWaFormatted || '-')}</div>
      <div class="meta-row"><strong>Website:</strong> ${escapeHtml(data.domain || data.siteTitle || '-')}</div>
      <div class="meta-row"><strong>${isEn ? 'Category' : 'Kategori'}:</strong> ${escapeHtml(data.trackName)}</div>
    </div>
    <div class="info-box">
      <div class="box-label">${isEn ? 'PAYMENT DETAILS' : 'DETAIL PEMBAYARAN'}</div>
      <div class="meta-row"><strong>${isEn ? 'Method' : 'Metode'}:</strong> ${escapeHtml(data.paymentMethod || '-')}</div>
      <div class="meta-row"><strong>${isEn ? 'Receipt No.' : 'No. Resi'}:</strong> ${escapeHtml(data.receiptNumber || '-')}</div>
      <div class="meta-row"><strong>${isEn ? 'ZIP File' : 'Berkas ZIP'}:</strong> ${escapeHtml(data.zipFilename || '-')}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 50%">${isEn ? 'Service Description' : 'Deskripsi Layanan'}</th>
        <th style="width: 16%">${isEn ? 'Duration / Qty' : 'Durasi / Qty'}</th>
        <th class="num" style="width: 17%">${isEn ? 'Price' : 'Harga'}</th>
        <th class="num" style="width: 17%">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <div class="item-title">${escapeHtml(data.itemDescription)}</div>
          <div class="item-sub">${escapeHtml(subDetail)}</div>
        </td>
        <td>${escapeHtml(data.quantityLabel)}</td>
        <td class="num">${escapeHtml(data.unitPriceFormatted)}</td>
        <td class="num"><strong>${escapeHtml(data.totalFormatted)}</strong></td>
      </tr>
    </tbody>
  </table>

  <div class="totals-wrap">
    <div class="totals-box">
      <div class="totals-row">
        <span>Subtotal</span>
        <span>${escapeHtml(data.totalFormatted)}</span>
      </div>
      <div class="totals-row grand">
        <span>${isEn ? 'TOTAL PAID' : 'TOTAL DIBAYAR'}</span>
        <span>${escapeHtml(data.totalFormatted)}</span>
      </div>
    </div>
  </div>

  ${proCodeBlock}
  ${revisionBlock}

  <div class="thanks-box">
    <div class="thanks-title">${
      isEn
        ? 'Thank you for trusting RakitenDW.web.id'
        : 'Terima kasih telah mempercayai RakitenDW.web.id'
    }</div>
    <div class="thanks-body">
      ${
        isEn
          ? 'This invoice is issued electronically as valid payment confirmation and is automatically bundled inside your order ZIP file. If you have any questions, contact our team via WhatsApp at +62 812-3044-7408.'
          : 'Invoice ini diterbitkan secara elektronik sebagai bukti konfirmasi pembayaran yang sah dan ikut dikemas otomatis di dalam file ZIP pesanan Anda. Jika ada pertanyaan, hubungi tim kami melalui WhatsApp +62 812-3044-7408.'
      }
    </div>
  </div>

  <div class="footer">
    ${
      isEn
        ? `RakitenDW.web.id · Official Invoice ${escapeHtml(data.invoiceNumber)} · Valid Electronic Document`
        : `RakitenDW.web.id · Invoice Resmi ${escapeHtml(data.invoiceNumber)} · Dokumen Elektronik Sah`
    }
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.addEventListener('afterprint', cleanup, { once: true });
    window.setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch {
        cleanup();
      }
    }, 200);
    window.setTimeout(cleanup, 60000);
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
}
