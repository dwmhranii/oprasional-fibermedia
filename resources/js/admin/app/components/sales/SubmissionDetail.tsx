import React, { useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  User,
  MapPin,
  Wifi,
  FileText,
  Clock,
  CheckCircle,
  AlertTriangle,
  Upload,
  Calendar,
  XCircle,
  Loader2,
  AlertCircle,
  RefreshCw,
  Printer,
  FileCheck,
  Trash2,
  Eye,
  Shield,
  Phone,
  Edit3,
} from 'lucide-react';
import { toast } from 'sonner';

import { DetailLayout, DetailTab } from '../../../../shared/ui/DetailLayout';
import { StatusBadge } from '../../../../shared/ui/StatusBadge';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { apiClient, ApiError } from '../../lib/api';
import { reportService } from '../../lib/reportService';
import { submissionToFrontend } from '../../lib/mappers';
import { CustomerMap } from '../maps/CustomerMap';
import { ImagePreviewModal } from '../ui/ImagePreviewModal';
import { PrintableSpkModal } from '../common/PrintableSpkModal';
import { PrintableBastModal } from '../common/PrintableBastModal';
import { SubmissionTimelineCard } from '../common/SubmissionTimelineCard';
import { ServiceChainCard } from '../common/ServiceChainCard';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/formatters';

