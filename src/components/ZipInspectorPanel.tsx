import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Download,
  FileCode2,
  FolderArchive,
  Globe,
  Headphones,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Loader2,
  Lock,
  MinusCircle,
  PencilLine,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type { AnySiteData } from '../types/site';
import { TRACK_BY_ID } from '../data/presets';
import {
  buildUserZipFilename,
  exportSiteToZip,
  formatWhatsAppDisplay,
  getSiteItemSummary,
  getSiteTitle,
  getZipTextFiles,
  normalizeWhatsAppNumber,
} from '../lib/siteGenerator';
import { formatBytes } from '../lib/imageUtils';
import {
  EKONOMIS_TLDS,
  EKONOMIS_TLD_OPTIONS,
  PROFESSIONAL_TLDS,
  PROFESSIONAL_TLD_OPTIONS,
  checkDomainAvailabilityClient,
  isEkonomisTld,
  isInstitutionalTld,
  isProfessionalTld,
  isValidTldFormat,
  type AllowedDomainTld,
  type DomainTldOption,
} from '../lib/domainChecker';
import { DomainExtensionDropdown } from './DomainExtensionDropdown';
import { verifyPaymentReceiptWithGemini } from '../lib/geminiClient';
import {
  uploadZipToDriveClient,
  type DriveUploadPayload,
} from '../lib/driveUploader';
import { isPresetSampleValue } from '../lib/sampleText';
import {
  buildRevisionSubmissionZip,
  inspectRevisionZipFile,
  type InspectedRevisionZip,
} from '../lib/revisionZip';
import {
  generateInvoiceNumber,
  generateInvoicePdfBlob,
  type InvoiceData,
} from '../lib/invoicePdf';
import {
  MAX_EKONOMIS_3Y_FREE_REVISIONS,
  MAX_PROFESSIONAL_3Y_FREE_REVISIONS,
  MAX_PROFESSIONAL_FREE_REVISIONS,
  advanceProfessionalRevisionCode,
  createInitialRevisionCodeForPlan,
  getFreeRevisionQuotaForPlan,
  parseAndVerifyProfessionalCode,
  type ProfessionalRevisionCodeInfo,
  type ProfessionalRevisionZipMeta,
} from '../lib/professionalRevisionCode';

const RAKITEN_PAYMENT_WA_NUMBER = '6281230447408';
const TARGET_DRIVE_FOLDER = 'Web studio';
const TARGET_DRIVE_EMAIL = 'rakitendw@gmail.com';
const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024;
const REVISION_UNIT_PRICE_BY_TRACK: Record<AnySiteData['track'], number> = {
  umkm: 30000,
  personal: 50000,
  corporate: 100000,
};
const RAKITEN_QRIS_IMAGE_URL = '/assets/aistudio/IMG-20261202-WA0030_0a90bc17.jpg';
const RAKITEN_QRIS_MERCHANT = 'RAKITENDW.WEB.ID, DIGITAL & KREATIF';
const RAKITEN_QRIS_NMID = 'ID1026652600424';
const RAKITEN_BCA_ACCOUNT_DISPLAY = '601-511-4804';
const RAKITEN_BCA_ACCOUNT_RAW = '6015114804';
const RAKITEN_BCA_ACCOUNT_HOLDER = 'Aris Dwi Mangesti';

type PaymentChannelId = 'qris' | 'bank-transfer';
type PlanId = 'ekonomis' | 'professional';
type BillingCycle = '1-tahun' | '3-tahun';
type AllowedTld = AllowedDomainTld;
type CheckoutView = 'domain' | 'revision';

interface PlanHighlight {
  text: string;
  excluded?: boolean;
}

interface PlanDefinition {
  id: PlanId;
  name: string;
  subtitle: string;
  tlds: readonly AllowedTld[];
  tldOptions: readonly DomainTldOption[];
  tldBadgeText: string;
  price1Year: number;
  price3Year: number;
  normal3Year: number;
  revisionSummary: string;
  highlights: PlanHighlight[];
}

function buildPackagePlans(
  trackName: string,
  revisionFeeLabel: string,
  billingCycle: BillingCycle
): PlanDefinition[] {
  const isThreeYear = billingCycle === '3-tahun';
  return [
    {
      id: 'ekonomis',
      name: 'Paket Ekonomis',
      subtitle: isThreeYear
        ? '9 Pilihan Ekstensi · Gratis 15x Revisi (Kode Khusus 3 Tahun)'
        : '9 Pilihan Ekstensi (.my.id, .web.id, .biz.id, .xyz, .ai.id, & institusi)',
      tlds: EKONOMIS_TLDS,
      tldOptions: EKONOMIS_TLD_OPTIONS,
      tldBadgeText: '.my.id · .web.id · .biz.id · .xyz · +5 lainnya',
      price1Year: 560000,
      price3Year: 1480000,
      normal3Year: 1680000,
      revisionSummary: isThreeYear
        ? `Gratis revisi perubahan hingga ${MAX_EKONOMIS_3Y_FREE_REVISIONS} kali selama 3 tahun (dengan Kode Khusus di Invoice PDF)`
        : 'Tidak termasuk revisi perubahan (pilih Paket 3 Tahun untuk Gratis 15x Revisi)',
      highlights: [
        {
          text: 'Umum: .my.id, .web.id, .biz.id, .xyz, .ai.id',
        },
        {
          text: 'Khusus institusi/organisasi resmi (syarat dokumen): .sch.id, .ac.id, .or.id, .ponpes.id',
        },
        { text: 'Paket hemat siap online lengkap dengan hosting & domain tanpa bayar terpisah' },
        isThreeYear
          ? {
              text: `GRATIS revisi perubahan hingga ${MAX_EKONOMIS_3Y_FREE_REVISIONS} kali selama 3 tahun — mendapatkan Kode Khusus otomatis tercetak di Invoice PDF dalam file ZIP`,
            }
          : {
              text: `Paket 1 Tahun tidak termasuk revisi gratis (revisi terpisah ${revisionFeeLabel} / perubahan untuk ${trackName}; pilih Paket 3 Tahun untuk Gratis ${MAX_EKONOMIS_3Y_FREE_REVISIONS}x Revisi)`,
              excluded: true,
            },
      ],
    },
    {
      id: 'professional',
      name: 'Paket Professional',
      subtitle: isThreeYear
        ? `Domain Premium .com / .id / .net / .co.id / .online · Gratis ${MAX_PROFESSIONAL_3Y_FREE_REVISIONS}x Revisi & 2 Email Domain`
        : `Domain Premium .com / .id / .net / .co.id / .online · Gratis ${MAX_PROFESSIONAL_FREE_REVISIONS}x Revisi & 2 Email Domain`,
      tlds: PROFESSIONAL_TLDS,
      tldOptions: PROFESSIONAL_TLD_OPTIONS,
      tldBadgeText: '.com · .id · .net · .co.id · .online',
      price1Year: 1310000,
      price3Year: 3480000,
      normal3Year: 3930000,
      revisionSummary: isThreeYear
        ? `Gratis revisi perubahan hingga ${MAX_PROFESSIONAL_3Y_FREE_REVISIONS} kali selama 3 tahun (dengan Kode Khusus di Invoice PDF)`
        : `Gratis revisi perubahan hingga ${MAX_PROFESSIONAL_FREE_REVISIONS} kali selama 1 tahun (dengan Kode Khusus di Invoice PDF)`,
      highlights: [
        {
          text: 'Pilihan domain profesional: .com, .id, .net, .co.id, atau .online',
        },
        {
          text: isThreeYear
            ? `GRATIS revisi perubahan hingga ${MAX_PROFESSIONAL_3Y_FREE_REVISIONS} kali selama 3 tahun — mendapatkan Kode Khusus otomatis tercetak di Invoice PDF dalam file ZIP`
            : `Gratis revisi perubahan hingga ${MAX_PROFESSIONAL_FREE_REVISIONS} kali selama 1 tahun — mendapatkan Kode Khusus otomatis tercetak di Invoice PDF (Paket 3 Tahun dapat ${MAX_PROFESSIONAL_3Y_FREE_REVISIONS}x gratis)`,
        },
        {
          text: 'Mendapatkan 2 akun email resmi sesuai nama domain (misal: xxx@rakitendw.com)',
        },
        { text: 'Desain prestisius & berwibawa untuk korporasi, brand mapan & personal profesional' },
      ],
    },
  ];
}

interface DomainCheckState {
  status: 'idle' | 'checking' | 'available' | 'taken' | 'error';
  checkedDomain?: string;
  source?: string;
  message?: string;
  suggestions?: string[];
}

interface PlanDomainState {
  name: string;
  tld: AllowedTld;
  check: DomainCheckState;
}

interface UploadedPaymentProof {
  file: File;
  previewUrl: string;
  sizeBytes: number;
  detectedType: string;
  verifiedDestinationLabel: string;
  verifiedAmount: number;
  verifiedForAmount: number;
  verifiedPaymentDateTime: string;
  receiptNumber: string;
  isDeveloperTestReceipt?: boolean;
}

interface ProofRejectionState {
  title: string;
  detectedType?: string;
  message: string;
}

const PAYMENT_CHANNELS: Array<{
  id: PaymentChannelId;
  label: string;
  description: string;
  icon: typeof QrCode;
}> = [
  {
    id: 'qris',
    label: `QRIS — ${RAKITEN_QRIS_MERCHANT} (Semua Bank & E-Wallet)`,
    description: 'Scan langsung lewat Mobile Banking, GoPay, OVO, DANA, atau ShopeePay.',
    icon: QrCode,
  },
  {
    id: 'bank-transfer',
    label: `Transfer Bank BCA (${RAKITEN_BCA_ACCOUNT_DISPLAY} a.n. ${RAKITEN_BCA_ACCOUNT_HOLDER})`,
    description: `Transfer ke rekening resmi Bank BCA ${RAKITEN_BCA_ACCOUNT_DISPLAY} atas nama ${RAKITEN_BCA_ACCOUNT_HOLDER}.`,
    icon: Building2,
  },
];

function formatRupiahExact(amount: number): string {
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `Rp. ${formatted}`;
}

function sanitizeDomainLabelInput(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\.[a-z]{2,24}(?:\.[a-z]{2,12})?$/i, '')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/--+/g, '-')
    .slice(0, 63);
}

function slugFromSiteTitle(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 28);
  return cleaned.length >= 3 ? cleaned : 'usahaku';
}

function isValidDomainLabel(label: string): boolean {
  const trimmed = label.trim().toLowerCase();
  return (
    trimmed.length >= 3 &&
    trimmed.length <= 63 &&
    /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/.test(trimmed) &&
    !trimmed.startsWith('xn--') &&
    !trimmed.includes('--')
  );
}

function isSupportedProofImage(file: File): boolean {
  if (
    file.type === 'image/jpeg' ||
    file.type === 'image/png' ||
    file.type === 'image/webp'
  ) {
    return true;
  }
  const lower = file.name.toLowerCase();
  return (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp')
  );
}

function convertImageFileToJpeg(file: File): Promise<{ jpegFile: File; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const sourceUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxSide = 1200;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (!width || !height) {
          URL.revokeObjectURL(sourceUrl);
          reject(new Error('Dimensi gambar bukti pembayaran tidak valid.'));
          return;
        }
        if (width > maxSide || height > maxSide) {
          const scale = maxSide / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(sourceUrl);
          reject(new Error('Browser tidak mendukung konversi gambar ke JPG.'));
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(sourceUrl);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Gagal mengonversi gambar bukti transfer ke format JPG.'));
              return;
            }
            const baseStem = file.name.replace(/\.[^.]+$/, '') || 'bukti-transfer';
            const jpegFile = new File([blob], `${baseStem}.jpg`, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            });
            const previewUrl = URL.createObjectURL(jpegFile);
            resolve({ jpegFile, previewUrl });
          },
          'image/jpeg',
          0.8
        );
      } catch {
        URL.revokeObjectURL(sourceUrl);
        reject(new Error('Gagal memproses gambar bukti transfer ke format JPG.'));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(sourceUrl);
      reject(new Error('File gambar bukti pembayaran rusak atau tidak dapat dibaca.'));
    };

    img.src = sourceUrl;
  });
}

export interface PaymentCompletionSummary {
  checkoutType: 'domain' | 'revision';
  customerName: string;
  siteTitle: string;
  trackName: string;
  planSummary: string;
  domain?: string;
  receiptNumber?: string;
  totalFormatted: string;
  formattedWa: string;
  contactWaUrl: string;
  adminNotificationWaUrl: string;
  adminNotificationText: string;
  professionalRevisionCode?: string;
  professionalRevisionPlanLabel?: string;
  professionalRevisionUsed?: number;
  professionalRevisionRemaining?: number;
  professionalRevisionMax?: number;
  professionalRevisionExpiresLabel?: string;
  professionalRevisionValiditySummary?: string;
  professionalRevisionIsExpired?: boolean;
  isFreeProfessionalRevision?: boolean;
  driveUploaded: boolean;
  driveFilename?: string;
  driveFolder?: string;
  excelUpdated?: boolean;
  excelFilename?: string;
  spreadsheetError?: string;
  driveError?: string;
  invoiceData: InvoiceData;
  invoicePdfBlob?: Blob;
  invoiceFilename?: string;
  zipBlob?: Blob;
  zipFilename?: string;
  retryDrivePayload?: DriveUploadPayload;
}

