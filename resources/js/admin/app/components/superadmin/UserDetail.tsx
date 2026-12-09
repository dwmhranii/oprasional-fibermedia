import React, { useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Shield,
  Clock,
  Calendar,
  Activity,
  AlertCircle,
  RefreshCw,
  Edit,
  KeyRound,
  Ban,
  CheckCircle2,
  Sparkles,
  Lock,
  Copy,
  Check,
  X,
  FileText,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';

import { DetailLayout, DetailTab } from '../../../../shared/ui/DetailLayout';
import { StatusBadge } from '../../../../shared/ui/StatusBadge';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { apiClient, ApiError } from '../../lib/api';
import { userToFrontend } from '../../lib/mappers';
import { formatDate } from '../../lib/formatters';
import { useAuth } from '../../context/AuthContext';

export const UserDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();

  const canManageUsers = can('users.manage') || can('users.edit');

  const [activeTab, setActiveTab] = useState<string>('profile');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [editForm, setEditForm] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    role: 'sales',
    status: 'active',
  });

  const [passwordForm, setPasswordForm] = useState({
    password: '',
    password_confirmation: '',
  });

  // Query specific user
  const {
    data: user,
    isLoading: isUserLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['users', 'detail', id],
    queryFn: async () => {
      try {
        const response = await apiClient.get<any>(`/users/${id}`);
        return userToFrontend(response);
      } catch {
        const response = await apiClient.get<any>('/users?per_page=100');
        const list = (response.data || []).map(userToFrontend);
        const matched = list.find((u: any) => String(u.id) === String(id));
        if (!matched) throw new Error('Pengguna tidak ditemukan.');
        return matched;
      }
    },
    enabled: !!id,
  });

  // Query activity history for this user
  const { data: auditLogs = [], isLoading: isAuditLoading, refetch: refetchAudit } = useQuery({
    queryKey: ['auditLogs', 'user', id],
    queryFn: async () => {
      try {
        const res = await apiClient.get<any>(`/audit-logs?causer_id=${id}`);
        return res.data || res.items || (Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn('Failed to fetch user audit logs:', err);
        return [];
      }
    },
    enabled: !!id,
  });

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    toast.success(`${label} berhasil disalin!`);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleOpenEditModal = () => {
    if (!user) return;
    setEditForm({
      name: user.nama_lengkap || user.name || '',
      username: user.username || '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role || 'sales',
      status: user.status || 'active',
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setIsSubmitting(true);
    try {
      await apiClient.put(`/users/${id}`, editForm);
      toast.success('Profil pengguna berhasil diperbarui!');
      setShowEditModal(false);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui profil pengguna.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.password !== passwordForm.password_confirmation) {
      toast.error('Konfirmasi password tidak cocok.');
      return;
    }
    if (!id) return;
    setIsSubmitting(true);
    try {
      await apiClient.put(`/users/${id}/password`, {
        password: passwordForm.password,
        password_confirmation: passwordForm.password_confirmation,
      });
      toast.success('Password berhasil direset!');
      setShowPasswordModal(false);
      setPasswordForm({ password: '', password_confirmation: '' });
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mereset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!user || !id) return;
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    try {
      await apiClient.patch(`/users/${id}/status`, { status: newStatus });
      toast.success(`Akun berhasil di-${newStatus === 'active' ? 'aktifkan' : 'nonaktifkan'}`);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengubah status pengguna.');
    }
  };

  if (isUserLoading) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3" />
        <p className="text-xs text-muted-foreground">Memuat profil staf pengguna...</p>
      </div>
    );
  }

  if (isError || !user) {
    if (error instanceof ApiError && error.status === 403) {
      return <Navigate to="/403" replace />;
    }
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <AlertCircle className="w-10 h-10 text-destructive mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-foreground">Pengguna Tidak Ditemukan</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Data pengguna tidak ditemukan di server atau telah dihapus.
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate('/access/users')}>
          Kembali ke Daftar Staf
        </Button>
      </div>
    );
  }

  const tabs: DetailTab[] = [
    { id: 'profile', label: 'Profil Staf', icon: User },
    { id: 'permissions', label: 'Peran & Hak Akses', icon: Shield },
    { id: 'activity', label: 'Riwayat & Audit Log', icon: Clock, badge: auditLogs.length || undefined },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <DetailLayout
        header={{
          breadcrumbs: [
            { label: 'Dasbor', onClick: () => navigate('/dashboard') },
            { label: 'Pengaturan' },
            { label: 'Pengguna & Hak Akses', onClick: () => navigate('/access/users') },
            { label: user.nama_lengkap || user.name || user.username },
          ],
          title: user.nama_lengkap || user.name || user.username,
          idBadge: `@${user.username}`,
          statusBadge: (
            <StatusBadge
              status={user.status}
              label={user.status === 'active' ? 'Aktif' : 'Nonaktif'}
              variant={user.status === 'active' ? 'success' : 'default'}
            />
          ),
          slaBadge: (
            <Badge variant="outline" className="text-xs uppercase font-mono tracking-wider">
              {user.role}
            </Badge>
          ),
          actions: (
            <div className="flex flex-wrap items-center gap-2">
              {canManageUsers && (
                <>
                  <Button
                    onClick={handleOpenEditModal}
                    size="sm"
                    className="text-xs h-8 font-semibold"
                  >
                    <Edit className="w-3.5 h-3.5 mr-1" />
                    Edit Profil
                  </Button>

                  <Button
                    onClick={() => setShowPasswordModal(true)}
                    variant="outline"
                    size="sm"
                    className="text-xs h-8 border-border bg-card text-foreground"
                  >
                    <KeyRound className="w-3.5 h-3.5 mr-1 text-primary" />
                    Reset Password
                  </Button>

                  <Button
                    onClick={handleToggleStatus}
                    variant="outline"
                    size="sm"
                    className={`text-xs h-8 font-semibold ${
                      user.status === 'active'
                        ? 'text-amber-600 border-amber-300 dark:border-amber-800'
                        : 'text-emerald-600 border-emerald-300 dark:border-emerald-800'
                    }`}
                  >
                    {user.status === 'active' ? (
                      <>
                        <Ban className="w-3.5 h-3.5 mr-1" /> Nonaktifkan
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Aktifkan
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          ),
        }}
        summaryCards={
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Peran Akses
              </span>
              <p className="text-sm font-bold text-foreground mt-1 uppercase">
                {user.role}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Level akses sistem
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Alamat Email
              </span>
              <p className="text-sm font-bold text-foreground mt-1 truncate">
                {user.email || '-'}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Kredensial login utama
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Nomor Telepon
              </span>
              <p className="text-sm font-bold font-mono text-foreground mt-1 truncate">
                {user.phone || '-'}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Kontak operasional
              </p>
            </div>

            <div className="bg-card p-4 rounded-xl border border-border shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                ID Staf Internal
              </span>
              <p className="text-sm font-bold font-mono text-primary mt-1">
                #{user.id}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Database identifier
              </p>
            </div>
          </div>
        }
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      >
        {/* TAB 1: PROFIL */}
        {activeTab === 'profile' && (
          <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
              <User className="w-4 h-4 text-primary" />
              <span>Detail Akun & Identitas Pengguna</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-border bg-accent/20">
                <span className="text-muted-foreground block text-[11px] font-semibold uppercase">
                  Nama Lengkap
                </span>
                <p className="font-bold text-foreground text-sm mt-1">
                  {user.nama_lengkap || user.name || '-'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-border bg-accent/20">
                <span className="text-muted-foreground block text-[11px] font-semibold uppercase">
                  Username
                </span>
                <p className="font-bold font-mono text-foreground text-sm mt-1">
                  @{user.username}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-border bg-accent/20">
                <span className="text-muted-foreground block text-[11px] font-semibold uppercase">
                  Alamat Email
                </span>
                <div className="flex items-center justify-between mt-1">
                  <p className="font-semibold text-foreground flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-primary" />
                    {user.email || '-'}
                  </p>
                  {user.email && (
                    <button
                      onClick={() => handleCopy(user.email, 'Email')}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {copiedText === user.email ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-border bg-accent/20">
                <span className="text-muted-foreground block text-[11px] font-semibold uppercase">
                  Nomor Telepon
                </span>
                <div className="flex items-center justify-between mt-1">
                  <p className="font-semibold text-foreground flex items-center gap-1.5 font-mono">
                    <Phone className="w-3.5 h-3.5 text-primary" />
                    {user.phone || '-'}
                  </p>
                  {user.phone && user.phone !== '-' && (
                    <button
                      onClick={() => handleCopy(user.phone, 'Nomor Telepon')}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {copiedText === user.phone ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: HAK AKSES */}
        {activeTab === 'permissions' && (
          <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4 text-xs">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
              <Shield className="w-4 h-4 text-purple-600" />
              <span>Matriks Hak Akses Granular (Spatie Permissions)</span>
            </h4>

            {user.permissions && user.permissions.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {user.permissions.map((perm: string) => (
                  <Badge
                    key={perm}
                    variant="outline"
                    className="font-mono text-xs border-border bg-accent/40 text-foreground py-1 px-2.5 rounded-lg"
                  >
                    ✓ {perm}
                  </Badge>
                ))}
              </div>
            ) : (
              <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 text-xs text-foreground flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Izin Standar Peran ({user.role?.toUpperCase()})</p>
                  <p className="text-muted-foreground mt-0.5">
                    Staf ini menggunakan hak akses bawaan untuk peran{' '}
                    <span className="font-semibold text-foreground">{user.role}</span>. Tidak ada izin khusus yang dikesampingkan secara individual.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AUDIT LOG */}
        {activeTab === 'activity' && (
          <div className="p-5 rounded-2xl border border-border bg-card shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Riwayat Aktivitas & Jejak Audit Staf ({auditLogs.length})</span>
              </h4>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetchAudit()}
                disabled={isAuditLoading}
                className="h-8 text-xs border-border"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isAuditLoading ? 'animate-spin' : ''}`} />
                Muat Ulang
              </Button>
            </div>

            {auditLogs.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground text-xs">
                Belum ada log aktivitas yang tercatat untuk staf ini.
              </div>
            ) : (
              <div className="space-y-3">
                {auditLogs.map((log: any, idx: number) => (
                  <div
                    key={log.id || idx}
                    className="p-3.5 rounded-xl border border-border bg-background flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-foreground">{log.description || log.event || 'Aksi Sistem'}</p>
                      <p className="text-muted-foreground text-[11px] font-mono">
                        {log.subject_type ? `${log.subject_type} #${log.subject_id || ''}` : '-'}
                      </p>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDate(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </DetailLayout>
    </div>
  );
};

export default UserDetail;
