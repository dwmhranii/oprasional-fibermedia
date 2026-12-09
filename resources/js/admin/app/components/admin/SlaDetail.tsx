import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { Skeleton } from '../ui/skeleton';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ServerCrash,
  FileX,
  FileText,
  Calendar,
} from 'lucide-react';
import { format, formatDistanceToNow, differenceInHours } from 'date-fns';
import { id } from 'date-fns/locale';
import { DetailLayout, DetailTab } from '@shared/ui/DetailLayout';
import { StatusBadge } from '@shared/ui/StatusBadge';
import { formatDateTime } from '@shared/lib/formatters';

export const SlaDetail: React.FC = () => {
  const { id: breachId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('summary');

  const {
    data: breachResponse,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['sla', 'detail', breachId],
    queryFn: async () => {
      const response = await apiClient.get<any>(`/sla-breaches/${breachId}`);
      return response.data || response;
    },
    enabled: !!breachId,
  });

  const breach = breachResponse?.data;

  const getBreachTypeBadge = (type: string) => {
    switch (type) {
      case 'pending_validation':
        return (
          <Badge variant="outline" className="text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20 text-xs">
            <FileX className="w-3.5 h-3.5 mr-1" /> Validasi Terlambat
          </Badge>
        );
      case 'provisioning_failure':
        return (
          <Badge variant="outline" className="text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20 text-xs">
            <ServerCrash className="w-3.5 h-3.5 mr-1" /> Gagal Provisioning
          </Badge>
        );
      case 'delayed_installation':
        return (
          <Badge variant="outline" className="text-orange-600 dark:text-orange-400 bg-orange-500/10 border-orange-500/20 text-xs">
            <Clock className="w-3.5 h-3.5 mr-1" /> Instalasi Terlambat
          </Badge>
        );
      default:
        return <Badge variant="outline" className="text-xs">{type}</Badge>;
    }
  };

  const calculateDuration = (detected: string, resolved: string | null) => {
    const start = new Date(detected);
    const end = resolved ? new Date(resolved) : new Date();
    const hours = differenceInHours(end, start);
    return `${hours} Jam${!resolved ? ' (Berjalan)' : ''}`;
  };

  if (isError) {
    return (
      <div className="space-y-6 pb-12">
        <Button variant="ghost" onClick={() => navigate('/admin/sla-breaches')} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Kembali
        </Button>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Gagal Memuat Detail SLA</AlertTitle>
          <AlertDescription className="flex flex-col gap-3 items-start mt-2">
            <p>{error instanceof Error ? error.message : 'Data tidak ditemukan atau terjadi kesalahan server.'}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Coba Lagi
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const tabs: DetailTab[] = [
    {
      id: 'summary',
      label: 'Ringkasan SLA',
      icon: Clock,
      content: (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Status Card */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-base font-semibold flex justify-between items-center text-foreground">
                <span>Status Resolusi</span>
                {breach?.resolved_at ? (
                  <StatusBadge status="completed" label="Selesai" />
                ) : (
                  <StatusBadge status="rejected" label="Belum Selesai" />
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">Waktu Terdeteksi</p>
                  <p className="text-sm font-medium text-foreground">
                    {breach?.detected_at ? format(new Date(breach.detected_at), 'dd MMM yyyy, HH:mm') : '-'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {breach?.detected_at ? formatDistanceToNow(new Date(breach.detected_at), { addSuffix: true, locale: id }) : ''}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">Waktu Diselesaikan</p>
                  {breach?.resolved_at ? (
                    <>
                      <p className="text-sm font-medium text-foreground">
                        {format(new Date(breach.resolved_at), 'dd MMM yyyy, HH:mm')}
                      </p>
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Tuntas</p>
                    </>
                  ) : (
                    <p className="text-sm font-medium text-destructive italic">Menunggu Tindakan...</p>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-border mt-4 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Durasi Pelanggaran:</span>
                <Badge variant="secondary" className="font-mono text-xs bg-muted text-foreground">
                  {breach?.detected_at ? calculateDuration(breach.detected_at, breach.resolved_at) : '-'}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* General Info Card */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-base font-semibold text-foreground">Informasi Pelanggaran</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground font-semibold uppercase">Tipe Pelanggaran</p>
                <div className="pt-1">{breach?.breach_type ? getBreachTypeBadge(breach.breach_type) : '-'}</div>
              </div>

              <div className="space-y-1 pt-2">
                <p className="text-xs text-muted-foreground font-semibold uppercase mb-2">Penjelasan Sistem</p>
                <div className="text-sm text-foreground bg-muted/40 p-3 rounded-lg border border-border">
                  {breach?.breach_type === 'pending_validation' &&
                    'Dokumen pengajuan telah melewati batas waktu SLA untuk divalidasi oleh Admin Provisioning (Standar: 1x24 Jam).'}
                  {breach?.breach_type === 'provisioning_failure' &&
                    'Proses provisioning ke OLT NAS gagal berulang kali dan belum di-resolve oleh engineer jaringan.'}
                  {breach?.breach_type === 'delayed_installation' &&
                    'Teknisi belum menyelesaikan tugas instalasi lapangan meskipun sudah melewati estimasi waktu wajar.'}
                  {!['pending_validation', 'provisioning_failure', 'delayed_installation'].includes(breach?.breach_type) &&
                    'Pelanggaran ambang batas SLA terdeteksi oleh sistem pemantauan berkala.'}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ),
    },
    {
      id: 'entity',
      label: 'Referensi Entitas',
      icon: FileText,
      content: (
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="pb-3 border-b border-border bg-muted/20">
            <CardTitle className="text-base font-semibold flex items-center text-foreground">
              <FileText className="w-4 h-4 mr-2 text-primary" /> Referensi Data Terkait
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {breach?.entity ? (
              <div className="divide-y divide-border">
                {Object.entries(breach.entity).map(([key, value]) => {
                  if (typeof value === 'object' && value !== null) return null;
                  return (
                    <div key={key} className="flex flex-col sm:flex-row sm:items-center py-3 px-6 hover:bg-muted/30 transition-colors">
                      <span className="text-xs font-semibold text-muted-foreground sm:w-1/3 mb-1 sm:mb-0 capitalize">
                        {key.replace(/_/g, ' ')}
                      </span>
                      <span className="text-xs text-foreground font-mono sm:w-2/3 break-all">
                        {value !== null ? String(value) : '-'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center text-muted-foreground italic text-xs">
                Data entitas tidak tersedia atau telah dihapus.
              </div>
            )}
          </CardContent>
        </Card>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      <DetailLayout
        title={`Pelanggaran SLA #${breachId}`}
        description="Detail investigasi pelanggaran Service Level Agreement dan durasi penanganan."
        breadcrumb={[
          { label: 'Admin', href: '#' },
          { label: 'Pemantauan SLA', href: '/admin/sla-breaches' },
          { label: `#${breachId}` },
        ]}
        badges={
          breach ? (
            <div className="flex items-center gap-2">
              {getBreachTypeBadge(breach.breach_type)}
              {breach.resolved_at ? (
                <StatusBadge status="completed" label="Selesai Ditangani" />
              ) : (
                <StatusBadge status="rejected" label="Belum Selesai" />
              )}
            </div>
          ) : undefined
        }
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />
    </div>
  );
};

export default SlaDetail;
