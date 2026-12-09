import React, { useState } from 'react';
import { useApp, maskNik } from '../context/AppContext';
import { PsbSubmission } from '../types';
import { CustomerMap } from '../../shared/ui/CustomerMap';
import { formatSubmissionStatus } from '../screens/SalesScreen';
import {
  X,
  MapPin,
  Phone,
  MessageCircle,
  FileText,
  CheckCircle2,
  AlertCircle,
  Calendar,
  CreditCard,
  Wifi,
  User,
  ShieldCheck,
  Eye,
  EyeOff,
  ExternalLink,
  ImageIcon,
  Copy,
  Check,
  ZoomIn,
  Download,
  Clock,
  ArrowRight,
  ChevronRight,
  ShieldAlert,
  Send,
} from 'lucide-react';

export interface PsbDetailModalProps {
  submission: PsbSubmission | null;
  isOpen: boolean;
  onClose: () => void;
  onApprove?: (sub: PsbSubmission) => void;
  onEdit?: (sub: PsbSubmission) => void;
  isAdmin?: boolean;
}

export const PsbDetailModal: React.FC<PsbDetailModalProps> = ({
  submission,
  isOpen,
  onClose,
  onApprove,
  onEdit,
  isAdmin = false,
}) => {
  const { themeMode, accentConfig, showToast } = useApp();
  const isDark = themeMode === 'dark';

  const [activeTab, setActiveTab] = useState<'ringkasan' | 'lokasi' | 'berkas' | 'siklus'>('ringkasan');
  const [showFullNik, setShowFullNik] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedNik, setCopiedNik] = useState<boolean>(false);
  const [copiedPhone, setCopiedPhone] = useState<boolean>(false);

  // Lightbox State for photo enlargement
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  if (!isOpen || !submission) return null;

  const cardSurfaceClass = isDark
    ? 'bg-[#0B1730] border-blue-900/60 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';

  const sectionSurfaceClass = isDark
    ? 'bg-[#071022] border-blue-900/40 text-slate-200'
    : 'bg-slate-50 border-slate-200 text-slate-800';

  const cleanPhone = (submission.phone || '').replace(/[^0-9]/g, '');
  const waPhone = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(
    `Halo Bapak/Ibu ${submission.customer_name}, perihal pendaftaran internet Fibermedia (${submission.submission_code})`
  )}`;
  const telUrl = `tel:${cleanPhone}`;
  const mapsUrl =
    submission.maps_url ||
    `https://www.google.com/maps/dir/?api=1&destination=${submission.latitude},${submission.longitude}`;

  const copyToClipboard = (text: string, type: 'code' | 'nik' | 'phone') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    if (type === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      showToast('Nomor pengajuan berhasil disalin');
    } else if (type === 'nik') {
      setCopiedNik(true);
      setTimeout(() => setCopiedNik(false), 2000);
      showToast('NIK berhasil disalin');
    } else {
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 2000);
      showToast('Nomor telepon berhasil disalin');
    }
  };

  // Determine photo URLs
  const ktpPhoto =
    submission.ktp_photo ||
    submission.ktp_base64 ||
    submission.documents?.find((d) => d.document_type === 'ktp')?.url;

  const kkPhoto =
    submission.kk_photo ||
    submission.kk_base64 ||
    submission.documents?.find((d) => d.document_type === 'kk' || d.document_type === 'kartu_keluarga')?.url;

  const housePhoto =
    submission.house_photo ||
    submission.house_base64 ||
    submission.documents?.find((d) => d.document_type === 'house' || d.document_type === 'house_photo' || d.document_type === 'rumah')?.url;

  const otherPhoto =
    submission.other_photo ||
    submission.other_base64 ||
    submission.lainnya_base64 ||
    submission.documents?.find((d) => d.document_type === 'other' || d.document_type === 'lainnya')?.url;

  const statusBadgeStyle = () => {
    switch (submission.status) {
      case 'installed':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'scheduled':
        return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30';
      case 'admin_validation':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'rejected':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/30';
    }
  };

  const getWorkflowStepIndex = () => {
    switch (submission.status) {
      case 'draft':
      case 'submitted':
        return 0;
      case 'admin_validation':
        return 1;
      case 'scheduled':
        return 2;
      case 'installed':
        return 4;
      case 'rejected':
        return -1;
      default:
        return 1;
    }
  };

  const currentStepIdx = getWorkflowStepIndex();

  const formattedDate = new Date(submission.created_at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-150">
      <div
        className={`w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl border ${cardSurfaceClass}`}
      >
        {/* Sticky Header */}
        <div
          className={`p-4 border-b flex items-center justify-between shrink-0 ${
            isDark ? 'border-blue-900/60 bg-[#060E20]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: `linear-gradient(135deg, ${accentConfig.primaryHex}20, ${accentConfig.secondaryHex}30)`,
                color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex,
              }}
            >
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono font-extrabold text-sm truncate">
                  {submission.submission_code}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(submission.submission_code, 'code')}
                  className="p-1 text-slate-400 hover:text-slate-200 rounded transition cursor-pointer"
                  title="Salin No. Pengajuan"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${statusBadgeStyle()}`}
                >
                  {formatSubmissionStatus(submission.status)}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                <Calendar className="w-3 h-3 shrink-0" />
                <span>{formattedDate} WIB</span>
                <span className="text-slate-500">·</span>
                <span>Sales: {submission.sales_name}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-rose-500/20 transition cursor-pointer shrink-0 ml-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Contact & Action Ribbon */}
        <div
          className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shrink-0 text-xs ${
            isDark ? 'border-blue-900/40 bg-[#091428]' : 'border-slate-100 bg-white'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <User className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="font-extrabold text-sm truncate">{submission.customer_name}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {submission.phone && (
              <>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 font-bold flex items-center gap-1 text-[11px] transition cursor-pointer"
                  title="Chat WhatsApp"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">WhatsApp</span>
                </a>
                <a
                  href={telUrl}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-400 font-bold flex items-center gap-1 text-[11px] transition cursor-pointer"
                  title="Panggil Telepon"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Telepon</span>
                </a>
              </>
            )}
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 font-bold flex items-center gap-1 text-[11px] transition cursor-pointer"
              title="Buka Navigasi Google Maps"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Maps</span>
            </a>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`grid grid-cols-4 border-b text-xs font-bold shrink-0 ${
            isDark ? 'border-blue-900/60 bg-[#060E20] text-slate-400' : 'border-slate-200 bg-slate-100 text-slate-600'
          }`}
        >
          {(
            [
              { id: 'ringkasan', label: 'Ringkasan' },
              { id: 'lokasi', label: 'Lokasi & Peta' },
              { id: 'berkas', label: 'Berkas & Foto' },
              { id: 'siklus', label: 'Alur Siklus' },
            ] as const
          ).map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                style={
                  isActive
                    ? {
                        borderBottomColor: accentConfig.secondaryHex,
                        color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex,
                      }
                    : undefined
                }
                className={`py-2.5 text-center transition border-b-2 flex items-center justify-center gap-1 cursor-pointer ${
                  isActive
                    ? isDark
                      ? 'bg-[#0B1730]'
                      : 'bg-white'
                    : 'border-transparent hover:opacity-85'
                }`}
              >
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* TAB 1: RINGKASAN */}
          {activeTab === 'ringkasan' && (
            <div className="space-y-4">
              {/* Card Identitas Calon Pelanggan */}
              <div className={`p-4 rounded-xl border space-y-3 ${sectionSurfaceClass}`}>
                <div className="flex items-center justify-between pb-2 border-b border-border/50">
                  <span className="font-extrabold text-sm flex items-center gap-1.5">
                    <User className="w-4 h-4 text-cyan-400" />
                    Identitas Calon Pelanggan
                  </span>
                  <span className="text-emerald-400 font-mono font-bold text-[11px] flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    <ShieldCheck className="w-3.5 h-3.5" /> Consent UU PDP
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Nama Lengkap</label>
                    <p className="font-extrabold text-sm text-foreground">{submission.customer_name}</p>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Nomor Induk Kependudukan (NIK)</label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs">
                        {showFullNik ? submission.nik : submission.nik_masked || maskNik(submission.nik)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowFullNik((prev) => !prev)}
                        className="p-1 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                        title={showFullNik ? 'Sembunyikan NIK' : 'Tampilkan NIK Lengkap'}
                      >
                        {showFullNik ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(submission.nik, 'nik')}
                        className="p-1 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                        title="Salin NIK"
                      >
                        {copiedNik ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Nomor Telepon / WhatsApp</label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold">{submission.phone}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(submission.phone, 'phone')}
                        className="p-1 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                        title="Salin Telepon"
                      >
                        {copiedPhone ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Alamat Email</label>
                    <p className="font-mono text-slate-300">{submission.email || '-'}</p>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Sales yang Mengajukan</label>
                    <p className="font-semibold text-foreground">
                      {submission.sales_name}{' '}
                      <span className="text-slate-400 font-mono text-[11px]">
                        (ID: {submission.sales_id})
                      </span>
                    </p>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Status Persetujuan Data</label>
                    <p className="text-emerald-400 text-[11px]">
                      Persetujuan pemrosesan data pribadi telah disetujui sesuai regulasi UU PDP No. 27/2022.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card Paket & Biaya */}
              <div className={`p-4 rounded-xl border space-y-3 ${sectionSurfaceClass}`}>
                <div className="flex items-center justify-between pb-2 border-b border-border/50">
                  <span className="font-extrabold text-sm flex items-center gap-1.5">
                    <Wifi className="w-4 h-4 text-cyan-400" />
                    Paket Layanan & Rincian Biaya
                  </span>
                  <span className="font-mono font-extrabold text-cyan-400 text-sm">
                    {submission.package_name}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Kecepatan Bandwidth</label>
                    <p className="font-mono font-extrabold text-foreground">
                      {submission.package_speed ? `${submission.package_speed}` : '20 Mbps'}
                    </p>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Tarif Bulanan</label>
                    <p className="font-mono font-extrabold text-foreground">
                      Rp {submission.package_price.toLocaleString('id-ID')}/bln
                    </p>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Biaya Pemasangan</label>
                    <p className="font-mono font-semibold text-slate-300">
                      {submission.installation_fee && submission.installation_fee > 0
                        ? `Rp ${submission.installation_fee.toLocaleString('id-ID')}`
                        : 'Gratis (Rp 0)'}
                    </p>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Kode Promo</label>
                    <p className="font-mono text-slate-300">
                      {submission.promo_code || 'Tanpa Promo'}
                    </p>
                  </div>

                  <div className="col-span-2 sm:col-span-2">
                    <label className="text-[11px] text-slate-400 block mb-0.5">Total Estimasi Tagihan Awal</label>
                    <p className="font-mono font-extrabold text-emerald-400 text-sm">
                      Rp {((submission.package_price || 0) + (submission.installation_fee || 0)).toLocaleString('id-ID')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Card Catatan Pengajuan & Validasi */}
              <div className={`p-4 rounded-xl border space-y-3 ${sectionSurfaceClass}`}>
                <span className="font-extrabold text-sm flex items-center gap-1.5 pb-2 border-b border-border/50">
                  <FileText className="w-4 h-4 text-cyan-400" />
                  Catatan Pengajuan & Evaluasi
                </span>

                <div className="space-y-2">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Catatan dari Sales:</label>
                    {submission.notes ? (
                      <p className="p-2.5 rounded-lg bg-black/20 border border-border/40 font-mono text-slate-200 italic">
                        "{submission.notes}"
                      </p>
                    ) : (
                      <p className="text-slate-400 italic">Tidak ada catatan pengajuan khusus.</p>
                    )}
                  </div>

                  {submission.validation_notes && (
                    <div>
                      <label className="text-[11px] text-amber-400 block mb-1 font-bold">Catatan Validasi Admin:</label>
                      <p className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 font-mono text-amber-300">
                        {submission.validation_notes}
                      </p>
                    </div>
                  )}

                  {submission.rejection_reason && (
                    <div>
                      <label className="text-[11px] text-rose-400 block mb-1 font-bold">Alasan Penolakan / Revisi:</label>
                      <p className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 font-mono text-rose-300">
                        {submission.rejection_reason}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LOKASI & PETA */}
          {activeTab === 'lokasi' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl border space-y-3 ${sectionSurfaceClass}`}>
                <div className="flex items-center justify-between pb-2 border-b border-border/50">
                  <span className="font-extrabold text-sm flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-cyan-400" />
                    Alamat Lengkap Pemasangan
                  </span>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-400 font-bold flex items-center gap-1 text-[11px] transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka di Google Maps</span>
                  </a>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Alamat Jalan / Patokan</label>
                    <p className="font-semibold text-foreground">{submission.address}</p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-slate-300">
                    <div>
                      <label className="text-[10px] text-slate-400 block">Kelurahan/Desa</label>
                      <span className="font-bold">{submission.village || '-'}</span>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block">Kecamatan</label>
                      <span className="font-bold">{submission.district || '-'}</span>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block">Kota/Kabupaten</label>
                      <span className="font-bold">{submission.city || '-'}</span>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block">Kode Pos</label>
                      <span className="font-mono">{submission.postal_code || '-'}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border/40 flex items-center justify-between text-xs">
                    <span className="text-slate-400 flex items-center gap-1 font-mono">
                      <span>Koordinat:</span>
                      <span className="font-bold text-foreground">
                        {submission.latitude.toFixed(6)}, {submission.longitude.toFixed(6)}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(`${submission.latitude},${submission.longitude}`, 'code')
                      }
                      className="text-cyan-400 hover:underline flex items-center gap-1 font-mono text-[11px] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Salin Koordinat
                    </button>
                  </div>
                </div>
              </div>

              {/* Interactive CustomerMap Preview */}
              <div className="rounded-xl overflow-hidden border border-border shadow-xs">
                <CustomerMap
                  lat={submission.latitude}
                  lng={submission.longitude}
                  customerName={submission.customer_name}
                  customerCode={submission.submission_code}
                  customerPhone={submission.phone}
                  address={submission.address}
                  status={submission.status === 'installed' ? 'active' : 'suspended'}
                  height="260px"
                />
              </div>
            </div>
          )}

          {/* TAB 3: BERKAS & FOTO DOKUMEN */}
          {activeTab === 'berkas' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. KTP */}
                <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${sectionSurfaceClass}`}>
                  <div className="space-y-1.5 mb-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-cyan-400" />
                        1. Foto KTP Calon Pelanggan
                      </span>
                      {ktpPhoto ? (
                        <span className="text-emerald-400 text-[10px] font-bold flex items-center gap-0.5 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" /> Terlampir
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[10px] bg-slate-500/10 px-1.5 py-0.5 rounded border border-slate-500/20">
                          Belum Diunggah
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">Identitas KTP asli untuk validasi data & UU PDP.</p>
                  </div>

                  {ktpPhoto ? (
                    <div className="relative group rounded-lg overflow-hidden border border-border bg-black/40 h-36 flex items-center justify-center">
                      <img
                        src={ktpPhoto}
                        alt="Foto KTP"
                        className="w-full h-full object-contain transition duration-200 group-hover:scale-105"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxImage({ url: ktpPhoto, title: 'Foto KTP Calon Pelanggan' })}
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5 text-white font-bold text-xs cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                        <span>Perbesar Foto</span>
                      </button>
                    </div>
                  ) : (
                    <div className="h-36 rounded-lg border border-dashed border-border flex flex-col items-center justify-center text-slate-500 gap-1.5">
                      <ImageIcon className="w-6 h-6 opacity-40" />
                      <span className="text-[11px]">Foto KTP belum tersedia</span>
                    </div>
                  )}
                </div>

                {/* 2. Kartu Keluarga (KK) */}
                <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${sectionSurfaceClass}`}>
                  <div className="space-y-1.5 mb-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-cyan-400" />
                        2. Foto Kartu Keluarga (KK)
                      </span>
                      {kkPhoto ? (
                        <span className="text-emerald-400 text-[10px] font-bold flex items-center gap-0.5 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" /> Terlampir
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[10px] bg-slate-500/10 px-1.5 py-0.5 rounded border border-slate-500/20">
                          Belum Diunggah
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">Verifikasi domisili keluarga calon pelanggan.</p>
                  </div>

                  {kkPhoto ? (
                    <div className="relative group rounded-lg overflow-hidden border border-border bg-black/40 h-36 flex items-center justify-center">
                      <img
                        src={kkPhoto}
                        alt="Foto KK"
                        className="w-full h-full object-contain transition duration-200 group-hover:scale-105"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxImage({ url: kkPhoto, title: 'Foto Kartu Keluarga (KK)' })}
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5 text-white font-bold text-xs cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                        <span>Perbesar Foto</span>
                      </button>
                    </div>
                  ) : (
                    <div className="h-36 rounded-lg border border-dashed border-border flex flex-col items-center justify-center text-slate-500 gap-1.5">
                      <ImageIcon className="w-6 h-6 opacity-40" />
                      <span className="text-[11px]">Foto KK belum tersedia</span>
                    </div>
                  )}
                </div>

                {/* 3. Foto Rumah Tampak Depan */}
                <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${sectionSurfaceClass}`}>
                  <div className="space-y-1.5 mb-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                        3. Foto Rumah Tampak Depan
                      </span>
                      {housePhoto ? (
                        <span className="text-emerald-400 text-[10px] font-bold flex items-center gap-0.5 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" /> Terlampir
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[10px] bg-slate-500/10 px-1.5 py-0.5 rounded border border-slate-500/20">
                          Belum Diunggah
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">Foto rumah/lokasi instalasi untuk panduan teknisi.</p>
                  </div>

                  {housePhoto ? (
                    <div className="relative group rounded-lg overflow-hidden border border-border bg-black/40 h-36 flex items-center justify-center">
                      <img
                        src={housePhoto}
                        alt="Foto Rumah"
                        className="w-full h-full object-contain transition duration-200 group-hover:scale-105"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxImage({ url: housePhoto, title: 'Foto Rumah Tampak Depan' })}
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5 text-white font-bold text-xs cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                        <span>Perbesar Foto</span>
                      </button>
                    </div>
                  ) : (
                    <div className="h-36 rounded-lg border border-dashed border-border flex flex-col items-center justify-center text-slate-500 gap-1.5">
                      <ImageIcon className="w-6 h-6 opacity-40" />
                      <span className="text-[11px]">Foto rumah belum tersedia</span>
                    </div>
                  )}
                </div>

                {/* 4. Lampiran Lainnya */}
                <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${sectionSurfaceClass}`}>
                  <div className="space-y-1.5 mb-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-cyan-400" />
                        4. Foto Dokumen Lainnya (Opsional)
                      </span>
                      {otherPhoto ? (
                        <span className="text-emerald-400 text-[10px] font-bold flex items-center gap-0.5 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" /> Terlampir
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[10px] bg-slate-500/10 px-1.5 py-0.5 rounded border border-slate-500/20">
                          Tidak Ada
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">Bukti tagihan listrik, denah lokasi, atau dokumen pendukung.</p>
                  </div>

                  {otherPhoto ? (
                    <div className="relative group rounded-lg overflow-hidden border border-border bg-black/40 h-36 flex items-center justify-center">
                      <img
                        src={otherPhoto}
                        alt="Foto Lainnya"
                        className="w-full h-full object-contain transition duration-200 group-hover:scale-105"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxImage({ url: otherPhoto, title: 'Foto Dokumen Tambahan' })}
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5 text-white font-bold text-xs cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                        <span>Perbesar Foto</span>
                      </button>
                    </div>
                  ) : (
                    <div className="h-36 rounded-lg border border-dashed border-border flex flex-col items-center justify-center text-slate-500 gap-1.5">
                      <ImageIcon className="w-6 h-6 opacity-40" />
                      <span className="text-[11px]">Tidak ada lampiran tambahan</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ALUR SIKLUS PENGADAAN */}
          {activeTab === 'siklus' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl border space-y-4 ${sectionSurfaceClass}`}>
                <div className="flex items-center justify-between pb-2 border-b border-border/50">
                  <span className="font-extrabold text-sm flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-cyan-400" />
                    Tahapan Alur Pengajuan Pemasangan (PSB)
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    SOP Fibermedia
                  </span>
                </div>

                <div className="space-y-3 relative before:absolute before:left-3.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-blue-900/60">
                  {[
                    {
                      step: 0,
                      title: '1. Registrasi Pengajuan PSB',
                      desc: `Pendaftaran data calon pelanggan oleh sales (${submission.sales_name}) via aplikasi lapangan.`,
                      status: currentStepIdx >= 0 ? 'completed' : 'pending',
                    },
                    {
                      step: 1,
                      title: '2. Validasi Admin & Alokasi ODP',
                      desc: 'Verifikasi NIK, keabsahan berkas KTP, dan pengecekan kapasitas port ODP terdekat.',
                      status:
                        submission.status === 'rejected'
                          ? 'rejected'
                          : currentStepIdx > 1
                          ? 'completed'
                          : currentStepIdx === 1
                          ? 'current'
                          : 'pending',
                    },
                    {
                      step: 2,
                      title: '3. Penjadwalan & Perintah Kerja',
                      desc: 'Penerbitan Work Order dan penugasan tim teknisi instalasi jaringan.',
                      status:
                        currentStepIdx > 2
                          ? 'completed'
                          : currentStepIdx === 2
                          ? 'current'
                          : 'pending',
                    },
                    {
                      step: 3,
                      title: '4. Pengerjaan Lapangan & BAST',
                      desc: 'Penarikan kabel dropcore, konfigurasi modem ONT, uji redaman, dan tanda tangan BAST di tempat.',
                      status:
                        currentStepIdx >= 4
                          ? 'completed'
                          : currentStepIdx === 3
                          ? 'current'
                          : 'pending',
                    },
                    {
                      step: 4,
                      title: '5. Layanan Aktif (Pelanggan Active)',
                      desc: 'Validasi QA/PIC berhasil dan akun PPPoE terverifikasi aktif pada sistem jaringan.',
                      status: currentStepIdx >= 4 ? 'completed' : 'pending',
                    },
                  ].map((stepItem, idx) => (
                    <div key={idx} className="relative flex items-start gap-3 pl-1">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 z-10 text-[11px] font-bold font-mono ${
                          stepItem.status === 'completed'
                            ? 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-500/20'
                            : stepItem.status === 'current'
                            ? 'bg-amber-400 text-slate-950 ring-4 ring-amber-400/20 animate-pulse'
                            : stepItem.status === 'rejected'
                            ? 'bg-rose-500 text-white ring-4 ring-rose-500/20'
                            : isDark
                            ? 'bg-slate-800 text-slate-400 border border-slate-700'
                            : 'bg-slate-200 text-slate-500 border border-slate-300'
                        }`}
                      >
                        {stepItem.status === 'completed' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : stepItem.status === 'rejected' ? (
                          <X className="w-3.5 h-3.5" />
                        ) : (
                          idx + 1
                        )}
                      </div>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-xs text-foreground">{stepItem.title}</h4>
                          {stepItem.status === 'current' && (
                            <span className="text-[10px] font-bold font-mono text-amber-400 px-1.5 py-0.2 rounded bg-amber-500/10 border border-amber-500/30">
                              Tahap Saat Ini
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{stepItem.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Timeline dari Audit Log server jika ada */}
              {Array.isArray(submission.timeline) && submission.timeline.length > 0 && (
                <div className={`p-4 rounded-xl border space-y-2.5 ${sectionSurfaceClass}`}>
                  <h4 className="font-bold text-xs text-foreground flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    Catatan Riwayat Log Pengajuan
                  </h4>
                  <div className="space-y-1.5 text-[11px]">
                    {submission.timeline.map((item, i) => (
                      <div
                        key={i}
                        className="p-2 rounded bg-black/20 border border-border/30 flex items-start justify-between gap-2"
                      >
                        <div>
                          <span className="font-bold text-foreground">{item.description}</span>
                          {item.actor_name && (
                            <span className="text-slate-400 ml-1">oleh {item.actor_name}</span>
                          )}
                        </div>
                        <span className="text-slate-400 font-mono text-[10px] shrink-0">
                          {item.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Sticky Action Footer */}
        <div
          className={`p-3 sm:p-4 border-t flex items-center justify-between gap-2 shrink-0 ${
            isDark ? 'border-blue-900/60 bg-[#060E20]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>Status:</span>
            <span className="font-bold text-foreground font-mono">
              {formatSubmissionStatus(submission.status)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {(submission.status === 'need_info' || submission.status === 'rejected') && onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(submission);
                }}
                className="px-3.5 py-2 rounded-xl text-slate-950 font-extrabold text-xs shadow-md flex items-center gap-1.5 cursor-pointer transition hover:opacity-95"
                style={{
                  background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                }}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Perbaiki &amp; Kirim Ulang</span>
              </button>
            )}

            {submission.status === 'admin_validation' && isAdmin && onApprove && (
              <button
                type="button"
                onClick={() => onApprove(submission)}
                className="px-3.5 py-2 rounded-xl text-slate-950 font-extrabold text-xs shadow-md flex items-center gap-1.5 cursor-pointer transition hover:opacity-95"
                style={{
                  background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                }}
              >
                <Check className="w-4 h-4" />
                <span>Setujui & Alokasi ODP</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                isDark
                  ? 'border-blue-900/80 bg-[#0B1730] text-slate-300 hover:text-white hover:bg-blue-950'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              Tutup
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Photo Lightbox Modal */}
      {lightboxImage && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/95 p-3 animate-in fade-in duration-150">
          <div className="relative max-w-3xl w-full flex flex-col items-center max-h-[95vh]">
            <div className="w-full flex items-center justify-between pb-3 border-b border-slate-800 text-white">
              <span className="font-extrabold text-sm truncate">{lightboxImage.title}</span>
              <div className="flex items-center gap-2">
                <a
                  href={lightboxImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                  title="Buka Foto di Tab Baru"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="p-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white transition cursor-pointer"
                  title="Tutup Pratinjau"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="w-full flex-1 overflow-auto flex items-center justify-center p-2 min-h-[300px]">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                className="max-h-[78vh] w-auto max-w-full object-contain rounded-lg shadow-2xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
