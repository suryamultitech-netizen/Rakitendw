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

async function readJsonResponse<T>(
  resp: Response,
  fallbackError: string,
  language: 'id' | 'en' = 'id'
): Promise<T> {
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
        language === 'en'
          ? 'File size exceeds the server upload limit (around 4.5 MB on serverless hosting). Please compress the file and try again.'
          : 'Ukuran berkas melebihi batas unggah server (maksimal sekitar 4,5 MB pada hosting serverless). Silakan kompres ukuran file lalu coba lagi.'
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
  track: WebsiteTrack,
  language: 'id' | 'en' = 'id'
): Promise<Record<string, unknown>> {
  const isEn = language === 'en';
  if (!file || file.size < 5) {
    throw new Error(
      isEn ? 'Please select a PDF file first.' : 'Silakan pilih file PDF terlebih dahulu.'
    );
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error(
      isEn
        ? 'PDF file size exceeds the 12 MB maximum limit.'
        : 'Ukuran file PDF melebihi batas maksimal 12 MB.'
    );
  }

  // Client-side quick %PDF- header check for immediate feedback
  const headBuf = await file.slice(0, Math.min(file.size, 1024)).arrayBuffer();
  const headText = new TextDecoder('latin1').decode(headBuf);
  if (!headText.includes('%PDF-')) {
    throw new Error(
      isEn ? 'The uploaded file is not a valid PDF document.' : 'Berkas yang diunggah bukan file PDF yang valid.'
    );
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('track', track);
  formData.append('language', language);

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/parse-pdf', {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      isEn
        ? 'Connection to the server was interrupted while processing the PDF. Please check your network and try again.'
        : 'Koneksi ke server terputus saat memproses dokumen PDF. Periksa jaringan Anda lalu coba lagi.'
    );
  }

  return readJsonResponse<Record<string, unknown>>(
    resp,
    isEn
      ? 'Failed to process the PDF document with AI. Make sure the PDF is not password-protected and try again.'
      : 'Gagal memproses dokumen PDF dengan AI. Pastikan file PDF tidak terkunci kata sandi dan coba lagi.',
    language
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
  language?: 'id' | 'en';
}

export interface PolishCopyResult {
  headline: string;
  shortDescription: string;
  story: string;
  highlights: Array<{ title: string; description: string }>;
  greetingMessage: string;
}

export async function polishCopyWithGemini(input: PolishCopyInput): Promise<PolishCopyResult> {
  const language: 'id' | 'en' = input.language === 'en' ? 'en' : 'id';
  const isEn = language === 'en';
  const name = clampString(input.name, 140);
  const headline = clampString(input.headline, 260);

  if (!name && !headline) {
    throw new Error(
      isEn
        ? 'Please fill in the main name or headline first before polishing your copy.'
        : 'Isi nama utama atau kalimat utama terlebih dahulu sebelum menyempurnakan kalimat.'
    );
  }

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/polish-copy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, language }),
    });
  } catch {
    throw new Error(
      isEn
        ? 'Connection to the server was interrupted while polishing copy. Please try clicking Polish again.'
        : 'Koneksi ke server terputus saat menyempurnakan kalimat. Silakan coba klik tombol Sempurnakan lagi.'
    );
  }

  return readJsonResponse<PolishCopyResult>(
    resp,
    isEn
      ? 'Failed to polish copy right now because the AI service is busy. Please try clicking Polish again.'
      : 'Gagal menyempurnakan kalimat saat ini karena layanan AI sedang sibuk. Silakan coba klik tombol Sempurnakan lagi.',
    language
  );
}

export interface ReceiptVerificationOptions {
  expectedAmount?: number;
  expectedPlanLabel?: string;
  clientTimestampIso?: string;
  clientTzOffsetMinutes?: number;
  language?: 'id' | 'en';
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
  const language: 'id' | 'en' = options?.language === 'en' ? 'en' : 'id';
  const isEn = language === 'en';