export const SubmissionDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();

  const canDelete = can('submissions.delete');
  const canUpdate = can('submissions.update_own') || can('submissions.edit');

  const [activeTab, setActiveTab] = useState<string>('summary');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [showSpkModal, setShowSpkModal] = useState(false);
  const [showBastModal, setShowBastModal] = useState(false);

  // Document upload state
  const [selectedDocType, setSelectedDocType] = useState('ktp');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Preview state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');

  const openPreview = (url: string, title: string) => {
    setPreviewUrl(url);
    setPreviewTitle(title);
  };

  const { data: submission, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['salesSubmissions', 'detail', id],
    queryFn: async () => {
      const response = await apiClient.get<any>(`/submissions/${id}`);
      return submissionToFrontend(response);
    },
    enabled: !!id,
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Ukuran file maksimal adalah 5MB');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !selectedFile) {
      toast.error('Silakan pilih file terlebih dahulu');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('document_type', selectedDocType);
    formData.append('file', selectedFile);

    try {
      await apiClient.upload<any>(
        `/submissions/${id}/upload-document`,
        formData,
        (progress) => setUploadProgress(progress)
      );

      toast.success('Dokumen berhasil diunggah!');
      setSelectedFile(null);
      setUploadProgress(null);
      queryClient.invalidateQueries({ queryKey: ['salesSubmissions', 'detail', id] });
      queryClient.invalidateQueries({ queryKey: ['salesSubmissions', 'list'] });
      refetch();
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.getFirstError() || 'Gagal mengunggah dokumen');
      } else {
        toast.error('Terjadi kesalahan koneksi saat mengunggah dokumen');
      }
    } finally {
      setIsUploading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3" />
        <p className="text-xs text-muted-foreground">Memuat detail pengajuan...</p>
      </div>
    );
  }

  if (isError || !submission) {
    if (error instanceof ApiError && error.status === 403) {
      return <Navigate to="/403" replace />;
    }

    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-foreground">Pengajuan Tidak Ditemukan</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Nomor pengajuan tidak ditemukan atau Anda tidak memiliki izin.
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate('/customers/submissions')}>
          Kembali ke Daftar
        </Button>
      </div>
    );
  }

  const handleDeleteSubmission = async () => {
    if (!id) return;
    const isConfirmed = window.confirm(`Yakin ingin menghapus pengajuan #${submission?.submissionNumber || id}?`);
    if (!isConfirmed) return;

    try {
      await apiClient.delete(`/submissions/${id}`);
      toast.success('Pengajuan berhasil dihapus!');
      queryClient.invalidateQueries({ queryKey: ['salesSubmissions'] });
      navigate('/customers/submissions');
    } catch (err: any) {
      if (err?.status === 403) {
        toast.error('Akses Ditolak: Anda tidak memiliki izin untuk menghapus pengajuan.');
      } else {
        toast.error('Terjadi kesalahan saat menghapus pengajuan.');
      }
    }
  };

  const getSubmissionStatusInfo = (status: string) => {
    switch (status) {
      case 'approved':
      case 'completed':
      case 'provisioned':
        return { label: 'Disetujui', variant: 'success' as const };
      case 'pending':
      case 'pending_validation':
      case 'in_review':
        return { label: 'Menunggu Validasi', variant: 'warning' as const };
      case 'rejected':
        return { label: 'Ditolak', variant: 'danger' as const };
      case 'need_info':
        return { label: 'Butuh Info', variant: 'danger' as const };
      default:
        return { label: status || 'Draft', variant: 'default' as const };
    }
  };

  const statusInfo = getSubmissionStatusInfo(submission.status);

  const tabs: DetailTab[] = [
    { id: 'summary', label: 'Ringkasan', icon: User },
    { id: 'verification', label: 'Verifikasi & Berkas', icon: FileCheck },
    { id: 'network', label: 'Jaringan & ODP', icon: Wifi },
    { id: 'timeline', label: 'Lini Masa', icon: Clock },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <DetailLayout
        header={{
          breadcrumbs: [
            { label: 'Dasbor', onClick: () => navigate('/dashboard') },
            { label: 'Pelanggan', onClick: () => navigate('/customers') },
            { label: 'Pengajuan', onClick: () => navigate('/customers/submissions') },
            { label: submission.submissionNumber },
          ],
          title: submission.customer?.name || 'Pengajuan PSB',
          idBadge: submission.submissionNumber,
          statusBadge: (
            <StatusBadge status={submission.status} label={statusInfo.label} variant={statusInfo.variant} />
          ),
          actions: (
            <div className="flex flex-wrap items-center gap-2">
              {(submission.status === 'need_info' || canUpdate) && (
                <Button
                  size="sm"
                  onClick={() => navigate(`/submissions/${id}/edit`)}
                  className="text-xs h-8 font-semibold"
                >
                  <Edit3 className="w-3.5 h-3.5 mr-1" />
                  Perbaiki & Edit
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSpkModal(true)}
                className="text-xs h-8"
              >
                <FileText className="w-3.5 h-3.5 mr-1 text-primary" />
                Cetak Work Order
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowBastModal(true)}
                className="text-xs h-8 text-emerald-600 border-emerald-300 dark:border-emerald-800"
              >
                <FileCheck className="w-3.5 h-3.5 mr-1" />
                Cetak BAST
              </Button>

              {canDelete && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDeleteSubmission}
                  className="text-xs h-8 text-destructive border-destructive/30 hover:bg-destructive/10"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1" />
                  Hapus
                </Button>
              )}
            </div>
          ),
        }}
        summaryCards={
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Paket Layanan
              </span>
              <p className="text-sm font-bold text-foreground mt-1 truncate">
                {submission.package?.name || '-'}
              </p>
              <p className="text-[11px] font-mono text-primary mt-0.5">
                {submission.package?.speed || '-'}
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Harga Bulanan
              </span>
              <p className="text-sm font-bold font-mono text-foreground mt-1">
                Rp {Number(submission.package?.price || 0).toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Total Awal: Rp {Number(submission.totalPrice || 0).toLocaleString('id-ID')}
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Sales Lapangan
              </span>
              <p className="text-sm font-bold text-foreground mt-1 truncate">
                {submission.sales_name || 'Walk-in Kantor'}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Tanggal: {formatDate(submission.createdAt)}
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Alamat Kelurahan
              </span>
              <p className="text-sm font-bold text-foreground mt-1 truncate">
                {submission.address?.subDistrict || submission.address?.city || '-'}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                {submission.address?.district || '-'}
              </p>
            </div>
          </div>
        }
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      >
        {/* TAB 1: RINGKASAN */}
        {activeTab === 'summary' && (
          <div className="space-y-6">
            {/* Service Traceability Chain Card */}
            <ServiceChainCard submission={submission} />

            {/* Peringatan Duplikasi / Perlu Info */}
            {submission.duplicateWarnings && submission.duplicateWarnings.length > 0 && (
              <Alert className="border-amber-300 bg-amber-500/10 text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5" />
                <AlertTitle className="text-sm font-bold">
                  Peringatan Duplikasi Terdeteksi
                </AlertTitle>
                <AlertDescription className="text-xs mt-1 space-y-1">
                  <p>Sistem mendeteksi kemiripan data dengan pelanggan terdaftar:</p>
                  <ul className="list-disc pl-5 space-y-0.5 mt-1 font-medium">
                    {submission.duplicateWarnings.map((warning: string, idx: number) => (
                      <li key={idx}>{warning}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            {/* Detail Pelanggan & Alamat */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                    <User className="w-4 h-4 text-primary" />
                    <span>Data Calon Pelanggan</span>
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-muted-foreground block mb-0.5">Nama Lengkap</span>
                      <p className="font-semibold text-foreground text-sm">{submission.customer?.name}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-0.5">Nomor KTP (NIK 16 Digit)</span>
                      <p className="font-mono font-semibold text-foreground text-sm flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5 text-primary" />
                        {submission.customer?.ktp || '-'}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-0.5">Nomor Telepon / WhatsApp</span>
                      <div className="flex items-center gap-2 font-mono font-semibold text-foreground">
                        <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                        <span>{submission.customer?.phone}</span>
                        {submission.customer?.phone && (
                          <a
                            href={`https://wa.me/${String(submission.customer.phone).replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] text-emerald-600 hover:underline flex items-center gap-0.5"
                          >
                            Hubungi WA
                          </a>
                        )}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-0.5">Alamat Email</span>
                      <p className="font-semibold text-foreground">{submission.customer?.email || '-'}</p>
                    </div>
                    <div className="md:col-span-2 pt-2 border-t border-border">
                      <span className="text-muted-foreground block mb-0.5">Alamat Pemasangan</span>
                      <p className="font-medium text-foreground flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
                        {submission.address?.installAddress}
                      </p>
                    </div>
                  </div>

                  {/* Peta Lokasi */}
                  <div className="pt-3 border-t border-border space-y-3">
                    <span className="text-xs font-semibold text-foreground block">
                      Titik Lokasi Pemasangan (GPS)
                    </span>
                    <CustomerMap
                      lat={submission.address?.coordinates?.lat}
                      lng={submission.address?.coordinates?.lng}
                      customerName={submission.customer?.name}
                      address={submission.address?.installAddress}
                      height="260px"
                    />
                  </div>
                </div>
              </div>

              {/* Rincian Paket */}
              <div className="space-y-6">
                <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                    <Wifi className="w-4 h-4 text-primary" />
                    <span>Rincian Paket Dipilih</span>
                  </h3>
                  <div>
                    <span className="text-muted-foreground block mb-0.5">Paket</span>
                    <p className="font-bold text-foreground text-sm">{submission.package?.name}</p>
                    <p className="text-[11px] text-muted-foreground">{submission.package?.speed}</p>
                  </div>
                  <div className="pt-2 border-t border-border flex justify-between">
                    <span className="text-muted-foreground">Harga Bulanan</span>
                    <span className="font-bold text-foreground">
                      Rp {Number(submission.package?.price || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-border flex justify-between">
                    <span className="text-muted-foreground">Biaya Instalasi Fisik</span>
                    <span className="font-bold text-foreground">
                      Rp {Number(submission.package?.installationFee || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-border flex justify-between text-sm font-bold">
                    <span>Total Pembayaran Awal</span>
                    <span className="text-primary font-mono">
                      Rp {Number(submission.totalPrice || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: VERIFIKASI & BERKAS */}
        {activeTab === 'verification' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                <FileCheck className="w-4 h-4 text-emerald-600" />
                <span>Berkas Dokumen Tersimpan</span>
              </h4>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 border border-border rounded-xl bg-accent/30">
                  <span className="font-semibold text-foreground">Foto KTP Calon Pelanggan</span>
                  {submission.documents?.ktp ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openPreview((submission.documents.ktp as any)?.url as string, 'Foto KTP')}
                      className="text-xs h-7"
                    >
                      <Eye className="w-3.5 h-3.5 mr-1 text-primary" /> Lihat Foto
                    </Button>
                  ) : (
                    <Badge variant="outline" className="text-destructive border-destructive/30 text-[10px]">
                      Belum Diunggah
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between p-3 border border-border rounded-xl bg-accent/30">
                  <span className="font-semibold text-foreground">Foto Rumah / Lokasi Depan</span>
                  {submission.documents?.rumah || submission.documents?.housePhotos?.front ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        openPreview(
                          (submission.documents.rumah || submission.documents.housePhotos.front)?.url as string,
                          'Foto Rumah'
                        )
                      }
                      className="text-xs h-7"
                    >
                      <Eye className="w-3.5 h-3.5 mr-1 text-primary" /> Lihat Foto
                    </Button>
                  ) : (
                    <Badge variant="outline" className="text-destructive border-destructive/30 text-[10px]">
                      Belum Diunggah
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between p-3 border border-border rounded-xl bg-accent/30">
                  <span className="font-semibold text-foreground">Kartu Keluarga (KK)</span>
                  {submission.documents?.kk ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openPreview((submission.documents.kk as any)?.url as string, 'Kartu Keluarga')}
                      className="text-xs h-7"
                    >
                      <Eye className="w-3.5 h-3.5 mr-1 text-primary" /> Lihat Foto
                    </Button>
                  ) : (
                    <span className="text-muted-foreground text-[11px]">Opsional</span>
                  )}
                </div>
              </div>
            </div>

            {/* Panel Unggah Dokumen Tambahan */}
            <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                <Upload className="w-4 h-4 text-primary" />
                <span>Unggah Dokumen Tambahan</span>
              </h4>

              <form onSubmit={handleUpload} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">Tipe Dokumen</label>
                  <Select value={selectedDocType} onValueChange={setSelectedDocType}>
                    <SelectTrigger className="h-9 text-xs border-border bg-background">
                      <SelectValue placeholder="Pilih Tipe Dokumen" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border">
                      <SelectItem value="ktp">Foto KTP</SelectItem>
                      <SelectItem value="rumah">Foto Rumah Depan</SelectItem>
                      <SelectItem value="kk">Kartu Keluarga (KK)</SelectItem>
                      <SelectItem value="lainnya">Dokumen Lainnya</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">Pilih Berkas (Maks 5MB)</label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                  />
                </div>

                {uploadProgress !== null && (
                  <Progress value={uploadProgress} className="h-2" />
                )}

                <Button
                  type="submit"
                  size="sm"
                  disabled={isUploading || !selectedFile}
                  className="w-full text-xs font-semibold"
                >
                  {isUploading ? 'Mengunggah...' : 'Unggah Dokumen'}
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 3: JARINGAN & ODP */}
        {activeTab === 'network' && (
          <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
              <Wifi className="w-4 h-4 text-primary" />
              <span>Lokasi Jaringan & Tiang ODP Terpilih</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-border bg-accent/20 space-y-2">
                <span className="font-semibold text-foreground text-sm block">Tiang ODP Rencana</span>
                <p className="text-muted-foreground">ODP ID: <span className="font-mono font-bold text-foreground">{submission.odp_id || submission.odp_code || '-'}</span></p>
                <p className="text-muted-foreground">Port Rencana: <span className="font-mono font-bold text-foreground">Port #{submission.odp_port || '1'}</span></p>
              </div>

              <div className="p-4 rounded-xl border border-border bg-accent/20 space-y-2">
                <span className="font-semibold text-foreground text-sm block">Koordinat Calon Pelanggan</span>
                <p className="font-mono text-foreground">
                  Lat: {submission.address?.coordinates?.lat || '-'}, Lng: {submission.address?.coordinates?.lng || '-'}
                </p>
              </div>
            </div>

            <div className="pt-2">
              <CustomerMap
                lat={submission.address?.coordinates?.lat}
                lng={submission.address?.coordinates?.lng}
                customerName={submission.customer?.name}
                address={submission.address?.installAddress}
                height="320px"
              />
            </div>
          </div>
        )}

        {/* TAB 4: LINI MASA */}
        {activeTab === 'timeline' && (
          <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
              <Clock className="w-4 h-4 text-primary" />
              <span>Lini Masa Riwayat Pengajuan</span>
            </h4>
            <SubmissionTimelineCard submission={submission} />
          </div>
        )}
      </DetailLayout>

      {/* Image Preview Modal */}
      <ImagePreviewModal
        isOpen={Boolean(previewUrl)}
        onClose={() => setPreviewUrl(null)}
        imageUrl={previewUrl || ''}
        title={previewTitle}
      />

      {/* Printable Work Order Modal */}
      <PrintableSpkModal
        isOpen={showSpkModal}
        onClose={() => setShowSpkModal(false)}
        customer={{
          name: submission.customer?.name,
          phone: submission.customer?.phone,
          address: submission.address?.installAddress,
        }}
        submission={submission}
      />

      {/* Printable BAST Modal */}
      <PrintableBastModal
        isOpen={showBastModal}
        onClose={() => setShowBastModal(false)}
        customer={{
          name: submission.customer?.name,
          phone: submission.customer?.phone,
          address: submission.address?.installAddress,
        }}
        submission={submission}
      />
    </div>
  );
};

export default SubmissionDetail;
