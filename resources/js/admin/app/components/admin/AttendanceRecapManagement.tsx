import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Calendar, Download, RefreshCw, Users, FileSpreadsheet, Filter, Clock, Building2 } from 'lucide-react';
import { toast } from 'sonner';

interface PersonRecap {
  user_id: number;
  name: string;
  email: string;
  role?: string;
  team_id: number | null;
  team_name: string;
  effective_work_days?: number;
  on_time_count?: number;
  late_days_count?: number;
  late_minutes_total?: number;
  manual_count?: number;
  hadir: number;
  izin: number;
  sakit: number;
  cuti?: number;
  alpa: number;
  work_days: number;
  attendance_rate: number;
}

interface TeamRecap {
  team_id: number;
  team_name: string;
  total_members: number;
  total_hadir: number;
  total_work_days: number;
  attendance_rate: number;
}

interface RecapResponseData {
  month: string;
  total_days: number;
  people: PersonRecap[];
  teams: TeamRecap[];
}

export const AttendanceRecapManagement: React.FC = () => {
  const navigate = useNavigate();
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedTeam, setSelectedTeam] = useState<string>('all');

  // 1. Fetch Teams for filter
  const { data: teamsData } = useQuery<any>({
    queryKey: ['teams', 'list'],
    queryFn: async () => {
      const res = await apiClient.get('/teams');
      return res?.data || res || [];
    },
  });

  // 2. Fetch Monthly Recap Data
  const { data, isLoading, refetch, isRefetching } = useQuery<{ success: boolean; data: RecapResponseData }>({
    queryKey: ['attendanceRecap', selectedMonth, selectedTeam],
    queryFn: async () => {
      let url = `/attendances/recap?month=${selectedMonth}`;
      if (selectedTeam !== 'all') {
        url += `&team_id=${selectedTeam}`;
      }
      return await apiClient.get(url);
    },
  });

  const handleExportExcel = () => {
    let url = `/api/attendances/recap/export?month=${selectedMonth}`;
    if (selectedTeam !== 'all') {
      url += `&team_id=${selectedTeam}`;
    }
    toast.info('Mengunduh file Excel rekap absensi...');
    window.location.href = url;
  };

  const recapData: RecapResponseData | undefined =
    (data as any)?.people !== undefined || (data as any)?.summary !== undefined
      ? (data as unknown as RecapResponseData)
      : (data as any)?.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Rekap Absensi Bulanan
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Laporan agregat kehadiran per individu dan tim operasional (periode {selectedMonth}).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
            Segarkan
          </Button>
          <Button
            size="sm"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Ekspor Excel (.xlsx)
          </Button>
        </div>
      </div>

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
          variant="ghost"
          size="sm"
          onClick={() => navigate('/attendance/history')}
          className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5 mr-1.5 text-primary" />
          Riwayat Absensi
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate('/attendance/recap')}
          className="h-8 text-xs font-bold text-primary bg-primary/10 border border-primary/20 cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-emerald-500" />
          Rekap Bulanan
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/settings/offices')}
          className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
        >
          <Building2 className="w-3.5 h-3.5 mr-1.5 text-blue-500" />
          Titik Kantor
        </Button>
      </div>

      {/* Filter Card */}
      <Card className="border-slate-200 dark:border-slate-800">
        <CardContent className="p-4 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500" />
            <span className="text-sm font-medium">Bulan:</span>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-44 h-9 text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500" />
            <span className="text-sm font-medium">Tim:</span>
            <Select value={selectedTeam} onValueChange={setSelectedTeam}>
              <SelectTrigger className="w-48 h-9 text-sm">
                <SelectValue placeholder="Semua Tim" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tim</SelectItem>
                {Array.isArray(teamsData) &&
                  teamsData.map((t: any) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Ringkasan Per Tim */}
      {recapData?.teams && recapData.teams.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recapData.teams.map((t) => (
            <Card key={t.team_id} className="border-slate-200 dark:border-slate-800">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {t.team_name}
                  </span>
                  <Badge
                    variant="outline"
                    className={
                      t.attendance_rate >= 80
                        ? 'text-emerald-700 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40'
                        : 'text-amber-700 border-amber-300 bg-amber-50 dark:bg-amber-950/40'
                    }
                  >
                    {t.attendance_rate}%
                  </Badge>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <div>Anggota: <strong>{t.total_members}</strong> orang</div>
                  <div>Total Kehadiran: <strong>{t.total_hadir}</strong> / {t.total_work_days} shift</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Tabel Rekap Per Karyawan */}
      <Card className="border-slate-200 dark:border-slate-800">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Tabel Rekap Kehadiran Individu (Matriks 10 Kolom)
          </CardTitle>
          <CardDescription>
            Rincian kehadiran, keterlambatan, cuti, izin, sakit, dan alpa berbasis hari kerja efektif selama bulan {selectedMonth} (Senin–Sabtu di luar hari libur nasional).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50 dark:bg-slate-900/60 text-xs">
                  <TableHead className="min-w-[180px]">Nama &amp; Role</TableHead>
                  <TableHead>Tim</TableHead>
                  <TableHead className="text-center whitespace-nowrap">Hari Efektif</TableHead>
                  <TableHead className="text-center whitespace-nowrap text-emerald-600">Tepat Waktu (≤08.00)</TableHead>
                  <TableHead className="text-center whitespace-nowrap text-amber-600">Terlambat (Hari &amp; Menit)</TableHead>
                  <TableHead className="text-center whitespace-nowrap">Absen Manual</TableHead>
                  <TableHead className="text-center text-amber-600 font-semibold">Sakit (S)</TableHead>
                  <TableHead className="text-center text-blue-600 font-semibold">Izin (I)</TableHead>
                  <TableHead className="text-center text-purple-600 font-semibold">Cuti (C)</TableHead>
                  <TableHead className="text-center text-rose-600 font-semibold">Alpa (A)</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Persentase Kehadiran</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center py-8 text-slate-500">
                      Memuat rekap absensi...
                    </TableCell>
                  </TableRow>
                ) : !recapData?.people || recapData.people.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center py-8 text-slate-500">
                      Tidak ada data kehadiran untuk filter yang dipilih.
                    </TableCell>
                  </TableRow>
                ) : (
                  recapData.people.map((person) => (
                    <TableRow key={person.user_id} className="text-xs">
                      <TableCell className="font-medium text-slate-900 dark:text-slate-100">
                        <div className="font-semibold">{person.name}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span>{person.email}</span>
                          <span className="inline-block px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-300 font-medium">
                            {person.role || 'Staf'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-slate-700 dark:text-slate-300 font-medium">{person.team_name}</TableCell>
                      <TableCell className="text-center font-bold text-slate-800 dark:text-slate-200">
                        {person.effective_work_days ?? person.work_days}
                      </TableCell>
                      <TableCell className="text-center text-emerald-600 font-bold">
                        {person.on_time_count ?? person.hadir}
                      </TableCell>
                      <TableCell className="text-center text-amber-600 font-medium">
                        {person.late_days_count ? (
                          <span>
                            <strong>{person.late_days_count}</strong> hr ({person.late_minutes_total || 0} mnt)
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center font-medium text-slate-600 dark:text-slate-400">
                        {person.manual_count || 0}
                      </TableCell>
                      <TableCell className="text-center text-amber-600 font-semibold">
                        {person.sakit}
                      </TableCell>
                      <TableCell className="text-center text-blue-600 font-semibold">
                        {person.izin}
                      </TableCell>
                      <TableCell className="text-center text-purple-600 font-semibold">
                        {person.cuti || 0}
                      </TableCell>
                      <TableCell className="text-center text-rose-600 font-bold">
                        {person.alpa}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant="outline"
                          className={
                            person.attendance_rate >= 80
                              ? 'text-emerald-700 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 font-bold'
                              : 'text-rose-700 border-rose-300 bg-rose-50 dark:bg-rose-950/40 font-bold'
                          }
                        >
                          {person.attendance_rate}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
