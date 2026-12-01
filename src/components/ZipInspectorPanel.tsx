import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCode2,
  FolderArchive,
  Globe,
  Headphones,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Lock,
  MessageCircle,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import type { AnySiteData } from '../types/site';
import { TRACK_BY_ID } from '../data/presets';
import {
  buildUserZipFilename,
  exportSiteToZip,
  formatWhatsAppDisplay,
  getSiteTitle,
  getZipTextFiles,
  normalizeWhatsAppNumber,
} from '../lib/siteGenerator';
import { formatBytes } from '../lib/imageUtils';

const RAKITEN_PAYMENT_WA_NUMBER = '6281230447408';
const TARGET_DRIVE_FOLDER = 'Web studio';
const TARGET_DRIVE_EMAIL = 'asva.multicon@gmail.com';
const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024;
const REVISION_FEE_LABEL = 'Rp. 100,000.00';

type PaymentChannelId = 'qris' | 'bank-transfer' | 'ewallet';
type PlanId = 'ekonomis' | 'professional';
type BillingCycle = '1-tahun' | '3-tahun';
type EkonomisTld = 'biz.id' | 'my.id';
type ProfessionalTld = 'id' | 'com';
type AllowedTld = EkonomisTld | ProfessionalTld;

interface PlanDefinition {
  id: PlanId;
  name: string;
  subtitle: string;
  tlds: readonly AllowedTld[];
  price1Year: number;
  price3Year: number;
  normal3Year: number;
  highlights: string[];
}

