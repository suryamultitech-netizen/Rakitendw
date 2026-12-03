import { useState, type ChangeEvent } from 'react';
import { Building2, ImagePlus, Plus, QrCode, Trash2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { BankAccountItem, PaymentMethod, UmkmPaymentInfo, UmkmSiteData } from '../types/site';
import { compressImageFile } from '../lib/imageUtils';

interface UmkmPaymentEditorProps {
  site: UmkmSiteData;
  onChange: (nextSite: UmkmSiteData) => void;
}

const ALL_PAYMENTS: PaymentMethod[] = [
  'QRIS',
  'Transfer Bank',
  'E-Wallet',
  'COD (Bayar di Tempat)',
];

const PAYMENT_METHOD_EN_LABEL: Record<PaymentMethod, string> = {
  QRIS: 'QRIS',
  'Transfer Bank': 'Bank Transfer',
  'E-Wallet': 'E-Wallet',
  'COD (Bayar di Tempat)': 'COD (Cash on Delivery)',
};

const DEFAULT_PAYMENT_INFO: UmkmPaymentInfo = {
  qrisImage: undefined,
  qrisLabel: '',
  bankAccounts: [],
  paymentNote:
    'Setelah transfer atau scan QRIS, kirim bukti pembayaran melalui chat WhatsApp agar pesanan segera diproses.',
};

export function UmkmPaymentEditor({ site, onChange }: UmkmPaymentEditorProps) {
  const { isEnglish } = useLanguage();
  const [uploadError, setUploadError] = useState<string | null>(null);

  const paymentInfo: UmkmPaymentInfo = {
    ...DEFAULT_PAYMENT_INFO,
    ...(site.paymentInfo || {}),
    bankAccounts: site.paymentInfo?.bankAccounts || [],
  };

  function updatePaymentInfo(patch: Partial<UmkmPaymentInfo>) {
    onChange({
      ...site,
      paymentInfo: {
        ...paymentInfo,
        ...patch,
      },
    });
  }

  function togglePaymentMethod(method: PaymentMethod) {
    const exists = site.whatsapp.paymentMethods.includes(method);
    const next = exists
      ? site.whatsapp.paymentMethods.filter((m) => m !== method)
      : [...site.whatsapp.paymentMethods, method];
    onChange({
      ...site,
      whatsapp: {
        ...site.whatsapp,
        paymentMethods: next,
      },
    });
  }

  async function handleQrisUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file, 960, 0.9);
      const nextMethods = site.whatsapp.paymentMethods.includes('QRIS')
        ? site.whatsapp.paymentMethods
        : ['QRIS' as PaymentMethod, ...site.whatsapp.paymentMethods];
      onChange({
        ...site,
        whatsapp: {
          ...site.whatsapp,
          paymentMethods: nextMethods,
        },
        paymentInfo: {
          ...paymentInfo,
          qrisImage: compressed,
          qrisLabel: paymentInfo.qrisLabel || `QRIS ${site.businessName || (isEnglish ? 'Store' : 'Toko')}`,
        },
      });
    } catch {
      setUploadError(
        isEnglish
          ? 'Could not read the QRIS image. Please use JPG, PNG, or WebP format.'
          : 'Gambar QRIS gagal dibaca. Gunakan format JPG, PNG, atau WebP.'
      );
    } finally {
      e.target.value = '';
    }
  }

  function addBankAccount() {
    const nextAccount: BankAccountItem = {
      id: `bank-${Date.now()}`,
      bankName: '',
      accountNumber: '',
      accountHolder: site.businessName || '',
    };
    const nextMethods = site.whatsapp.paymentMethods.includes('Transfer Bank')
      ? site.whatsapp.paymentMethods
      : [...site.whatsapp.paymentMethods, 'Transfer Bank' as PaymentMethod];
    onChange({
      ...site,
      whatsapp: {
        ...site.whatsapp,
        paymentMethods: nextMethods,
      },
      paymentInfo: {
        ...paymentInfo,
        bankAccounts: [...paymentInfo.bankAccounts, nextAccount],
      },
    });
  }

  function updateBankAccount(id: string, patch: Partial<BankAccountItem>) {
    updatePaymentInfo({
      bankAccounts: paymentInfo.bankAccounts.map((acc) =>
        acc.id === id ? { ...acc, ...patch } : acc
      ),
    });
  }

  function removeBankAccount(id: string) {
    updatePaymentInfo({
      bankAccounts: paymentInfo.bankAccounts.filter((acc) => acc.id !== id),
    });
  }

  return (
    <div className="space-y-6">
      {/* Payment Methods Selection */}
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-slate-900">
          {isEnglish
            ? 'Accepted payment methods on your website'
            : 'Metode pembayaran yang diterima di website'}
        </span>
        <p className="text-xs text-slate-500">
          {isEnglish
            ? 'These options appear in the Payment section and when customers check out from the cart.'
            : 'Pilihan ini akan muncul di bagian Pembayaran dan saat pelanggan menyelesaikan pesanan di keranjang.'}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {ALL_PAYMENTS.map((method) => {
            const active = site.whatsapp.paymentMethods.includes(method);
            return (
              <button
                key={method}
                type="button"
                onClick={() => togglePaymentMethod(method)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {isEnglish ? PAYMENT_METHOD_EN_LABEL[method] : method}
              </button>
            );
          })}
        </div>
      </div>

      {/* QRIS Upload Card */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <QrCode className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {isEnglish ? 'QRIS Payment (Optional)' : 'Pembayaran QRIS (Opsional)'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEnglish
                  ? 'Upload your business QRIS code image so customers can scan or download it directly when paying.'
                  : 'Unggah gambar kode QRIS usaha Anda agar pelanggan bisa langsung scan atau unduh QRIS saat bertransaksi di website.'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-5">
            {paymentInfo.qrisImage ? (
              <div className="aspect-square max-w-[180px] mx-auto rounded-lg border border-slate-200 bg-white p-2 flex items-center justify-center overflow-hidden">
                <img
                  src={paymentInfo.qrisImage}
                  alt={isEnglish ? 'QRIS Preview' : 'Pratinjau QRIS'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="aspect-square max-w-[180px] mx-auto rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-4 text-center gap-1.5">
                <QrCode className="w-7 h-7 text-slate-400" aria-hidden="true" />
                <span className="text-[11px] text-slate-500">
                  {isEnglish ? 'No QRIS image yet' : 'Belum ada gambar QRIS'}
                </span>
              </div>
            )}
          </div>

          <div className="sm:col-span-7 space-y-3">
            <div className="space-y-1">
              <label htmlFor="qris-label" className="block text-xs font-medium text-slate-700">
                {isEnglish ? 'Merchant Name / QRIS Label' : 'Nama Merchant / Keterangan QRIS'}
              </label>
              <input
                id="qris-label"
                type="text"
                value={paymentInfo.qrisLabel || ''}
                onChange={(e) => updatePaymentInfo({ qrisLabel: e.target.value })}
                placeholder={
                  isEnglish
                    ? 'e.g. QRIS Senja Coffee · NMID ID1024...'
                    : 'Mis. QRIS Senja Kopi · NMID ID1024...'
                }
                className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {paymentInfo.qrisImage
                    ? isEnglish
                      ? 'Replace QRIS Image'
                      : 'Ganti Gambar QRIS'
                    : isEnglish
                      ? 'Upload QRIS Image'
                      : 'Unggah Gambar QRIS'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleQrisUpload}
                  className="hidden"
                />
              </label>

              {paymentInfo.qrisImage && (
                <button
                  type="button"
                  onClick={() => updatePaymentInfo({ qrisImage: undefined })}
                  className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 cursor-pointer"
                >
                  {isEnglish ? 'Remove QRIS' : 'Hapus QRIS'}
                </button>
              )}
            </div>

            {uploadError && <p className="text-xs text-red-700">{uploadError}</p>}
          </div>
        </div>
      </div>

      {/* Bank Accounts & E-Wallet List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <Building2 className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {isEnglish
                  ? 'Destination Bank Accounts & E-Wallets'
                  : 'Rekening Bank & E-Wallet Tujuan'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEnglish
                  ? 'Account numbers automatically include a one-click copy button on your website.'
                  : 'Nomor rekening akan dilengkapi tombol salin otomatis di website pelanggan.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={addBankAccount}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEnglish ? 'Add Account' : 'Tambah Rekening'}</span>
          </button>
        </div>

        <datalist id="bank-ewallet-suggestions">
          <option value="BCA" />
          <option value="Mandiri" />
          <option value="BRI" />
          <option value="BNI" />
          <option value="BSI" />
          <option value="SeaBank" />
          <option value="GoPay" />
          <option value="OVO" />
          <option value="DANA" />
          <option value="ShopeePay" />
        </datalist>

        {paymentInfo.bankAccounts.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-white text-center space-y-2">
            <p className="text-xs text-slate-500">
              {isEnglish
                ? 'No bank accounts or e-wallets added yet.'
                : 'Belum ada rekening bank atau e-wallet yang ditambahkan.'}
            </p>
            <button
              type="button"
              onClick={addBankAccount}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:text-teal-950 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEnglish ? 'Add your first account' : 'Tambahkan rekening pertama'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {paymentInfo.bankAccounts.map((acc, index) => (
              <div
                key={acc.id}
                className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    {isEnglish ? `Account #${index + 1}` : `Rekening #${index + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBankAccount(acc.id)}
                    aria-label={
                      isEnglish
                        ? `Remove account ${acc.bankName || index + 1}`
                        : `Hapus rekening ${acc.bankName || index + 1}`
                    }
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEnglish ? 'Remove' : 'Hapus'}</span>
                  </button>
                </div>

                <div className="grid sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-600">
                      Bank / E-Wallet
                    </label>
                    <input
                      type="text"
                      list="bank-ewallet-suggestions"
                      value={acc.bankName}
                      onChange={(e) => updateBankAccount(acc.id, { bankName: e.target.value })}
                      placeholder={isEnglish ? 'e.g. BCA / DANA' : 'Mis. BCA / DANA'}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:border-teal-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-600">
                      {isEnglish ? 'Account / Phone Number' : 'Nomor Rekening / HP'}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={acc.accountNumber}
                      onChange={(e) => updateBankAccount(acc.id, { accountNumber: e.target.value })}
                      placeholder={isEnglish ? 'e.g. 1280445566' : 'Mis. 1280445566'}
                      className="w-full px-3 py-2 text-xs sm:text-sm font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:border-teal-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-600">
                      {isEnglish ? 'Account Holder Name' : 'Atas Nama'}
                    </label>
                    <input
                      type="text"
                      value={acc.accountHolder}
                      onChange={(e) => updateBankAccount(acc.id, { accountHolder: e.target.value })}
                      placeholder={isEnglish ? 'e.g. Budi Santoso' : 'Mis. Budi Santoso'}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment Confirmation Instruction */}
      <div className="space-y-1.5">
        <label htmlFor="payment-note" className="block text-sm font-semibold text-slate-900">
          {isEnglish
            ? 'Payment instruction note for customers'
            : 'Catatan instruksi pembayaran untuk pelanggan'}
        </label>
        <textarea
          id="payment-note"
          rows={2}
          value={paymentInfo.paymentNote || ''}
          onChange={(e) => updatePaymentInfo({ paymentNote: e.target.value })}
          placeholder={
            isEnglish
              ? 'e.g. Send your transfer receipt or QRIS payment screenshot via WhatsApp so we can process your order right away.'
              : 'Mis. Kirim bukti transfer atau screenshot pembayaran QRIS lewat chat WhatsApp agar pesanan segera kami proses.'
          }
          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
        />
      </div>
    </div>
  );
}
