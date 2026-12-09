import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../../../shared/ui/PageHeader';
import { AttendanceHistoryView, AttendanceHistoryItem, AttendanceHistoryStats } from '../../../../shared/ui/attendance/AttendanceHistoryView';
import { Button } from '../ui/button';
import { Clock, RefreshCw, User, Calendar, Users, Building2, FileSpreadsheet } from 'lucide-react';
import { apiClient } from '../../lib/api';

export const AttendanceHistoryManagement: React.FC = () => {
  const navigate = useNavigate();
  const { user, isSuperadmin, can } = useAuth();
  const canManage = Boolean(isSuperadmin) || can('attendance.manage');

  const todayStr = new Date().toISOString().slice(0, 7); // YYYY-MM
  const [currentMonth, setCurrentMonth] = useState<string>(todayStr);
  const [selectedUserId, setSelectedUserId] = useState<string>(canManage ? 'all' : '');

  // 1. Fetch daftar staf/pengguna untuk dropdown manajer
  const { data: usersData } = useQuery({
    queryKey: ['attendanceUsersList'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/users?per_page=100&status=active');
      return (res?.data ?? res) as any;
    },
    enabled: canManage,
    staleTime: 60000,
  });

  const rawUsersList = Array.isArray(usersData)
    ? usersData
    : Array.isArray((usersData as any)?.data)
    ? (usersData as any).data
    : [];

  // 2. Fetch data riwayat absensi bulanan
  const {
    data: historyResponse,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['attendanceHistory', currentMonth, selectedUserId],
    queryFn: async () => {
      let url = `/attendance/history?month=${currentMonth}`;
      if (selectedUserId) {
        url += `&user_id=${selectedUserId}`;
      }
      const res = await apiClient.get<any>(url, { unwrap: false });
      return res as any;
    },
    staleTime: 30000,
  });

  const stats: AttendanceHistoryStats = historyResponse?.stats || {
    hadir: 0,
    tepat: 0,
    terlambat: 0,
    total: 0,
  };

  const attendances: AttendanceHistoryItem[] = historyResponse?.data || [];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="Riwayat Absensi"
        description="Telusuri jejak kehadiran bulanan, status keterlambatan, swafoto, dan verifikasi lokasi kantor/lapangan."
        breadcrumbs={[
          { label: 'Dasbor', href: '/dashboard' },
          { label: 'Absensi & Tim' },
          { label: 'Riwayat Absensi' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isRefetching}
              className="flex items-center gap-1.5 h-8 text-xs border-border bg-card text-foreground cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
              Segarkan
            </Button>
          </div>
        }
      />

      {/* Navigasi Tab Single Door Satu Pintu */}
      <div className="flex items-center gap-2 border-b border-border pb-3 overflow-x-auto scrollbar-none">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/attendance/today')}
          className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5 mr-1.5 text-primary" />
          Hari Ini
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate('/attendance/history')}
          className="h-8 text-xs font-bold text-primary bg-primary/10 border border-primary/20 cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5 mr-1.5 text-primary" />
          Riwayat Absensi
        </Button>

        {(canManage || can('settings.manage')) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/attendance/recap')}
            className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-emerald-500" />
            Rekap Bulanan
          </Button>
        )}

        {(canManage || can('settings.manage')) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/settings/offices')}
            className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 mr-1.5 text-blue-500" />
            Titik Kantor
          </Button>
        )}
      </div>

      {/* Konten Utama Riwayat Absensi */}
      <div className="w-full">
        <AttendanceHistoryView
          currentMonth={currentMonth}
          onMonthChange={(newMonth) => setCurrentMonth(newMonth)}
          stats={stats}
          attendances={attendances}
          isLoading={isLoading}
          isError={isError}
          errorMessage={
            (error as any)?.message ||
            'Gagal memuat riwayat absensi. Silakan coba kembali.'
          }
          onRetry={() => refetch()}
          shiftEnabled={Boolean(historyResponse?.shift_settings?.shift_enabled)}
          headerAction={
            canManage ? (
              <div className="flex items-center gap-2 p-2.5 rounded-xl border border-border bg-card/60 shadow-2xs">
                <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-primary" />
                  Petugas:
                </span>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full text-xs bg-background border border-border rounded-lg px-2.5 py-1.5 text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  <option value="all">Semua Petugas</option>
                  <option value="">Saya Sendiri ({user?.name || 'Pribadi'})</option>
                  {rawUsersList.map((u: any) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.name} ({u.roles?.[0]?.name || u.role || 'Staff'})
                    </option>
                  ))}
                </select>
              </div>
            ) : undefined
          }
        />
      </div>
    </div>
  );
};