interface ZipInspectorPanelProps {
  site: AnySiteData;
  initialCheckoutView?: CheckoutView;
  initialRevisionZip?: InspectedRevisionZip | null;
  onRevisionZipLoaded?: (inspected: InspectedRevisionZip) => void;
  onGoToStatements?: () => void;
  onGoToWhatsApp?: () => void;
  onPaymentCompleted?: (summary: PaymentCompletionSummary) => void;
}

export function ZipInspectorPanel({
  site,
  initialCheckoutView = 'domain',
  initialRevisionZip = null,
  onRevisionZipLoaded,
  onGoToStatements,
  onGoToWhatsApp,
  onPaymentCompleted,
}: ZipInspectorPanelProps) {
  const { textFiles, assetPaths } = useMemo(() => getZipTextFiles(site), [site]);
  const siteTitle = getSiteTitle(site);
  const initialSlug = useMemo(
    () => (isPresetSampleValue(siteTitle) ? '' : slugFromSiteTitle(siteTitle)),
    [siteTitle]
  );
  const panelTopRef = useRef<HTMLDivElement>(null);
  const prevTrackRef = useRef(site.track);

  const isCorporateTrack = site.track === 'corporate';
  const [checkoutView, setCheckoutView] = useState<CheckoutView>(initialCheckoutView);
  const [selectedPlan, setSelectedPlan] = useState<PlanId>(() =>
    site.track === 'corporate' ? 'professional' : 'ekonomis'
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('1-tahun');
  const [domainByPlan, setDomainByPlan] = useState<Record<PlanId, PlanDomainState>>(() => ({
    ekonomis: {
      name: initialSlug,
      tld: 'my.id',
      check: { status: 'idle' },
    },
    professional: {
      name: initialSlug,
      tld: 'com',
      check: { status: 'idle' },
    },
  }));

  const [revisionCount, setRevisionCount] = useState<number>(1);
  const [revisionNotes, setRevisionNotes] = useState<string>('');
  const [revisionSiteName, setRevisionSiteName] = useState<string>(() =>
    initialRevisionZip
      ? siteTitle.trim() || initialRevisionZip.detectedWebsiteName || ''
      : !isPresetSampleValue(siteTitle)
        ? siteTitle
        : ''
  );
  const [revisionZip, setRevisionZip] = useState<InspectedRevisionZip | null>(
    () => initialRevisionZip
  );
  const [isProcessingRevisionZip, setIsProcessingRevisionZip] = useState(false);
  const [revisionZipError, setRevisionZipError] = useState<string | null>(null);
  const revisionZipInputRef = useRef<HTMLInputElement>(null);
  const revisionZipSeqRef = useRef(0);

  // Special Professional revision code state (auto-detected from ZIP or entered from Invoice PDF)
  const [proCodeInput, setProCodeInput] = useState<string>(
    () => initialRevisionZip?.detectedProfessionalRevision?.code || ''
  );
  const [verifiedProCode, setVerifiedProCode] = useState<ProfessionalRevisionCodeInfo | null>(
    () => initialRevisionZip?.detectedProfessionalRevision || null
  );
  const [proCodeError, setProCodeError] = useState<string | null>(null);

  const [selectedChannel, setSelectedChannel] = useState<PaymentChannelId>('qris');
  const [copiedBca, setCopiedBca] = useState(false);

  const [paymentProof, setPaymentProof] = useState<UploadedPaymentProof | null>(null);
  const [receiptNumber, setReceiptNumber] = useState<string>('');
  const [isProcessingProof, setIsProcessingProof] = useState(false);
  const [proofRejection, setProofRejection] = useState<ProofRejectionState | null>(null);
  const proofInputRef = useRef<HTMLInputElement>(null);
  const verifySeqRef = useRef(0);
  const domainCheckSeqRef = useRef<Record<PlanId, number>>({ ekonomis: 0, professional: 0 });

  const [showCodePreview, setShowCodePreview] = useState(false);
  const [selectedPath, setSelectedPath] = useState<string>('index.html');

  const [driveStatus, setDriveStatus] = useState<
    | { state: 'idle' }
    | { state: 'uploading' }
    | { state: 'uploaded'; filename: string; proofFilename: string; folderName: string }
    | { state: 'error'; message: string }
  >({ state: 'idle' });

  const activeFile = textFiles.find((f) => f.path === selectedPath) ?? textFiles[0];
  const totalTextBytes = textFiles.reduce((sum, f) => sum + f.bytes, 0);

  // Synced directly from initial workspace inputs (Kuesioner & WhatsApp tabs)
  const customerName = siteTitle.trim();
  const rawWa = site.whatsapp.phoneNumber || '';
  const normalizedWa = normalizeWhatsAppNumber(rawWa);
  const formattedWa = normalizedWa ? formatWhatsAppDisplay(normalizedWa) : '';
  const isWaValid = normalizedWa.length >= 10 && normalizedWa.length <= 15;
  const isUsingSampleWa = revisionZip ? false : isPresetSampleValue(rawWa);
  const effectiveRevisionWebsiteName =
    revisionSiteName.trim() ||
    (revisionZip ? siteTitle.trim() : isPresetSampleValue(siteTitle) ? '' : siteTitle.trim()) ||
    revisionZip?.detectedWebsiteName ||
    '';
  const trackName = TRACK_BY_ID[site.track].name;
  const revisionUnitPrice = REVISION_UNIT_PRICE_BY_TRACK[site.track];
  const revisionFeeLabel = formatRupiahExact(revisionUnitPrice);
  const packagePlans = useMemo(
    () => buildPackagePlans(trackName, revisionFeeLabel, billingCycle),
    [trackName, revisionFeeLabel, billingCycle]
  );

  // Corporate always routes directly to Paket Professional only
  const effectivePlanId: PlanId = isCorporateTrack ? 'professional' : selectedPlan;
  const visiblePlans = useMemo(
    () =>
      isCorporateTrack
        ? packagePlans.filter((p) => p.id === 'professional')
        : packagePlans,
    [isCorporateTrack, packagePlans]
  );

  const activePlanObj =
    packagePlans.find((p) => p.id === effectivePlanId) ?? packagePlans[0];
  const activePlanDomain = domainByPlan[effectivePlanId];
  const activeEffectiveTld = activePlanDomain.tld.trim().toLowerCase().replace(/^\.+/, '');
  const isActiveTldValidForPlan =
    isValidTldFormat(activeEffectiveTld) &&
    (effectivePlanId === 'ekonomis'
      ? isEkonomisTld(activeEffectiveTld)
      : isProfessionalTld(activeEffectiveTld));
  const cleanedSelectedLabel = activePlanDomain.name.replace(/^-+|-+$/g, '');
  const isDomainValid = isValidDomainLabel(cleanedSelectedLabel) && isActiveTldValidForPlan;
  const fullSelectedDomain = isDomainValid
    ? `${cleanedSelectedLabel}.${activeEffectiveTld}`
    : '';
  const isSelectedDomainTaken =
    activePlanDomain.check.status === 'taken' &&
    activePlanDomain.check.checkedDomain === fullSelectedDomain;

  const activeDomainPriceAmount =
    billingCycle === '3-tahun' ? activePlanObj.price3Year : activePlanObj.price1Year;
  const activeDomainPriceFormatted = formatRupiahExact(activeDomainPriceAmount);
  const activeDurationLabel = billingCycle === '3-tahun' ? '3 Tahun' : '1 Tahun';
  const activeSavingsAmount =
    billingCycle === '3-tahun' ? activePlanObj.normal3Year - activePlanObj.price3Year : 0;

  const isFreeProRevision =
    checkoutView === 'revision' && Boolean(verifiedProCode && verifiedProCode.isEligible);

  const zipWebsiteName =
    checkoutView === 'revision'
      ? effectiveRevisionWebsiteName || siteTitle || 'Website'
      : siteTitle || fullSelectedDomain || 'Website';
  const zipPackageTypeLabel =
    checkoutView === 'revision'
      ? isFreeProRevision && verifiedProCode
        ? `Revisi Gratis ${verifiedProCode.shortLabel}`
        : `Revisi ${trackName}`
      : `${activePlanObj.name} ${activeDurationLabel}`;
  const expectedFilename = buildUserZipFilename(zipWebsiteName, zipPackageTypeLabel);
  const expectedProofFilename = expectedFilename.replace(/\.zip$/i, '.jpg');

  const revisionTotalAmount = isFreeProRevision ? 0 : revisionCount * revisionUnitPrice;
  const revisionTotalFormatted = formatRupiahExact(revisionTotalAmount);

  const activeExpectedAmount =
    checkoutView === 'revision' ? revisionTotalAmount : activeDomainPriceAmount;
  const activeTotalFormatted =
    checkoutView === 'revision' ? revisionTotalFormatted : activeDomainPriceFormatted;
  const activeExpectedPlanLabel =
    checkoutView === 'revision'
      ? `Revisi Website ${trackName} (${revisionCount}x)`
      : `${activePlanObj.name} (${activeDurationLabel})`;

  const isProofAmountStillValid =
    Boolean(paymentProof) &&
    (Boolean(paymentProof!.isDeveloperTestReceipt) ||
      paymentProof!.verifiedForAmount === activeExpectedAmount);

  const canConfirmDomainPayment =
    isWaValid &&
    isDomainValid &&
    !isSelectedDomainTaken &&
    isProofAmountStillValid &&
    !isProcessingProof;

  const canConfirmRevisionPayment = isFreeProRevision
    ? isWaValid && Boolean(revisionZip) && !isProcessingRevisionZip
    : isWaValid &&
      Boolean(revisionZip) &&
      !isProcessingRevisionZip &&
      isProofAmountStillValid &&
      !isProcessingProof;

  const canConfirmCurrent =
    checkoutView === 'revision' ? canConfirmRevisionPayment : canConfirmDomainPayment;

  useEffect(() => {
    if (
      paymentProof &&
      !paymentProof.isDeveloperTestReceipt &&
      !isFreeProRevision &&
      activeExpectedAmount > 0 &&
      paymentProof.verifiedForAmount !== activeExpectedAmount
    ) {
      verifySeqRef.current += 1;
      if (paymentProof.previewUrl) {
        URL.revokeObjectURL(paymentProof.previewUrl);
      }
      setPaymentProof(null);
      setReceiptNumber('');
      setProofRejection({
        title: 'Nominal paket berubah — mohon unggah ulang resi',
        message: `Nominal tagihan berubah menjadi ${formatRupiahExact(activeExpectedAmount)} (${activeExpectedPlanLabel}). Unggah ulang bukti pembayaran yang sesuai dengan nominal terbaru.`,
      });
    }
  }, [paymentProof, isFreeProRevision, activeExpectedAmount, activeExpectedPlanLabel]);

  useEffect(() => {
    if (isFreeProRevision && verifiedProCode && revisionCount > verifiedProCode.remainingCount) {
      setRevisionCount(Math.max(1, verifiedProCode.remainingCount));
    }
  }, [isFreeProRevision, verifiedProCode, revisionCount]);

  useEffect(() => {
    const urlToCleanup = paymentProof?.previewUrl;
    return () => {
      if (urlToCleanup) URL.revokeObjectURL(urlToCleanup);
    };
  }, [paymentProof?.previewUrl]);

  useEffect(() => {
    if (prevTrackRef.current === site.track) return;
    prevTrackRef.current = site.track;
    verifySeqRef.current += 1;
    revisionZipSeqRef.current += 1;
    domainCheckSeqRef.current.ekonomis += 1;
    domainCheckSeqRef.current.professional += 1;
    const currentTitle = getSiteTitle(site);
    const nextSlug = isPresetSampleValue(currentTitle) ? '' : slugFromSiteTitle(currentTitle);
    setSelectedPlan(site.track === 'corporate' ? 'professional' : 'ekonomis');
    setCheckoutView('domain');
    setRevisionSiteName(isPresetSampleValue(currentTitle) ? '' : currentTitle);
    setDomainByPlan({
      ekonomis: { name: nextSlug, tld: 'my.id', check: { status: 'idle' } },
      professional: { name: nextSlug, tld: 'com', check: { status: 'idle' } },
    });
    setRevisionCount(1);
    setRevisionNotes('');
    setRevisionZip(null);
    setRevisionZipError(null);
    setIsProcessingRevisionZip(false);
    setProCodeInput('');
    setVerifiedProCode(null);
    setProCodeError(null);
    setPaymentProof(null);
    setReceiptNumber('');
    setProofRejection(null);
    setIsProcessingProof(false);
    setDriveStatus({ state: 'idle' });
    setShowCodePreview(false);
  }, [site.track]);

  useEffect(() => {
    if (!initialRevisionZip) return;
    setRevisionZip(initialRevisionZip);
    setCheckoutView('revision');
    const latestTitle = getSiteTitle(site).trim();
    if (latestTitle) {
      setRevisionSiteName(latestTitle);
    } else if (initialRevisionZip.detectedWebsiteName) {
      setRevisionSiteName(initialRevisionZip.detectedWebsiteName);
    }
    if (initialRevisionZip.detectedProfessionalRevision) {
      setVerifiedProCode(initialRevisionZip.detectedProfessionalRevision);
      setProCodeInput(initialRevisionZip.detectedProfessionalRevision.code);
      setProCodeError(null);
    }
  }, [initialRevisionZip]);

  useEffect(() => {
    if (!showCodePreview) return;
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'c' || key === 'x' || key === 'a') {
        e.preventDefault();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCodePreview]);

  const activeChannel =
    PAYMENT_CHANNELS.find((c) => c.id === selectedChannel) ?? PAYMENT_CHANNELS[0];

  const domainStatusSummaryText = useMemo(() => {
    if (!fullSelectedDomain) return 'Belum ditentukan';
    if (
      activePlanDomain.check.status === 'available' &&
      activePlanDomain.check.checkedDomain === fullSelectedDomain
    ) {
      return `${fullSelectedDomain} (Tersedia)`;
    }
    if (
      activePlanDomain.check.status === 'taken' &&
      activePlanDomain.check.checkedDomain === fullSelectedDomain
    ) {
      return `${fullSelectedDomain} (Sudah Terdaftar)`;
    }
    return `${fullSelectedDomain} (Belum dicek)`;
  }, [fullSelectedDomain, activePlanDomain.check]);

  const domainPaymentConfirmMessage = useMemo(() => {
    const lines = [
      'Halo RakitenDW, saya ingin melakukan finalisasi & konfirmasi pembayaran paket website:',
      '',
      `Nama Website: ${siteTitle}`,
      `Kategori: ${trackName}`,
      `Paket Pilihan: ${activePlanObj.name} (${activeDurationLabel})`,
      `Nama Domain Pilihan: ${domainStatusSummaryText}`,
      `Total Harga Paket: ${activeDomainPriceFormatted}`,
      `Ketentuan Revisi: ${activePlanObj.revisionSummary} (revisi tambahan ${revisionFeeLabel} / perubahan untuk ${trackName} via Admin)`,
      ...(activePlanObj.id === 'professional'
        ? [
            `Akun Email Domain: 2 akun email sesuai nama domain (misal: xxx@${fullSelectedDomain || 'rakitendw.com'})`,
          ]
        : []),
      `Nama File ZIP: ${expectedFilename}`,
      `File Bukti Pembayaran: ${expectedProofFilename}`,
      `Nomor Resi Pembayaran: ${receiptNumber.trim() || '-'}`,
      `Pemesan: ${customerName || siteTitle}`,
      `Nomor WA Terdaftar: ${formattedWa || rawWa.trim() || '-'}`,
      `Metode Pembayaran: ${activeChannel.label}`,
      '',
      'Bukti pembayaran sudah saya unggah. Mohon verifikasi untuk proses finalisasi domain dan pengiriman paket website saya. Terima kasih.',
    ];
    return lines.join('\n');
  }, [
    siteTitle,
    trackName,
    activePlanObj.id,
    activePlanObj.name,
    activePlanObj.revisionSummary,
    activeDurationLabel,
    domainStatusSummaryText,
    fullSelectedDomain,
    activeDomainPriceFormatted,
    revisionFeeLabel,
    expectedFilename,
    expectedProofFilename,
    receiptNumber,
    customerName,
    formattedWa,
    rawWa,
    activeChannel.label,
  ]);

  const revisionPaymentConfirmMessage = useMemo(() => {
    if (isFreeProRevision && verifiedProCode) {
      const remainingAfter = Math.max(0, verifiedProCode.remainingCount - revisionCount);
      const lines = [
        `Halo Admin RakitenDW, saya mengajukan Revisi Website Gratis menggunakan Kode Khusus ${verifiedProCode.planLabel}:`,
        '',
        `Nama Website / Domain: ${effectiveRevisionWebsiteName || fullSelectedDomain || '-'}`,
        `Kategori: ${trackName}`,
        `Layanan: Revisi Website Gratis (${revisionCount}x Perubahan · Kuota ${verifiedProCode.planLabel})`,
        `Kode Khusus Revisi: ${verifiedProCode.code}`,
        `Status Kuota: Terpakai ${verifiedProCode.usedCount + revisionCount}/${verifiedProCode.maxCount} (Sisa ${remainingAfter}x · Berlaku s/d ${verifiedProCode.expiresDateFormatted})`,
        `Total Pembayaran: Rp. 0.00 (GRATIS)`,
        `File ZIP Sumber: ${revisionZip?.originalFilename || '-'}`,
        `Catatan Revisi: ${revisionNotes.trim() || 'Perubahan telah diterapkan langsung melalui builder'}`,
        `Nama File ZIP Revisi: ${expectedFilename}`,
        `Pemesan: ${customerName || effectiveRevisionWebsiteName || '-'}`,
        `Nomor WA Terdaftar: ${formattedWa || rawWa.trim() || '-'}`,
        '',
        'Berkas ZIP revisi beserta kode kuota gratis saya sudah terkirim. Mohon diproses ya Admin. Terima kasih.',
      ];
      return lines.join('\n');
    }

    const lines = [
      'Halo Admin RakitenDW, saya ingin melakukan pembayaran Revisi Website Tambahan:',
      '',
      `Nama Website / Domain: ${effectiveRevisionWebsiteName || fullSelectedDomain || '-'}`,
      `Kategori: ${trackName}`,
      `Layanan: Revisi Website Tambahan (${revisionCount}x Perubahan × ${revisionFeeLabel})`,
      `Total Pembayaran Revisi: ${revisionTotalFormatted}`,
      `File ZIP dari Admin (WA): ${revisionZip?.originalFilename || '-'}`,
      `Catatan Revisi: ${revisionNotes.trim() || 'Akan dijelaskan langsung di chat WhatsApp'}`,
      `Nama File ZIP Revisi: ${expectedFilename}`,
      `File Bukti Pembayaran: ${expectedProofFilename}`,
      `Nomor Resi Pembayaran: ${receiptNumber.trim() || '-'}`,
      `Pemesan: ${customerName || effectiveRevisionWebsiteName || '-'}`,
      `Nomor WA Terdaftar: ${formattedWa || rawWa.trim() || '-'}`,
      `Metode Pembayaran: ${activeChannel.label}`,
      '',
      'File ZIP dari Admin beserta bukti pembayaran revisi sudah saya unggah. Mohon verifikasi agar proses revisi website saya dapat segera dikerjakan. Terima kasih.',
    ];
    return lines.join('\n');
  }, [
    isFreeProRevision,
    verifiedProCode,
    effectiveRevisionWebsiteName,
    trackName,
    fullSelectedDomain,
    revisionCount,
    revisionFeeLabel,
    revisionTotalFormatted,
    revisionZip?.originalFilename,
    revisionNotes,
    expectedFilename,
    expectedProofFilename,
    receiptNumber,
    customerName,
    formattedWa,
    rawWa,
    activeChannel.label,
  ]);

  const currentWaUrl = `https://wa.me/${RAKITEN_PAYMENT_WA_NUMBER}?text=${encodeURIComponent(
    checkoutView === 'revision' ? revisionPaymentConfirmMessage : domainPaymentConfirmMessage
  )}`;

  function switchCheckoutView(nextView: CheckoutView) {
    verifySeqRef.current += 1;
    revisionZipSeqRef.current += 1;
    setCheckoutView(nextView);
    setPaymentProof(null);
    setReceiptNumber('');
    setProofRejection(null);
    setIsProcessingProof(false);
    setRevisionZipError(null);
    setDriveStatus({ state: 'idle' });
    panelTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleRevisionZipChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const seq = ++revisionZipSeqRef.current;
    setRevisionZipError(null);
    setDriveStatus({ state: 'idle' });
    setRevisionZip(null);
    setIsProcessingRevisionZip(true);

    try {
      const inspected = await inspectRevisionZipFile(file);
      if (seq !== revisionZipSeqRef.current) return;
      setRevisionZip(inspected);
      if (inspected.detectedWebsiteName) {
        setRevisionSiteName(inspected.detectedWebsiteName);
      }
      if (inspected.detectedProfessionalRevision) {
        setVerifiedProCode(inspected.detectedProfessionalRevision);
        setProCodeInput(inspected.detectedProfessionalRevision.code);
        setProCodeError(null);
      } else {
        setVerifiedProCode(null);
        setProCodeError(null);
      }
      onRevisionZipLoaded?.(inspected);
    } catch (err) {
      if (seq !== revisionZipSeqRef.current) return;
      setRevisionZip(null);
      setRevisionZipError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file ZIP. Pastikan Anda mengunggah file .zip asli dari Admin WhatsApp.'
      );
    } finally {
      if (seq === revisionZipSeqRef.current) {
        setIsProcessingRevisionZip(false);
      }
    }
  }

  function handleVerifyManualProCode() {
    setProCodeError(null);
    const trimmed = proCodeInput.trim();
    if (!trimmed) {
      setVerifiedProCode(null);
      setProCodeError(
        'Masukkan kode khusus dari Invoice PDF (contoh: RDW-EKO3-XXXXXX-U0-S15-E20291202-XXXX atau RDW-PRO3-...).'
      );
      return;
    }
    const parsed = parseAndVerifyProfessionalCode(trimmed, true);
    if (!parsed) {
      setVerifiedProCode(null);
      setProCodeError(
        'Kode khusus tidak valid atau salah ketik. Pastikan menyalin persis seperti yang tercetak di Invoice PDF Anda.'
      );
      return;
    }
    setVerifiedProCode(parsed);
    setProCodeInput(parsed.code);
    setProCodeError(null);
  }

  function updatePlanDomainField(
    planId: PlanId,
    updates: Partial<{
      name: string;
      tld: AllowedTld;
    }>
  ) {
    setSelectedPlan(isCorporateTrack ? 'professional' : planId);
    setDriveStatus({ state: 'idle' });
    setDomainByPlan((prev) => ({
      ...prev,
      [planId]: {
        ...prev[planId],
        ...updates,
        check: { status: 'idle' },
      },
    }));
  }

  async function handleCheckDomain(
    planId: PlanId,
    overrideName?: string,
    overrideTld?: AllowedTld
  ) {
    setSelectedPlan(isCorporateTrack ? 'professional' : planId);
    const current = domainByPlan[planId];
    const label = sanitizeDomainLabelInput(overrideName ?? current.name).replace(/^-+|-+$/g, '');
    const tld = (overrideTld ?? current.tld).trim().toLowerCase().replace(/^\.+/, '');

    if (!isValidDomainLabel(label)) {
      setDomainByPlan((prev) => ({
        ...prev,
        [planId]: {
          ...prev[planId],
          name: label,
          check: {
            status: 'error',
            message:
              'Masukkan nama domain minimal 3 karakter (huruf kecil a-z, angka 0-9, atau tanda hubung di tengah).',
          },
        },
      }));
      return;
    }

    if (planId === 'ekonomis' && !isEkonomisTld(tld)) {
      setDomainByPlan((prev) => ({
        ...prev,
        [planId]: {
          ...prev[planId],
          name: label,
          check: {
            status: 'error',
            message:
              'Ekstensi tidak termasuk Paket Ekonomis. Pilih dari daftar ekstensi Paket Ekonomis.',
          },
        },
      }));
      return;
    }

    if (planId === 'professional' && !isProfessionalTld(tld)) {
      setDomainByPlan((prev) => ({
        ...prev,
        [planId]: {
          ...prev[planId],
          name: label,
          check: {
            status: 'error',
            message: 'Paket Profesional mendukung ekstensi .com, .id, .net, .co.id, atau .online.',
          },
        },
      }));
      return;
    }

    const seq = ++domainCheckSeqRef.current[planId];
    const targetDomain = `${label}.${tld}`;

    setDomainByPlan((prev) => ({
      ...prev,
      [planId]: {
        ...prev[planId],
        name: label,
        tld,
        check: {
          status: 'checking',
          checkedDomain: targetDomain,
        },
      },
    }));

    try {
      const result = await checkDomainAvailabilityClient(label, tld, planId);
      if (seq !== domainCheckSeqRef.current[planId]) return;

      setDomainByPlan((prev) => ({
        ...prev,
        [planId]: {
          ...prev[planId],
          check: {
            status: result.available ? 'available' : 'taken',
            checkedDomain: result.domain,
            source: result.source,
            suggestions: result.suggestions,
          },
        },
      }));
    } catch (err) {
      if (seq !== domainCheckSeqRef.current[planId]) return;
      setDomainByPlan((prev) => ({
        ...prev,
        [planId]: {
          ...prev[planId],
          check: {
            status: 'error',
            checkedDomain: targetDomain,
            message:
              err instanceof Error
                ? err.message
                : 'Gagal mengecek ketersediaan domain saat ini. Silakan coba beberapa saat lagi.',
          },
        },
      }));
    }
  }

  async function handleProofFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const seq = ++verifySeqRef.current;
    setProofRejection(null);
    setDriveStatus({ state: 'idle' });

    if (!isSupportedProofImage(file)) {
      setPaymentProof(null);
      setProofRejection({
        title: 'Format berkas tidak didukung',
        message:
          'Bukti pembayaran harus berupa gambar JPG, PNG, atau WebP (otomatis disimpan sebagai file JPG). Silakan ulangi upload gambar resi pembayaran Anda.',
      });
      return;
    }

    if (file.size > MAX_PROOF_SIZE_BYTES) {
      setPaymentProof(null);
      setProofRejection({
        title: 'Ukuran gambar terlalu besar',
        message:
          'Ukuran gambar bukti pembayaran melebihi 5 MB. Kompres gambar resi pembayaran lalu ulangi upload.',
      });
      return;
    }

    setPaymentProof(null);
    setIsProcessingProof(true);

    let previewUrl = '';
    try {
      const converted = await convertImageFileToJpeg(file);
      previewUrl = converted.previewUrl;
      const jpegFile = converted.jpegFile;

      if (jpegFile.size > MAX_PROOF_SIZE_BYTES) {
        URL.revokeObjectURL(previewUrl);
        setProofRejection({
          title: 'Ukuran gambar terlalu besar',
          message:
            'Ukuran gambar bukti transfer setelah diproses ke JPG masih melebihi 5 MB. Gunakan gambar beresolusi lebih kecil lalu ulangi upload.',
        });
        return;
      }

      const verificationClickedAtIso = new Date().toISOString();
      const verificationTzOffset = new Date().getTimezoneOffset();
      const targetAmountAtVerify = activeExpectedAmount;

      const verification = await verifyPaymentReceiptWithGemini(jpegFile, {
        expectedAmount: targetAmountAtVerify,
        expectedPlanLabel: activeExpectedPlanLabel,
        clientTimestampIso: verificationClickedAtIso,
        clientTzOffsetMinutes: verificationTzOffset,
      });

      if (seq !== verifySeqRef.current) {
        URL.revokeObjectURL(previewUrl);
        return;
      }

      if (!verification.isPaymentReceipt) {
        URL.revokeObjectURL(previewUrl);
        setProofRejection({
          title: 'Gambar bukan resi pembayaran yang sah',
          detectedType: verification.detectedType,
          message:
            verification.reason ||
            'Gambar yang Anda unggah tidak terdeteksi sebagai resi transaksi pembayaran yang sudah berhasil. Silakan ulangi upload bukti transfer BCA atau resi QRIS yang jelas.',
        });
        return;
      }

      if (!verification.destinationMatched) {
        URL.revokeObjectURL(previewUrl);
        setProofRejection({
          title: 'Tujuan pembayaran pada resi tidak sesuai',
          detectedType: verification.detectedRecipient || verification.detectedType,
          message:
            verification.reason ||
            `Tujuan pembayaran pada resi belum sesuai. Pastikan pembayaran dilakukan ke Rekening BCA ${RAKITEN_BCA_ACCOUNT_DISPLAY} atas nama ${RAKITEN_BCA_ACCOUNT_HOLDER} atau QRIS GoPay Merchant ${RAKITEN_QRIS_MERCHANT}.`,
        });
        return;
      }

      if (!verification.amountMatched) {
        URL.revokeObjectURL(previewUrl);
        setProofRejection({
          title: 'Nominal pembayaran pada resi tidak sesuai paket',
          detectedType:
            verification.detectedAmount > 0
              ? formatRupiahExact(verification.detectedAmount)
              : 'Nominal tidak terbaca',
          message:
            verification.reason ||
            `Jumlah pembayaran pada resi harus sama persis dengan tagihan ${activeExpectedPlanLabel} sebesar ${formatRupiahExact(targetAmountAtVerify)}.`,
        });
        return;
      }

      if (!verification.timestampValid) {
        URL.revokeObjectURL(previewUrl);
        setProofRejection({
          title: 'Tanggal & waktu pembayaran pada resi tidak valid',
          detectedType: verification.detectedDateTimeText || 'Waktu tidak terbaca',
          message:
            verification.reason ||
            'Tanggal dan waktu pembayaran pada resi tidak masuk akal atau tercatat setelah waktu verifikasi. Pastikan transaksi sudah selesai sebelum diunggah.',
        });
        return;
      }

      // Sync selected payment method automatically with verified receipt destination
      if (verification.matchedChannel === 'bca') {
        setSelectedChannel('bank-transfer');
      } else if (verification.matchedChannel === 'qris') {
        setSelectedChannel('qris');
      }

      setPaymentProof({
        file: jpegFile,
        previewUrl,
        sizeBytes: jpegFile.size,
        detectedType: verification.detectedType || 'Resi Pembayaran',
        verifiedDestinationLabel: verification.verifiedDestinationLabel,
        verifiedAmount: verification.detectedAmount || targetAmountAtVerify,
        verifiedForAmount: targetAmountAtVerify,
        verifiedPaymentDateTime: verification.detectedDateTimeText || '',
        receiptNumber: verification.receiptNumber || '',
        isDeveloperTestReceipt: Boolean(verification.isDeveloperTestReceipt),
      });
      setReceiptNumber(verification.receiptNumber || '');
    } catch (err) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (seq !== verifySeqRef.current) return;
      setProofRejection({
        title: 'Gagal memeriksa bukti pembayaran',
        message:
          err instanceof Error
            ? err.message
            : 'Terjadi kendala saat memeriksa gambar resi pembayaran. Silakan ulangi upload.',
      });
    } finally {
      if (seq === verifySeqRef.current) {
        setIsProcessingProof(false);
      }
    }
  }

  function clearCheckoutInputs() {
    if (paymentProof?.previewUrl) {
      URL.revokeObjectURL(paymentProof.previewUrl);
    }
    setPaymentProof(null);
    setReceiptNumber('');
    setProofRejection(null);
    if (proofInputRef.current) {
      proofInputRef.current.value = '';
    }
    setRevisionZip(null);
    setRevisionZipError(null);
    setRevisionSiteName('');
    if (revisionZipInputRef.current) {
      revisionZipInputRef.current.value = '';
    }
    setRevisionCount(1);
    setRevisionNotes('');
    setProCodeInput('');
    setVerifiedProCode(null);
    setProCodeError(null);
    setDomainByPlan({
      ekonomis: { name: '', tld: 'my.id', check: { status: 'idle' } },
      professional: { name: '', tld: 'com', check: { status: 'idle' } },
    });
    setDriveStatus({ state: 'idle' });
  }

  async function handleConfirmPayment() {
    if (!canConfirmCurrent || driveStatus.state === 'uploading') return;
    if (!isFreeProRevision && !paymentProof) return;
    if (checkoutView === 'revision' && !revisionZip) return;
    setDriveStatus({ state: 'uploading' });

    const resolvedWebsiteName =
      checkoutView === 'revision'
        ? effectiveRevisionWebsiteName ||
          revisionZip?.originalFilename.replace(/\.zip$/i, '') ||
          'Website Revisi'
        : fullSelectedDomain || siteTitle;
    const resolvedCustomerName = customerName.trim() || resolvedWebsiteName;

    // Issue or advance Special Free Revision Code (Ekonomis 3 Thn: 15x, Pro 1 Thn: 5x, Pro 3 Thn: 30x)
    const activePlanQuota =
      checkoutView === 'domain'
        ? getFreeRevisionQuotaForPlan(activePlanObj.id, billingCycle)
        : null;
    let nextProCodeInfo: ProfessionalRevisionCodeInfo | undefined;
    if (checkoutView === 'domain' && activePlanQuota) {
      nextProCodeInfo = createInitialRevisionCodeForPlan(activePlanObj.id, billingCycle) ?? undefined;
    } else if (isFreeProRevision && verifiedProCode) {
      nextProCodeInfo = advanceProfessionalRevisionCode(verifiedProCode, revisionCount);
    } else if (
      checkoutView === 'revision' &&
      verifiedProCode &&
      (verifiedProCode.isExhausted || verifiedProCode.isExpired)
    ) {
      nextProCodeInfo = verifiedProCode;
    }

    const proZipMeta: ProfessionalRevisionZipMeta | undefined = nextProCodeInfo
      ? {
          plan: nextProCodeInfo.planId,
          tier: nextProCodeInfo.tier,
          durationYears: nextProCodeInfo.durationYears,
          code: nextProCodeInfo.code,
          seriesId: nextProCodeInfo.seriesId,
          usedCount: nextProCodeInfo.usedCount,
          maxCount: nextProCodeInfo.maxCount,
          expiresYmd: nextProCodeInfo.expiresYmd,
          expiresAtIso: nextProCodeInfo.expiresAtIso,
          domain: checkoutView === 'domain' ? fullSelectedDomain || undefined : resolvedWebsiteName,
          updatedAt: new Date().toISOString(),
        }
      : undefined;

    const codePlanShort = nextProCodeInfo?.shortLabel || verifiedProCode?.shortLabel || 'Paket Resmi';
    const codePlanFull = nextProCodeInfo?.planLabel || verifiedProCode?.planLabel || 'Paket Resmi';
    const codeMaxCount = nextProCodeInfo?.maxCount ?? verifiedProCode?.maxCount ?? MAX_PROFESSIONAL_FREE_REVISIONS;

    const resolvedReceiptNumber = isFreeProRevision
      ? `KUOTA-GRATIS (${nextProCodeInfo?.code || verifiedProCode?.code || '-'})`
      : receiptNumber.trim() || paymentProof?.receiptNumber || '-';

    const resolvedPaymentMethodLabel = isFreeProRevision
      ? `Gratis — Kuota Revisi ${codePlanFull} (${nextProCodeInfo?.usedCount ?? 1}/${codeMaxCount})`
      : activeChannel.label;

    const planSummary =
      checkoutView === 'revision'
        ? isFreeProRevision
          ? `Revisi Gratis ${codePlanShort} (${revisionCount}x · Kuota ${nextProCodeInfo?.usedCount ?? 1}/${codeMaxCount})`
          : `Revisi Website (${revisionCount}x)`
        : `${activePlanObj.name} · ${activeDurationLabel}`;

    const paketAtauRevisiForExcel =
      checkoutView === 'revision'
        ? isFreeProRevision
          ? `Revisi Gratis ${codePlanShort} (${revisionCount}x · ${nextProCodeInfo?.code || ''})${
              revisionNotes.trim() ? ` — ${revisionNotes.trim().slice(0, 65)}` : ''
            }`
          : revisionNotes.trim()
            ? `Revisi Website (${revisionCount}x) — ${revisionNotes.trim().slice(0, 90)}`
            : `Revisi Website (${revisionCount}x)`
        : `${activePlanObj.name} (${activeDurationLabel})${
            nextProCodeInfo ? ` [${nextProCodeInfo.code}]` : ''
          }`;

    const issuedAtIso = new Date().toISOString();
    const invoiceNumber = generateInvoiceNumber();

    const domainItemDesc =
      activePlanObj.id === 'professional'
        ? `${activePlanObj.name} (${activeDurationLabel}) — Website, Hosting, Domain, Gratis ${activePlanQuota?.maxCount ?? MAX_PROFESSIONAL_FREE_REVISIONS}x Revisi & 2 Email Domain (${trackName})`
        : activePlanQuota
          ? `${activePlanObj.name} (${activeDurationLabel}) — Website, Hosting, Domain & Gratis ${activePlanQuota.maxCount}x Revisi (${trackName})`
          : `${activePlanObj.name} (${activeDurationLabel}) — Pembuatan Website, Hosting & Domain (${trackName})`;

    const invoiceData: InvoiceData = {
      invoiceNumber,
      issuedAtIso,
      checkoutType: checkoutView,
      customerName: resolvedCustomerName,
      customerWaFormatted: formattedWa || rawWa.trim() || '-',
      siteTitle: resolvedWebsiteName,
      trackName,
      planSummary,
      domain: checkoutView === 'domain' ? fullSelectedDomain : undefined,
      itemDescription:
        checkoutView === 'revision'
          ? isFreeProRevision
            ? `Layanan Revisi Website Gratis — Kuota ${codePlanFull} (${trackName})`
            : `Layanan Revisi Website Tambahan (${trackName})`
          : domainItemDesc,
      quantityLabel:
        checkoutView === 'revision' ? `${revisionCount}x Perubahan` : activeDurationLabel,
      unitPriceFormatted:
        checkoutView === 'revision'
          ? isFreeProRevision
            ? formatRupiahExact(0)
            : revisionFeeLabel
          : activeDomainPriceFormatted,
      totalFormatted: activeTotalFormatted,
      paymentMethod: resolvedPaymentMethodLabel,
      receiptNumber: resolvedReceiptNumber,
      revisionNotes: checkoutView === 'revision' ? revisionNotes.trim() || undefined : undefined,
      zipFilename: expectedFilename,
      professionalRevisionCode: nextProCodeInfo?.code,
      professionalRevisionPlanLabel: nextProCodeInfo?.planLabel,
      professionalRevisionUsed: nextProCodeInfo?.usedCount,
      professionalRevisionRemaining: nextProCodeInfo?.remainingCount,
      professionalRevisionMax: nextProCodeInfo?.maxCount,
      professionalRevisionExpiresLabel: nextProCodeInfo?.expiresDateFormatted,
      professionalRevisionValiditySummary: nextProCodeInfo?.validitySummary,
      professionalRevisionIsExpired: nextProCodeInfo?.isExpired,
      isFreeProfessionalRevision: isFreeProRevision,
    };

    const adminNotificationLines = [
      `[NOTIFIKASI PEMBAYARAN SELESAI — RakitenDW.web.id]`,
      ``,
      `Halo Admin RakitenDW, saya telah menyelesaikan ${
        checkoutView === 'revision'
          ? isFreeProRevision
            ? `pengajuan Revisi Gratis (Kuota ${codePlanFull})`
            : 'pembayaran Revisi Website'
          : 'pembayaran Pembuatan Website & Domain'
      }:`,
      `• Dari WA Terdaftar: ${formattedWa || rawWa.trim() || '-'}`,
      `• Nomor Invoice: ${invoiceNumber}`,
      `• Nama Pemesan: ${resolvedCustomerName}`,
      `• Nama Website / Domain: ${resolvedWebsiteName}`,
      `• Kategori Jalur: ${trackName}`,
      `• Paket / Layanan: ${planSummary}`,
      `• Total Pembayaran: ${
        isFreeProRevision ? `Rp. 0.00 (GRATIS · Kuota ${codePlanShort})` : activeTotalFormatted
      }`,
      `• Metode: ${resolvedPaymentMethodLabel}`,
      `• No. Resi / Referensi: ${resolvedReceiptNumber}`,
      ...(nextProCodeInfo
        ? [
            `• Kode Khusus Revisi (${nextProCodeInfo.planLabel}): ${nextProCodeInfo.code} (Terpakai ${nextProCodeInfo.usedCount}/${nextProCodeInfo.maxCount}, Sisa ${nextProCodeInfo.remainingCount}x · Berlaku s/d ${nextProCodeInfo.expiresDateFormatted})`,
          ]
        : []),
      `• Nama File ZIP: ${expectedFilename}`,
      ...(checkoutView === 'revision' && revisionNotes.trim()
        ? [`• Catatan Revisi: ${revisionNotes.trim()}`]
        : []),
      ``,
      `Mohon diproses ya Admin. Pesan ini dikirim melalui nomor WhatsApp terdaftar saya. Terima kasih.`,
    ];
    const adminNotificationText = adminNotificationLines.join('\n');
    const adminNotificationWaUrl = `https://wa.me/${RAKITEN_PAYMENT_WA_NUMBER}?text=${encodeURIComponent(
      adminNotificationText
    )}`;

    let generatedInvoice: { blob: Blob; filename: string } | undefined;
    try {
      generatedInvoice = await generateInvoicePdfBlob(invoiceData);
    } catch {
      generatedInvoice = undefined;
    }

    const summaryBase: PaymentCompletionSummary = {
      checkoutType: checkoutView,
      customerName: resolvedCustomerName,
      siteTitle: resolvedWebsiteName,
      trackName,
      planSummary,
      domain: checkoutView === 'domain' ? fullSelectedDomain : undefined,
      receiptNumber: resolvedReceiptNumber !== '-' ? resolvedReceiptNumber : undefined,
      totalFormatted: activeTotalFormatted,
      formattedWa,
      contactWaUrl: currentWaUrl,
      adminNotificationWaUrl,
      adminNotificationText,
      professionalRevisionCode: nextProCodeInfo?.code,
      professionalRevisionPlanLabel: nextProCodeInfo?.planLabel,
      professionalRevisionUsed: nextProCodeInfo?.usedCount,
      professionalRevisionRemaining: nextProCodeInfo?.remainingCount,
      professionalRevisionMax: nextProCodeInfo?.maxCount,
      professionalRevisionExpiresLabel: nextProCodeInfo?.expiresDateFormatted,
      professionalRevisionValiditySummary: nextProCodeInfo?.validitySummary,
      professionalRevisionIsExpired: nextProCodeInfo?.isExpired,
      isFreeProfessionalRevision: isFreeProRevision,
      driveUploaded: false,
      invoiceData,
      invoicePdfBlob: generatedInvoice?.blob,
      invoiceFilename: generatedInvoice?.filename,
    };

    let builtZipBlob: Blob | undefined;
    let builtZipFilename: string | undefined;
    let driveUploadPayload: DriveUploadPayload | undefined;

    try {
      let zipBlob: Blob;
      let zipFilename: string;
      let proofUploadName: string;

      if (checkoutView === 'revision' && revisionZip) {
        const revBundle = await buildRevisionSubmissionZip(revisionZip.file, {
          site,
          waDigits: normalizedWa,
          websiteName: resolvedWebsiteName,
          customerName: resolvedCustomerName,
          trackName,
          revisionCount,
          revisionNotes,
          receiptNumber: resolvedReceiptNumber,
          paymentMethod: resolvedPaymentMethodLabel,
          totalFormatted: activeTotalFormatted,
          paymentProofJpg: isFreeProRevision ? undefined : paymentProof?.file,
          invoicePdf: generatedInvoice,
          professionalRevision: proZipMeta,
          overrideFilename: expectedFilename,
        });
        zipBlob = revBundle.blob;
        zipFilename = revBundle.filename;
        proofUploadName = revBundle.proofFilename;
      } else {
        const zipResult = await exportSiteToZip(
          site,
          normalizedWa,
          siteTitle,
          paymentProof?.file,
          generatedInvoice,
          {
            overrideFilename: expectedFilename,
            ...(proZipMeta ? { professionalRevision: proZipMeta } : {}),
          }
        );
        zipBlob = zipResult.blob;
        zipFilename = zipResult.filename;
        proofUploadName =
          zipResult.proofFilename || zipResult.filename.replace(/\.zip$/i, '.jpg');
      }

      builtZipBlob = zipBlob;
      builtZipFilename = zipFilename;

      driveUploadPayload = {
        zipBlob,
        filename: zipFilename,
        proofFilename: proofUploadName,
        adminLog: {
          namaUser: resolvedCustomerName,
          noWaUser: normalizedWa,
          namaWebsite: resolvedWebsiteName,
          nomorResiPembayaran: resolvedReceiptNumber,
          paketAtauRevisi: paketAtauRevisiForExcel,
        },
        metadata: {
          siteTitle: resolvedWebsiteName,
          track: site.track,
          customerName: resolvedCustomerName,
          waNumber: `+${normalizedWa}`,
          paymentMethod: resolvedPaymentMethodLabel,
          selectedPlan:
            checkoutView === 'revision'
              ? isFreeProRevision
                ? `Revisi Gratis ${codePlanShort} (${revisionCount}x)`
                : `Revisi Tambahan (${revisionCount}x)`
              : activePlanObj.name,
          billingCycle: checkoutView === 'revision' ? 'Per Revisi' : activeDurationLabel,
          selectedDomain: checkoutView === 'domain' ? fullSelectedDomain || '-' : resolvedWebsiteName,
          totalPrice: activeTotalFormatted,
          receiptNumber: resolvedReceiptNumber,
          checkoutType: checkoutView,
          revisionNotes: checkoutView === 'revision' ? revisionNotes.trim() : undefined,
          sourceRevisionZip:
            checkoutView === 'revision' ? revisionZip?.originalFilename : undefined,
        },
      };

      const uploadRes = await uploadZipToDriveClient(driveUploadPayload);

      const finalSummary: PaymentCompletionSummary = {
        ...summaryBase,
        driveUploaded: uploadRes.ok,
        driveFilename: uploadRes.filename,
        driveFolder: uploadRes.folderName,
        excelUpdated: uploadRes.spreadsheetUpdated,
        excelFilename: uploadRes.excelFilename,
        spreadsheetError: uploadRes.spreadsheetError,
        driveError: uploadRes.ok ? undefined : uploadRes.error,
        zipBlob: builtZipBlob,
        zipFilename: builtZipFilename,
        retryDrivePayload: driveUploadPayload,
      };

      clearCheckoutInputs();
      onPaymentCompleted?.(finalSummary);
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : 'Terjadi gangguan saat membuat atau mengirim file ZIP ke Google Drive.';
      const finalSummary: PaymentCompletionSummary = {
        ...summaryBase,
        driveUploaded: false,
        driveError: errMsg,
        zipBlob: builtZipBlob,
        zipFilename: builtZipFilename,
        retryDrivePayload: driveUploadPayload,
      };
      clearCheckoutInputs();
      onPaymentCompleted?.(finalSummary);
    }
  }

  const sharedPaymentSection = (
    <>
      {/* Payment Method Selection */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          {checkoutView === 'revision'
            ? '2. Pilih Metode Pembayaran'
            : '3. Pilih Metode Pembayaran'}
        </h2>
        <div className="space-y-2.5">
          {PAYMENT_CHANNELS.map((channel) => {
            const Icon = channel.icon;
            const active = selectedChannel === channel.id;
            return (
              <button
                key={channel.id}
                type="button"
                onClick={() => setSelectedChannel(channel.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                  active
                    ? 'bg-teal-50/70 border-teal-700 ring-1 ring-teal-700/20'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{channel.label}</p>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    {channel.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {selectedChannel === 'qris' && (
          <div className="p-4 sm:p-5 rounded-xl bg-sky-50/70 border border-sky-200 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-900">
                  Scan QRIS Resmi Pembayaran
                </p>
                <p className="text-sm font-bold text-slate-950">
                  {RAKITEN_QRIS_MERCHANT}{' '}
                  <span className="text-xs font-normal font-mono text-slate-600">
                    · NMID {RAKITEN_QRIS_NMID}
                  </span>
                </p>
              </div>
              <a
                href={RAKITEN_QRIS_IMAGE_URL}
                download="QRIS-RAKITENDW-WEB-ID.jpg"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-950 bg-white border border-sky-300 hover:bg-sky-100/70 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-sky-800" aria-hidden="true" />
                <span>Simpan QRIS</span>
              </a>
            </div>

            <div className="flex justify-center">
              <div className="w-full max-w-[270px] rounded-xl overflow-hidden border border-sky-200 bg-white shadow-xs">
                <img
                  src={RAKITEN_QRIS_IMAGE_URL}
                  alt={`QRIS Pembayaran ${RAKITEN_QRIS_MERCHANT}`}
                  className="w-full h-auto block"
                />
              </div>
            </div>

            <div className="pt-2.5 border-t border-sky-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-950">
              <span>Nominal yang dibayar</span>
              <strong className="font-bold tabular-nums">{activeTotalFormatted}</strong>
            </div>
          </div>
        )}

        {selectedChannel === 'bank-transfer' && (
          <div className="p-4 rounded-xl bg-sky-50/80 border border-sky-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-900">
                  Rekening Tujuan Transfer Bank BCA
                </p>
                <p className="text-lg font-extrabold font-mono text-slate-950 tabular-nums tracking-tight">
                  {RAKITEN_BCA_ACCOUNT_DISPLAY}
                </p>
                <p className="text-xs font-semibold text-slate-800">
                  a.n. {RAKITEN_BCA_ACCOUNT_HOLDER}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(RAKITEN_BCA_ACCOUNT_RAW);
                  }
                  setCopiedBca(true);
                  window.setTimeout(() => setCopiedBca(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-950 bg-white border border-sky-300 hover:bg-sky-100/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedBca ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-sky-800" aria-hidden="true" />
                    <span>Salin Nomor</span>
                  </>
                )}
              </button>
            </div>

            <div className="pt-2 border-t border-sky-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-950">
              <span>Nominal yang ditransfer</span>
              <strong className="font-bold tabular-nums">{activeTotalFormatted}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Required Payment Proof Upload Field */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            {checkoutView === 'revision'
              ? '3. Upload Bukti Pembayaran Revisi'
              : '4. Upload Bukti Pembayaran'}{' '}
            <span className="text-rose-600">*</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
            Unggah tangkapan layar atau foto struk transfer sebesar{' '}
            <strong className="text-slate-800 tabular-nums">{activeTotalFormatted}</strong> (maks. 5
            MB). Bukti transfer disimpan dalam format <strong>JPG</strong> bernama{' '}
            <span className="font-mono font-semibold text-slate-700">{expectedProofFilename}</span>{' '}
            di dalam satu paket website Anda.
          </p>
        </div>

        <input
          ref={proofInputRef}
          id="zip-payment-proof"
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          onChange={handleProofFileChange}
          className="hidden"
          aria-label="Upload bukti pembayaran"
        />

        {paymentProof ? (
          <div className="p-3.5 rounded-xl bg-teal-50/45 border border-teal-200 space-y-3">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3.5">
              <div className="w-20 h-20 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
                <img
                  src={paymentProof.previewUrl}
                  alt="Pratinjau bukti pembayaran"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900">
                  <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                  <span>Resi terverifikasi ({paymentProof.detectedType})</span>
                </div>
                {paymentProof.verifiedDestinationLabel && (
                  <p className="text-[11px] font-semibold text-emerald-800">
                    Tujuan sesuai: {paymentProof.verifiedDestinationLabel}
                  </p>
                )}
                <p className="text-[11px] font-semibold text-emerald-800 tabular-nums">
                  Nominal sesuai: {formatRupiahExact(paymentProof.verifiedAmount)}
                  {paymentProof.verifiedPaymentDateTime
                    ? ` · Waktu: ${paymentProof.verifiedPaymentDateTime}`
                    : ''}
                </p>
                <p className="text-xs font-mono font-semibold text-slate-800 truncate">
                  {expectedProofFilename}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Format JPG (ikut dikemas di dalam file ZIP) · {formatBytes(paymentProof.sizeBytes)}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isProcessingProof}
                    onClick={() => proofInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ganti Bukti</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      verifySeqRef.current += 1;
                      setPaymentProof(null);
                      setReceiptNumber('');
                      setProofRejection(null);
                      setDriveStatus({ state: 'idle' });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-rose-700 hover:border-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-teal-200/80">
              <label
                htmlFor="zip-receipt-number"
                className="block text-[11px] font-semibold text-slate-800 mb-1"
              >
                Nomor Resi / No. Referensi Pembayaran
              </label>
              <input
                id="zip-receipt-number"
                type="text"
                value={receiptNumber}
                onChange={(e) => setReceiptNumber(e.target.value)}
                placeholder="Terisi otomatis dari resi (atau ketik manual jika tidak terbaca)"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-teal-300/90 bg-white text-slate-900 focus:outline-none focus:border-teal-700"
              />
              <p className="mt-1 text-[11px] text-slate-600">
                Dicatat otomatis ke file Excel catatan Admin di Google Drive bersama nama, nomor WA,
                nama website, dan paket/revisi Anda.
              </p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={isProcessingProof}
            onClick={() => proofInputRef.current?.click()}
            className="w-full p-5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 hover:border-teal-700 hover:bg-teal-50/35 transition-colors flex flex-col items-center justify-center text-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-teal-700">
              {isProcessingProof ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-semibold text-slate-900">
                {isProcessingProof
                  ? 'Memeriksa tujuan, nominal, & waktu resi...'
                  : 'Pilih Gambar Resi Pembayaran'}
              </p>
              <p className="text-[11px] text-slate-500">
                {isProcessingProof
                  ? `Mengecek tujuan BCA / QRIS, nominal ${activeTotalFormatted}, & waktu transaksi`
                  : `Wajib terlihat tujuan BCA ${RAKITEN_BCA_ACCOUNT_DISPLAY} / QRIS ${RAKITEN_QRIS_MERCHANT}, nominal ${activeTotalFormatted}, & tanggal/waktu transaksi`}
              </p>
            </div>
          </button>
        )}

        {proofRejection && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5 text-xs text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 min-w-0">
                <p className="font-semibold text-rose-950">
                  {proofRejection.title}
                  {proofRejection.detectedType ? ` (Terdeteksi: ${proofRejection.detectedType})` : ''}
                </p>
                <p className="leading-relaxed text-rose-800">{proofRejection.message}</p>
                <p className="text-rose-900 font-medium">
                  Silakan ulangi upload dengan foto atau tangkapan layar resi transfer, QRIS, atau
                  struk e-wallet yang sudah berhasil dibayar.
                </p>
              </div>
            </div>
            <div className="pl-6">
              <button
                type="button"
                disabled={isProcessingProof}
                onClick={() => proofInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ulangi Upload Resi Pembayaran</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* WhatsApp Confirmation CTA */}
      <div className="space-y-3">
        {canConfirmCurrent ? (
          <button
            type="button"
            disabled={driveStatus.state === 'uploading'}
            onClick={() => {
              void handleConfirmPayment();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-emerald-700/75 rounded-xl transition-colors cursor-pointer"
          >
            {driveStatus.state === 'uploading' ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {driveStatus.state === 'uploading'
                ? 'Menyimpan Berkas & Memproses Pembayaran...'
                : checkoutView === 'revision'
                  ? 'Konfirmasi & Selesaikan Pembayaran Revisi'
                  : 'Konfirmasi Finalisasi & Selesaikan Pembayaran'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-slate-400 rounded-xl cursor-not-allowed"
          >
            {isProcessingProof || isProcessingRevisionZip ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {checkoutView === 'revision' && isProcessingRevisionZip
                ? 'Memeriksa File ZIP dari Admin...'
                : checkoutView === 'revision' && !revisionZip
                  ? 'Unggah File ZIP Website dari Admin (WA) Terlebih Dahulu'
                  : checkoutView === 'domain' && !isDomainValid
                    ? 'Isi Nama Domain yang Valid Terlebih Dahulu'
                    : checkoutView === 'domain' && isSelectedDomainTaken
                      ? 'Domain Sudah Terdaftar — Pilih Nama Domain Lain'
                      : !isWaValid
                        ? 'Lengkapi Nomor WhatsApp di Tab WhatsApp Terlebih Dahulu'
                        : isProcessingProof
                          ? 'Memeriksa Resi Pembayaran...'
                          : 'Unggah Resi Pembayaran Terlebih Dahulu'}
            </span>
          </button>
        )}

        {driveStatus.state === 'uploaded' && (
          <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-teal-950 space-y-1 leading-relaxed">
              <p className="font-semibold">
                {checkoutView === 'revision'
                  ? `Berkas revisi, bukti pembayaran JPG & catatan Excel tersimpan di Google Drive (${driveStatus.folderName})`
                  : `Paket website, bukti transfer JPG & catatan Excel tersimpan di Google Drive (${driveStatus.folderName})`}
              </p>
              <p className="font-mono text-[11px] text-teal-900">
                File Paket: {driveStatus.filename}
                <br />
                Bukti transfer di dalam paket: {driveStatus.proofFilename}
              </p>
              <p>
                Setelah pembayaran terverifikasi,{' '}
                {checkoutView === 'revision'
                  ? 'permintaan revisi website Anda akan segera diproses oleh Admin melalui nomor WhatsApp terdaftar '
                  : `aktivasi domain ${fullSelectedDomain} dan paket website Anda akan segera diproses melalui nomor WhatsApp terdaftar `}
                <strong className="tabular-nums">{formattedWa}</strong>.
              </p>
            </div>
          </div>
        )}

        {driveStatus.state === 'error' && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-amber-950 space-y-1 leading-relaxed">
              <p className="font-semibold">
                Penyimpanan otomatis ke Google Drive ({TARGET_DRIVE_FOLDER}) belum aktif
              </p>
              <p>{driveStatus.message}</p>
            </div>
          </div>
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
          <span>
            Tanpa perlu login Google — file ZIP website, bukti pembayaran, dan catatan Excel admin
            otomatis tersimpan di folder {TARGET_DRIVE_FOLDER} ({TARGET_DRIVE_EMAIL}) setelah
            pembayaran dikonfirmasi.
          </span>
        </p>
      </div>
    </>
  );

  // Revision Payment Screen (Exact same payment menu as Domain Payment)
  if (checkoutView === 'revision') {
    return (
      <div ref={panelTopRef} className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => switchCheckoutView('domain')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali ke Pendaftaran Domain</span>
          </button>
          <span className="text-xs font-semibold text-teal-800">Pembayaran Revisi Tambahan</span>
        </div>

        <div>
          <p className="text-xs font-medium text-teal-800">
            Layanan Revisi Website · Jalur {trackName}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Pembayaran Revisi Website Tambahan
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Unggah file <strong>.zip</strong> website yang dikirimkan Admin melalui WhatsApp,
            lengkapi catatan revisi, lalu unggah bukti pembayaran sebesar{' '}
            <strong>{revisionFeeLabel}</strong> per perubahan (khusus jalur{' '}
            <strong>{trackName}</strong>).
          </p>
        </div>

        {/* Step 1 Revisi: Upload File ZIP dari Admin (WA) */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              1. Upload File ZIP Website dari Admin (WhatsApp){' '}
              <span className="text-rose-600">*</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
              Pilih berkas <span className="font-mono font-semibold text-slate-700">.zip</span>{' '}
              website yang sebelumnya dikirimkan oleh Admin RakitenDW melalui WhatsApp (maks. 25
              MB). Catatan revisi dan bukti pembayaran akan digabungkan langsung ke dalam paket ini.
            </p>
          </div>

          <input
            ref={revisionZipInputRef}
            id="revision-admin-zip"
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            onChange={handleRevisionZipChange}
            className="hidden"
            aria-label="Upload file ZIP website dari Admin WhatsApp"
          />

          {revisionZip ? (
            <div className="p-3.5 rounded-xl bg-teal-50/45 border border-teal-200 flex items-start gap-3">
              <div className="w-11 h-11 rounded-lg bg-white border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
                <FolderArchive className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900">
                  <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                  <span>File ZIP dari Admin siap direvisi</span>
                </div>
                <p className="text-xs font-mono font-semibold text-slate-900 truncate">
                  {revisionZip.originalFilename}
                </p>
                <p className="text-[11px] text-slate-600 tabular-nums">
                  {formatBytes(revisionZip.sizeBytes)} · {revisionZip.fileCount} berkas ·{' '}
                  {revisionZip.extractedSummary}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  {onGoToStatements && (
                    <button
                      type="button"
                      onClick={onGoToStatements}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit Data di Builder</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isProcessingRevisionZip}
                    onClick={() => revisionZipInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ganti File ZIP</span>
                  </button>
                  <button
                    type="button"
                      onClick={() => {
                        revisionZipSeqRef.current += 1;
                        setRevisionZip(null);
                        setRevisionZipError(null);
                        setVerifiedProCode(null);
                        setProCodeInput('');
                        setProCodeError(null);
                        setDriveStatus({ state: 'idle' });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-rose-700 hover:border-rose-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
            <button
              type="button"
              disabled={isProcessingRevisionZip}
              onClick={() => revisionZipInputRef.current?.click()}
              className="w-full p-5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 hover:border-teal-700 hover:bg-teal-50/35 transition-colors flex flex-col items-center justify-center text-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-teal-700">
                {isProcessingRevisionZip ? (
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-semibold text-slate-900">
                  {isProcessingRevisionZip
                    ? 'Memeriksa isi file ZIP dari Admin...'
                    : 'Pilih File ZIP Website dari Admin (WA)'}
                </p>
                <p className="text-[11px] text-slate-500">
                  Format .zip asli yang dikirim Admin lewat WhatsApp (maks. 25 MB)
                </p>
              </div>
            </button>
          )}

          {revisionZipError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-900"
            >
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">{revisionZipError}</p>
            </div>
          )}
        </div>

        {/* Special Free Revision Code Panel (Ekonomis 3 Thn 15x / Pro 1 Thn 5x / Pro 3 Thn 30x) */}
        <div className="p-4 sm:p-5 rounded-xl bg-[#0B1A33] text-white border border-[#1B5DA8]/40 space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-[#F3D185] shrink-0 mt-0.5">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#F3D185]">
                Kode Khusus Revisi Gratis · Cek Sisa Kuota &amp; Masa Berlaku
              </p>
              <p className="mt-0.5 text-[11px] text-slate-300 leading-relaxed">
                Otomatis terdeteksi dari file ZIP atau masukkan kode khusus dari{' '}
                <strong>Invoice PDF</strong> untuk mengecek sisa revisi gratis &amp; masa berlakunya:
                <strong> Ekonomis 3 Thn ({MAX_EKONOMIS_3Y_FREE_REVISIONS}x)</strong>,{' '}
                <strong>Pro 1 Thn ({MAX_PROFESSIONAL_FREE_REVISIONS}x)</strong>, atau{' '}
                <strong>Pro 3 Thn ({MAX_PROFESSIONAL_3Y_FREE_REVISIONS}x)</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={proCodeInput}
              onChange={(e) => {
                setProCodeInput(e.target.value.toUpperCase());
                setProCodeError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleVerifyManualProCode();
                }
              }}
              placeholder="Contoh: RDW-EKO3-AB12CD-U0-S15-E20291202-9F4A"
              aria-label="Kode Khusus Revisi Gratis"
              className="flex-1 min-w-0 px-3 py-2 text-xs font-mono uppercase rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F3D185]"
            />
            <button
              type="button"
              onClick={handleVerifyManualProCode}
              className="px-4 py-2 text-xs font-semibold text-[#0B1220] bg-[#F3D185] hover:bg-[#F7DE9E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cek Kode
            </button>
          </div>

          {proCodeError && (
            <p className="text-[11px] text-rose-300 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{proCodeError}</span>
            </p>
          )}

          {verifiedProCode && verifiedProCode.isEligible && (
            <div className="p-3.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                  <span>{verifiedProCode.planLabel} Terverifikasi — GRATIS REVISI</span>
                </span>
                <span className="font-mono text-[11px] font-bold text-[#F3D185] tabular-nums">
                  Sisa {verifiedProCode.remainingCount} / {verifiedProCode.maxCount}x
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-sky-100">
                <span>
                  Status Masa Berlaku:{' '}
                  <strong className="text-emerald-200">{verifiedProCode.validitySummary}</strong>
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/90 leading-relaxed">
                Kode aktif <span className="font-mono font-semibold">{verifiedProCode.code}</span>{' '}
                (terpakai {verifiedProCode.usedCount}/{verifiedProCode.maxCount}). Pembayaran tidak
                diperlukan — setelah diproses, kode baru otomatis diperbarui &amp; dicetak pada
                Invoice PDF di dalam file ZIP revisi Anda.
              </p>
            </div>
          )}

          {verifiedProCode && verifiedProCode.isExpired && (
            <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs text-rose-100 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-rose-200">
                  Masa Berlaku Kode Revisi Gratis {verifiedProCode.planLabel} Telah Berakhir
                </p>
                <span className="font-mono text-[11px] font-semibold text-rose-200">
                  Kedaluwarsa · {verifiedProCode.expiresDateFormatted}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-rose-100/90">
                Kode <span className="font-mono">{verifiedProCode.code}</span> ({verifiedProCode.usedCount}/
                {verifiedProCode.maxCount} terpakai) sudah melewati batas waktu masa gratisnya.
                Revisi tetap dapat diajukan dengan tarif reguler {revisionFeeLabel} / perubahan (
                {trackName}).
              </p>
            </div>
          )}

          {verifiedProCode && !verifiedProCode.isExpired && verifiedProCode.isExhausted && (
            <div className="p-3.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-xs text-amber-100 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-amber-200">
                  Kuota Gratis {verifiedProCode.maxCount}x Revisi {verifiedProCode.planLabel} Telah
                  Habis ({verifiedProCode.usedCount}/{verifiedProCode.maxCount})
                </p>
                <span className="text-[11px] text-amber-200/90">
                  Berlaku s/d {verifiedProCode.expiresDateFormatted}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-amber-100/90">
                Kode <span className="font-mono">{verifiedProCode.code}</span> sudah mencapai batas
                maksimal {verifiedProCode.maxCount}x revisi gratis. Revisi berikutnya tetap dapat
                diajukan dengan tarif reguler {revisionFeeLabel} / perubahan ({trackName}).
              </p>
            </div>
          )}
        </div>

        {/* Ringkasan Revisi Tambahan */}
        <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/75 border border-emerald-200 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-emerald-950">
              {isFreeProRevision
                ? `Ringkasan Revisi Gratis (${verifiedProCode?.shortLabel || 'Kuota Resmi'})`
                : 'Ringkasan Pembayaran Revisi'}
            </h2>
            <span className="text-xs font-semibold text-emerald-800 tabular-nums">
              {isFreeProRevision
                ? `GRATIS · Sisa ${verifiedProCode?.remainingCount ?? 0}x`
                : `${revisionFeeLabel} / perubahan (${trackName})`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="revision-count-select"
                className="block text-[11px] font-medium text-emerald-950 mb-1"
              >
                Jumlah Perubahan
              </label>
              <select
                id="revision-count-select"
                value={revisionCount}
                onChange={(e) => setRevisionCount(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-300 bg-white text-slate-900 focus:outline-none focus:border-teal-700 cursor-pointer"
              >
                {(isFreeProRevision && verifiedProCode
                  ? Array.from({ length: verifiedProCode.remainingCount }, (_, i) => i + 1)
                  : [1, 2, 3, 4, 5]
                ).map((count) => (
                  <option key={count} value={count}>
                    {isFreeProRevision
                      ? `${count}x Perubahan (GRATIS · ${verifiedProCode?.shortLabel || 'Kuota'})`
                      : `${count}x Perubahan (${formatRupiahExact(count * revisionUnitPrice)})`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="revision-site-name-input"
                className="block text-[11px] font-medium text-emerald-950 mb-1"
              >
                Nama Website / Domain
              </label>
              <input
                id="revision-site-name-input"
                type="text"
                value={revisionSiteName}
                onChange={(e) => setRevisionSiteName(e.target.value)}
                placeholder="Contoh: senjakopi.my.id"
                className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-300 bg-white text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="revision-notes-input"
              className="block text-[11px] font-medium text-emerald-950 mb-1"
            >
              Catatan Perubahan yang Diinginkan
            </label>
            <textarea
              id="revision-notes-input"
              rows={2}
              value={revisionNotes}
              onChange={(e) => setRevisionNotes(e.target.value)}
              placeholder="Contoh: Ubah foto banner utama, tambah 2 produk baru, dan perbarui jam operasional"
              className="w-full px-3 py-2 text-xs rounded-lg border border-emerald-300 bg-white text-slate-900 focus:outline-none focus:border-teal-700 resize-none"
            />
          </div>

          <dl className="space-y-1.5 text-xs text-emerald-950 pt-2 border-t border-emerald-200/90">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-emerald-900/80">Nama Pemesan</dt>
              <dd className="font-semibold text-right flex items-center justify-end gap-2 min-w-0">
                <span className="truncate max-w-[180px]">{customerName || '-'}</span>
                {onGoToStatements && (
                  <button
                    type="button"
                    onClick={onGoToStatements}
                    className="text-[11px] font-semibold text-teal-800 hover:text-teal-950 underline underline-offset-2 shrink-0 cursor-pointer"
                  >
                    Ubah
                  </button>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-emerald-900/80">Nomor WhatsApp</dt>
              <dd className="font-semibold text-right flex items-center justify-end gap-2 min-w-0">
                <span className="font-mono tabular-nums truncate max-w-[180px]">
                  {isWaValid ? formattedWa : 'Belum diisi'}
                </span>
                {onGoToWhatsApp && (
                  <button
                    type="button"
                    onClick={onGoToWhatsApp}
                    className="text-[11px] font-semibold text-teal-800 hover:text-teal-950 underline underline-offset-2 shrink-0 cursor-pointer"
                  >
                    {isWaValid ? 'Ubah' : 'Isi WA'}
                  </button>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-emerald-900/80">Website</dt>
              <dd className="font-semibold text-right truncate max-w-[220px]">
                {effectiveRevisionWebsiteName || 'Menunggu file ZIP / nama website'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-emerald-900/80">File ZIP Sumber</dt>
              <dd className="font-mono text-[11px] text-right truncate max-w-[220px]">
                {revisionZip ? revisionZip.originalFilename : 'Belum diunggah'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-emerald-900/80">Isi Website Terbaru</dt>
              <dd className="font-semibold text-right truncate max-w-[220px]">
                {getSiteItemSummary(site)}
                {assetPaths.length > 0 ? ` · ${assetPaths.length} foto` : ''}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-emerald-900/80">Berkas Revisi (ke Drive)</dt>
              <dd className="font-mono text-[11px] text-right truncate max-w-[220px]">
                {expectedFilename}
              </dd>
            </div>
            {isFreeProRevision && verifiedProCode ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-emerald-900/80">Kuota Setelah Revisi Ini</dt>
                  <dd className="font-semibold text-right tabular-nums text-emerald-900">
                    Terpakai {Math.min(verifiedProCode.maxCount, verifiedProCode.usedCount + revisionCount)}/
                    {verifiedProCode.maxCount} · Sisa{' '}
                    {Math.max(0, verifiedProCode.remainingCount - revisionCount)}x
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-emerald-900/80">Masa Berlaku Kode</dt>
                  <dd className="font-semibold text-right text-emerald-900">
                    {verifiedProCode.validitySummary}
                  </dd>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-emerald-900/80">Rincian Biaya ({trackName})</dt>
                <dd className="font-medium text-right tabular-nums">
                  {revisionCount} × {revisionFeeLabel}
                </dd>
              </div>
            )}
            <div className="pt-1.5 flex items-center justify-between gap-2">
              <dt className="font-semibold text-emerald-950">Total Pembayaran Revisi</dt>
              <dd className="text-base font-extrabold text-emerald-950 tabular-nums">
                {isFreeProRevision ? 'Rp. 0.00 (GRATIS)' : revisionTotalFormatted}
              </dd>
            </div>
          </dl>

          {(!isWaValid || isUsingSampleWa) && (
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2.5 text-[11px] text-amber-950">
              <span>
                {!isWaValid
                  ? 'Nomor WhatsApp dari tab WhatsApp belum valid (min. 10 digit).'
                  : 'Nomor WhatsApp masih menggunakan nomor contoh awal.'}
              </span>
              {onGoToWhatsApp && (
                <button
                  type="button"
                  onClick={onGoToWhatsApp}
                  className="px-2.5 py-1 font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Atur di Tab WhatsApp
                </button>
              )}
            </div>
          )}
        </div>

        {/* Free Revision Confirmation OR Standard Payment Menu */}
        {isFreeProRevision ? (
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-teal-950 space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>
                  Tanpa Pembayaran — Gunakan Kuota Gratis{' '}
                  {verifiedProCode?.planLabel || 'Paket Resmi'}
                </span>
              </p>
              <p className="leading-relaxed text-teal-900">
                Anda tidak perlu mengunggah bukti transfer. Setelah tombol konfirmasi ditekan, file
                ZIP revisi beserta <strong>Invoice PDF terbaru dengan kode khusus yang sudah diperbarui</strong>{' '}
                akan otomatis tersimpan ke Google Drive Admin dan siap diberitahukan ke WhatsApp Admin.
              </p>
            </div>

            {canConfirmCurrent ? (
              <button
                type="button"
                disabled={driveStatus.state === 'uploading'}
                onClick={() => {
                  void handleConfirmPayment();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-emerald-700/75 rounded-xl transition-colors cursor-pointer"
              >
                {driveStatus.state === 'uploading' ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {driveStatus.state === 'uploading'
                    ? 'Memproses Revisi & Memperbarui Kode Invoice...'
                    : `Konfirmasi & Kirim Revisi Gratis (${verifiedProCode?.shortLabel || 'Kuota Resmi'})`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-slate-400 rounded-xl cursor-not-allowed"
              >
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {!revisionZip
                    ? 'Unggah File ZIP Website Terlebih Dahulu'
                    : 'Lengkapi Nomor WhatsApp di Tab WhatsApp Terlebih Dahulu'}
                </span>
              </button>
            )}
          </div>
        ) : (
          sharedPaymentSection
        )}
      </div>
    );
  }

  return (
    <div ref={panelTopRef} className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs font-medium text-teal-800">Finalisasi Jalur {trackName}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Finalisasi Website &amp; Pilihan Domain
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          Pilih durasi paket hemat 1 Tahun atau 3 Tahun, cek ketersediaan nama domain di setiap
          pilihan paket, lalu selesaikan konfirmasi pembayaran.
        </p>
      </div>

      {/* Step 1: Durasi Paket (1 Tahun vs 3 Tahun) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">1. Pilih Durasi Paket Hemat</h2>
          <span className="text-[11px] font-medium text-teal-800">
            Mulai dari 1 Tahun atau 3 Tahun
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Durasi paket domain dan website"
          className="grid grid-cols-2 gap-2.5"
        >
          <button
            type="button"
            role="radio"
            aria-checked={billingCycle === '1-tahun'}
            onClick={() => setBillingCycle('1-tahun')}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              billingCycle === '1-tahun'
                ? 'bg-teal-50/80 border-teal-700 ring-1 ring-teal-700/20'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900">Paket 1 Tahun</span>
              <span
                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  billingCycle === '1-tahun'
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {billingCycle === '1-tahun' && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600">
              {isCorporateTrack
                ? 'Rp. 1,310,000.00 / tahun · Gratis 5x Revisi'
                : 'Mulai Rp. 560,000.00 / tahun'}
            </p>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={billingCycle === '3-tahun'}
            onClick={() => setBillingCycle('3-tahun')}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              billingCycle === '3-tahun'
                ? 'bg-teal-50/80 border-teal-700 ring-1 ring-teal-700/20'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900">Paket 3 Tahun</span>
              <span
                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  billingCycle === '3-tahun'
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {billingCycle === '3-tahun' && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] font-medium text-teal-800">
              {isCorporateTrack
                ? 'Hemat Rp. 450,000.00 · Rp. 3,480,000.00 · Gratis 30x Revisi'
                : 'Hemat s/d Rp. 450,000.00 · Gratis 15x–30x Revisi'}
            </p>
          </button>
        </div>
      </div>

      {/* Step 2: Pilihan Paket (Corporate langsung ke Paket Professional saja) */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            {isCorporateTrack
              ? '2. Paket Professional Corporate & Cek Domain'
              : '2. Pilih Paket & Cek Ketersediaan Domain'}
          </h2>
          {isCorporateTrack && (
            <span className="text-[11px] font-semibold text-[#0B1A33]">
              Eksklusif Korporasi · Paket Professional
            </span>
          )}
        </div>

        {isCorporateTrack && (
          <div className="p-3.5 rounded-xl bg-[#0B1A33] text-white border border-[#1B5DA8]/40 text-xs leading-relaxed">
            <p className="font-semibold text-[#F3D185]">
              Jalur Corporate — Langsung Paket Professional
            </p>
            <p className="mt-0.5 text-slate-200/90">
              Website korporasi dirancang khusus dengan standar kredibilitas tinggi, pilihan domain
              profesional (.com, .id, .net, .co.id, .online), 2 akun email resmi domain, serta kode
              khusus gratis 5x revisi (Paket 1 Tahun) atau 30x revisi (Paket 3 Tahun) di Invoice PDF.
            </p>
          </div>
        )}

        {visiblePlans.map((plan) => {
          const isSelected = effectivePlanId === plan.id;
          const planDomain = domainByPlan[plan.id];
          const effectiveTld = planDomain.tld.trim().toLowerCase().replace(/^\.+/, '');
          const displayPrice =
            billingCycle === '3-tahun' ? plan.price3Year : plan.price1Year;
          const savings = billingCycle === '3-tahun' ? plan.normal3Year - plan.price3Year : 0;
          const currentLabelClean = planDomain.name.replace(/^-+|-+$/g, '');
          const currentDomainPreview =
            currentLabelClean && effectiveTld ? `${currentLabelClean}.${effectiveTld}` : '';
          const selectedTldRequiresDoc = isInstitutionalTld(effectiveTld);

          return (
            <div
              key={plan.id}
              onClick={() => setSelectedPlan(isCorporateTrack ? 'professional' : plan.id)}
              className={`rounded-xl border transition-all p-4 sm:p-5 space-y-4 cursor-pointer ${
                isSelected
                  ? 'bg-white border-teal-700 ring-2 ring-teal-700/15 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              {/* Plan Header & Price */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                    aria-hidden="true"
                  >
                    {isSelected && <Check className="w-3 h-3" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">
                        {plan.tldBadgeText}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{plan.subtitle}</p>
                  </div>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <p className="text-lg font-extrabold text-slate-950 tabular-nums">
                    {formatRupiahExact(displayPrice)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    untuk {billingCycle === '3-tahun' ? '3 tahun aktif' : '1 tahun aktif'}
                  </p>
                  {savings > 0 && (
                    <p className="mt-0.5 text-[11px] font-semibold text-teal-800 tabular-nums">
                      <span className="line-through text-slate-400 font-normal mr-1.5">
                        {formatRupiahExact(plan.normal3Year)}
                      </span>
                      Hemat {formatRupiahExact(savings)}
                    </p>
                  )}
                </div>
              </div>

              {/* Plan Feature List */}
              <ul className="space-y-1.5 text-xs text-slate-700">
                {plan.highlights.map((item) => (
                  <li
                    key={item.text}
                    className={`flex items-start gap-2 ${item.excluded ? 'text-slate-500' : ''}`}
                  >
                    {item.excluded ? (
                      <MinusCircle
                        className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>

              {/* Embedded Live Domain Availability Checker */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPlan(isCorporateTrack ? 'professional' : plan.id);
                }}
                className="pt-3.5 border-t border-slate-100 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`domain-input-${plan.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                  >
                    <Globe className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    <span>
                      {plan.id === 'ekonomis'
                        ? 'Cek Ketersediaan Domain Paket Ekonomis (9 Ekstensi)'
                        : 'Cek Ketersediaan Domain Paket Profesional (.com / .id / .net / .co.id / .online)'}
                    </span>
                  </label>
                  {currentDomainPreview && (
                    <span className="text-[11px] font-mono text-slate-500 truncate max-w-[170px]">
                      {currentDomainPreview}
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex flex-1 min-w-0 rounded-lg border border-slate-300 bg-white focus-within:border-teal-700 focus-within:ring-1 focus-within:ring-teal-700/20">
                    <input
                      id={`domain-input-${plan.id}`}
                      type="text"
                      value={planDomain.name}
                      onFocus={() => setSelectedPlan(isCorporateTrack ? 'professional' : plan.id)}
                      onChange={(e) =>
                        updatePlanDomainField(plan.id, {
                          name: sanitizeDomainLabelInput(e.target.value),
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleCheckDomain(plan.id);
                        }
                      }}
                      placeholder={isCorporateTrack ? 'namaperusahaan' : 'namausahaanda'}
                      autoComplete="off"
                      spellCheck={false}
                      className="flex-1 min-w-0 px-3 py-2.5 text-sm text-slate-900 bg-white rounded-l-lg focus:outline-none font-mono"
                    />
                    <DomainExtensionDropdown
                      planName={plan.name}
                      options={plan.tldOptions}
                      value={planDomain.tld}
                      onFocus={() => setSelectedPlan(isCorporateTrack ? 'professional' : plan.id)}
                      onChange={(nextTld) =>
                        updatePlanDomainField(plan.id, {
                          tld: nextTld as AllowedTld,
                        })
                      }
                    />
                  </div>

                  <button
                    type="button"
                    disabled={planDomain.check.status === 'checking'}
                    onClick={() => void handleCheckDomain(plan.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {planDomain.check.status === 'checking' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {planDomain.check.status === 'checking' ? 'Mengecek...' : 'Cek Domain'}
                    </span>
                  </button>
                </div>

                {/* Clear notice for institutional domains requiring official documents */}
                {selectedTldRequiresDoc && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-950">
                    <AlertCircle
                      className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">
                      Ekstensi <strong className="font-mono">.{effectiveTld}</strong> khusus untuk{' '}
                      <strong>institusi/organisasi resmi dengan syarat dokumen</strong>. Admin akan
                      membantu verifikasi dokumen melalui WhatsApp setelah pemesanan.
                    </p>
                  </div>
                )}

                {/* Live Domain Check Result */}
                {planDomain.check.status === 'available' && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-950">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold">
                        <span className="font-mono">{planDomain.check.checkedDomain}</span> tersedia
                        dan siap didaftarkan!
                      </p>
                      <p className="text-[11px] text-emerald-800/90 mt-0.5">
                        Diverifikasi langsung melalui registri domain resmi.
                      </p>
                    </div>
                  </div>
                )}

                {planDomain.check.status === 'taken' && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-950">
                    <div className="flex items-start gap-2">
                      <XCircle
                        className="w-4 h-4 text-rose-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold">
                          <span className="font-mono">{planDomain.check.checkedDomain}</span> sudah
                          terdaftar.
                        </p>
                        <p className="text-[11px] text-rose-800 mt-0.5">
                          Silakan ubah nama domain atau pilih alternatif berikut untuk dicek:
                        </p>
                      </div>
                    </div>

                    {planDomain.check.suggestions && planDomain.check.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pl-6">
                        {planDomain.check.suggestions.map((suggestion) => {
                          const suggestionLabel = suggestion.replace(
                            new RegExp(`\\.${effectiveTld.replace('.', '\\.')}$`),
                            ''
                          );
                          return (
                            <button
                              key={suggestion}
                              type="button"
                              onClick={() =>
                                void handleCheckDomain(plan.id, suggestionLabel, effectiveTld)
                              }
                              className="px-2.5 py-1 text-[11px] font-mono font-semibold text-rose-900 bg-white border border-rose-200 rounded-md hover:bg-rose-100 transition-colors cursor-pointer"
                            >
                              Cek {suggestion}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {planDomain.check.status === 'error' && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-950">
                    <AlertCircle
                      className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">{planDomain.check.message}</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Ringkasan Finalisasi Pendaftaran Domain */}
      <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/75 border border-emerald-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-emerald-950">Ringkasan Pendaftaran Domain</h2>
          <span className="text-xs font-semibold text-emerald-800">{activeDurationLabel}</span>
        </div>

        <dl className="space-y-1.5 text-xs text-emerald-950">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-emerald-900/80">Nama Pemesan</dt>
            <dd className="font-semibold text-right flex items-center justify-end gap-2 min-w-0">
              <span className="truncate max-w-[180px]">{customerName || '-'}</span>
              {onGoToStatements && (
                <button
                  type="button"
                  onClick={onGoToStatements}
                  className="text-[11px] font-semibold text-teal-800 hover:text-teal-950 underline underline-offset-2 shrink-0 cursor-pointer"
                >
                  Ubah
                </button>
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-emerald-900/80">Nomor WhatsApp</dt>
            <dd className="font-semibold text-right flex items-center justify-end gap-2 min-w-0">
              <span className="font-mono tabular-nums truncate max-w-[180px]">
                {isWaValid ? formattedWa : 'Belum diisi'}
              </span>
              {onGoToWhatsApp && (
                <button
                  type="button"
                  onClick={onGoToWhatsApp}
                  className="text-[11px] font-semibold text-teal-800 hover:text-teal-950 underline underline-offset-2 shrink-0 cursor-pointer"
                >
                  {isWaValid ? 'Ubah' : 'Isi WA'}
                </button>
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-emerald-900/80">Paket Dipilih</dt>
            <dd className="font-semibold text-right">{activePlanObj.name}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-emerald-900/80">Nama Domain</dt>
            <dd className="font-mono font-semibold text-right">
              {fullSelectedDomain || 'Belum valid (isi min. 3 karakter)'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-emerald-900/80">Kuota Revisi Paket</dt>
            <dd className="font-medium text-right">{activePlanObj.revisionSummary}</dd>
          </div>
          {activePlanObj.id === 'professional' && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-emerald-900/80">Akun Email Domain</dt>
              <dd className="font-medium text-right">
                2 akun email (mis.{' '}
                <span className="font-mono">
                  xxx@{fullSelectedDomain || 'rakitendw.com'}
                </span>
                )
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <dt className="text-emerald-900/80">Berkas Website</dt>
            <dd className="font-mono text-[11px] text-right truncate max-w-[220px]">
              {expectedFilename}
            </dd>
          </div>
          <div className="pt-2 border-t border-emerald-200/90 flex items-center justify-between gap-2">
            <dt className="font-semibold text-emerald-950">Total Pembayaran</dt>
            <dd className="text-base font-extrabold text-emerald-950 tabular-nums">
              {activeDomainPriceFormatted}
            </dd>
          </div>
          {activeSavingsAmount > 0 && (
            <p className="text-[11px] text-emerald-800 text-right tabular-nums">
              Sudah termasuk hemat paket 3 tahun sebesar {formatRupiahExact(activeSavingsAmount)}.
            </p>
          )}
        </dl>

        {(!isWaValid || isUsingSampleWa) && (
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2.5 text-[11px] text-amber-950">
            <span>
              {!isWaValid
                ? 'Nomor WhatsApp dari tab WhatsApp belum valid (min. 10 digit).'
                : 'Nomor WhatsApp masih menggunakan nomor contoh awal.'}
            </span>
            {onGoToWhatsApp && (
              <button
                type="button"
                onClick={onGoToWhatsApp}
                className="px-2.5 py-1 font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                Atur di Tab WhatsApp
              </button>
            )}
          </div>
        )}
      </div>

      {/* Domain Registration Payment Menu (Steps 3, 4 + Confirm) */}
      {sharedPaymentSection}

      {/* Revisi Tambahan — Placed AFTER Pendaftaran Domain, Opens Same Payment Menu */}
      <div className="pt-5 border-t border-slate-200 space-y-3">
        <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-teal-700 shrink-0">
              <Headphones className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pilihan Revisi Website Tambahan
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                <strong>Paket Ekonomis 1 Tahun</strong> tidak termasuk revisi gratis, sedangkan{' '}
                <strong>Paket Ekonomis 3 Tahun</strong> mendapat{' '}
                <strong>gratis revisi 15x selama 3 tahun</strong>. Untuk{' '}
                <strong>Paket Professional</strong> mendapat{' '}
                <strong>gratis revisi 5x (1 Tahun)</strong> atau{' '}
                <strong>30x (3 Tahun)</strong> + <strong>2 akun email resmi domain</strong> (misal:{' '}
                <span className="font-mono text-slate-800">xxx@rakitendw.com</span>), lengkap
                dengan Kode Khusus di Invoice PDF untuk cek sisa kuota &amp; masa berlaku otomatis.
                Di luar kuota gratis, tarif per perubahan adalah{' '}
                <strong>Rp. 30,000.00 (UMKM)</strong>,{' '}
                <strong>Rp. 50,000.00 (Personal)</strong>, dan{' '}
                <strong>Rp. 100,000.00 (Corporate)</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/80">
            <div>
              <p className="text-[11px] text-slate-500">
                Biaya per perubahan · Jalur {trackName}
              </p>
              <p className="text-base font-bold text-slate-950 tabular-nums">
                {revisionFeeLabel}{' '}
                <span className="text-xs font-normal text-slate-600">/ perubahan</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => switchCheckoutView('revision')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Revisi Tambahan &amp; Pembayaran</span>
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Anti-Copy Structure Preview */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <button
          type="button"
          onClick={() => setShowCodePreview((prev) => !prev)}
          aria-expanded={showCodePreview}
          className="w-full p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0 text-left">
            <FolderArchive className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800">
                Pratinjau Struktur Berkas Website (Hanya Baca)
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums truncate">
                {textFiles.length} berkas kode · {assetPaths.length} gambar ·{' '}
                {formatBytes(totalTextBytes)}
              </p>
            </div>
          </div>
          {showCodePreview ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          )}
        </button>

        {showCodePreview && (
          <div
            className="space-y-4 select-none"
            onCopy={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
          >
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                <div className="flex flex-wrap items-center gap-1.5">
                  {textFiles.map((file) => {
                    const active = activeFile?.path === file.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedPath(file.path)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                        }`}
                      >
                        <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{file.path}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2.5 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    {activeFile ? formatBytes(activeFile.bytes) : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    <span>Hanya pratinjau</span>
                  </span>
                </div>
              </div>

              <pre className="p-4 text-xs font-mono leading-relaxed text-slate-800 bg-white overflow-x-auto max-h-[340px] select-none">
                <code>{activeFile?.content}</code>
              </pre>
            </div>

            {assetPaths.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Berkas gambar yang ikut dikemas otomatis di folder assets/
                </h3>
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                  {assetPaths.map((assetPath) => (
                    <div
                      key={assetPath}
                      className="px-4 py-2.5 flex items-center gap-2.5 text-xs font-mono text-slate-700"
                    >
                      <ImageIcon className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>{assetPath}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
