import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { AnySiteData, OrderMode } from '../types/site';
import {
  formatWhatsAppDisplay,
  normalizeWhatsAppNumber,
} from '../lib/siteGenerator';
import { UmkmPaymentEditor } from './UmkmPaymentEditor';

interface WhatsAppSettingsPanelProps {
  site: AnySiteData;
  onChange: (nextSite: AnySiteData) => void;
}

export function WhatsAppSettingsPanel({ site, onChange }: WhatsAppSettingsPanelProps) {
  const [topicsText, setTopicsText] = useState(() => {
    if (site.track === 'corporate') return site.whatsapp.inquiryTopics.join(', ');
    if (site.track === 'personal') return site.whatsapp.collaborationTypes.join(', ');
    return '';
  });

  const externalTopicsList =
    site.track === 'corporate'
      ? site.whatsapp.inquiryTopics
      : site.track === 'personal'
        ? site.whatsapp.collaborationTypes
        : [];
  const externalTopicsKey = externalTopicsList.join('|');

  useEffect(() => {
    const parsedLocal = topicsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const same =
      parsedLocal.length === externalTopicsList.length &&
      parsedLocal.every((val, idx) => val === externalTopicsList[idx]);
    if (!same) {
      setTopicsText(externalTopicsList.join(', '));
    }
  }, [site.track, externalTopicsKey]);

  const normalizedPhone = normalizeWhatsAppNumber(site.whatsapp.phoneNumber);
  const isPhoneValid = normalizedPhone.length >= 10 && normalizedPhone.length <= 15;

  const heading =
    site.track === 'corporate'
      ? 'Koneksi WhatsApp Bisnis & Penawaran'
      : site.track === 'personal'
        ? 'Koneksi WhatsApp Kolaborasi'
        : 'Koneksi Pemesanan WhatsApp UMKM';

  const subtitle =
    site.track === 'corporate'
      ? 'Setiap permintaan konsultasi atau proposal dari formulir website korporat akan langsung masuk rapi ke WhatsApp tim bisnis Anda.'
      : site.track === 'personal'
        ? 'Pengunjung yang ingin mengundang bicara, berdiskusi proyek, atau berkolaborasi langsung terhubung ke WhatsApp Anda.'
        : 'Saat pelanggan menekan tombol pesan di website hasil unduhan, rincian keranjang belanja langsung terkirim rapi ke WhatsApp usaha Anda.';

  const variableHint =
    site.track === 'corporate'
      ? '{nama_perusahaan}'
      : site.track === 'personal'
        ? '{nama_personal}'
        : '{nama_usaha}';

  function updateCommonWa(
    patch: Partial<{ phoneNumber: string; greetingMessage: string; floatingButtonText: string }>
  ) {
    if (site.track === 'corporate') {
      onChange({ ...site, whatsapp: { ...site.whatsapp, ...patch } });
    } else if (site.track === 'personal') {
      onChange({ ...site, whatsapp: { ...site.whatsapp, ...patch } });
    } else {
      onChange({ ...site, whatsapp: { ...site.whatsapp, ...patch } });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{heading}</h1>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{subtitle}</p>
      </div>

      {/* Phone Number */}
      <section className="space-y-2.5">
        <label htmlFor="wa-phone" className="block text-sm font-semibold text-slate-900">
          Nomor WhatsApp tujuan kami adalah...
        </label>
        <input
          id="wa-phone"
          type="tel"
          value={site.whatsapp.phoneNumber}
          onChange={(e) => updateCommonWa({ phoneNumber: e.target.value })}
          placeholder="Contoh: 081234567890 atau 6281234567890"
          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">
            Tautan aktif: <span className="font-mono text-slate-700">wa.me/{normalizedPhone || '...'}</span>
          </span>
          <span className="text-slate-600 font-medium tabular-nums">
            Tampil di web: {formatWhatsAppDisplay(site.whatsapp.phoneNumber)}
          </span>
        </div>

        {!isPhoneValid && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Masukkan nomor WhatsApp aktif minimal 10 digit (misal 081234567890). Awalan 0 otomatis
              diubah menjadi kode Indonesia (62).
            </span>
          </div>
        )}
      </section>

      {/* Track-Specific Options */}
      {site.track === 'umkm' && (
        <>
          <section className="pt-5 border-t border-slate-200 space-y-3">
            <span className="block text-sm font-semibold text-slate-900">
              Cara pelanggan memesan di website UMKM
            </span>
            <div className="grid sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    id: 'cart-and-quick' as OrderMode,
                    title: 'Keranjang Belanja + Pesan Langsung',
                    desc: 'Pembeli bisa memilih banyak produk sekaligus, menghitung total otomatis, lalu kirim ke WhatsApp.',
                  },
                  {
                    id: 'quick-only' as OrderMode,
                    title: 'Pesan Langsung 1 Klik per Produk',
                    desc: 'Cocok untuk jasa atau produk satuan — klik produk langsung membuka chat WhatsApp.',
                  },
                ] as const
              ).map((option) => {
                const selected = site.whatsapp.orderMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() =>
                      onChange({ ...site, whatsapp: { ...site.whatsapp, orderMode: option.id } })
                    }
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'border-teal-700 bg-teal-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900">{option.title}</p>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{option.desc}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {site.whatsapp.orderMode === 'cart-and-quick' && (
            <section className="pt-5 border-t border-slate-200 space-y-4">
              <span className="block text-sm font-semibold text-slate-900">
                Data pembeli di keranjang belanja
              </span>
              <div className="grid sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: 'includeCustomerName' as const, label: 'Nama Pemesan' },
                    { key: 'includeDeliveryAddress' as const, label: 'Alamat / Pengambilan' },
                    { key: 'includeNotes' as const, label: 'Catatan Tambahan' },
                  ] as const
                ).map((field) => (
                  <label
                    key={field.key}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={site.whatsapp[field.key]}
                      onChange={(e) =>
                        onChange({
                          ...site,
                          whatsapp: { ...site.whatsapp, [field.key]: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-teal-700 rounded"
                    />
                    <span>{field.label}</span>
                  </label>
                ))}
              </div>
            </section>
          )}

          <section className="pt-5 border-t border-slate-200">
            <UmkmPaymentEditor site={site} onChange={onChange} />
          </section>
        </>
      )}

      {site.track === 'corporate' && (
        <section className="pt-5 border-t border-slate-200 space-y-2">
          <label htmlFor="corp-topics" className="block text-sm font-semibold text-slate-900">
            Pilihan topik layanan di formulir permintaan penawaran (pisahkan dengan koma)
          </label>
          <input
            id="corp-topics"
            type="text"
            value={topicsText}
            onChange={(e) => {
              setTopicsText(e.target.value);
              onChange({
                ...site,
                whatsapp: {
                  ...site.whatsapp,
                  inquiryTopics: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                },
              });
            }}
            placeholder="Perencanaan Struktur, Pengawasan Konstruksi, Permintaan Company Profile"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
        </section>
      )}

      {site.track === 'personal' && (
        <section className="pt-5 border-t border-slate-200 space-y-2">
          <label htmlFor="pers-topics" className="block text-sm font-semibold text-slate-900">
            Pilihan bentuk kerja sama di formulir kontak (pisahkan dengan koma)
          </label>
          <input
            id="pers-topics"
            type="text"
            value={topicsText}
            onChange={(e) => {
              setTopicsText(e.target.value);
              onChange({
                ...site,
                whatsapp: {
                  ...site.whatsapp,
                  collaborationTypes: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                },
              });
            }}
            placeholder="Konsultasi Proyek, Undangan Pembicara, Kolaborasi Konten"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
        </section>
      )}

      {/* Greeting & Floating Label */}
      <section className="pt-5 border-t border-slate-200 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="wa-greeting" className="block text-sm font-semibold text-slate-900">
            Kalimat pembuka pesan WhatsApp
          </label>
          <input
            id="wa-greeting"
            type="text"
            value={site.whatsapp.greetingMessage}
            onChange={(e) => updateCommonWa({ greetingMessage: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
          <p className="text-xs text-slate-500">
            Gunakan <code className="font-mono text-slate-700">{variableHint}</code> agar nama
            terisi otomatis.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="wa-float-label" className="block text-sm font-semibold text-slate-900">
            Label tombol mengambang di pojok kanan bawah
          </label>
          <input
            id="wa-float-label"
            type="text"
            value={site.whatsapp.floatingButtonText}
            onChange={(e) => updateCommonWa({ floatingButtonText: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
        </div>

        <p className="pt-2 text-xs text-slate-500 leading-relaxed">
          Seluruh tombol pemesanan, keranjang, formulir kontak, QRIS, salin rekening, dan pengiriman
          pesan WhatsApp dapat langsung diuji di panel <strong className="text-slate-800">Contoh Hasil</strong>{' '}
          di sebelah kanan.
        </p>
      </section>
    </div>
  );
}
