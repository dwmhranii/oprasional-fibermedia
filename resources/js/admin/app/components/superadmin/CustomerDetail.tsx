import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  ArrowLeft,
  User,
  MapPin,
  Wifi,
  FileCheck,
  FileText,
  Phone,
  Mail,
  Shield,
  Clock,
  Calendar,
  CheckCircle2,
  Server,
  Activity,
  Copy,
  Check,
  RefreshCw,
  Edit,
  ExternalLink,
  Trash2,
  AlertTriangle,
  Eye,
  Lock,
  HardDrive,
  Users,
  DollarSign,
  Ticket,
  Database,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, ApiError } from '../../lib/api';
import { formatDate, formatCurrency, formatDateOnly } from '../../lib/formatters';
import { ServiceChainCard } from '../common/ServiceChainCard';
import { PrintableSpkModal } from '../common/PrintableSpkModal';
import { PrintableBastModal } from '../common/PrintableBastModal';
import { CustomerFormModal } from './CustomerFormModal';
import { CustomerMap } from '../maps/CustomerMap';
import { DetailLayout, DetailTab } from '../../../../shared/ui/DetailLayout';
import { StatusBadge } from '../../../../shared/ui/StatusBadge';

export const CustomerDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();

  const canUpdate = can('customers.edit') || can('customers.update');
  const canDelete = can('customers.delete');
  const canViewSecret = can('customers.view_secret');
  const canCreateComplaint = can('complaints.create');

  const [activeTab, setActiveTab] = useState<string>('summary');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showSpkModal, setShowSpkModal] = useState(false);
  const [showBastModal, setShowBastModal] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Status Change Dialog
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<string>('active');
  const [statusNotes, setStatusNotes] = useState('');

  // Delete Customer Dialog
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  // Secret Credentials Modal
  const [isSecretModalOpen, setIsSecretModalOpen] = useState(false);
  const [secretData, setSecretData] = useState<any | null>(null);
  const [isLoadingSecret, setIsLoadingSecret] = useState(false);

  // Fetch Customer details
  const { data: customerResponse, isLoading, isError, refetch } = useQuery({
    queryKey: ['adminCustomer', 'detail', id],
    queryFn: async () => {
      const res = await apiClient.get<any>(`/customers/${id}`);
      return res.data || res;
    },
    enabled: !!id,
  });

  const customer = customerResponse?.data || customerResponse;

  // Status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ status, notes }: { status: string; notes: string }) => {
      return await apiClient.patch(`/customers/${id}/status`, { status, notes });
    },
    onSuccess: (data: any) => {
      toast.success(data?.message || 'Status pelanggan berhasil diperbarui');
      setIsStatusDialogOpen(false);
      setStatusNotes('');
      queryClient.invalidateQueries({ queryKey: ['adminCustomer', 'detail', id] });
      queryClient.invalidateQueries({ queryKey: ['adminCustomers'] });
      refetch();
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        toast.error(error.getFirstError() || 'Gagal mengubah status');
      } else {
        toast.error('Terjadi kesalahan koneksi');
      }
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async () => {
      return await apiClient.delete(`/customers/${id}`);
    },
    onSuccess: () => {
      toast.success('Data pelanggan berhasil dihapus');
      navigate('/customers');
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Gagal menghapus pelanggan');
    },
  });

  const handleCopy = (text: string, fieldName: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    toast.success(`${fieldName} disalin`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleViewSecrets = async () => {
    setIsLoadingSecret(true);
    try {
      const res = await apiClient.get<any>(`/customers/${id}/secret`);
      setSecretData(res.data || res);
      setIsSecretModalOpen(true);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengambil kredensial rahasia');
    } finally {
      setIsLoadingSecret(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3" />
        <p className="text-xs text-muted-foreground">Memuat detail profil pelanggan...</p>
      </div>
    );
  }

  if (isError || !customer) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-foreground">Data Pelanggan Tidak Ditemukan</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Data pelanggan yang Anda cari tidak tersedia atau telah dihapus.
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate('/customers')}>
          Kembali ke Daftar
        </Button>
      </div>
    );
  }

  const hasWorkflowSubmission = Boolean(
    customer.submission &&
    customer.submission.submission_number &&
    (customer.service_chain?.submission_number || customer.service_chain?.task_number)
  );

  const submissionMock = {
    id: customer.submission?.id || String(customer.id),
    submissionNumber: customer.submission?.submission_number || `SUB-${customer.id}`,
    customerCode: customer.customer_code,
    status: 'completed',
    serviceChain: customer.service_chain,
    customer: {
      name: customer.name,
      phone: customer.phone,
      ktp: customer.nik || customer.nik_masked || '-',
      email: customer.email || '',
      whatsapp: true,
    },
    address: {
      installAddress: customer.address,
      ktpAddress: customer.address,
      sameAsKtp: true,
      city: '',
      district: '',
      province: '',
      subDistrict: '',
      postalCode: '',
    },
    package: {
      name: customer.package_name || customer.package,
      speed: customer.rate_limit || customer.submission?.package_speed || 'Up to 50 Mbps',
      price: customer.monthly_price || customer.submission?.package_price || 0,
      installationFee: 0,
      description: '',
    },
    totalPrice: customer.monthly_price || customer.submission?.total_price || 0,
    signature_url: customer.signature_url,
  };

  const odp = customer.odp || {};
  const odc = odp.odc || {};
  const tickets = customer.tickets || [];

  const tabs: DetailTab[] = [
    { id: 'summary', label: 'Ringkasan', icon: User },
    { id: 'service', label: 'Layanan & Perangkat', icon: Wifi },
    { id: 'tickets', label: 'Riwayat Tiket', icon: Ticket, badge: tickets.length || undefined },
    { id: 'billing', label: 'Tagihan & Status', icon: DollarSign },
  ];

  // Map status label & variant
  const getCustomerStatusInfo = (status: string) => {
    switch (status) {
      case 'active':
        return { label: 'Aktif', variant: 'success' as const };
      case 'suspended':
        return { label: 'Terisolir', variant: 'warning' as const };
      case 'terminated':
        return { label: 'Berhenti', variant: 'danger' as const };
      default:
        return { label: status || 'Tidak Aktif', variant: 'default' as const };
    }
  };

  const statusInfo = getCustomerStatusInfo(customer.status);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Detail Layout */}
      <DetailLayout
        header={{
          breadcrumbs: [
            { label: 'Dasbor', onClick: () => navigate('/dashboard') },
            { label: 'Pelanggan', onClick: () => navigate('/customers') },
            { label: customer.name || 'Detail Pelanggan' },
          ],
          title: customer.name,
          idBadge: customer.customer_code,
          statusBadge: <StatusBadge status={customer.status} label={statusInfo.label} variant={statusInfo.variant} />,
          slaBadge: customer.is_online ? (
            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs">
              Online
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground border-border text-xs">
              Offline
            </Badge>
          ),
          actions: (
            <div className="flex flex-wrap items-center gap-2">
              {canUpdate && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditModalOpen(true)}
                  className="text-xs h-8"
                >
                  <Edit className="w-3.5 h-3.5 mr-1 text-primary" />
                  Ubah Data
                </Button>
              )}

              {canViewSecret && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleViewSecrets}
                  disabled={isLoadingSecret}
                  className="text-xs h-8 text-amber-600 border-amber-300 dark:border-amber-800"
                  title="Buka NIK mentah dan password kredensial"
                >
                  {isLoadingSecret ? <RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Eye className="w-3.5 h-3.5 mr-1" />}
                  Buka Kredensial Rahasia
                </Button>
              )}

              {canUpdate && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setNewStatus(customer.status || 'active');
                    setIsStatusDialogOpen(true);
                  }}
                  className="text-xs h-8"
                >
                  <Activity className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                  Ubah Status
                </Button>
              )}

              {canCreateComplaint && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/complaints/new?customer_id=${customer.id}`)}
                  className="text-xs h-8"
                >
                  <Ticket className="w-3.5 h-3.5 mr-1 text-purple-600" />
                  Buat Pengaduan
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
                  onClick={() => setIsDeleteDialogOpen(true)}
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
                {customer.package_name || customer.package || '-'}
              </p>
              <p className="text-[11px] font-mono text-primary mt-0.5">
                Rp {Number(customer.monthly_price || 0).toLocaleString('id-ID')} / bln
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Tunggakan / Hutang
              </span>
              <p className={`text-sm font-bold font-mono mt-1 ${Number(customer.debt || 0) > 0 ? 'text-destructive' : 'text-emerald-600'}`}>
                Rp {Number(customer.debt || 0).toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Jatuh Tempo: {customer.expires_at ? formatDateOnly(customer.expires_at) : '-'}
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Server BRAS & ODP
              </span>
              <p className="text-sm font-bold text-foreground mt-1 truncate">
                {customer.bras_name || 'BRAS Utama'}
              </p>
              <p className="text-[11px] font-mono text-muted-foreground mt-0.5 truncate">
                ODP: {odp.code || customer.odp_code || '-'} (Port #{customer.odp_port || odp.port || '-'})
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Tanggal Terdaftar
              </span>
              <p className="text-sm font-bold text-foreground mt-1">
                {customer.subscribed_at ? formatDateOnly(customer.subscribed_at) : (customer.created_at ? formatDateOnly(customer.created_at) : '-')}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                Wilayah: {customer.wilayah || 'Umum'}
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
            {/* Master Data Provenance Banner */}
            {!hasWorkflowSubmission ? (
              <div className="p-4 rounded-2xl border border-border bg-card shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                    <Database className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-foreground text-sm">Data Induk Pelanggan (Master Database)</h4>
                      <Badge variant="outline" className="border-border text-[10px]">
                        Basis Data Operasional
                      </Badge>
                    </div>
                    <p className="text-muted-foreground mt-0.5">
                      ID Internal: #{customer.id} &bull; Referensi Billing: <span className="font-mono font-semibold text-foreground">{customer.external_ref || '-'}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground bg-accent/50 px-3 py-1.5 rounded-lg border border-border">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  <span>Terdaftar: <strong className="text-foreground">{customer.subscribed_at ? formatDateOnly(customer.subscribed_at) : '-'}</strong></span>
                </div>
              </div>
            ) : (
              <ServiceChainCard submission={submissionMock as any} />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Profil Identitas */}
              <div className="lg:col-span-2 space-y-6">
                <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                    <User className="w-4 h-4 text-primary" />
                    <span>Identitas Calon & Pelanggan</span>
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-muted-foreground block mb-0.5">Nama Lengkap</span>
                      <p className="font-semibold text-foreground text-sm">{customer.name}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-0.5">NIK (KTP)</span>
                      <p className="font-mono font-semibold text-foreground text-sm flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5 text-primary" />
                        {customer.nik_masked || customer.nik || '-'}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-0.5">Nomor Telepon / WhatsApp</span>
                      <div className="flex items-center gap-2 font-mono font-semibold text-foreground">
                        <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                        <span>{customer.phone}</span>
                        {customer.phone && (
                          <a
                            href={`https://wa.me/${customer.phone.replace(/[^0-9]/g, '')}`}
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
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                        {customer.email || '-'}
                      </p>
                    </div>
                    <div className="md:col-span-2 pt-2 border-t border-border">
                      <span className="text-muted-foreground block mb-0.5">Alamat Pemasangan Lengkap</span>
                      <p className="font-medium text-foreground flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
                        {customer.address}
                      </p>
                    </div>
                  </div>

                  {/* Koordinat & Peta */}
                  <div className="pt-3 border-t border-border space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-4 text-xs">
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Latitude</span>
                          <span className="font-mono font-semibold text-foreground">
                            {customer.latitude ? Number(customer.latitude).toFixed(7) : '-'}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Longitude</span>
                          <span className="font-mono font-semibold text-foreground">
                            {customer.longitude ? Number(customer.longitude).toFixed(7) : '-'}
                          </span>
                        </div>
                      </div>
                      {customer.latitude && customer.longitude && (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopy(`${customer.latitude}, ${customer.longitude}`, 'Koordinat')}
                            className="text-[11px] h-7 px-2"
                          >
                            <Copy className="w-3 h-3 mr-1" /> Salin GPS
                          </Button>
                          <a
                            href={`https://www.google.com/maps?q=${customer.latitude},${customer.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] h-7 px-2.5 rounded-md border border-border bg-card hover:bg-accent text-primary font-medium"
                          >
                            <ExternalLink className="w-3 h-3" /> Google Maps
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="pt-1">
                      <CustomerMap
                        lat={customer.latitude ? Number(customer.latitude) : undefined}
                        lng={customer.longitude ? Number(customer.longitude) : undefined}
                        customerName={customer.name}
                        customerCode={customer.customer_code}
                        customerPhone={customer.phone}
                        address={customer.address}
                        status={customer.status}
                        odp={odp?.code ? {
                          code: odp.code,
                          name: odp.name,
                          latitude: odp.latitude ? Number(odp.latitude) : null,
                          longitude: odp.longitude ? Number(odp.longitude) : null,
                          port: customer.odp_port || odp.port,
                        } : undefined}
                        height="280px"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Petugas & Catatan */}
              <div className="space-y-6">
                <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                    <Users className="w-4 h-4 text-primary" />
                    <span>Petugas & Penempatan</span>
                  </h3>
                  <div>
                    <span className="text-muted-foreground block mb-0.5">Wilayah</span>
                    <p className="font-semibold text-foreground">{customer.wilayah || '-'}</p>
                  </div>
                  <div className="pt-2 border-t border-border">
                    <span className="text-muted-foreground block mb-0.5">Tim Teknisi Pemasang</span>
                    <p className="font-semibold text-foreground">{customer.installed_by_team_name || '-'}</p>
                  </div>
                  <div className="pt-2 border-t border-border">
                    <span className="text-muted-foreground block mb-0.5">Sales / Agen Marketing</span>
                    <p className="font-semibold text-foreground">{customer.sales_name || customer.submission?.sales_name || '-'}</p>
                  </div>
                  {customer.notes && (
                    <div className="pt-2 border-t border-border">
                      <span className="text-muted-foreground block mb-0.5">Catatan Khusus</span>
                      <p className="text-foreground bg-accent/40 p-2.5 rounded-xl border border-border italic">
                        {customer.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LAYANAN & PERANGKAT */}
        {activeTab === 'service' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-3">
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                  <Wifi className="w-4 h-4 text-emerald-600" />
                  <span>Konfigurasi PPPoE & Server</span>
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Username PPPoE</span>
                    <span className="font-mono font-bold text-foreground block truncate mt-0.5">
                      {customer.username || '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Password Layanan</span>
                    <span className="font-mono font-bold text-foreground block truncate mt-0.5">
                      {customer.password_masked || '••••••••'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Rate Limit</span>
                    <span className="font-mono font-bold text-foreground block truncate mt-0.5">
                      {customer.rate_limit || '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Parent Queue</span>
                    <span className="font-mono text-foreground block truncate mt-0.5">
                      {customer.parent_queue || '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Local Address</span>
                    <span className="font-mono text-foreground block truncate mt-0.5">
                      {customer.local_address || '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Remote Address</span>
                    <span className="font-mono text-foreground block truncate mt-0.5">
                      {customer.remote_address || '-'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-3">
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                  <HardDrive className="w-4 h-4 text-amber-600" />
                  <span>Perangkat Modem (ONT) & Sesi</span>
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">ONU Index / Serial</span>
                    <span className="font-mono text-foreground block truncate mt-0.5">
                      {customer.onu_index || '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">MAC Address</span>
                    <span className="font-mono text-foreground block truncate mt-0.5">
                      {customer.current_mac_address || '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">IP Terkini (Active Session)</span>
                    <span className="font-mono text-foreground block truncate mt-0.5">
                      {customer.current_ip_address || '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Session Uptime</span>
                    <span className="font-mono text-foreground block truncate mt-0.5">
                      {customer.session_uptime || '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Terakhir Online</span>
                    <span className="text-foreground block truncate mt-0.5">
                      {customer.last_online_at ? formatDate(customer.last_online_at) : '-'}
                    </span>
                  </div>
                  <div className="p-3 border border-border rounded-xl bg-accent/30">
                    <span className="text-muted-foreground block text-[11px]">Terakhir Offline</span>
                    <span className="text-foreground block truncate mt-0.5">
                      {customer.last_offline_at ? formatDate(customer.last_offline_at) : '-'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Simpul Jaringan ODP & ODC */}
            <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                <Server className="w-4 h-4 text-primary" />
                <span>Simpul Jaringan Distribusi (ODP & ODC)</span>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-border bg-accent/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground text-sm">
                      ODP: {odp.code || customer.odp_code || '-'}
                    </span>
                    <Badge variant="outline" className="font-mono text-xs">
                      Port #{customer.odp_port || odp.port || '-'} {odp.port_capacity ? `(${odp.port_capacity} Port)` : ''}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">Nama: {odp.name || customer.odp_name || '-'}</p>
                  <p className="text-muted-foreground">Alamat: {odp.address || '-'}</p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-accent/20 space-y-2">
                  <span className="font-bold text-foreground text-sm block">
                    ODC Induk (Feeder)
                  </span>
                  <p className="text-muted-foreground">Kode ODC: <span className="font-mono font-semibold text-foreground">{odc.code || '-'}</span></p>
                  <p className="text-muted-foreground">Nama ODC: {odc.name || '-'}</p>
                  <p className="text-muted-foreground">Alamat: {odc.address || '-'}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: RIWAYAT TIKET */}
        {activeTab === 'tickets' && (
          <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Ticket className="w-4 h-4 text-purple-600" />
                <span>Riwayat Tiket Pengaduan & PSB ({tickets.length})</span>
              </h4>
              {canCreateComplaint && (
                <Button
                  size="sm"
                  onClick={() => navigate(`/complaints/new?customer_id=${customer.id}`)}
                  className="text-xs h-8"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Buat Pengaduan
                </Button>
              )}
            </div>

            {tickets.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-xs">
                Belum ada tiket pengaduan atau pekerjaan untuk pelanggan ini.
              </div>
            ) : (
              <div className="space-y-3">
                {tickets.map((t: any) => (
                  <div
                    key={t.id}
                    onClick={() => navigate(`/complaints/${t.id}`)}
                    className="p-3.5 rounded-xl border border-border bg-background hover:bg-accent/40 cursor-pointer transition-colors flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <span className="font-mono font-bold text-foreground block">{t.ticket_number}</span>
                      <p className="text-muted-foreground">{t.title}</p>
                      <span className="text-[11px] text-muted-foreground">{formatDate(t.created_at)}</span>
                    </div>
                    <Badge variant="outline" className="capitalize text-xs">
                      {t.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: TAGIHAN & STATUS */}
        {activeTab === 'billing' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>Status Tagihan & Keuangan</span>
              </h4>
              <div className="flex items-center justify-between p-3 rounded-xl bg-accent/30 border border-border">
                <span className="text-muted-foreground font-medium">Tagihan Bulanan</span>
                <span className="font-bold text-foreground text-sm">
                  Rp {Number(customer.monthly_price || 0).toLocaleString('id-ID')}
                </span>
              </div>

              <div
                className={`p-3.5 rounded-xl border ${
                  Number(customer.debt || 0) > 0
                    ? 'bg-destructive/10 border-destructive/20 text-destructive'
                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Tunggakan / Hutang</span>
                  <span className="font-bold font-mono text-base">
                    Rp {Number(customer.debt || 0).toLocaleString('id-ID')}
                  </span>
                </div>
                {Number(customer.debt || 0) > 0 && (
                  <p className="text-[11px] mt-1 opacity-90">
                    Pelanggan memiliki tunggakan yang perlu ditagihkan sebelum aktivasi kembali.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-accent/30 border border-border">
                <span className="text-muted-foreground font-medium">Hari Siklus Tagihan</span>
                <span className="font-bold text-foreground text-sm">
                  Tanggal {customer.billing_cycle_day || 20} setiap bulan
                </span>
              </div>

              {customer.collector && (
                <div className="text-[11px] text-muted-foreground pt-1">
                  Kolektor Ditugaskan: <span className="font-semibold text-foreground">{customer.collector}</span>
                </div>
              )}
            </div>

            <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                <FileCheck className="w-4 h-4 text-primary" />
                <span>Dokumentasi BAST Digital</span>
              </h4>
              <div
                className={`flex items-center justify-between p-3 rounded-xl border ${
                  customer.has_bast
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    : 'bg-accent/30 border-border text-muted-foreground'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="font-semibold">Status Serah Terima (BAST)</span>
                </div>
                <Badge variant="outline" className="text-xs">
                  {customer.has_bast ? 'Terverifikasi Digital' : 'Belum Ada BAST'}
                </Badge>
              </div>

              <div>
                <span className="text-muted-foreground font-semibold block mb-2">Tanda Tangan Pelanggan</span>
                {customer.signature_url ? (
                  <div className="p-3 bg-background border border-border rounded-xl flex flex-col items-center justify-center">
                    <img
                      src={customer.signature_url}
                      alt="Tanda Tangan Pelanggan"
                      className="max-h-32 object-contain bg-card p-2 rounded-lg border border-border shadow-xs"
                    />
                    <p className="text-[11px] text-muted-foreground mt-2">
                      Ditandatangani saat serah terima perangkat di lokasi
                    </p>
                  </div>
                ) : (
                  <div className="p-4 bg-accent/30 border border-border rounded-xl text-center text-muted-foreground italic">
                    Tanda tangan digital terekam pada BAST fisik / sistem teknisi.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </DetailLayout>

      {/* Secret Credentials Modal (Unmask NIK & Password) */}
      <Dialog open={isSecretModalOpen} onOpenChange={setIsSecretModalOpen}>
        <DialogContent className="max-w-md rounded-2xl border-border bg-card text-card-foreground shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-amber-600">
              <Shield className="w-5 h-5 text-amber-500" />
              Kredensial Sensitif Pelanggan
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Data rahasia ini didekripsi dari penyimpanan terenkripsi database. Pembukaan data ini telah dicatat di log audit keamanan.
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 bg-amber-500/10 rounded-xl border border-amber-500/20 space-y-3 text-xs">
            <div>
              <span className="text-muted-foreground font-medium block">Nomor KTP (NIK Asli)</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-mono text-base font-bold text-foreground tracking-wider">
                  {secretData?.nik || '(Tidak tercatat)'}
                </span>
                {secretData?.nik && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopy(secretData.nik, 'NIK')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-amber-500/20">
              <span className="text-muted-foreground font-medium block">Username Layanan</span>
              <span className="font-mono text-sm font-semibold text-foreground">
                {secretData?.username || customer.username || '-'}
              </span>
            </div>

            <div className="pt-2 border-t border-amber-500/20">
              <span className="text-muted-foreground font-medium block">Password Layanan (Terkonfigurasi)</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-mono text-base font-bold text-primary tracking-wider">
                  {secretData?.password || '(Kosong / Belum diset)'}
                </span>
                {secretData?.password && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopy(secretData.password, 'Password')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setIsSecretModalOpen(false)} className="w-full text-xs">
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Customer Form Modal */}
      <CustomerFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        customer={customer}
        onSuccess={() => refetch()}
      />

      {/* Status Change Dialog */}
      <Dialog open={isStatusDialogOpen} onOpenChange={setIsStatusDialogOpen}>
        <DialogContent className="max-w-md rounded-2xl border-border bg-card text-card-foreground shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Ubah Status Pelanggan</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Ubah status operasional layanan pelanggan {customer.name} ({customer.customer_code}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2 text-xs">
            <div>
              <Label className="text-xs font-semibold">Pilih Status Baru</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger className="mt-1.5 h-9 text-xs border-border bg-background">
                  <SelectValue placeholder="Pilih status" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-popover-foreground">
                  <SelectItem value="active">Aktif</SelectItem>
                  <SelectItem value="suspended">Terisolir</SelectItem>
                  <SelectItem value="inactive">Tidak Aktif</SelectItem>
                  <SelectItem value="terminated">Berhenti</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold">Catatan / Alasan Perubahan</Label>
              <Textarea
                placeholder="Contoh: Permintaan pelanggan berhenti sementara karena renovasi rumah..."
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                rows={3}
                className="mt-1.5 text-xs border-border bg-background"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsStatusDialogOpen(false)} className="text-xs">
              Batal
            </Button>
            <Button
              size="sm"
              disabled={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate({ status: newStatus, notes: statusNotes })}
              className="text-xs font-semibold"
            >
              {updateStatusMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="max-w-md rounded-2xl border-border bg-card text-card-foreground shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <DialogTitle className="text-destructive text-base font-bold">Hapus Data Pelanggan</DialogTitle>
            </div>
            <DialogDescription className="pt-2 text-xs text-muted-foreground">
              Apakah Anda yakin ingin menghapus data pelanggan{' '}
              <strong className="text-foreground">{customer.name}</strong> ({customer.customer_code})?
              Data yang dihapus akan dipindahkan ke arsip dan tautan pengajuan akan dilepaskan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsDeleteDialogOpen(false)} className="text-xs">
              Batal
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
              className="text-xs font-semibold"
            >
              {deleteMutation.isPending ? 'Menghapus...' : 'Ya, Hapus Pelanggan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Work Order Modal */}
      <PrintableSpkModal
        isOpen={showSpkModal}
        onClose={() => setShowSpkModal(false)}
        customer={customer}
        submission={submissionMock}
      />

      {/* BAST Modal */}
      <PrintableBastModal
        isOpen={showBastModal}
        onClose={() => setShowBastModal(false)}
        customer={customer}
        submission={submissionMock}
      />
    </div>
  );
};

export default CustomerDetail;
