import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { TabKey } from '../components/BottomNav';
import { WorkOrderDetailModal, formatTicketStatusLabel } from './WorkOrderDetailModal';
import { QaCountdownBadge } from '../../shared/ui/QaCountdownBadge';
import { formatSubmissionStatus } from './SalesScreen';
import { CreateComplaintModal } from '../components/CreateComplaintModal';
import { CustomerDirectoryModal } from '../components/CustomerDirectoryModal';
import { getOperationalStatusBadge } from '../design-system/organisms/TicketCard';
import { evaluateGeofence } from '../utils/geo';
import {
  isNeedsQaReview,
  isQaExpiredTicket,
  isQaValidatedDone,
  isQaClosedOrApproved,
  WorkOrderFilterKey,
} from '../utils/qaStatus';
import { TicketStatus, WorkOrder } from '../types';
import {
  CheckCircle2,
  AlertCircle,
  MapPin,
  ChevronRight,
  ClipboardList,
  UserPlus,
  Users,
  Plus,
  Radio,
  Activity,
  Wifi,
  Zap,
  Navigation,
  MessageCircle,
  Search,
  Camera,
  DoorOpen,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  PhoneCall,
  CalendarCheck,
  Wrench,
  Eye,
} from 'lucide-react';

interface DashboardScreenProps {
  onNavigateTab: (
    tab: TabKey,
    options?: {
      salesMode?: 'list' | 'new_form';
      workOrdersMode?: 'list' | 'map';
      workOrdersFilter?: WorkOrderFilterKey;
    }
  ) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ onNavigateTab }) => {
  const {
    currentUser,
    todayAttendance,
    workOrders,
    salesSubmissions,
    collectorVisits,
    isConnectedOfficeWifi,
    teams,
    isTeamReady,
    allUsers,
    office,
    currentGps,
    themeMode,
    accentConfig,
    kpiSales,
    acceptTicket,
    updateTicketStatus,
    showToast,
  } = useApp();

  const [selectedTicketId, setSelectedTicketId] = useState<number | string | null>(null);
  const [isComplaintModalOpen, setIsComplaintModalOpen] = useState<boolean>(false);
  const [isCustomerDirectoryOpen, setIsCustomerDirectoryOpen] = useState<boolean>(false);

  const isDark = themeMode === 'dark';

  const selectedTicket = selectedTicketId
    ? workOrders.find(
        (w) =>
          w.id === selectedTicketId ||
          String(w.id) === String(selectedTicketId) ||
          String((w as any).raw_id) === String(selectedTicketId)
      ) || null
    : null;

  // Live office geofence distance for telemetry bar
  const officeGeo = evaluateGeofence(
    currentGps.lat,
    currentGps.lng,
    currentGps.accuracy,
    office.latitude,
    office.longitude,
    office.radius_meters
  );
  const distancePct = Math.min(100, Math.round((officeGeo.distanceMeters / office.radius_meters) * 100));

  // Shared card surface classes for Dark vs Day mode
  const cardSurfaceClass = isDark
    ? 'bg-[#0b1836] border-slate-700/80 text-slate-100 shadow-md'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';

  const subSurfaceClass = isDark
    ? 'bg-[#050c1c] border-slate-800/90 text-slate-300'
    : 'bg-slate-50 border-slate-200/70 text-slate-700';

  // Distinct Quick Action Tile Class (Tactile tool keys, distinct from task cards)
  const quickActionTileClass = isDark
    ? 'bg-[#09152e] border-slate-800/90 hover:bg-[#0e2146] hover:border-cyan-500/60 text-slate-100 shadow-sm'
    : 'bg-white border-slate-200/90 hover:border-slate-300 text-slate-900 shadow-xs';

  // Distinct Metric Stat Card Class
  const metricCardClass = isDark
    ? 'bg-[#09152e] border-slate-800/90 hover:border-slate-700 text-slate-100 shadow-sm'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';

  // Distinct Task List Card Class (Layered elevation with glowing borders on hover)
  const taskCardClass = isDark
    ? 'bg-gradient-to-br from-[#0c1a38] to-[#081329] border-slate-700/80 hover:border-cyan-400/60 hover:from-[#0f224a] hover:to-[#0a1733] text-slate-100 shadow-[0_6px_20px_rgba(0,0,0,0.35)]'
    : 'bg-white border-slate-200/90 hover:border-slate-300 text-slate-900 shadow-xs';

  // Direct 1-tap actions
  const handleAcceptTicket = async (ticketId: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const res = await acceptTicket(ticketId);
    if (res?.success) {
      showToast('Tiket Diterima! Lanjutkan perjalanan menuju lokasi.');
    }
  };

  const handleUpdateTicketStatus = async (
    ticketId: number,
    status: TicketStatus,
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();
    await updateTicketStatus(ticketId, status);
  };

  // ============================================================================
  // 1. TAMPILAN BERANDA TEKNISI (INTUITIF, MOBILE-FIRST, 1-TAP ACTION)
  // ============================================================================
  if (currentUser.role === 'teknisi') {
    const myTeam = teams.find((t) => t.id === currentUser.team_id);
    const teamReady = myTeam ? isTeamReady(myTeam.id) : null;

    const myTeamTickets = workOrders.filter(
      (wo) =>
        Number(wo.assigned_team_id) === Number(currentUser.team_id) ||
        (wo.assigned_team && currentUser.team_name && wo.assigned_team.toLowerCase() === currentUser.team_name.toLowerCase()) ||
        (wo.assigned_team_name && currentUser.team_name && wo.assigned_team_name.toLowerCase() === currentUser.team_name.toLowerCase())
    );

    // Urgent tickets needing SLA acceptance
    const assignedTickets = myTeamTickets.filter((wo) => wo.status === 'assigned');

    // In-progress active tickets
    const inProgressTickets = myTeamTickets.filter((wo) =>
      ['accepted', 'on_the_way', 'arrived', 'in_progress', 'phase1_completed'].includes(wo.status)
    );

    const activeTeamTickets = myTeamTickets.filter((wo) => !isQaClosedOrApproved(wo));
    const completedTeamTickets = myTeamTickets.filter(isQaClosedOrApproved);
    const pendingMyPhase2Count = activeTeamTickets.filter((wo) =>
      wo.phase2_requirements.some(
        (req) => currentUser && Number(req.user_id) === Number(currentUser.id) && !req.completed_at && !req.waived
      )
    ).length;

    return (
      <div className="space-y-3.5 pb-24">
        {/* Identity & Attendance Status Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0c1a38] via-[#10244c] to-[#081329] text-white p-4 border shadow-xl space-y-3.5"
          style={{
            borderColor: `${accentConfig.primaryHex}55`,
            boxShadow: `0 10px 30px -10px ${accentConfig.glowRgba}`,
          }}
        >
          {/* User row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="relative">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-12 h-12 rounded-xl object-cover border-2"
                  style={{ borderColor: accentConfig.secondaryHex }}
                />
                <span
                  className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded text-[9px] font-mono font-extrabold text-slate-950 uppercase"
                  style={{ backgroundColor: accentConfig.secondaryHex }}
                >
                  TEKNISI
                </span>
              </div>
              <div>
                <h1 className="text-base font-extrabold text-white tracking-tight">
                  {currentUser.name}
                </h1>
                <div className="flex items-center gap-2 mt-0.5">
                  <span
                    className="text-xs font-bold font-mono"
                    style={{ color: accentConfig.secondaryHex }}
                  >
                    {currentUser.team_name}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      teamReady?.isReady ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {teamReady?.isReady ? 'TIM SIAP' : 'TIM OFF'}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-right font-mono text-xs shrink-0">
              <span className="text-slate-400 block text-[10px]">Jam Operasional</span>
              <span className="font-semibold text-slate-200 tabular-nums">08.00–20.00 WIB</span>
            </div>
          </div>

          {/* High-Impact Attendance Status Card */}
          <div
            className={`p-3.5 rounded-xl border space-y-2.5 transition-all ${
              todayAttendance?.check_in_at
                ? 'bg-[#040e1f]/90 border-emerald-500/50 text-emerald-100'
                : 'bg-[#1a0f03]/90 border-amber-500/60 text-amber-100 shadow-md'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  {todayAttendance?.check_in_at ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-emerald-300">
                        {todayAttendance.check_out_at ? 'Shift Selesai' : 'Sudah Absen Masuk'}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                      <span className="text-amber-300">Belum Absen Masuk Hari Ini</span>
                    </>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 font-mono">
                  {todayAttendance?.check_in_at
                    ? `Masuk: ${new Date(todayAttendance.check_in_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })} WIB · Radius: ${todayAttendance.office_distance_meters || 10}m`
                    : `Radius kantor saat ini: ${officeGeo.distanceMeters}m / 50m`}
                </p>
              </div>

              <button
                onClick={() => onNavigateTab('absensi')}
                className="px-4 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer shrink-0 shadow-lg active:scale-98 flex items-center gap-1.5"
                style={
                  todayAttendance?.check_in_at
                    ? {
                        backgroundColor: '#0F224A',
                        color: '#E2E8F0',
                        border: `1px solid ${accentConfig.primaryHex}55`,
                      }
                    : {
                        background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                        color: '#020617',
                      }
                }
              >
                {todayAttendance?.check_in_at ? (
                  todayAttendance.check_out_at ? (
                    <>
                      <CalendarCheck className="w-4 h-4" />
                      Log Absen
                    </>
                  ) : (
                    <>
                      <DoorOpen className="w-4 h-4" />
                      Absen Pulang
                    </>
                  )
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    Absen Sekarang
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* 4-Tile Quick Action Grid (Pintasan Utama Cepat) */}
        <div className="grid grid-cols-4 gap-2">
          {/* 1. Tugas Tab */}
          <button
            onClick={() => onNavigateTab('tugas', { workOrdersMode: 'list' })}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 dark:bg-[#040b19] border border-transparent dark:border-blue-900/50 flex items-center justify-center text-blue-500 dark:text-cyan-400 shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Daftar Tugas</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">
              {activeTeamTickets.length} Aktif
            </span>
          </button>

          {/* 2. Peta ODP */}
          <button
            onClick={() => onNavigateTab('tugas', { workOrdersMode: 'map' })}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 dark:bg-[#040b19] border border-transparent dark:border-cyan-900/50 flex items-center justify-center text-cyan-500 dark:text-cyan-400 shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Peta ODP</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Navigasi</span>
          </button>

          {/* 3. Lapor Gangguan */}
          <button
            onClick={() => setIsComplaintModalOpen(true)}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 dark:bg-[#040b19] border border-transparent dark:border-rose-900/50 flex items-center justify-center text-rose-500 dark:text-rose-400 shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Lapor Tiket</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Gangguan</span>
          </button>

          {/* 4. Cari Pelanggan */}
          <button
            onClick={() => setIsCustomerDirectoryOpen(true)}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
            style={{ borderColor: `${accentConfig.primaryHex}35` }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-transparent dark:border-slate-800"
              style={{
                backgroundColor: isDark ? '#040b19' : `${accentConfig.primaryHex}20`,
                color: accentConfig.secondaryHex,
              }}
            >
              <Search className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Cari Data</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Pelanggan</span>
          </button>
        </div>

        {/* 3 Telemetry Metric Counters */}
        <div className="grid grid-cols-3 gap-2.5">
          <button
            onClick={() => onNavigateTab('tugas', { workOrdersMode: 'list' })}
            className={`p-3 rounded-2xl border text-left transition cursor-pointer hover:border-cyan-500/50 ${metricCardClass}`}
          >
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              WO Aktif Tim
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span
                className="text-2xl font-extrabold font-mono tabular-nums"
                style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
              >
                {activeTeamTickets.length}
              </span>
              <span className="text-[10px] font-mono text-slate-400">TIKET</span>
            </div>
          </button>

          <button
            onClick={() => onNavigateTab('tugas', { workOrdersMode: 'list' })}
            className={`p-3 rounded-2xl border text-left transition cursor-pointer hover:border-amber-500/50 ${metricCardClass}`}
          >
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              Wajib Tahap 2
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span
                className={`text-2xl font-extrabold font-mono tabular-nums ${
                  pendingMyPhase2Count > 0 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {pendingMyPhase2Count}
              </span>
              <span className="text-[10px] font-mono text-slate-400">SELFIE</span>
            </div>
          </button>

          <button
            onClick={() => onNavigateTab('tugas', { workOrdersMode: 'list' })}
            className={`p-3 rounded-2xl border text-left transition cursor-pointer hover:border-emerald-500/50 ${metricCardClass}`}
          >
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              WO Selesai
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-extrabold text-emerald-400 font-mono tabular-nums">
                {completedTeamTickets.length}
              </span>
              <span className="text-[10px] font-mono text-slate-400">CLOSED</span>
            </div>
          </button>
        </div>

        {/* Top Active Work Orders Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
              <ClipboardList
                className="w-4 h-4"
                style={{ color: accentConfig.secondaryHex }}
              />
              <span className="text-slate-800 dark:text-slate-200">
                Daftar Tugas Teratas ({activeTeamTickets.length} WO Aktif)
              </span>
            </h2>
            <button
              onClick={() => onNavigateTab('tugas', { workOrdersMode: 'list' })}
              className="text-xs font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
              style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
            >
              <span>Semua Tugas</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeTeamTickets.length === 0 ? (
            <div className={`rounded-2xl p-6 text-center border ${taskCardClass}`}>
              <p className="text-sm font-bold">Belum Ada Tugas Aktif</p>
              <p className="text-xs text-slate-400 mt-1">
                Tugas baru akan otomatis masuk ke daftar WO saat giliran {currentUser.team_name}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeTeamTickets.slice(0, 5).map((ticket) => {
                const needsMyPhase2 = ticket.phase2_requirements.some(
                  (r) => currentUser && Number(r.user_id) === Number(currentUser.id) && !r.completed_at && !r.waived
                );
                const dbmVal = ticket.phase1_data?.optical_power_dbm ?? -18.4;
                const isDbmGood = dbmVal >= -24 && dbmVal <= -13;
                const op = getOperationalStatusBadge(ticket);

                return (
                  <div
                    key={ticket.id}
                    onClick={() => setSelectedTicketId(ticket.id)}
                    className={`rounded-2xl p-4 border transition-all cursor-pointer space-y-3 hover:scale-[1.005] ${taskCardClass}`}
                    style={
                      isDark
                        ? {
                            borderColor:
                              op.statusKey === 'rejected'
                                ? 'rgba(244, 63, 94, 0.50)'
                                : op.statusKey === 'review'
                                ? 'rgba(168, 85, 247, 0.40)'
                                : op.statusKey === 'in_progress'
                                ? 'rgba(245, 158, 11, 0.40)'
                                : op.statusKey === 'solved'
                                ? 'rgba(16, 185, 129, 0.40)'
                                : `${accentConfig.primaryHex}45`,
                          }
                        : undefined
                    }
                  >
                    {/* Header: Operational Status Badge + Type + Number */}
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b ${
                        isDark ? 'border-slate-800' : 'border-slate-100'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 font-mono">
                        {/* 4 Status Operasional Utama Sesuai Permintaan */}
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border shadow-2xs ${op.badgeClass}`}
                        >
                          {op.icon}
                          <span>{op.label}</span>
                        </span>

                        <span
                          className={`font-extrabold uppercase text-[11px] ${
                            ticket.type === 'psb'
                              ? isDark
                                ? 'text-cyan-400'
                                : 'text-sky-600'
                              : 'text-rose-400'
                          }`}
                        >
                          {ticket.type === 'psb' ? 'PSB FO' : 'GANGGUAN'}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {ticket.ticket_number}
                        </span>
                        {ticket.type === 'complaint' && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-bold uppercase">
                            {ticket.priority}
                          </span>
                        )}
                      </div>

                      <span
                        className={`font-mono font-bold text-[11px] ${
                          ticket.is_rework || ticket.review_status === 'rework'
                            ? 'text-amber-400'
                            : isQaExpiredTicket(ticket)
                            ? 'text-amber-400'
                            : isNeedsQaReview(ticket)
                            ? 'text-purple-400'
                            : ticket.review_status === 'approved'
                            ? 'text-blue-400'
                            : isDark
                            ? 'text-cyan-300'
                            : 'text-sky-700'
                        }`}
                      >
                        {ticket.lifecycle_label || formatTicketStatusLabel(ticket.status, ticket.review_status, ticket.qa_submitted_at, ticket.phase_2_done)}
                      </span>
                    </div>

                    {/* Customer & Title */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold leading-snug text-slate-900 dark:text-white">
                          {ticket.title}
                        </h3>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="text-slate-800 dark:text-slate-200 font-bold">{ticket.customer_name}</span> ·{' '}
                          <span className="font-mono">{ticket.customer_code}</span>
                        </p>
                      </div>
                      <span
                        className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg border shrink-0 bg-slate-50 dark:bg-[#040b19] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-cyan-300"
                      >
                        {ticket.package_name}
                      </span>
                    </div>

                    {/* Hardware Topology Bar: [ODP] ─── [PORT] ─── [ONT / dBm] */}
                    <div className="p-2.5 rounded-xl border font-mono text-[11px] bg-slate-50 dark:bg-[#030814] border-slate-200/80 dark:border-slate-800/90 text-slate-700 dark:text-slate-300 shadow-inner">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <Radio
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: accentConfig.secondaryHex }}
                          />
                          <span className="font-bold truncate text-slate-900 dark:text-slate-100">{ticket.odp_name}</span>
                        </div>

                        <div className="flex-1 border-t border-dashed border-blue-500/40 mx-1.5" />

                        <div className="px-1.5 py-0.5 rounded bg-blue-500/15 border border-blue-500/30 text-blue-700 dark:text-cyan-300 font-bold shrink-0">
                          PORT #{ticket.odp_port}
                        </div>

                        <div className="flex-1 border-t border-dashed border-blue-500/40 mx-1.5" />

                        <div className="flex items-center gap-1 shrink-0">
                          <Activity
                            className={`w-3.5 h-3.5 ${
                              isDbmGood ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          />
                          <span
                            className={`font-bold tabular-nums ${
                              isDbmGood ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {ticket.phase1_data ? `${dbmVal} dBm` : 'ONT READY'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Address & Direct Actions Toolbar on Each Card */}
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        <MapPin
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: accentConfig.secondaryHex }}
                        />
                        <span className="truncate">{ticket.address}</span>
                      </div>

                      {/* Action Buttons Row */}
                      <div className="flex items-center gap-2 pt-0.5">
                        {/* Primary Sequential Action Button */}
                        {(ticket.status === 'assigned' || ticket.status === 'accepted') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUpdateTicketStatus(ticket.id, 'on_the_way', e);
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                          >
                            <Navigation className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Berangkat ke Lokasi</span>
                          </button>
                        )}

                        {ticket.status === 'on_the_way' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUpdateTicketStatus(ticket.id, 'arrived', e);
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                          >
                            <MapPin className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Tiba di Lokasi</span>
                          </button>
                        )}

                        {(ticket.status === 'arrived' || ticket.status === 'in_progress') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTicketId(ticket.id);
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                          >
                            <Activity className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Input Hasil & TTD BAST</span>
                          </button>
                        )}

                        {ticket.status === 'phase1_completed' && !ticket.phase_2_done && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTicketId(ticket.id);
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                          >
                            <Camera className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Foto GPS (Tahap 2)</span>
                          </button>
                        )}

                        {(ticket.status === 'resolved' ||
                          ticket.review_status === 'pending_qa' ||
                          ticket.review_status === 'needs_review' ||
                          ticket.status === 'review_qa' ||
                          ticket.phase_2_done) &&
                          !isQaValidatedDone(ticket) &&
                          !isQaExpiredTicket(ticket) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedTicketId(ticket.id);
                              }}
                              className="flex-1 py-2 px-3 rounded-xl bg-purple-600/25 border border-purple-500/40 text-purple-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-purple-600/35 transition"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                              <span>Menunggu Validasi QA / Admin</span>
                            </button>
                          )}

                        {isQaExpiredTicket(ticket) && !isQaValidatedDone(ticket) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTicketId(ticket.id);
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-700 transition"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            <span>Lihat Detail WO</span>
                          </button>
                        )}

                        {(ticket.status === 'closed' || ticket.review_status === 'approved') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTicketId(ticket.id);
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-emerald-600/30 transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Lihat Dokumen BAST Resmi</span>
                          </button>
                        )}

                        {/* WhatsApp Pelanggan */}
                        {ticket.phone && (
                          <a
                            href={`https://wa.me/${ticket.phone.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 transition shadow-2xs shrink-0"
                            title="Hubungi Pelanggan via WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        )}

                        {/* Buka Peta */}
                        <a
                          href={
                            ticket.latitude && ticket.longitude
                              ? `https://www.google.com/maps/search/?api=1&query=${ticket.latitude},${ticket.longitude}`
                              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ticket.address)}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-2 rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-500 transition shadow-2xs shrink-0"
                          title="Buka Navigasi Google Maps"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                        </a>

                        {/* Detail Modal Trigger */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTicketId(ticket.id);
                          }}
                          className="py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition shadow-2xs shrink-0"
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Work Order Detail Modal */}
        {selectedTicket && (
          <WorkOrderDetailModal
            workOrder={selectedTicket}
            isOpen={!!selectedTicket}
            onClose={() => setSelectedTicketId(null)}
          />
        )}

        {/* Create Complaint Modal */}
        <CreateComplaintModal
          isOpen={isComplaintModalOpen}
          onClose={() => setIsComplaintModalOpen(false)}
        />

        {/* Customer Directory Modal */}
        <CustomerDirectoryModal
          isOpen={isCustomerDirectoryOpen}
          onClose={() => setIsCustomerDirectoryOpen(false)}
        />
      </div>
    );
  }

  // ============================================================================
  // 2. TAMPILAN BERANDA SALES (JALUR LAPANGAN & AKUISISI PSB CEPAT)
  // ============================================================================
  if (currentUser.role === 'sales') {
    const mySubmissions = salesSubmissions.filter((s) => s.sales_id === currentUser.id);
    const waitingValidationCount = mySubmissions.filter((s) => s.status === 'admin_validation').length;
    const scheduledCount = mySubmissions.filter((s) => s.status === 'scheduled').length;
    const installedCount = mySubmissions.filter((s) => s.status === 'installed').length;
    const mySalesMetric = kpiSales.find((k) => k.user_id === currentUser.id) || kpiSales[0];

    return (
      <div className="space-y-3.5 pb-24">
        {/* Sales Hero Card */}
        <div
          className="rounded-2xl bg-gradient-to-br from-[#0c1a38] via-[#10244c] to-[#081329] text-white p-4 border shadow-xl space-y-3.5"
          style={{
            borderColor: `${accentConfig.primaryHex}55`,
            boxShadow: `0 10px 30px -10px ${accentConfig.glowRgba}`,
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-12 h-12 rounded-xl object-cover border-2"
                style={{ borderColor: accentConfig.secondaryHex }}
              />
              <div>
                <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                  COMMERCIAL SALES · LAPANGAN
                </p>
                <h1 className="text-base font-extrabold text-white">{currentUser.name}</h1>
                <p
                  className="text-xs font-semibold"
                  style={{ color: accentConfig.secondaryHex }}
                >
                  Akuisisi PSB · Skor KPI {mySalesMetric?.total_score || 85}
                </p>
              </div>
            </div>
            <div className="text-right font-mono text-xs">
              <span className="text-slate-400 block text-[10px]">KONVERSI</span>
              <span className="font-extrabold text-emerald-400 text-sm tabular-nums">
                {mySalesMetric?.conversion_rate || 78}%
              </span>
            </div>
          </div>

          {/* Attendance Status Box (Jalur Lapangan field_checkin) */}
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
              todayAttendance?.check_in_at
                ? 'bg-[#040e1f]/90 border-emerald-500/50 text-emerald-100'
                : 'bg-[#1a0f03]/90 border-amber-500/60 text-amber-100 shadow-md'
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                {todayAttendance?.check_in_at ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-emerald-300">Sudah Absen Lapangan</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                    <span className="text-amber-300">Belum Absen Lapangan Hari Ini</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-300 font-mono tabular-nums">
                {todayAttendance?.check_in_at
                  ? `Masuk: ${new Date(todayAttendance.check_in_at).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })} WIB`
                  : 'Selfie + Geotag GPS Lapangan'}
              </p>
            </div>

            <button
              onClick={() => onNavigateTab('absensi')}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer shrink-0 shadow-md active:scale-98"
              style={
                todayAttendance?.check_in_at
                  ? {
                      backgroundColor: '#0F224A',
                      color: '#E2E8F0',
                      border: `1px solid ${accentConfig.primaryHex}55`,
                    }
                  : {
                      background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                      color: '#020617',
                    }
              }
            >
              {todayAttendance?.check_in_at ? 'Detail Absen' : 'Absen Lapangan'}
            </button>
          </div>
        </div>

        {/* Primary High-Impact CTA: Input Pelanggan Baru (PSB) */}
        <button
          onClick={() => onNavigateTab('sales', { salesMode: 'new_form' })}
          className="w-full py-4 px-4 rounded-2xl text-slate-950 font-black text-sm active:scale-98 transition shadow-xl flex items-center justify-between cursor-pointer"
          style={{
            background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
            boxShadow: `0 8px 24px -6px ${accentConfig.glowRgba}`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-xl bg-slate-950/15">
              <UserPlus className="w-5 h-5 stroke-[2.5]" />
            </div>
            <span>+ DAFTARKAN PELANGGAN BARU (PSB)</span>
          </div>
          <ArrowRight className="w-5 h-5 stroke-[2.5]" />
        </button>

        {/* Quick Actions 4 Tiles for Sales */}
        <div className="grid grid-cols-4 gap-2">
          <button
            onClick={() => onNavigateTab('sales', { salesMode: 'new_form' })}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 dark:bg-[#040b19] border border-transparent dark:border-blue-900/50 flex items-center justify-center text-blue-500 dark:text-cyan-400 shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Input PSB</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Baru</span>
          </button>

          <button
            onClick={() => onNavigateTab('sales', { salesMode: 'list' })}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 dark:bg-[#040b19] border border-transparent dark:border-emerald-900/50 flex items-center justify-center text-emerald-500 dark:text-emerald-400 shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Pengajuan</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">
              {mySubmissions.length} Data
            </span>
          </button>

          <button
            onClick={() => setIsCustomerDirectoryOpen(true)}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
            style={{ borderColor: `${accentConfig.primaryHex}35` }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-transparent dark:border-slate-800"
              style={{
                backgroundColor: isDark ? '#040b19' : `${accentConfig.primaryHex}20`,
                color: accentConfig.secondaryHex,
              }}
            >
              <Search className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Cari Data</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Cek Port</span>
          </button>

          <button
            onClick={() => onNavigateTab('absensi')}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 dark:bg-[#040b19] border border-transparent dark:border-amber-900/50 flex items-center justify-center text-amber-500 dark:text-amber-400 shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Absensi</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Kamera</span>
          </button>
        </div>

        {/* Sales Submission Summary Grid */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className={`p-3 rounded-2xl border ${metricCardClass}`}>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              Menunggu Validasi Admin
            </span>
            <span className="text-2xl font-extrabold text-amber-400 font-mono tabular-nums mt-0.5 block">
              {waitingValidationCount}
            </span>
          </div>
          <div className={`p-3 rounded-2xl border ${metricCardClass}`}>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              Dijadwalkan
            </span>
            <span
              className="text-2xl font-extrabold font-mono tabular-nums mt-0.5 block"
              style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
            >
              {scheduledCount}
            </span>
          </div>
          <div className={`p-3 rounded-2xl border ${metricCardClass}`}>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              Terpasang
            </span>
            <span className="text-2xl font-extrabold text-emerald-400 font-mono tabular-nums mt-0.5 block">
              {installedCount}
            </span>
          </div>
        </div>

        {/* Pipeline Pengajuan PSB Terbaru */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Pipeline Pengajuan PSB Terbaru
            </h2>
            <button
              onClick={() => onNavigateTab('sales', { salesMode: 'list' })}
              className="text-xs font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
              style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {mySubmissions.length === 0 ? (
              <div className={`rounded-2xl p-6 text-center border ${taskCardClass}`}>
                <p className="text-sm font-bold">Belum Ada Pengajuan PSB</p>
                <p className="text-xs text-slate-400 mt-1">
                  Klik tombol di atas untuk mendaftarkan pelanggan pertama Anda.
                </p>
              </div>
            ) : (
              mySubmissions.slice(0, 3).map((sub) => (
                <div
                  key={sub.id}
                  onClick={() => onNavigateTab('sales', { salesMode: 'list' })}
                  className={`rounded-2xl p-4 border transition cursor-pointer space-y-2.5 text-xs ${taskCardClass}`}
                >
                  <div
                    className={`flex items-center justify-between pb-2 border-b ${
                      isDark ? 'border-slate-800' : 'border-slate-100'
                    }`}
                  >
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {sub.submission_code} · NIK {sub.nik_masked}
                    </span>
                    <span
                      className={`font-mono font-bold text-[11px] ${
                        sub.status === 'installed'
                          ? 'text-emerald-400'
                          : sub.status === 'scheduled'
                          ? 'text-cyan-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {formatSubmissionStatus(sub.status)}
                    </span>
                  </div>

                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{sub.customer_name}</h3>
                      <p className="text-slate-400 font-mono text-[11px]">{sub.phone}</p>
                    </div>
                    <div className="text-right">
                      <span
                        className="font-bold font-mono"
                        style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
                      >
                        {sub.package_name}
                      </span>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        Rp {sub.package_price.toLocaleString('id-ID')}/bln
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-400 text-[11px] truncate">
                    <MapPin
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: accentConfig.secondaryHex }}
                    />
                    <span className="truncate">{sub.address}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Customer Directory Modal */}
        <CustomerDirectoryModal
          isOpen={isCustomerDirectoryOpen}
          onClose={() => setIsCustomerDirectoryOpen(false)}
        />
      </div>
    );
  }

  // ============================================================================
  // 3. TAMPILAN BERANDA COLLECTOR (JALUR LAPANGAN & KUNJUNGAN PENAGIHAN)
  // ============================================================================
  if (currentUser.role === 'collector') {
    const pendingVisits = collectorVisits.filter((v) => !v.visited_at);
    const completedVisits = collectorVisits.filter((v) => !!v.visited_at);
    const totalPendingDebt = pendingVisits.reduce((sum, v) => sum + v.debt_amount, 0);

    return (
      <div className="space-y-3.5 pb-24">
        <div
          className="rounded-2xl bg-gradient-to-br from-[#0c1a38] via-[#10244c] to-[#081329] text-white p-4 border shadow-xl space-y-3.5"
          style={{
            borderColor: `${accentConfig.primaryHex}55`,
            boxShadow: `0 10px 30px -10px ${accentConfig.glowRgba}`,
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-12 h-12 rounded-xl object-cover border-2"
                style={{ borderColor: accentConfig.secondaryHex }}
              />
              <div>
                <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                  BILLING COLLECTOR · LAPANGAN
                </p>
                <h1 className="text-base font-extrabold text-white">{currentUser.name}</h1>
                <p
                  className="text-xs font-semibold"
                  style={{ color: accentConfig.secondaryHex }}
                >
                  Petugas Penagihan Lapangan
                </p>
              </div>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
              todayAttendance?.check_in_at
                ? 'bg-[#040e1f]/90 border-emerald-500/50 text-emerald-100'
                : 'bg-[#1a0f03]/90 border-amber-500/60 text-amber-100'
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                {todayAttendance?.check_in_at ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-emerald-300">Sudah Check-In Lapangan</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                    <span className="text-amber-300">Belum Check-In Lapangan Hari Ini</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-300 font-mono tabular-nums">
                Jalur Lapangan: Selfie + Geotag GPS
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('absensi')}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer shrink-0 text-slate-950 shadow-md active:scale-98"
              style={{
                background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
              }}
            >
              Check-In
            </button>
          </div>
        </div>

        {/* 4 Quick Actions */}
        <div className="grid grid-cols-4 gap-2">
          <button
            onClick={() => onNavigateTab('sales')}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 dark:bg-[#040b19] border border-transparent dark:border-amber-900/50 flex items-center justify-center text-amber-500 dark:text-amber-400 shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Tagihan</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">
              {pendingVisits.length} Target
            </span>
          </button>

          <button
            onClick={() => setIsCustomerDirectoryOpen(true)}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
            style={{ borderColor: `${accentConfig.primaryHex}35` }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-transparent dark:border-slate-800"
              style={{
                backgroundColor: isDark ? '#040b19' : `${accentConfig.primaryHex}20`,
                color: accentConfig.secondaryHex,
              }}
            >
              <Search className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Cari Data</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Pelanggan</span>
          </button>

          <button
            onClick={() => onNavigateTab('tugas', { workOrdersMode: 'map' })}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 dark:bg-[#040b19] border border-transparent dark:border-cyan-900/50 flex items-center justify-center text-cyan-500 dark:text-cyan-400 shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Peta Lokasi</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Navigasi</span>
          </button>

          <button
            onClick={() => onNavigateTab('absensi')}
            className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 dark:bg-[#040b19] border border-transparent dark:border-emerald-900/50 flex items-center justify-center text-emerald-500 dark:text-emerald-400 shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <span className="text-xs font-extrabold mt-1.5 leading-tight">Absensi</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">Kamera</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className={`p-3 rounded-2xl border ${metricCardClass}`}>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              Target Kunjungan
            </span>
            <span className="text-2xl font-extrabold text-amber-400 font-mono tabular-nums mt-0.5 block">
              {pendingVisits.length}
            </span>
          </div>
          <div className={`p-3 rounded-2xl border ${metricCardClass}`}>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              Sudah Dikunjungi
            </span>
            <span className="text-2xl font-extrabold text-emerald-400 font-mono tabular-nums mt-0.5 block">
              {completedVisits.length}
            </span>
          </div>
          <div className={`p-3 rounded-2xl border ${metricCardClass}`}>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block">
              Total Tunggakan
            </span>
            <span className="text-sm font-extrabold text-rose-400 font-mono tabular-nums mt-1.5 block">
              Rp {(totalPendingDebt / 1000).toFixed(0)}rb
            </span>
          </div>
        </div>

        <button
          onClick={() => onNavigateTab('sales')}
          className="w-full py-4 px-4 rounded-2xl text-slate-950 font-black text-xs transition shadow-lg flex items-center justify-between cursor-pointer active:scale-98"
          style={{
            background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
          }}
        >
          <span>BUKA DAFTAR KUNJUNGAN TAGIHAN PELANGGAN</span>
          <ChevronRight className="w-4 h-4 stroke-[2.5]" />
        </button>

        {/* Customer Directory Modal */}
        <CustomerDirectoryModal
          isOpen={isCustomerDirectoryOpen}
          onClose={() => setIsCustomerDirectoryOpen(false)}
        />
      </div>
    );
  }

  // ============================================================================
  // 3.5. TAMPILAN BERANDA PIC / QA (PENJAMIN MUTU & DISPATCH) DI PWA
  // ============================================================================
  if (currentUser.role === 'qa') {
    const pendingQaTickets = workOrders.filter(isNeedsQaReview);
    const expiredQaTickets = workOrders.filter(isQaExpiredTicket);
    const inProgressTickets = workOrders.filter(
      (wo) => ['accepted', 'on_the_way', 'arrived', 'in_progress'].includes(wo.status)
    );
    const completedTickets = workOrders.filter(isQaValidatedDone);
    const unassignedTickets = workOrders.filter((wo) => wo.status === 'unassigned');
    const breachedSlaTickets = workOrders.filter((wo) => wo.is_sla_breached);

    // Pembantu tampilan kartu antrean QA agar konsisten antara Perlu Tinjauan & Checking Terlewat
    const renderQaTicketCard = (ticket: WorkOrder, variant: 'review' | 'expired') => {
      const isExpiredCard = variant === 'expired' || isQaExpiredTicket(ticket);
      const isDoneOrClosed = isQaValidatedDone(ticket);
      const borderTint = isExpiredCard ? 'rgba(245, 158, 11, 0.35)' : `${accentConfig.primaryHex}35`;

      return (
        <div
          key={ticket.id}
          onClick={() => setSelectedTicketId(ticket.id)}
          className={`p-3.5 rounded-xl border transition cursor-pointer active:scale-98 ${subSurfaceClass}`}
          style={{ borderColor: borderTint }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-mono text-xs font-bold"
              style={{ color: isExpiredCard && !isDark ? '#b45309' : accentConfig.secondaryHex }}
            >
              {ticket.ticket_number}
            </span>
            <div className="flex items-center gap-1.5">
              <QaCountdownBadge
                deadlineAt={ticket.qa_deadline_at}
                isExpired={isExpiredCard}
                bypassedTimeout={ticket.qa_bypassed_timeout}
                reviewStatus={ticket.review_status}
                size="sm"
              />
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded border"
                style={{
                  backgroundColor: `${accentConfig.primaryHex}20`,
                  color: accentConfig.secondaryHex,
                  borderColor: `${accentConfig.primaryHex}40`,
                }}
              >
                {ticket.type === 'psb' ? 'PSB' : 'GANGGUAN'}
              </span>
            </div>
          </div>

          <h3 className={`text-xs font-bold mt-1.5 line-clamp-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {ticket.customer_name} &bull; {ticket.odp_name}
          </h3>
          <p className={`text-[11px] line-clamp-1 mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {ticket.address}
          </p>

          <div className={`mt-2.5 pt-2 border-t flex items-center justify-between text-[11px] ${isDark ? 'border-slate-700/40' : 'border-slate-200'}`}>
            <span className={`font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Tim:{' '}
              <strong className={isDark ? 'text-slate-200' : 'text-slate-900'}>
                {ticket.assigned_team_name || (ticket.assigned_team_id ? `Tim #${ticket.assigned_team_id}` : 'Teknisi Lapangan')}
              </strong>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedTicketId(ticket.id);
              }}
              className={`px-2.5 py-1 rounded-lg font-bold text-[10px] flex items-center gap-1 cursor-pointer transition shadow-xs ${
                isExpiredCard || isDoneOrClosed
                  ? isDark
                    ? 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-800 border border-slate-300 hover:bg-slate-200'
                  : 'text-white'
              }`}
              style={
                !isExpiredCard && !isDoneOrClosed
                  ? {
                      background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                    }
                  : undefined
              }
            >
              {isExpiredCard || isDoneOrClosed ? (
                <>
                  <Eye className={`w-3 h-3 ${isDark ? 'text-slate-300' : 'text-slate-600'}`} />
                  <span>Lihat Detail WO</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3 h-3" />
                  <span>Periksa &amp; Validasi</span>
                </>
              )}
            </button>
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-3.5 pb-24">
        {/* Header Hero QA / PIC */}
        <div
          className="rounded-2xl text-white p-4 border shadow-xl space-y-3.5"
          style={{
            background: isDark
              ? 'linear-gradient(135deg, #0c1a38 0%, #10244c 50%, #081329 100%)'
              : 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
            borderColor: `${accentConfig.primaryHex}55`,
            boxShadow: `0 10px 30px -10px ${accentConfig.glowRgba}`,
            color: isDark ? '#ffffff' : '#0f172a',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-12 h-12 rounded-xl object-cover border-2"
                  style={{ borderColor: accentConfig.secondaryHex }}
                />
                <span
                  className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded text-[9px] font-mono font-extrabold uppercase shadow-xs"
                  style={{
                    backgroundColor: accentConfig.primaryHex,
                    color: '#ffffff',
                  }}
                >
                  QA/PIC
                </span>
              </div>
              <div>
                <p
                  className="text-[10px] font-mono uppercase tracking-wider"
                  style={{ color: accentConfig.secondaryHex }}
                >
                  PENJAMINAN MUTU (QA / PIC)
                </p>
                <h1 className="text-base font-extrabold">{currentUser.name}</h1>
                <p
                  className="text-xs font-semibold mt-0.5"
                  style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
                >
                  Validasi Bukti &amp; Kendali Mutu Operasional
                </p>
              </div>
            </div>

            <div className="text-right font-mono text-xs shrink-0">
              <span
                className="block text-[10px]"
                style={{ color: accentConfig.secondaryHex }}
              >
                Portal PWA
              </span>
              <span className={`font-semibold tabular-nums ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                Sinkron Pusat
              </span>
            </div>
          </div>

          {/* Attendance Status Bar for QA */}
          <div
            className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
              todayAttendance?.check_in_at
                ? 'bg-[#040e1f]/90 border-emerald-500/50 text-emerald-100'
                : 'bg-[#1a0f03]/90 border-amber-500/60 text-amber-100'
            }`}
          >
            <div>
              <p className="text-xs font-bold text-white">
                {todayAttendance?.check_in_at
                  ? 'Status: Hadir Bertugas Hari Ini'
                  : 'Status: Belum Melakukan Absensi Hadir'}
              </p>
              <p className="text-[11px] opacity-80 mt-0.5">
                {todayAttendance?.check_in_at
                  ? `Jam Masuk: ${new Date(todayAttendance.check_in_at).toLocaleTimeString('id-ID')} WIB`
                  : 'Lakukan absensi untuk memulai shift verifikasi mutu'}
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('absensi')}
              className="px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition shrink-0 cursor-pointer shadow-md"
              style={{
                background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                color: '#ffffff',
              }}
            >
              Buka Absen
            </button>
          </div>
        </div>

        {/* 4 Synchronized Operational Metric Stat Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div
            onClick={() => onNavigateTab('tugas', { workOrdersFilter: 'needs_review' })}
            className={`p-3.5 rounded-2xl border transition cursor-pointer active:scale-98 ${metricCardClass}`}
            style={
              pendingQaTickets.length > 0
                ? {
                    borderColor: `${accentConfig.primaryHex}66`,
                    backgroundColor: `${accentConfig.primaryHex}15`,
                  }
                : undefined
            }
          >
            <div className="flex items-center justify-between">
              <span
                className="text-[11px] font-semibold"
                style={{ color: accentConfig.secondaryHex }}
              >
                Perlu Tinjauan QA
              </span>
              <ShieldCheck
                className="w-4 h-4"
                style={{ color: accentConfig.secondaryHex }}
              />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{pendingQaTickets.length}</span>
              <span
                className="text-[10px]"
                style={{ color: accentConfig.secondaryHex }}
              >
                Tiket Siap Periksa
              </span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">
              {expiredQaTickets.length > 0
                ? `${expiredQaTickets.length} Terlewat (Dialihkan Admin)`
                : 'Wajib sebelum Solved'}
            </span>
          </div>

          <div
            onClick={() => onNavigateTab('tugas', { workOrdersFilter: 'all' })}
            className={`p-3.5 rounded-2xl border transition cursor-pointer active:scale-98 ${metricCardClass}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-cyan-400">Dikerjakan Tim</span>
              <Activity className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{inProgressTickets.length}</span>
              <span className="text-[10px] text-slate-400">Di Lapangan</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">Pantau pengerjaan aktif</span>
          </div>

          <div
            onClick={() => onNavigateTab('tugas', { workOrdersFilter: 'submitted' })}
            className={`p-3.5 rounded-2xl border transition cursor-pointer active:scale-98 ${metricCardClass}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-400">Selesai Hari Ini</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{completedTickets.length}</span>
              <span className="text-[10px] text-emerald-400">Tervalidasi</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">BAST &amp; SOP Terpenuhi</span>
          </div>

          <div
            onClick={() =>
              onNavigateTab('tugas', {
                workOrdersFilter: expiredQaTickets.length > 0 ? 'expired' : 'all',
              })
            }
            className={`p-3.5 rounded-2xl border transition cursor-pointer active:scale-98 ${metricCardClass}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-400">
                {expiredQaTickets.length > 0 ? 'Checking Terlewat' : 'Belum Ditugaskan'}
              </span>
              <AlertCircle className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {expiredQaTickets.length > 0 ? expiredQaTickets.length : unassignedTickets.length}
              </span>
              <span className="text-[10px] text-amber-400">
                {expiredQaTickets.length > 0 ? 'Dialihkan ke Admin' : 'Antrean Tiket'}
              </span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">
              {expiredQaTickets.length > 0
                ? 'Melewati batas 15 menit QA'
                : breachedSlaTickets.length > 0
                ? `${breachedSlaTickets.length} Melanggar SLA`
                : 'SLA Normal'}
            </span>
          </div>
        </div>

        {/* Status Kesiapan Tim Teknisi Hari Ini (Round-Robin Synchronized with Absensi) */}
        <div className={`rounded-2xl p-4 border space-y-3 ${taskCardClass}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                <Users className="w-4 h-4" style={{ color: accentConfig.secondaryHex }} />
                <span>Kesiapan Tim Teknisi (Berdasarkan Absensi)</span>
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Round Robin hanya menugaskan ke tim yang minimal 1 anggotanya telah absen hadir hari ini.
              </p>
            </div>
          </div>

          <div
            className={`grid grid-cols-2 gap-2 pt-2.5 border-t text-xs ${
              isDark ? 'border-slate-800' : 'border-slate-100'
            }`}
          >
            {teams.map((t) => {
              const ready = isTeamReady(t.id);
              return (
                <div
                  key={t.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between ${subSurfaceClass}`}
                >
                  <div>
                    <span className={`font-bold block ${isDark ? 'text-white' : 'text-slate-900'}`}>{t.name}</span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {ready.presentCount}/2 Personil Hadir
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                      ready.isReady
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-500/15 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {ready.isReady ? 'SIAP' : 'OFF'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Antrean Utama: Tiket Aktif Perlu Tinjauan Mutu QA/PIC */}
        <div className={`rounded-2xl p-4 border space-y-3 ${taskCardClass}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: accentConfig.primaryHex }}
              />
              <h2 className={`text-xs font-extrabold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Antrean Perlu Tinjauan QA ({pendingQaTickets.length})
              </h2>
            </div>
            <button
              onClick={() => onNavigateTab('tugas', { workOrdersFilter: 'needs_review' })}
              className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              style={{ color: accentConfig.secondaryHex }}
            >
              Lihat Semua
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {pendingQaTickets.length === 0 ? (
            <div
              className="text-center py-6 px-4 rounded-xl space-y-1.5 border"
              style={{
                borderColor: `${accentConfig.primaryHex}30`,
                backgroundColor: `${accentConfig.primaryHex}10`,
              }}
            >
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Tidak Ada Tiket Perlu Tinjauan
              </p>
              <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {expiredQaTickets.length > 0
                  ? `Tidak ada tiket aktif menunggu tinjauan QA. Ada ${expiredQaTickets.length} tiket dengan checking terlewat yang dialihkan ke Admin.`
                  : 'Tidak ada tiket yang menunggu tinjauan QA/PIC saat ini.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingQaTickets.map((ticket) => renderQaTicketCard(ticket, 'review'))}
            </div>
          )}
        </div>

        {/* Daftar Terpisah: Checking QA Terlewat (Dialihkan Otomatis ke Admin) */}
        {expiredQaTickets.length > 0 && (
          <div className={`rounded-2xl p-4 border space-y-3 ${taskCardClass}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <h2 className={`text-xs font-extrabold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Checking QA Terlewat ({expiredQaTickets.length})
                </h2>
              </div>
              <button
                onClick={() => onNavigateTab('tugas', { workOrdersFilter: 'expired' })}
                className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer text-amber-500 hover:text-amber-400"
              >
                Lihat Terlewat
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Melewati batas waktu pengecekan 15 menit. Akses validasi QA ditutup dan tiket diteruskan ke Admin untuk penutupan BAST.
            </p>
            <div className="space-y-2.5">
              {expiredQaTickets.map((ticket) => renderQaTicketCard(ticket, 'expired'))}
            </div>
          </div>
        )}

        {/* Selected Work Order Modal */}
        {selectedTicket && (
          <WorkOrderDetailModal
            workOrder={selectedTicket}
            isOpen={!!selectedTicket}
            onClose={() => setSelectedTicketId(null)}
          />
        )}
      </div>
    );
  }

  // ============================================================================
  // 4. TAMPILAN BERANDA ADMIN / CS / SUPERADMIN DI PWA
  // ============================================================================
  return (
    <div className="space-y-3.5 pb-24">
      <div
        className="rounded-2xl bg-gradient-to-br from-[#0c1a38] via-[#10244c] to-[#081329] text-white p-4 border shadow-xl space-y-3.5"
        style={{
          borderColor: `${accentConfig.primaryHex}55`,
          boxShadow: `0 10px 30px -10px ${accentConfig.glowRgba}`,
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-12 h-12 rounded-xl object-cover border-2"
              style={{ borderColor: accentConfig.secondaryHex }}
            />
            <div>
              <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                PORTAL LAPANGAN
              </p>
              <h1 className="text-base font-extrabold text-white">{currentUser.name}</h1>
              <p
                className="text-xs font-semibold capitalize"
                style={{ color: accentConfig.secondaryHex }}
              >
                Peran: {currentUser.role}
              </p>
            </div>
          </div>
        </div>

        {/* Attendance Status */}
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
            todayAttendance?.check_in_at
              ? 'bg-[#040e1f]/90 border-emerald-500/50 text-emerald-100'
              : 'bg-[#1a0f03]/90 border-amber-500/60 text-amber-100'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-white">
              {todayAttendance?.check_in_at
                ? 'Sudah Absen Masuk Hari Ini'
                : 'Belum Absen Masuk Hari Ini'}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Radius kantor ≤50m & terhubung jaringan.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('absensi')}
            className="px-4 py-2 rounded-xl text-slate-950 font-extrabold text-xs transition shrink-0 cursor-pointer shadow-md"
            style={{
              background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
            }}
          >
            Buka Absen
          </button>
        </div>
      </div>

      {/* 4 Quick Actions for Admin / CS */}
      <div className="grid grid-cols-4 gap-2">
        <button
          onClick={() => setIsComplaintModalOpen(true)}
          className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
        >
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 dark:bg-[#040b19] border border-transparent dark:border-rose-900/50 flex items-center justify-center text-rose-500 dark:text-rose-400 shrink-0">
            <Plus className="w-5 h-5" />
          </div>
          <span className="text-xs font-extrabold mt-1.5 leading-tight">Buat Tiket</span>
          <span className="text-[10px] text-slate-400 font-mono mt-0.5">Gangguan</span>
        </button>

        <button
          onClick={() => setIsCustomerDirectoryOpen(true)}
          className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
          style={{ borderColor: `${accentConfig.primaryHex}35` }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-transparent dark:border-slate-800"
            style={{
              backgroundColor: isDark ? '#040b19' : `${accentConfig.primaryHex}20`,
              color: accentConfig.secondaryHex,
            }}
          >
            <Search className="w-5 h-5" />
          </div>
          <span className="text-xs font-extrabold mt-1.5 leading-tight">Direktori</span>
          <span className="text-[10px] text-slate-400 font-mono mt-0.5">Pelanggan</span>
        </button>

        <button
          onClick={() => onNavigateTab('absensi')}
          className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
        >
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 dark:bg-[#040b19] border border-transparent dark:border-cyan-900/50 flex items-center justify-center text-cyan-500 dark:text-cyan-400 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <span className="text-xs font-extrabold mt-1.5 leading-tight">Absensi</span>
          <span className="text-[10px] text-slate-400 font-mono mt-0.5">Personil</span>
        </button>

        <button
          onClick={() => onNavigateTab('profil')}
          className={`p-3 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer active:scale-97 ${quickActionTileClass}`}
        >
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 dark:bg-[#040b19] border border-transparent dark:border-blue-900/50 flex items-center justify-center text-blue-500 dark:text-blue-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="text-xs font-extrabold mt-1.5 leading-tight">Pengaturan</span>
          <span className="text-[10px] text-slate-400 font-mono mt-0.5">Akun</span>
        </button>
      </div>

      {/* Status Kesiapan Tim Teknisi Lapangan */}
      <div className={`rounded-2xl p-4 border space-y-3 ${taskCardClass}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-4 h-4" style={{ color: accentConfig.secondaryHex }} />
              <span>Status Kesiapan Tim Teknisi (Round-Robin)</span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Tim berstatus SIAP saat minimal 1 teknisi hadir di kantor.
            </p>
          </div>
        </div>

        <div
          className={`grid grid-cols-2 gap-2 pt-2.5 border-t text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          {teams.map((t) => {
            const ready = isTeamReady(t.id);
            return (
              <div
                key={t.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between ${subSurfaceClass}`}
              >
                <div>
                  <span className="font-bold block">{t.name}</span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {ready.presentCount}/2 Anggota Hadir
                  </span>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    ready.isReady
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-slate-500/15 text-slate-400'
                  }`}
                >
                  {ready.isReady ? 'SIAP' : 'OFF'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <CreateComplaintModal
        isOpen={isComplaintModalOpen}
        onClose={() => setIsComplaintModalOpen(false)}
      />

      <CustomerDirectoryModal
        isOpen={isCustomerDirectoryOpen}
        onClose={() => setIsCustomerDirectoryOpen(false)}
      />
    </div>
  );
};
