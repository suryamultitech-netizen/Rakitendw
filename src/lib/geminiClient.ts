import type { SiteInspirationStyle, WebsiteTrack } from '../types/site';

const MAX_PDF_BYTES = 12 * 1024 * 1024;
const MAX_PROOF_IMAGE_BYTES = 5 * 1024 * 1024;

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function detectImageMimeFromBytes(
  bytes: Uint8Array
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

async function readJsonResponse<T>(resp: Response, fallbackError: string): Promise<T> {
  const text = await resp.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    parsed = null;
  }

  if (!resp.ok) {
    if (resp.status === 413) {
      throw new Error(
        'Ukuran berkas melebihi batas unggah server (maksimal sekitar 4,5 MB pada hosting serverless). Silakan kompres ukuran file lalu coba lagi.'
      );
    }
    const serverMsg =
      parsed && typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error.trim()
        : fallbackError;
    throw new Error(serverMsg);
  }

  if (!parsed) {
    throw new Error(fallbackError);
  }
  return parsed as T;
}

export async function parsePdfWithGemini(
  file: File,
  track: WebsiteTrack
): Promise<Record<string, unknown>> {
  if (!file || file.size < 5) {
    throw new Error('Silakan pilih file PDF terlebih dahulu.');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error('Ukuran file PDF melebihi batas maksimal 12 MB.');
  }

  // Client-side quick %PDF- header check for immediate feedback
  const headBuf = await file.slice(0, Math.min(file.size, 1024)).arrayBuffer();
  const headText = new TextDecoder('latin1').decode(headBuf);
  if (!headText.includes('%PDF-')) {
    throw new Error('Berkas yang diunggah bukan file PDF yang valid.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('track', track);

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/parse-pdf', {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      'Koneksi ke server terputus saat memproses dokumen PDF. Periksa jaringan Anda lalu coba lagi.'
    );
  }

  return readJsonResponse<Record<string, unknown>>(
    resp,
    'Gagal memproses dokumen PDF dengan AI. Pastikan file PDF tidak terkunci kata sandi dan coba lagi.'
  );
}

export interface PolishCopyInput {
  track: WebsiteTrack;
  name: string;
  category: string;
  headline: string;
  shortDescription: string;
  story: string;
  highlights?: Array<{ title: string; description: string }>;
}

export interface PolishCopyResult {
  headline: string;
  shortDescription: string;
  story: string;
  highlights: Array<{ title: string; description: string }>;
  greetingMessage: string;
}

export async function polishCopyWithGemini(input: PolishCopyInput): Promise<PolishCopyResult> {
  const name = clampString(input.name, 140);
  const headline = clampString(input.headline, 260);

  if (!name && !headline) {
    throw new Error(
      'Isi nama utama atau kalimat utama terlebih dahulu sebelum menyempurnakan kalimat.'
    );
  }

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/polish-copy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error(
      'Koneksi ke server terputus saat menyempurnakan kalimat. Silakan coba klik tombol Sempurnakan lagi.'
    );
  }

  return readJsonResponse<PolishCopyResult>(
    resp,
    'Gagal menyempurnakan kalimat saat ini karena layanan AI sedang sibuk. Silakan coba klik tombol Sempurnakan lagi.'
  );
}

export interface ReceiptVerificationOptions {
  expectedAmount?: number;
  expectedPlanLabel?: string;
  clientTimestampIso?: string;
  clientTzOffsetMinutes?: number;
}

export interface ReceiptVerificationResult {
  isPaymentReceipt: boolean;
  destinationMatched: boolean;
  amountMatched: boolean;
  timestampValid: boolean;
  matchedChannel: 'bca' | 'qris' | 'none';
  verifiedDestinationLabel: string;
  detectedRecipient: string;
  detectedAccountOrNmid: string;
  detectedAmount: number;
  expectedAmount: number;
  detectedPaymentDate: string;
  detectedPaymentTime: string;
  detectedDateTimeText: string;
  receiptNumber: string;
  confidence: 'high' | 'medium' | 'low';
  detectedType: string;
  reason: string;
  isDeveloperTestReceipt?: boolean;
}

