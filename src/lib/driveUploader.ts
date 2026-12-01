const TARGET_DRIVE_FOLDER = 'Web studio';

export interface AdminPaymentLogEntry {
  namaUser: string;
  noWaUser: string;
  namaWebsite: string;
  nomorResiPembayaran: string;
  paketAtauRevisi: string;
  waktuPembayaran?: string;
}

export interface DriveUploadPayload {
  zipBlob: Blob;
  filename: string;
  proofFilename: string;
  adminLog: AdminPaymentLogEntry;
  metadata: {
    siteTitle: string;
    track: string;
    customerName: string;
    waNumber: string;
    paymentMethod: string;
    selectedPlan?: string;
    billingCycle?: string;
    selectedDomain?: string;
    totalPrice?: string;
    receiptNumber?: string;
    checkoutType?: 'domain' | 'revision';
    revisionNotes?: string;
    sourceRevisionZip?: string;
  };
}

export interface DriveUploadResult {
  ok: boolean;
  filename: string;
  proofFilename: string;
  folderName: string;
  fileUrl?: string;
  spreadsheetUpdated?: boolean;
  excelFilename?: string;
  spreadsheetUrl?: string;
  spreadsheetError?: string;
  error?: string;
}

export async function uploadZipToDriveClient(
  params: DriveUploadPayload
): Promise<DriveUploadResult> {
  const formData = new FormData();
  formData.append('file', params.zipBlob, params.filename);
  formData.append('filename', params.filename);
  formData.append('proofFilename', params.proofFilename);
  formData.append('adminLog', JSON.stringify(params.adminLog));
  formData.append('metadata', JSON.stringify(params.metadata));

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 65000);

  try {
    const resp = await fetch('/api/drive/upload', {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    const rawText = await resp.text();
    let parsed: Partial<DriveUploadResult> = {};
    try {
      parsed = JSON.parse(rawText) as Partial<DriveUploadResult>;
    } catch {
      parsed = {};
    }

    if (!resp.ok || parsed.ok !== true) {
      const sizeLimitError =
        resp.status === 413
          ? 'Ukuran paket ZIP melebihi batas unggah server (~4,5 MB pada hosting serverless). Coba kurangi ukuran foto/gambar lalu kirim ulang.'
          : undefined;
      return {
        ok: false,
        filename: params.filename,
        proofFilename: params.proofFilename,
        folderName: parsed.folderName || TARGET_DRIVE_FOLDER,
        error:
          sizeLimitError ||
          parsed.error ||
          `Gagal mengunggah berkas ke folder ${TARGET_DRIVE_FOLDER} di Google Drive (HTTP ${resp.status}).`,
      };
    }

    return {
      ok: true,
      filename: parsed.filename || params.filename,
      proofFilename: parsed.proofFilename || params.proofFilename,
      folderName: parsed.folderName || TARGET_DRIVE_FOLDER,
      fileUrl: typeof parsed.fileUrl === 'string' ? parsed.fileUrl : undefined,
      spreadsheetUpdated: parsed.spreadsheetUpdated === true,
      excelFilename: typeof parsed.excelFilename === 'string' ? parsed.excelFilename : undefined,
      spreadsheetUrl: typeof parsed.spreadsheetUrl === 'string' ? parsed.spreadsheetUrl : undefined,
      spreadsheetError:
        typeof parsed.spreadsheetError === 'string' ? parsed.spreadsheetError : undefined,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      filename: params.filename,
      proofFilename: params.proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      error: isAbort
        ? 'Waktu pengiriman ke Google Drive habis (timeout). Anda dapat menekan "Kirim Ulang ke Google Drive" atau mengunduh file ZIP langsung.'
        : 'Terjadi gangguan jaringan saat mengirim file ZIP & catatan admin ke Google Drive.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
