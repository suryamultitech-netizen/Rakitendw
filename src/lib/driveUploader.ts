const TARGET_DRIVE_FOLDER = 'Web studio';

export interface DriveUploadPayload {
  zipBlob: Blob;
  filename: string;
  proofFilename: string;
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
  };
}

export interface DriveUploadResult {
  ok: boolean;
  filename: string;
  proofFilename: string;
  folderName: string;
  fileUrl?: string;
  error?: string;
}

export async function uploadZipToDriveClient(
  params: DriveUploadPayload
): Promise<DriveUploadResult> {
  const formData = new FormData();
  formData.append('file', params.zipBlob, params.filename);
  formData.append('filename', params.filename);
  formData.append('proofFilename', params.proofFilename);
  formData.append('metadata', JSON.stringify(params.metadata));

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 35000);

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
          `Gagal mengunggah berkas ke folder ${TARGET_DRIVE_FOLDER} di Google Drive.`,
      };
    }

    return {
      ok: true,
      filename: parsed.filename || params.filename,
      proofFilename: parsed.proofFilename || params.proofFilename,
      folderName: parsed.folderName || TARGET_DRIVE_FOLDER,
      fileUrl: typeof parsed.fileUrl === 'string' ? parsed.fileUrl : undefined,
    };
  } catch {
    return {
      ok: false,
      filename: params.filename,
      proofFilename: params.proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      error:
        'Terjadi gangguan jaringan saat mengirim file ZIP & bukti pembayaran ke Google Drive.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