  if (!imageFile || imageFile.size < 12) {
    throw new Error(
      isEn
        ? 'Please select a payment receipt image first.'
        : 'Silakan pilih gambar bukti pembayaran terlebih dahulu.'
    );
  }
  if (imageFile.size > MAX_PROOF_IMAGE_BYTES) {
    throw new Error(
      isEn
        ? 'Payment receipt image exceeds the 5 MB size limit.'
        : 'Ukuran gambar bukti pembayaran melebihi batas 5 MB.'
    );
  }

  const headBuf = await imageFile.slice(0, 16).arrayBuffer();
  const mimeType = detectImageMimeFromBytes(new Uint8Array(headBuf));
  if (!mimeType) {
    throw new Error(
      isEn
        ? 'Invalid image format. Please upload a JPG, PNG, or WebP payment receipt image.'
        : 'Format gambar tidak valid. Unggah gambar resi pembayaran berformat JPG, PNG, atau WebP.'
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
  formData.append('language', language);

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/verify-receipt', {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      isEn
        ? 'Connection to the server was interrupted while verifying the payment receipt. Please retry uploading in a moment.'
        : 'Koneksi ke server terputus saat memeriksa bukti pembayaran. Silakan ulangi upload beberapa saat lagi.'
    );
  }

  return readJsonResponse<ReceiptVerificationResult>(
    resp,
    isEn
      ? 'Failed to verify the payment receipt image right now. Please try uploading again in a moment.'
      : 'Gagal memeriksa gambar bukti pembayaran saat ini. Silakan ulangi upload beberapa saat lagi.',
    language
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
      : 'Asisten RakitenDW sedang sibuk. Silakan coba kirim ulang pertanyaan Anda.',
    language
  );
  return parsed.reply;
}

export async function inspectWebsiteInspirationWithGemini(
  url: string,
  track: WebsiteTrack,
  language: 'id' | 'en' = 'id'
): Promise<SiteInspirationStyle> {
  const isEn = language === 'en';
  const cleaned = clampString(url, 320);
  if (!cleaned) {
    throw new Error(
      isEn
        ? 'Please enter an inspiration website URL first.'
        : 'Masukkan alamat website inspirasi terlebih dahulu.'
    );
  }

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/inspect-inspiration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: cleaned, track, language }),
    });
  } catch {
    throw new Error(
      isEn
        ? 'Connection to the server was interrupted while analyzing the inspiration website. Please try again.'
        : 'Koneksi ke server terputus saat menganalisis website inspirasi. Silakan coba lagi.'
    );
  }

  return readJsonResponse<SiteInspirationStyle>(
    resp,
    isEn
      ? 'Failed to analyze the style of that website URL. Make sure the address is valid and try again.'
      : 'Gagal menganalisis gaya alamat website tersebut. Pastikan alamat website benar lalu coba lagi.',
    language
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
  profileText?: string,
  language: 'id' | 'en' = 'id'
): Promise<LinkedInImportResult> {
  const isEn = language === 'en';
  const cleanedUrl = clampString(url, 320);
  if (!cleanedUrl) {
    throw new Error(
      isEn
        ? 'Please enter a LinkedIn profile URL first (e.g. https://www.linkedin.com/in/your-name).'
        : 'Masukkan link profil LinkedIn terlebih dahulu (contoh: https://www.linkedin.com/in/nama-anda).'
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
        language,
        ...(cleanedText ? { profileText: cleanedText } : {}),
      }),
    });
  } catch {
    throw new Error(
      isEn
        ? 'Connection to the server was interrupted while importing LinkedIn data. Please check your network and try again.'
        : 'Koneksi ke server terputus saat mengambil data LinkedIn. Periksa jaringan Anda lalu coba lagi.'
    );
  }

  return readJsonResponse<LinkedInImportResult>(
    resp,
    isEn
      ? 'Failed to import LinkedIn profile data right now. Make sure the profile link is valid or paste your LinkedIn profile text and try again.'
      : 'Gagal mengambil data profil LinkedIn saat ini. Pastikan link profil benar atau tempel teks profil LinkedIn Anda lalu coba lagi.',
    language
  );
}