export async function verifyPaymentReceiptWithGemini(
  imageFile: File,
  options?: ReceiptVerificationOptions
): Promise<ReceiptVerificationResult> {
  if (!imageFile || imageFile.size < 12) {
    throw new Error('Silakan pilih gambar bukti pembayaran terlebih dahulu.');
  }
  if (imageFile.size > MAX_PROOF_IMAGE_BYTES) {
    throw new Error('Ukuran gambar bukti pembayaran melebihi batas 5 MB.');
  }

  const headBuf = await imageFile.slice(0, 16).arrayBuffer();
  const mimeType = detectImageMimeFromBytes(new Uint8Array(headBuf));
  if (!mimeType) {
    throw new Error(
      'Format gambar tidak valid. Unggah gambar resi pembayaran berformat JPG, PNG, atau WebP.'
    );
  }

  const formData = new FormData();
  formData.append('file', imageFile);
  if (
    typeof options?.expectedAmount === 'number' &&
    Number.isFinite(options.expectedAmount) &&
    options.expectedAmount > 0
  ) {
    formData.append('expectedAmount', String(Math.round(options.expectedAmount)));
  }
  if (options?.expectedPlanLabel) {
    formData.append('expectedPlanLabel', options.expectedPlanLabel.trim().slice(0, 120));
  }
  formData.append('clientTimestampIso', options?.clientTimestampIso || new Date().toISOString());
  formData.append(
    'clientTzOffsetMinutes',
    String(
      typeof options?.clientTzOffsetMinutes === 'number'
        ? options.clientTzOffsetMinutes
        : new Date().getTimezoneOffset()
    )
  );

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/verify-receipt', {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      'Koneksi ke server terputus saat memeriksa bukti pembayaran. Silakan ulangi upload beberapa saat lagi.'
    );
  }

  return readJsonResponse<ReceiptVerificationResult>(
    resp,
    'Gagal memeriksa gambar bukti pembayaran saat ini. Silakan ulangi upload beberapa saat lagi.'
  );
}

export interface ClientChatMessage {
  role: 'user' | 'model';
  text: string;
}

export async function sendRakitenChatMessage(
  messages: ClientChatMessage[],
  activeTrack?: WebsiteTrack | null,
  language: 'id' | 'en' = 'id'
): Promise<string> {
  let resp: Response;
  try {
    resp = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: messages.slice(-16),
        activeTrack: activeTrack ?? undefined,
        language,
      }),
    });
  } catch {
    throw new Error(
      language === 'en'
        ? 'Connection to the server was interrupted while reaching Radha. Please check your network and try again.'
        : 'Koneksi ke server terputus saat menghubungi asisten. Periksa jaringan Anda lalu coba lagi.'
    );
  }

  const parsed = await readJsonResponse<{ reply: string }>(
    resp,
    language === 'en'
      ? 'Radha is a bit busy right now. Please try sending your question again in a moment.'
      : 'Asisten RakitenDW sedang sibuk. Silakan coba kirim ulang pertanyaan Anda.'
  );
  return parsed.reply;
}

export async function inspectWebsiteInspirationWithGemini(
  url: string,
  track: WebsiteTrack
): Promise<SiteInspirationStyle> {
  const cleaned = clampString(url, 320);
  if (!cleaned) {
    throw new Error('Masukkan alamat website inspirasi terlebih dahulu.');
  }

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/inspect-inspiration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: cleaned, track }),
    });
  } catch {
    throw new Error(
      'Koneksi ke server terputus saat menganalisis website inspirasi. Silakan coba lagi.'
    );
  }

  return readJsonResponse<SiteInspirationStyle>(
    resp,
    'Gagal menganalisis gaya alamat website tersebut. Pastikan alamat website benar lalu coba lagi.'
  );
}

export interface LinkedInImportResult {
  linkedinUrl: string;
  foundPublicData: boolean;
  fullName: string;
  roleTitle: string;
  location: string;
  availability: string;
  headline: string;
  bio: string;
  ctaLabel: string;
  email: string;
  instagramHandle: string;
  portfolioUrl: string;
  whatsappNumber: string;
  whatsappGreeting?: string;
  collaborationTypes?: string[];
  portraitImage?: string;
  recommendedTheme: string;
  focusAreas: Array<{ title: string; description: string }>;
  skills: string[];
  works: Array<{
    title: string;
    category: string;
    year: string;
    role: string;
    summary: string;
    outcome: string;
    linkUrl?: string;
  }>;
  experiences: Array<{
    period: string;
    role: string;
    organization: string;
    highlight: string;
  }>;
  extractionSummary: string;
  sourceLinks: Array<{ title: string; uri: string }>;
}

export async function importLinkedInProfileWithGemini(
  url: string,
  profileText?: string
): Promise<LinkedInImportResult> {
  const cleanedUrl = clampString(url, 320);
  if (!cleanedUrl) {
    throw new Error(
      'Masukkan link profil LinkedIn terlebih dahulu (contoh: https://www.linkedin.com/in/nama-anda).'
    );
  }

  const cleanedText = clampString(profileText, 12000);

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/import-linkedin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: cleanedUrl,
        ...(cleanedText ? { profileText: cleanedText } : {}),
      }),
    });
  } catch {
    throw new Error(
      'Koneksi ke server terputus saat mengambil data LinkedIn. Periksa jaringan Anda lalu coba lagi.'
    );
  }

  return readJsonResponse<LinkedInImportResult>(
    resp,
    'Gagal mengambil data profil LinkedIn saat ini. Pastikan link profil benar atau tempel teks profil LinkedIn Anda lalu coba lagi.'
  );
}