const PACKAGE_PLANS: readonly PlanDefinition[] = [
  {
    id: 'ekonomis',
    name: 'Paket Ekonomis',
    subtitle: 'Paket Hemat UMKM · Domain .biz.id / .my.id',
    tlds: ['biz.id', 'my.id'] as const,
    price1Year: 550000,
    price3Year: 1450000,
    normal3Year: 1650000,
    highlights: [
      'Pilihan domain resmi .biz.id atau .my.id',
      'Paket hemat siap online untuk UMKM & usaha berkembang',
      'Maksimal revisi 1 kali perubahan',
    ],
  },
  {
    id: 'professional',
    name: 'Paket Professional',
    subtitle: 'Domain Premium .id / .com · Kredibilitas Tinggi',
    tlds: ['id', 'com'] as const,
    price1Year: 1200000,
    price3Year: 3150000,
    normal3Year: 3600000,
    highlights: [
      'Pilihan domain premium .id atau .com',
      'Ideal untuk perusahaan, brand profesional & personal',
      'Maksimal revisi 1 kali perubahan',
    ],
  },
];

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
  verificationToken: string;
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
    label: 'QRIS (Semua Bank & E-Wallet)',
    description: 'Scan cepat lewat Mobile Banking, GoPay, OVO, DANA, atau ShopeePay.',
    icon: QrCode,
  },
  {
    id: 'bank-transfer',
    label: 'Transfer Bank (BCA / Mandiri / BRI / BNI)',
    description: 'Pembayaran via transfer rekening bank resmi RakitenDW.',
    icon: Building2,
  },
  {
    id: 'ewallet',
    label: 'Dompet Digital (GoPay / OVO / DANA)',
    description: 'Kirim pembayaran praktis langsung dari akun e-wallet Anda.',
    icon: Wallet,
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
    .replace(/\.(biz\.id|my\.id|id|com)$/i, '')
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

interface ZipInspectorPanelProps {
  site: AnySiteData;
}

export function ZipInspectorPanel({ site }: ZipInspectorPanelProps) {
  const { textFiles, assetPaths } = useMemo(() => getZipTextFiles(site), [site]);
  const siteTitle = getSiteTitle(site);
  const initialSlug = useMemo(() => slugFromSiteTitle(siteTitle), [siteTitle]);

  const [selectedPlan, setSelectedPlan] = useState<PlanId>('ekonomis');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('1-tahun');
  const [domainByPlan, setDomainByPlan] = useState<Record<PlanId, PlanDomainState>>(() => ({
    ekonomis: {
      name: initialSlug,
      tld: 'biz.id',
      check: { status: 'idle' },
    },
    professional: {
      name: initialSlug,
      tld: 'com',
      check: { status: 'idle' },
    },
  }));

  const [registeredWa, setRegisteredWa] = useState<string>(site.whatsapp.phoneNumber || '');
  const [customerName, setCustomerName] = useState<string>(siteTitle);
  const [selectedChannel, setSelectedChannel] = useState<PaymentChannelId>('qris');

  const [paymentProof, setPaymentProof] = useState<UploadedPaymentProof | null>(null);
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
  const normalizedWa = normalizeWhatsAppNumber(registeredWa || site.whatsapp.phoneNumber || '');
  const formattedWa = normalizedWa ? formatWhatsAppDisplay(normalizedWa) : '';
  const isWaValid = normalizedWa.length >= 10 && normalizedWa.length <= 15;
  const expectedFilename = buildUserZipFilename(normalizedWa, siteTitle, site.track);
  const expectedProofFilename = expectedFilename.replace(/\.zip$/i, '.jpg');
  const trackName = TRACK_BY_ID[site.track].name;

  const activePlanObj =
    PACKAGE_PLANS.find((p) => p.id === selectedPlan) ?? PACKAGE_PLANS[0];
  const activePlanDomain = domainByPlan[selectedPlan];
  const cleanedSelectedLabel = activePlanDomain.name.replace(/^-+|-+$/g, '');
  const isDomainValid = isValidDomainLabel(cleanedSelectedLabel);
  const fullSelectedDomain = isDomainValid
    ? `${cleanedSelectedLabel}.${activePlanDomain.tld}`
    : '';
  const isSelectedDomainTaken =
    activePlanDomain.check.status === 'taken' &&
    activePlanDomain.check.checkedDomain === fullSelectedDomain;

  const activePriceAmount =
    billingCycle === '3-tahun' ? activePlanObj.price3Year : activePlanObj.price1Year;
  const activePriceFormatted = formatRupiahExact(activePriceAmount);
  const activeDurationLabel = billingCycle === '3-tahun' ? '3 Tahun' : '1 Tahun';
  const activeSavingsAmount =
    billingCycle === '3-tahun' ? activePlanObj.normal3Year - activePlanObj.price3Year : 0;

  const canConfirmPayment =
    isWaValid &&
    isDomainValid &&
    !isSelectedDomainTaken &&
    Boolean(paymentProof) &&
    !isProcessingProof;

  // Revoke object URL on unmount or when paymentProof changes
  useEffect(() => {
    const urlToCleanup = paymentProof?.previewUrl;
    return () => {
      if (urlToCleanup) URL.revokeObjectURL(urlToCleanup);
    };
  }, [paymentProof?.previewUrl]);

  // Reset track-scoped state cleanly when switching tracks
  useEffect(() => {
    verifySeqRef.current += 1;
    domainCheckSeqRef.current.ekonomis += 1;
    domainCheckSeqRef.current.professional += 1;
    const nextSlug = slugFromSiteTitle(getSiteTitle(site));
    setRegisteredWa(site.whatsapp.phoneNumber || '');
    setCustomerName(getSiteTitle(site));
    setDomainByPlan({
      ekonomis: { name: nextSlug, tld: 'biz.id', check: { status: 'idle' } },
      professional: { name: nextSlug, tld: 'com', check: { status: 'idle' } },
    });
    setPaymentProof(null);
    setProofRejection(null);
    setIsProcessingProof(false);
    setDriveStatus({ state: 'idle' });
    setShowCodePreview(false);
  }, [site.track]);

  // Block keyboard copy / select-all only when code preview is open and focus is outside form inputs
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

  const paymentConfirmMessage = useMemo(() => {
    const lines = [
      'Halo RakitenDW, saya ingin melakukan finalisasi & konfirmasi pembayaran paket website:',
      '',
      `Nama Website: ${siteTitle}`,
      `Kategori: ${trackName}`,
      `Paket Pilihan: ${activePlanObj.name} (${activeDurationLabel})`,
      `Nama Domain Pilihan: ${domainStatusSummaryText}`,
      `Total Harga Paket: ${activePriceFormatted}`,
      `Ketentuan Revisi: Maksimal 1 kali perubahan (revisi tambahan ${REVISION_FEE_LABEL} / revisi via Admin)`,
      `Nama File ZIP: ${expectedFilename}`,
      `File Bukti Pembayaran: ${expectedProofFilename}`,
      `Pemesan: ${customerName.trim() || siteTitle}`,
      `Nomor WA Terdaftar: ${formattedWa || registeredWa.trim() || '-'}`,
      `Metode Pembayaran: ${activeChannel.label}`,
      '',
      'Bukti pembayaran sudah saya unggah. Mohon verifikasi untuk proses finalisasi domain dan pengiriman paket website saya. Terima kasih.',
    ];
    return lines.join('\n');
  }, [
    siteTitle,
    trackName,
    activePlanObj.name,
    activeDurationLabel,
    domainStatusSummaryText,
    activePriceFormatted,
    expectedFilename,
    expectedProofFilename,
    customerName,
    formattedWa,
    registeredWa,
    activeChannel.label,
  ]);

  const paymentWaUrl = `https://wa.me/${RAKITEN_PAYMENT_WA_NUMBER}?text=${encodeURIComponent(
    paymentConfirmMessage
  )}`;

  const revisionWaMessage = useMemo(() => {
    const lines = [
      'Halo Admin RakitenDW, saya ingin mengajukan revisi website:',
      '',
      `Nama Website: ${siteTitle}`,
      `Kategori: ${trackName}`,
      `Domain Pilihan: ${fullSelectedDomain || '-'}`,
      `Nomor WA Terdaftar: ${formattedWa || registeredWa.trim() || '-'}`,
      `Biaya Revisi Tambahan: ${REVISION_FEE_LABEL} per revisi`,
      '',
      'Mohon informasi jadwal pengerjaan untuk revisi website saya. Terima kasih.',
    ];
    return lines.join('\n');
  }, [siteTitle, trackName, fullSelectedDomain, formattedWa, registeredWa]);

  const revisionWaUrl = `https://wa.me/${RAKITEN_PAYMENT_WA_NUMBER}?text=${encodeURIComponent(
    revisionWaMessage
  )}`;

  function updatePlanDomainField(
    planId: PlanId,
    updates: Partial<{ name: string; tld: AllowedTld }>
  ) {
    setSelectedPlan(planId);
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
    setSelectedPlan(planId);
    const current = domainByPlan[planId];
    const label = sanitizeDomainLabelInput(overrideName ?? current.name).replace(/^-+|-+$/g, '');
    const tld = overrideTld ?? current.tld;

    if (!isValidDomainLabel(label)) {
      setDomainByPlan((prev) => ({
        ...prev,
        [planId]: {
          ...prev[planId],
          name: label,
          tld,
          check: {
            status: 'error',
            message:
              'Masukkan nama domain minimal 3 karakter (huruf kecil a-z, angka 0-9, atau tanda hubung di tengah).',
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
        name: label,
        tld,
        check: {
          status: 'checking',
          checkedDomain: targetDomain,
        },
      },
    }));

    try {
      const params = new URLSearchParams({ name: label, tld });
      const resp = await fetch(`/api/check-domain?${params.toString()}`);
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        domain?: string;
        available?: boolean;
        source?: string;
        suggestions?: string[];
        error?: string;
      };

      if (seq !== domainCheckSeqRef.current[planId]) return;

      if (!resp.ok || !json.ok) {
        setDomainByPlan((prev) => ({
          ...prev,
          [planId]: {
            ...prev[planId],
            check: {
              status: 'error',
              checkedDomain: targetDomain,
              message:
                json.error ||
                'Gagal mengecek ketersediaan domain saat ini. Silakan coba beberapa saat lagi.',
            },
          },
        }));
        return;
      }

      setDomainByPlan((prev) => ({
        ...prev,
        [planId]: {
          ...prev[planId],
          check: {
            status: json.available ? 'available' : 'taken',
            checkedDomain: json.domain || targetDomain,
            source: json.source,
            suggestions: Array.isArray(json.suggestions) ? json.suggestions : [],
          },
        },
      }));
    } catch {
      if (seq !== domainCheckSeqRef.current[planId]) return;
      setDomainByPlan((prev) => ({
        ...prev,
        [planId]: {
          ...prev[planId],
          check: {
            status: 'error',
            checkedDomain: targetDomain,
            message: 'Koneksi ke server pengecekan domain terganggu. Silakan coba lagi.',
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

      const verifyForm = new FormData();
      verifyForm.append('paymentProof', jpegFile, expectedProofFilename);

      const resp = await fetch('/api/verify-payment-proof', {
        method: 'POST',
        body: verifyForm,
      });

      const json = (await resp.json().catch(() => ({}))) as {
        isPaymentReceipt?: boolean;
        detectedType?: string;
        reason?: string;
        verificationToken?: string;
        error?: string;
      };

      if (seq !== verifySeqRef.current) {
        URL.revokeObjectURL(previewUrl);
        return;
      }

      if (!resp.ok) {
        URL.revokeObjectURL(previewUrl);
        setProofRejection({
          title: 'Verifikasi bukti pembayaran gagal',
          message:
            json.error ||
            'Tidak dapat memeriksa gambar bukti pembayaran saat ini. Silakan ulangi upload gambar resi pembayaran Anda.',
        });
        return;
      }

      if (!json.isPaymentReceipt || !json.verificationToken) {
        URL.revokeObjectURL(previewUrl);
        setProofRejection({
          title: 'Gambar bukan resi pembayaran',
          detectedType: json.detectedType,
          message:
            json.reason ||
            'Gambar yang Anda unggah tidak terdeteksi sebagai resi atau bukti pembayaran yang sah. Silakan ulangi upload tangkapan layar transfer / QRIS / struk pembayaran yang jelas.',
        });
        return;
      }

      setPaymentProof({
        file: jpegFile,
        previewUrl,
        sizeBytes: jpegFile.size,
        detectedType: json.detectedType || 'Resi Pembayaran',
        verificationToken: json.verificationToken,
      });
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

  async function handleAutoUploadToDrive() {
    if (!canConfirmPayment || !paymentProof || driveStatus.state === 'uploading') return;
    setDriveStatus({ state: 'uploading' });

    try {
      const zipResult = await exportSiteToZip(site, normalizedWa, siteTitle, paymentProof.file);
      const proofUploadName = zipResult.proofFilename || zipResult.filename.replace(/\.zip$/i, '.jpg');
      const formData = new FormData();
      formData.append('file', zipResult.blob, zipResult.filename);
      formData.append('paymentProof', paymentProof.file, proofUploadName);
      formData.append('proofVerificationToken', paymentProof.verificationToken);
      formData.append('waNumber', normalizedWa);
      formData.append('track', site.track);
      formData.append('siteTitle', siteTitle);
      formData.append('customerName', customerName.trim() || siteTitle);
      formData.append('paymentMethod', activeChannel.label);
      formData.append('selectedPlan', activePlanObj.name);
      formData.append('billingCycle', activeDurationLabel);
      formData.append('selectedDomain', fullSelectedDomain);
      formData.append('totalPrice', activePriceFormatted);

      const resp = await fetch('/api/upload-zip-drive', {
        method: 'POST',
        body: formData,
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        filename?: string;
        proofFilename?: string;
        folderName?: string;
        error?: string;
      };

      if (!resp.ok || !json.ok) {
        setDriveStatus({
          state: 'error',
          message:
            json.error ||
            `Gagal menyimpan file ZIP & bukti pembayaran ke folder ${TARGET_DRIVE_FOLDER}. Silakan coba lagi.`,
        });
        return;
      }

      setDriveStatus({
        state: 'uploaded',
        filename: json.filename || zipResult.filename,
        proofFilename: json.proofFilename || proofUploadName,
        folderName: json.folderName || TARGET_DRIVE_FOLDER,
      });
    } catch {
      setDriveStatus({
        state: 'error',
        message: 'Terjadi gangguan jaringan saat mengirim file ZIP & bukti pembayaran ke Google Drive.',
      });
    }
  }

  return (
    <div className="space-y-6">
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
              Mulai Rp. 550,000.00 / tahun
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
              Lebih hemat s/d Rp. 450,000.00
            </p>
          </button>
        </div>
      </div>

      {/* Step 2: Pilihan Paket Ekonomis & Professional + Domain Checker di Setiap Kolom */}
      <div className="space-y-3.5">
        <h2 className="text-sm font-semibold text-slate-900">
          2. Pilih Paket &amp; Cek Ketersediaan Domain
        </h2>

        {PACKAGE_PLANS.map((plan) => {
          const isSelected = selectedPlan === plan.id;
          const planDomain = domainByPlan[plan.id];
          const displayPrice =
            billingCycle === '3-tahun' ? plan.price3Year : plan.price1Year;
          const savings = billingCycle === '3-tahun' ? plan.normal3Year - plan.price3Year : 0;
          const currentLabelClean = planDomain.name.replace(/^-+|-+$/g, '');
          const currentDomainPreview = currentLabelClean
            ? `${currentLabelClean}.${planDomain.tld}`
            : '';

          return (
            <div
              key={plan.id}
              onClick={() => setSelectedPlan(plan.id)}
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
                        {plan.tlds.map((t) => `.${t}`).join(' / ')}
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
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {/* Embedded Live Domain Availability Checker */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPlan(plan.id);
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
                      Cek Ketersediaan Domain ({plan.tlds.map((t) => `.${t}`).join(' / ')})
                    </span>
                  </label>
                  {currentDomainPreview && (
                    <span className="text-[11px] font-mono text-slate-500 truncate max-w-[170px]">
                      {currentDomainPreview}
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex flex-1 min-w-0 rounded-lg border border-slate-300 bg-white overflow-hidden focus-within:border-teal-700 focus-within:ring-1 focus-within:ring-teal-700/20">
                    <input
                      id={`domain-input-${plan.id}`}
                      type="text"
                      value={planDomain.name}
                      onFocus={() => setSelectedPlan(plan.id)}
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
                      placeholder="namausahaanda"
                      autoComplete="off"
                      spellCheck={false}
                      className="flex-1 min-w-0 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none font-mono"
                    />
                    <select
                      aria-label={`Pilih ekstensi domain ${plan.name}`}
                      value={planDomain.tld}
                      onFocus={() => setSelectedPlan(plan.id)}
                      onChange={(e) =>
                        updatePlanDomainField(plan.id, {
                          tld: e.target.value as AllowedTld,
                        })
                      }
                      className="px-2.5 py-2 text-xs font-semibold font-mono text-slate-800 bg-slate-50 border-l border-slate-200 focus:outline-none cursor-pointer"
                    >
                      {plan.tlds.map((tldOpt) => (
                        <option key={tldOpt} value={tldOpt}>
                          .{tldOpt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={planDomain.check.status === 'checking'}
                    onClick={() => void handleCheckDomain(plan.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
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
                            new RegExp(`\\.${planDomain.tld.replace('.', '\\.')}$`),
                            ''
                          );
                          return (
                            <button
                              key={suggestion}
                              type="button"
                              onClick={() =>
                                void handleCheckDomain(plan.id, suggestionLabel, planDomain.tld)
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

      {/* Step 3: Layanan Revisi Website Tambahan (Langsung Hubungi Admin) */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-teal-700 shrink-0">
              <Headphones className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pilihan Revisi Website Tambahan
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                Setiap paket sudah termasuk <strong>maksimal revisi 1 kali perubahan</strong>. Jika
                membutuhkan revisi tambahan di luar kuota paket, silakan langsung hubungi Admin
                RakitenDW.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-200/80">
          <div>
            <p className="text-[11px] text-slate-500">Biaya per revisi website</p>
            <p className="text-base font-bold text-slate-950 tabular-nums">
              {REVISION_FEE_LABEL}{' '}
              <span className="text-xs font-normal text-slate-600">/ revisi</span>
            </p>
          </div>

          <a
            href={revisionWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-900 bg-white border border-teal-700/40 hover:bg-teal-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            <span>Hubungi Admin untuk Revisi</span>
            <ExternalLink className="w-3 h-3 text-teal-700" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Ringkasan Finalisasi Pilihan User */}
      <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/75 border border-emerald-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-emerald-950">Ringkasan Finalisasi Anda</h2>
          <span className="text-xs font-semibold text-emerald-800">{activeDurationLabel}</span>
        </div>

        <dl className="space-y-1.5 text-xs text-emerald-950">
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
            <dd className="font-medium text-right">Maksimal 1 kali perubahan</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-emerald-900/80">Berkas Website</dt>
            <dd className="font-mono text-[11px] text-right truncate max-w-[220px]">
              {expectedFilename}
            </dd>
          </div>
          <div className="pt-2 border-t border-emerald-200/90 flex items-center justify-between gap-2">
            <dt className="font-semibold text-emerald-950">Total Pembayaran</dt>
            <dd className="text-base font-extrabold text-emerald-950 tabular-nums">
              {activePriceFormatted}
            </dd>
          </div>
          {activeSavingsAmount > 0 && (
            <p className="text-[11px] text-emerald-800 text-right tabular-nums">
              Sudah termasuk hemat paket 3 tahun sebesar {formatRupiahExact(activeSavingsAmount)}.
            </p>
          )}
        </dl>
      </div>

      {/* Data Penerima (WhatsApp Terdaftar) */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            3. Data Pemesan &amp; Nomor WhatsApp Terdaftar
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Pastikan nomor WhatsApp berikut aktif untuk konfirmasi domain dan pengiriman paket
            website Anda.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="zip-payment-wa"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nomor WhatsApp Terdaftar <span className="text-rose-600">*</span>
            </label>
            <input
              id="zip-payment-wa"
              type="tel"
              value={registeredWa}
              onChange={(e) => {
                setRegisteredWa(e.target.value);
                setDriveStatus({ state: 'idle' });
              }}
              placeholder="Contoh: 081234567890"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-teal-700"
            />
            {isWaValid ? (
              <p className="mt-1.5 text-xs text-teal-800">
                Tujuan WA: <strong className="tabular-nums">{formattedWa}</strong> · File:{' '}
                <span className="font-mono font-semibold">{expectedFilename}</span>
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-amber-700">
                Masukkan nomor WhatsApp aktif (10–15 digit) untuk proses finalisasi.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="zip-payment-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nama Pemesan / Usaha
            </label>
            <input
              id="zip-payment-name"
              type="text"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                setDriveStatus({ state: 'idle' });
              }}
              placeholder="Nama Anda atau nama usaha"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>
      </div>

      {/* Payment Method Selection */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">4. Pilih Metode Pembayaran</h2>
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
      </div>

      {/* Required Payment Proof Upload Field */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            5. Upload Bukti Pembayaran <span className="text-rose-600">*</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
            Unggah tangkapan layar atau foto struk transfer sebesar{' '}
            <strong className="text-slate-800 tabular-nums">{activePriceFormatted}</strong> (maks. 5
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
          <div className="p-3 rounded-xl bg-teal-50/45 border border-teal-200 flex flex-wrap sm:flex-nowrap items-center gap-3.5">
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
                <span>Resi pembayaran terverifikasi ({paymentProof.detectedType})</span>
              </div>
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
                  ? 'Memeriksa gambar resi pembayaran...'
                  : 'Pilih Gambar Resi Pembayaran'}
              </p>
              <p className="text-[11px] text-slate-500">
                {isProcessingProof
                  ? 'Sistem sedang mengecek keaslian bukti transfer / struk pembayaran Anda'
                  : 'JPG, PNG, atau WebP · Maksimal 5 MB · Wajib berupa resi pembayaran yang jelas'}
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
        {canConfirmPayment ? (
          <a
            href={paymentWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              void handleAutoUploadToDrive();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors"
          >
            {driveStatus.state === 'uploading' ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {driveStatus.state === 'uploading'
                ? 'Menyimpan Paket Finalisasi & Bukti Pembayaran...'
                : 'Konfirmasi Finalisasi & Pembayaran via WhatsApp'}
            </span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-slate-400 rounded-xl cursor-not-allowed"
          >
            {isProcessingProof ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {!isDomainValid
                ? 'Isi Nama Domain yang Valid Terlebih Dahulu'
                : isSelectedDomainTaken
                  ? 'Domain Sudah Terdaftar — Pilih Nama Domain Lain'
                  : !isWaValid
                    ? 'Isi Nomor WhatsApp Terdaftar Terlebih Dahulu'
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
                Paket website (termasuk bukti transfer JPG) tersimpan di Google Drive (
                {driveStatus.folderName})
              </p>
              <p className="font-mono text-[11px] text-teal-900">
                File Paket: {driveStatus.filename}
                <br />
                Bukti transfer di dalam paket: {driveStatus.proofFilename}
              </p>
              <p>
                Konfirmasi pembayaran dibuka di WhatsApp. Setelah pembayaran terverifikasi, aktivasi
                domain <strong className="font-mono">{fullSelectedDomain}</strong> dan paket website
                Anda akan segera diproses melalui nomor WhatsApp terdaftar{' '}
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
            Tanpa perlu login Google — berkas website &amp; gambar bukti pembayaran langsung
            tersimpan di folder {TARGET_DRIVE_FOLDER} ({TARGET_DRIVE_EMAIL}) setelah pembayaran
            dikonfirmasi.
          </span>
        </p>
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
