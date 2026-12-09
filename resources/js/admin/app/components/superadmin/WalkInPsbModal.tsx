import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Checkbox } from '../ui/checkbox';
import { Badge } from '../ui/badge';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  User,
  Phone,
  MapPin,
  Wifi,
  Layers,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Loader2,
  ShieldAlert,
  Lock,
  ExternalLink,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../lib/formatters';

interface WalkInPsbModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export const WalkInPsbModal: React.FC<WalkInPsbModalProps> = ({
  open,
  onOpenChange,
  onSuccess,
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Form Fields State
  const [name, setName] = useState('');
  const [nik, setNik] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Kota Malang');
  const [district, setDistrict] = useState('');
  const [village, setVillage] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [packageId, setPackageId] = useState('');
  const [odpId, setOdpId] = useState('');
  const [notes, setNotes] = useState('');

  // Duplicate / Blacklist Search States
  const [duplicateCategory, setDuplicateCategory] = useState<'idle' | 'checking' | 'safe' | 'duplicate_warning' | 'blacklisted'>('idle');
  const [matchedCustomer, setMatchedCustomer] = useState<any>(null);
  const [duplicateMessage, setDuplicateMessage] = useState('');
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);
  const [overrideBlacklist, setOverrideBlacklist] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');

  // Check if current user is Superadmin
  const isSuperadmin = Boolean(
    user?.role?.toLowerCase() === 'superadmin' ||
    user?.role?.toLowerCase() === 'super admin' ||
    (Array.isArray(user?.roles) &&
      user.roles.some((r: any) => {
        const rName = (typeof r === 'string' ? r : r?.name || '').toLowerCase();
        return rName === 'superadmin' || rName === 'super admin';
      }))
  );

  // Reset form when modal opens
  useEffect(() => {
    if (open) {
      setName('');
      setNik('');
      setPhone('');
      setEmail('');
      setAddress('');
      setCity('Kota Malang');
      setDistrict('');
      setVillage('');
      setLatitude('');
      setLongitude('');
      setPackageId('');
      setOdpId('');
      setNotes('');
      setDuplicateCategory('idle');
      setMatchedCustomer(null);
      setDuplicateMessage('');
      setDuplicateConfirmed(false);
      setOverrideBlacklist(false);
      setOverrideReason('');
    }
  }, [open]);

  // Fetch Packages Master
  const { data: packagesData } = useQuery({
    queryKey: ['packages', 'walkin', 'list'],
    queryFn: async () => {
      try {
        const res = await apiClient.get<any>('/packages?per_page=100');
        return res?.data || res || [];
      } catch {
        return [];
      }
    },
    enabled: open,
  });

  // Fetch ODP Master with Port Capacities
  const { data: odpsData } = useQuery({
    queryKey: ['odps', 'walkin', 'list'],
    queryFn: async () => {
      try {
        const res = await apiClient.get<any>('/odps?per_page=100');
        return res?.data || res || [];
      } catch {
        return [];
      }
    },
    enabled: open,
  });

  // Real-time Auto-Search Trigger (NIK 16 digits or Phone blur/debounce)
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const performDuplicateCheck = async (nikToCheck: string, phoneToCheck: string) => {
    const cleanNik = nikToCheck.replace(/\D/g, '');
    const cleanPhone = phoneToCheck.replace(/\D/g, '');

    // Wajib ada minimal NIK 16 digit ATAU no HP minimal 9 digit
    if (cleanNik.length !== 16 && cleanPhone.length < 9) {
      setDuplicateCategory('idle');
      setMatchedCustomer(null);
      return;
    }

    setDuplicateCategory('checking');

    try {
      const res = await apiClient.post<any>('/customers/check-duplicate', {
        nik: cleanNik,
        phone: cleanPhone,
      });

      const cat = res?.category || res?.data?.category || (res?.has_duplicate ? 'duplicate_warning' : 'safe');
      const matched = res?.matched_customer || res?.data?.matched_customer || null;
      const msg = res?.message || res?.data?.message || '';

      setDuplicateCategory(cat);
      setMatchedCustomer(matched);
      setDuplicateMessage(msg);
    } catch {
      // Fallback
      setDuplicateCategory('idle');
    }
  };

  const handleNikChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    setNik(digits);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      performDuplicateCheck(digits, phone);
    }, 300);
  };

  const handlePhoneChange = (val: string) => {
    setPhone(val);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      performDuplicateCheck(nik, val);
    }, 400);
  };

  // Submit Mutation
  const walkInMutation = useMutation({
    mutationFn: async (payload: any) => {
      return apiClient.post('/psb/walk-in', payload);
    },
    onSuccess: (data: any) => {
      toast.success('Pendaftaran PSB Walk-in Berhasil!', {
        description: data?.message || 'Tiket PSB dan Provisi otomatis diterbitkan (Auto-ACC).',
      });
      queryClient.invalidateQueries({ queryKey: ['adminProvisionings'] });
      queryClient.invalidateQueries({ queryKey: ['adminSubmissions'] });
      queryClient.invalidateQueries({ queryKey: ['adminCustomers'] });
      queryClient.invalidateQueries({ queryKey: ['adminTasks'] });
      onOpenChange(false);
      onSuccess?.();
    },
    onError: (err: any) => {
      const errMsg = err?.response?.data?.message || err?.message || 'Gagal menyimpan pendaftaran Walk-in.';
      toast.error('Gagal Menyimpan PSB', { description: errMsg });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error('Validasi Gagal', { description: 'Nama Lengkap wajib diisi.' });
      return;
    }

    if (nik.length !== 16) {
      toast.error('Validasi Gagal', { description: 'NIK harus tepat 16 digit angka.' });
      return;
    }

    if (!phone.trim()) {
      toast.error('Validasi Gagal', { description: 'Nomor Telepon wajib diisi.' });
      return;
    }

    if (!address.trim()) {
      toast.error('Validasi Gagal', { description: 'Alamat Pemasangan Lengkap wajib diisi.' });
      return;
    }

    // Constraint Duplikat / Blacklist
    if (duplicateCategory === 'blacklisted') {
      if (!isSuperadmin) {
        toast.error('Pendaftaran Terkunci', {
          description: 'Pelanggan memiliki catatan tunggakan/blacklist. Hanya Superadmin yang dapat melakukan override.',
        });
        return;
      }
      if (!overrideBlacklist || !overrideReason.trim()) {
        toast.error('Override Diperlukan', {
          description: 'Centang kotak override persetujuan dan tuliskan alasan tertulis.',
        });
        return;
      }
    }

    if (duplicateCategory === 'duplicate_warning' && !duplicateConfirmed) {
      toast.error('Konfirmasi Diperlukan', {
        description: 'Silakan periksa data duplikat dan centang kotak persetujuan pendaftaran baru.',
      });
      return;
    }

    const payload = {
      name: name.trim(),
      nik: nik.trim(),
      phone: phone.trim(),
      email: email.trim() || null,
      address: address.trim(),
      city: city.trim(),
      district: district.trim() || 'Kepanjen',
      village: village.trim() || null,
      province: 'Jawa Timur',
      latitude: latitude ? parseFloat(latitude) : null,
      longitude: longitude ? parseFloat(longitude) : null,
      package_id: packageId ? parseInt(packageId, 10) : null,
      odp_id: odpId ? parseInt(odpId, 10) : null,
      notes: notes.trim() || null,
      duplicate_confirmed: duplicateConfirmed,
      override_blacklist: overrideBlacklist,
      override_reason: overrideReason.trim() || null,
    };

    walkInMutation.mutate(payload);
  };

  // Determine if Save button is disabled
  const isSubmitDisabled =
    walkInMutation.isPending ||
    duplicateCategory === 'checking' ||
    nik.length !== 16 ||
    (duplicateCategory === 'blacklisted' && (!isSuperadmin || !overrideBlacklist || !overrideReason.trim())) ||
    (duplicateCategory === 'duplicate_warning' && !duplicateConfirmed);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold">Pendaftaran PSB Baru (Walk-in Kantor)</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Pintu masuk pendaftaran langsung di kantor. Sistem menerapkan <strong>Auto-ACC</strong> dan langsung menerbitkan Tiket PSB serta Provisi.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Section 1: Identitas & Auto-Search Duplikat */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <User className="w-4 h-4 text-indigo-600" /> Identitas Calon Pelanggan & Validasi NIK
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">
                  Nama Lengkap <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama sesuai KTP"
                  className="h-9 text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">
                    NIK (16 Digit) <span className="text-red-500">*</span>
                  </Label>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      nik.length === 16
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-500 dark:text-amber-400'
                    }`}
                  >
                    {nik.length}/16
                  </span>
                </div>
                <div className="relative">
                  <Input
                    value={nik}
                    onChange={(e) => handleNikChange(e.target.value)}
                    placeholder="3507xxxxxxxxxxxx"
                    maxLength={16}
                    className="h-9 text-xs font-mono pr-8"
                    required
                  />
                  {duplicateCategory === 'checking' && (
                    <Loader2 className="w-4 h-4 text-indigo-600 animate-spin absolute right-2.5 top-2.5" />
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground">Wajib 16 digit numerik untuk deteksi blacklist.</p>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">
                  Nomor Telepon / WhatsApp <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="h-9 text-xs font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Email (Opsional)</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pelanggan@email.com"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* VISUALISASI HASIL AUTO-SEARCH DUPLIKAT & BLACKLIST */}
            {duplicateCategory === 'safe' && (
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">{duplicateMessage || '✓ NIK dan Nomor Telepon belum pernah terdaftar.'}</span>
              </div>
            )}

            {duplicateCategory === 'duplicate_warning' && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-bold">Peringatan: Duplikat Terdaftar (Tanpa Tunggakan)</strong>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300">
                      Calon pelanggan ini memiliki data yang cocok dengan pelanggan lain yang berstatus normal:
                    </p>
                  </div>
                </div>

                {matchedCustomer && (
                  <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-900/60 text-xs grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-muted-foreground block text-[10px]">Nama Pelanggan:</span>
                      <strong className="text-slate-800 dark:text-slate-100">{matchedCustomer.name} ({matchedCustomer.customer_code})</strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px]">Status Saat Ini:</span>
                      <Badge variant="outline" className="text-[10px] uppercase font-bold text-amber-700 border-amber-300">
                        {matchedCustomer.status_label || matchedCustomer.status}
                      </Badge>
                    </div>
                    <div className="col-span-2">
                      <span className="text-muted-foreground block text-[10px]">Alamat Terdaftar:</span>
                      <span className="text-slate-700 dark:text-slate-300 text-[11px]">{matchedCustomer.address || '-'}</span>
                    </div>
                  </div>
                )}

                <div className="flex items-center space-x-2 pt-1 border-t border-amber-200/60 dark:border-amber-800/40">
                  <Checkbox
                    id="confirmDuplicate"
                    checked={duplicateConfirmed}
                    onCheckedChange={(checked) => setDuplicateConfirmed(Boolean(checked))}
                  />
                  <Label htmlFor="confirmDuplicate" className="text-xs font-semibold cursor-pointer text-amber-900 dark:text-amber-100">
                    Saya telah memeriksa data duplikat ini dan menyetujui pendaftaran pemasangan baru.
                  </Label>
                </div>
              </div>
            )}

            {duplicateCategory === 'blacklisted' && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200 text-xs space-y-2">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-bold text-red-700 dark:text-red-300 text-sm">
                      PERINGATAN: PELANGGAN MEMILIKI TUNGGAKAN / BLACKLIST
                    </strong>
                    <p className="text-[11px] text-red-800 dark:text-red-400">
                      Sistem mengunci pendaftaran ini karena ditemukan riwayat tunggakan atau penandaan bermasalah.
                    </p>
                  </div>
                </div>

                {matchedCustomer && (
                  <div className="p-3 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-red-200 dark:border-red-900/60 text-xs space-y-1.5">
                    <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-1">
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Pelanggan:</span>
                        <strong className="text-slate-900 dark:text-slate-100 font-bold">{matchedCustomer.name} ({matchedCustomer.customer_code})</strong>
                      </div>
                      <div className="text-right">
                        <span className="text-muted-foreground block text-[10px]">Total Tunggakan:</span>
                        <span className="font-mono font-black text-red-600 dark:text-red-400 text-sm">
                          {matchedCustomer.debt_amount_formatted || 'Rp ' + formatCurrency(matchedCustomer.debt_amount || 0)}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                      <div>
                        <span className="text-muted-foreground text-[10px] block">Status Terakhir:</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">{matchedCustomer.status_label || matchedCustomer.status}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[10px] block">Tanggal Berhenti / Update:</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">{matchedCustomer.terminated_at || '-'}</span>
                      </div>
                    </div>
                    {matchedCustomer.notes && (
                      <div className="pt-1 text-[11px] text-slate-600 dark:text-slate-400">
                        <span className="text-[10px] block text-muted-foreground">Catatan Khusus:</span>
                        <span className="italic">{matchedCustomer.notes}</span>
                      </div>
                    )}
                    <div className="pt-1 text-right">
                      <a
                        href={`/customers/${matchedCustomer.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
                      >
                        Lihat Profil Pelanggan Lama <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}

                {/* SUPERADMIN OVERRIDE OPTION */}
                {isSuperadmin ? (
                  <div className="p-2.5 rounded-lg bg-red-100/60 dark:bg-red-950/60 border border-red-300 dark:border-red-800 space-y-2 mt-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="overrideBlacklist"
                        checked={overrideBlacklist}
                        onCheckedChange={(checked) => setOverrideBlacklist(Boolean(checked))}
                      />
                      <Label htmlFor="overrideBlacklist" className="text-xs font-bold text-red-900 dark:text-red-200 cursor-pointer">
                        Override Persetujuan Khusus (Hak Akses Superadmin)
                      </Label>
                    </div>

                    {overrideBlacklist && (
                      <div className="space-y-1 pl-6">
                        <Label className="text-[11px] font-semibold text-red-800 dark:text-red-300">
                          Alasan Override Tertulis (Wajib diisi untuk Audit Log) <span className="text-red-600">*</span>
                        </Label>
                        <Textarea
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                          placeholder="Jelaskan alasan persetujuan pembukaan kembali langganan..."
                          rows={2}
                          className="text-xs bg-white dark:bg-slate-900"
                          required
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-2 rounded bg-red-100/40 text-red-700 dark:text-red-300 text-[11px] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>Tombol simpan dikunci. Pelunasan tagihan lama atau persetujuan Superadmin diperlukan untuk melanjutkan.</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Alamat & Wilayah */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-600" /> Alamat Pemasangan & Koordinat GPS
            </h4>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                Alamat Lengkap <span className="text-red-500">*</span>
              </Label>
              <Textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Raya Malang No. 12, RT 01 / RW 02..."
                rows={2}
                className="text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Kota / Kabupaten</Label>
                <Select value={city} onValueChange={setCity}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Pilih Kota" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Kota Malang">Kota Malang</SelectItem>
                    <SelectItem value="Kab. Malang">Kabupaten Malang</SelectItem>
                    <SelectItem value="Kota Batu">Kota Batu</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Kecamatan</Label>
                <Input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Klojen, Sukun, Lowokwaru..."
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Desa / Kelurahan</Label>
                <Input
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Kelurahan..."
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Latitude GPS (Opsional)</Label>
                <Input
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="-7.9839..."
                  className="h-9 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Longitude GPS (Opsional)</Label>
                <Input
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="112.6214..."
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Info className="w-3 h-3" />
              Sesuai PRD Addendum, teknisi lapangan wajib mengunci koordinat GPS riil saat tiba di lokasi untuk tiket Walk-in.
            </p>
          </div>

          {/* Section 3: Paket Layanan & Master ODP */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Wifi className="w-4 h-4 text-blue-600" /> Paket Layanan & Kuota Port ODP
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">
                  Pilihan Paket Layanan <span className="text-red-500">*</span>
                </Label>
                <Select value={packageId} onValueChange={setPackageId}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="-- Pilih Paket Layanan --" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.isArray(packagesData) &&
                      packagesData.map((pkg: any) => (
                        <SelectItem key={pkg.id} value={String(pkg.id)}>
                          {pkg.name} ({pkg.speed} Mbps) - Rp {formatCurrency(pkg.price)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Master ODP &amp; Kuota Port</Label>
                <Select value={odpId} onValueChange={setOdpId}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="-- Pilih ODP (Cek Kuota) --" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.isArray(odpsData) &&
                      odpsData.map((odp: any) => {
                        const freePorts = odp.available_ports_count ?? odp.free_ports ?? 0;
                        const capacity = odp.port_capacity ?? 8;
                        return (
                          <SelectItem key={odp.id} value={String(odp.id)}>
                            {odp.code} - {odp.name} (Sisa {freePorts}/{capacity} Port)
                          </SelectItem>
                        );
                      })}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">Admin/CS dapat mengecek jangkauan ODP via GIS eksternal.</p>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Catatan Tambahan untuk Petugas</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Pasang sore hari, rumah pagar hitam..."
                className="h-9 text-xs"
              />
            </div>
          </div>

          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={walkInMutation.isPending}
              className="text-xs"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isSubmitDisabled}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 shadow-sm"
            >
              {walkInMutation.isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                  Menerbitkan Tiket &amp; Provisi...
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  Simpan &amp; Buat Tiket (Auto-ACC)
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

