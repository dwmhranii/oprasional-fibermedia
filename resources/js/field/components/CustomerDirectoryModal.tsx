import React, { useState, useEffect } from 'react';
import {
  X,
  Search,
  Users,
  Phone,
  MapPin,
  Radio,
  Server,
  Lock,
  Eye,
  EyeOff,
  Filter,
  Loader2,
  Copy,
  Check,
  ExternalLink,
  Shield,
  Wifi,
  DollarSign,
  Calendar,
  Layers,
  FileCheck2,
  HardDrive,
  Activity,
  AlertCircle,
  Ticket,
  Clock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CustomerMap } from '../../shared/ui/CustomerMap';

export interface CustomerRecord {
  id: number;
  customer_code: string;
  external_ref?: string;
  name: string;
  nik_masked: string;
  phone: string;
  phone_normalized?: string;
  email: string;
  address: string;
  area: string; // wilayah
  latitude?: number;
  longitude?: number;
  location_source?: string;
  service_type: string;
  server_name: string; // bras
  package_name: string;
  price: number;
  pppoe_username: string;
  pppoe_password_masked: string;
  local_ip: string;
  remote_ip: string;
  rate_limit: string;
  parent_queue?: string;
  current_ip_address?: string;
  current_mac_address?: string;
  session_uptime?: string;
  is_online?: boolean;
  last_online_at?: string;
  last_offline_at?: string;
  onu_index?: string;
  odp_name: string;
  odp_port: number;
  collector?: string;
  debt_amount: number;
  billing_cycle_day?: number;
  subscribed_at: string;
  expires_at?: string;
  status: 'active' | 'pending' | 'suspended' | 'terminated';
  installed_by_team_name?: string;
  sales_name?: string;
  notes?: string;
  has_bast?: boolean;
  odp?: {
    id?: number;
    code?: string;
    name?: string;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    port?: number;
    odc?: {
      id?: number;
      code?: string;
      name?: string;
      address?: string | null;
    } | null;
  };
  tickets?: Array<{
    id: number;
    ticket_number: string;
    title: string;
    status: string;
    priority: string;
    created_at?: string;
  }>;
}

interface CustomerDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type DetailTabKey = 'identitas' | 'layanan' | 'jaringan' | 'keuangan' | 'operasional';

export const CustomerDirectoryModal: React.FC<CustomerDirectoryModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { token, themeMode } = useApp();
  const isDark = themeMode === 'dark';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'terminated'>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTabKey>('identitas');

  const copyToClipboard = (text: string, key: string) => {
    if (!text || text === '-') return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  useEffect(() => {
    if (!isOpen) {
      setSelectedCustomer(null);
      return;
    }

    let isMounted = true;
    const debounceTimer = setTimeout(async () => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const authToken = token || localStorage.getItem('fmp_field_token');
        const queryParams = new URLSearchParams({
          per_page: '30',
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        });

        const resp = await fetch(`/api/customers?${queryParams.toString()}`, {
          headers: {
            Accept: 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
            'X-Client-Type': 'pwa',
          },
        });

        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }

        const json = await resp.json();
        const rawList = Array.isArray(json.data)
          ? json.data
          : (Array.isArray(json.data?.data) ? json.data.data : []);

        if (isMounted) {
          const mapped: CustomerRecord[] = rawList.map((c: any) => ({
            id: c.id,
            customer_code: c.customer_code || `FM-${c.id}`,
            external_ref: c.external_ref || '-',
            name: c.name || 'Pelanggan',
            nik_masked: c.nik_masked || c.nik || '-',
            phone: c.phone || '-',
            phone_normalized: c.phone_normalized || c.phone || '-',
            email: c.email || '-',
            address: c.address || '-',
            area: c.wilayah || c.area || 'Kab. Malang',
            latitude: c.latitude ? Number(c.latitude) : undefined,
            longitude: c.longitude ? Number(c.longitude) : undefined,
            location_source: c.location_source || 'GPS',
            service_type: c.service_type || 'PPPoE',
            server_name: c.bras_name || c.server_name || 'BRAS-BLW-01',
            package_name: c.package_name || c.package || 'Fiber Home',
            price: Number(c.monthly_price ?? c.price ?? 0),
            pppoe_username: c.username || c.pppoe_username || '-',
            pppoe_password_masked: c.password_masked || '••••••••',
            local_ip: c.local_address || c.local_ip || '-',
            remote_ip: c.remote_address || c.remote_ip || '-',
            rate_limit: c.rate_limit || '-',
            parent_queue: c.parent_queue || '-',
            current_ip_address: c.current_ip_address || '-',
            current_mac_address: c.current_mac_address || '-',
            session_uptime: c.session_uptime || '-',
            is_online: Boolean(c.is_online),
            last_online_at: c.last_online_at || '-',
            last_offline_at: c.last_offline_at || '-',
            onu_index: c.onu_index || '-',
            odp_name: c.odp?.code || c.odp?.name || c.odp_name || '-',
            odp_port: Number(c.odp_port ?? c.odp?.port ?? 1),
            collector: c.collector || '-',
            debt_amount: Number(c.debt ?? c.debt_amount ?? 0),
            billing_cycle_day: Number(c.billing_cycle_day ?? 20),
            subscribed_at: c.subscribed_at || '-',
            expires_at: c.expires_at || '-',
            status: (['active', 'pending', 'suspended', 'terminated'].includes(c.status)
              ? c.status
              : 'active') as any,
            installed_by_team_name: c.installed_by_team_name || '-',
            sales_name: c.sales_name || '-',
            notes: c.notes || '-',
            has_bast: Boolean(c.has_bast),
            odp: c.odp || undefined,
            tickets: Array.isArray(c.tickets) ? c.tickets : [],
          }));
          setCustomers(mapped);
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMsg('Gagal memuat data pelanggan dari server.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }, 300);

    return () => {
      isMounted = false;
      clearTimeout(debounceTimer);
    };
  }, [isOpen, search, statusFilter, token]);

  const handleSelectCustomer = async (cust: CustomerRecord) => {
    setSelectedCustomer(cust);
    setActiveTab('identitas');
    try {
      const authToken = token || localStorage.getItem('fmp_field_token');
      const resp = await fetch(`/api/customers/${cust.id}`, {
        headers: {
          Accept: 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          'X-Client-Type': 'pwa',
        },
      });
      if (resp.ok) {
        const json = await resp.json();
        const c = json.data || json;
        if (c && c.id === cust.id) {
          setSelectedCustomer((prev) =>
            prev
              ? {
                  ...prev,
                  external_ref: c.external_ref ?? prev.external_ref,
                  phone_normalized: c.phone_normalized ?? prev.phone_normalized,
                  email: c.email ?? prev.email,
                  address: c.address ?? prev.address,
                  area: c.wilayah || c.area || prev.area,
                  latitude: c.latitude ? Number(c.latitude) : prev.latitude,
                  longitude: c.longitude ? Number(c.longitude) : prev.longitude,
                  location_source: c.location_source || prev.location_source,
                  server_name: c.bras_name || c.server_name || prev.server_name,
                  package_name: c.package_name || c.package || prev.package_name,
                  price: Number(c.monthly_price ?? c.price ?? prev.price),
                  local_ip: c.local_address || c.local_ip || prev.local_ip,
                  remote_ip: c.remote_address || c.remote_ip || prev.remote_ip,
                  rate_limit: c.rate_limit || prev.rate_limit,
                  parent_queue: c.parent_queue || prev.parent_queue,
                  current_ip_address: c.current_ip_address || prev.current_ip_address,
                  current_mac_address: c.current_mac_address || prev.current_mac_address,
                  session_uptime: c.session_uptime || prev.session_uptime,
                  is_online: c.is_online !== undefined ? Boolean(c.is_online) : prev.is_online,
                  last_online_at: c.last_online_at || prev.last_online_at,
                  last_offline_at: c.last_offline_at || prev.last_offline_at,
                  onu_index: c.onu_index || prev.onu_index,
                  odp_name: c.odp?.code || c.odp?.name || c.odp_name || prev.odp_name,
                  odp_port: Number(c.odp_port ?? c.odp?.port ?? prev.odp_port),
                  debt_amount: Number(c.debt ?? c.debt_amount ?? prev.debt_amount),
                  billing_cycle_day: Number(c.billing_cycle_day ?? prev.billing_cycle_day),
                  installed_by_team_name: c.installed_by_team_name || prev.installed_by_team_name,
                  sales_name: c.sales_name || prev.sales_name,
                  notes: c.notes || prev.notes,
                  has_bast: c.has_bast !== undefined ? Boolean(c.has_bast) : prev.has_bast,
                  odp: c.odp || prev.odp,
                  tickets: Array.isArray(c.tickets) ? c.tickets : prev.tickets,
                }
              : prev
          );
        }
      }
    } catch {
      // Pertahankan data list jika detail tambahan gagal
    }
  };

  if (!isOpen) return null;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return { label: 'Aktif', bg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' };
      case 'suspended':
        return { label: 'Isolir / Ditangguhkan', bg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30' };
      case 'terminated':
        return { label: 'Putus Berlangganan', bg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30' };
      default:
        return { label: 'Menunggu', bg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30' };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div
        className={`w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border ${
          isDark
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-950 text-white border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                Data Pelanggan & Register Jaringan
                <span className="text-[10px] font-mono font-semibold bg-sky-500/20 text-sky-300 px-2 py-0.5 rounded-full">
                  35 Parameter
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Pencarian real-time pelanggan Fibermedia, titik ODP & koordinat Leaflet
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Search Bar (only in list view) */}
        {!selectedCustomer && (
          <div
            className={`p-3 border-b shrink-0 space-y-2.5 ${
              isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID Pelanggan, Nama, Telepon, Username PPPoE, ODP..."
                className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/30 border ${
                  isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder-slate-500'
                    : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                }`}
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
              <span className="text-slate-400 font-medium shrink-0 flex items-center gap-1 mr-1">
                <Filter className="w-3 h-3" /> Status:
              </span>
              {[
                { key: 'all', label: 'Semua Status' },
                { key: 'active', label: 'Aktif' },
                { key: 'suspended', label: 'Isolir / Ditangguhkan' },
                { key: 'terminated', label: 'Putus Berlangganan' },
              ].map((pill) => (
                <button
                  key={pill.key}
                  onClick={() => setStatusFilter(pill.key as any)}
                  className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 transition ${
                    statusFilter === pill.key
                      ? 'bg-sky-600 text-white shadow-xs'
                      : isDark
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Modal Body Container */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400 space-y-2">
              <Loader2 className="w-7 h-7 animate-spin text-sky-500" />
              <p className="text-xs font-semibold">Memuat data pelanggan dari server...</p>
            </div>
          ) : errorMsg ? (
            <div className="text-center py-8 text-rose-500 bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 space-y-1">
              <AlertCircle className="w-5 h-5 mx-auto text-rose-500" />
              <p className="font-semibold text-xs">{errorMsg}</p>
            </div>
          ) : selectedCustomer ? (
            /* Comprehensive 35-Column Detail View */
            <div className="space-y-4">
              {/* Back button */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="text-xs font-bold text-sky-500 hover:text-sky-400 flex items-center gap-1.5 transition"
                >
                  &larr; Kembali ke Daftar Pelanggan
                </button>
                <span className="text-[11px] font-mono text-slate-400">
                  ID: #{selectedCustomer.id}
                </span>
              </div>

              {/* Main Customer Header Card */}
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-700/40">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded">
                        {selectedCustomer.customer_code}
                      </span>
                      {selectedCustomer.external_ref && selectedCustomer.external_ref !== '-' && (
                        <span className="font-mono text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                          Ref: {selectedCustomer.external_ref}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-foreground mt-1.5">
                      {selectedCustomer.name}
                    </h3>
                    <p className="text-slate-400 text-xs mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>{selectedCustomer.address}</span>
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    <span
                      className={`font-bold px-2.5 py-1 rounded-full text-[11px] border ${
                        getStatusBadge(selectedCustomer.status).bg
                      }`}
                    >
                      {getStatusBadge(selectedCustomer.status).label}
                    </span>

                    {/* Online / Offline ONT Indicator */}
                    <div className="flex items-center gap-1.5 text-[11px] font-mono">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          selectedCustomer.is_online
                            ? 'bg-emerald-500 animate-pulse'
                            : 'bg-slate-400'
                        }`}
                      />
                      <span
                        className={
                          selectedCustomer.is_online
                            ? 'text-emerald-400 font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {selectedCustomer.is_online ? 'ONT Online' : 'ONT Offline'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Leaflet Customer Location Map & Coordinates */}
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-indigo-400" />
                      Peta Lokasi Pelanggan (Leaflet)
                    </span>

                    <div className="flex items-center gap-2">
                      <div className="font-mono text-[11px] text-slate-300 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-700/60 flex items-center gap-1.5">
                        <span className="text-slate-500">GPS:</span>
                        <span className="font-bold">
                          {selectedCustomer.latitude?.toFixed(6) ?? '-'},{' '}
                          {selectedCustomer.longitude?.toFixed(6) ?? '-'}
                        </span>
                        <button
                          onClick={() =>
                            copyToClipboard(
                              `${selectedCustomer.latitude}, ${selectedCustomer.longitude}`,
                              'gps'
                            )
                          }
                          title="Salin Titik Koordinat"
                          className="text-slate-400 hover:text-white ml-1"
                        >
                          {copiedKey === 'gps' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>

                      {selectedCustomer.latitude && selectedCustomer.longitude && (
                        <a
                          href={`https://maps.google.com/?q=${selectedCustomer.latitude},${selectedCustomer.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[11px] flex items-center gap-1 transition"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Buka Google Maps
                        </a>
                      )}
                    </div>
                  </div>

                  <CustomerMap
                    lat={selectedCustomer.latitude}
                    lng={selectedCustomer.longitude}
                    customerName={selectedCustomer.name}
                    customerCode={selectedCustomer.customer_code}
                    customerPhone={selectedCustomer.phone}
                    address={selectedCustomer.address}
                    status={selectedCustomer.status}
                    odp={selectedCustomer.odp}
                    height="220px"
                  />
                </div>

                {/* Action quick links */}
                <div className="pt-2 flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/${selectedCustomer.phone.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 min-w-[140px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-xs"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Kirim Pesan WhatsApp ({selectedCustomer.phone})
                  </a>
                </div>
              </div>

              {/* 5-Category Detail Tabs */}
              <div className="space-y-3">
                <div
                  className={`grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 rounded-xl border text-[11px] font-semibold ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  {[
                    { key: 'identitas', label: '1. Identitas', icon: Users },
                    { key: 'layanan', label: '2. Layanan & IP', icon: Wifi },
                    { key: 'jaringan', label: '3. ODP & Jaringan', icon: Radio },
                    { key: 'keuangan', label: '4. Tagihan', icon: DollarSign },
                    { key: 'operasional', label: '5. Operasional', icon: FileCheck2 },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key as DetailTabKey)}
                        className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                          isActive
                            ? 'bg-sky-600 text-white shadow-xs font-bold'
                            : isDark
                            ? 'text-slate-400 hover:text-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* TAB 1: IDENTITAS & KONTAK */}
                {activeTab === 'identitas' && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <h4 className="text-xs font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      Parameter Identitas & Kontak Pelanggan
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          KODE / ID PELANGGAN
                        </span>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="font-bold text-sky-400">
                            {selectedCustomer.customer_code}
                          </span>
                          <button
                            onClick={() =>
                              copyToClipboard(selectedCustomer.customer_code, 'code')
                            }
                            className="text-slate-500 hover:text-white"
                          >
                            {copiedKey === 'code' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          REFERENSI EKSTERNAL (REF ID)
                        </span>
                        <span className="font-bold text-slate-200 mt-0.5 block">
                          {selectedCustomer.external_ref || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          NAMA LENGKAP PELANGGAN
                        </span>
                        <span className="font-sans font-bold text-slate-100 mt-0.5 block">
                          {selectedCustomer.name}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          NIK TERSAMAR (PRIVASI TERLINDUNGI)
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.nik_masked}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          NOMOR TELEPON / WHATSAPP
                        </span>
                        <span className="font-bold text-emerald-400 mt-0.5 block">
                          {selectedCustomer.phone}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          NO. TELEPON NORMALISASI (E.164)
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.phone_normalized || selectedCustomer.phone}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          ALAMAT EMAIL
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.email || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          WILAYAH / AREA OPERASIONAL
                        </span>
                        <span className="font-sans font-bold text-slate-200 mt-0.5 block">
                          {selectedCustomer.area}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800 sm:col-span-2">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          SUMBER LOKASI KOORDINAT
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-semibold text-sky-400 uppercase">
                            {selectedCustomer.location_source || 'GPS Akurasi Tinggi'}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            (Lat: {selectedCustomer.latitude ?? '-'}, Lng: {selectedCustomer.longitude ?? '-'})
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: LAYANAN & AKSES PPPoE / IP */}
                {activeTab === 'layanan' && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Wifi className="w-3.5 h-3.5" />
                      Parameter Layanan, IP & Jaringan Pelanggan
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          TIPE LAYANAN
                        </span>
                        <span className="font-bold text-slate-200 mt-0.5 block">
                          {selectedCustomer.service_type}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          PAKET BERLANGGANAN
                        </span>
                        <span className="font-bold text-emerald-400 mt-0.5 block">
                          {selectedCustomer.package_name}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          SERVER BRAS GATEWAY
                        </span>
                        <span className="font-bold text-slate-200 mt-0.5 block">
                          {selectedCustomer.server_name}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          RATE LIMIT / BANDWIDTH
                        </span>
                        <span className="font-bold text-cyan-400 mt-0.5 block">
                          {selectedCustomer.rate_limit}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          USERNAME PPPoE
                        </span>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="font-bold text-sky-400">
                            {selectedCustomer.pppoe_username}
                          </span>
                          <button
                            onClick={() =>
                              copyToClipboard(selectedCustomer.pppoe_username, 'pppoe_user')
                            }
                            className="text-slate-500 hover:text-white"
                          >
                            {copiedKey === 'pppoe_user' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          PASSWORD PPPoE
                        </span>
                        <span className="font-bold text-slate-400 mt-0.5 block">
                          {selectedCustomer.pppoe_password_masked}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          IP REMOTE PELANGGAN
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.remote_ip}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          IP LOKAL BRAS
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.local_ip}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          IP TERKINI ONT (CURRENT IP)
                        </span>
                        <span className="font-bold text-emerald-400 mt-0.5 block">
                          {selectedCustomer.current_ip_address || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          MAC ADDRESS ONT
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.current_mac_address || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          INDEX PORT ONU
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.onu_index || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          UPTIME SESI ONT
                        </span>
                        <span className="font-bold text-cyan-400 mt-0.5 block">
                          {selectedCustomer.session_uptime || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          TERAKHIR ONLINE
                        </span>
                        <span className="text-slate-300 mt-0.5 block text-[11px]">
                          {selectedCustomer.last_online_at || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          TERAKHIR OFFLINE
                        </span>
                        <span className="text-slate-300 mt-0.5 block text-[11px]">
                          {selectedCustomer.last_offline_at || '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: JARINGAN FISIK ODP & ODC */}
                {activeTab === 'jaringan' && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5" />
                      Topologi Jaringan Optik (ODP & ODC)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          KODE ODP DISTRIBUSI
                        </span>
                        <span className="font-bold text-indigo-400 mt-0.5 block">
                          {selectedCustomer.odp_name}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          NOMOR PORT ODP
                        </span>
                        <span className="font-bold text-cyan-400 mt-0.5 block">
                          Port #{selectedCustomer.odp_port}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800 sm:col-span-2">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          ALAMAT / LOKASI FISIK ODP
                        </span>
                        <span className="font-sans text-slate-300 mt-0.5 block">
                          {selectedCustomer.odp?.address || 'Jl. Raya Wilayah Pelanggan'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          KOORDINAT GPS ODP
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.odp?.latitude && selectedCustomer.odp?.longitude
                            ? `${selectedCustomer.odp.latitude}, ${selectedCustomer.odp.longitude}`
                            : 'Belum dipetakan'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          KODE ODC INDUK
                        </span>
                        <span className="font-bold text-purple-400 mt-0.5 block">
                          {selectedCustomer.odp?.odc?.code || selectedCustomer.odp?.odc?.name || 'ODC-PUSAT-01'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: KEUANGAN & SIKLUS TAGIHAN */}
                {activeTab === 'keuangan' && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5" />
                      Status Keuangan & Siklus Penagihan
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          BIAYA BERLANGGANAN BULANAN
                        </span>
                        <span className="font-bold text-slate-100 text-sm mt-0.5 block">
                          Rp {selectedCustomer.price.toLocaleString('id-ID')}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          HARI SIKLUS TAGIHAN
                        </span>
                        <span className="font-bold text-cyan-400 mt-0.5 block">
                          Tanggal {selectedCustomer.billing_cycle_day ?? 20} Setiap Bulan
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          TOTAL TUNGGAKAN / HUTANG
                        </span>
                        <span
                          className={`font-bold mt-0.5 block ${
                            selectedCustomer.debt_amount > 0 ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          Rp {selectedCustomer.debt_amount.toLocaleString('id-ID')}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          PETUGAS KOLEKTOR
                        </span>
                        <span className="font-bold text-slate-300 mt-0.5 block">
                          {selectedCustomer.collector || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          TANGGAL AKTIVASI / MULAI
                        </span>
                        <span className="text-slate-300 mt-0.5 block">
                          {selectedCustomer.subscribed_at}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          TANGGAL JATUH TEMPO / BERAKHIR
                        </span>
                        <span className="text-slate-300 mt-0.5 block">
                          {selectedCustomer.expires_at || '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 5: OPERASIONAL & RIWAYAT */}
                {activeTab === 'operasional' && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <FileCheck2 className="w-3.5 h-3.5" />
                      Operasional, Tim Lapangan & Catatan
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          TIM TEKNISI PEMASANG
                        </span>
                        <span className="font-bold text-slate-200 mt-0.5 block">
                          {selectedCustomer.installed_by_team_name || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          PETUGAS SALES / MARKETING
                        </span>
                        <span className="font-bold text-slate-200 mt-0.5 block">
                          {selectedCustomer.sales_name || '-'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          STATUS DOKUMEN BAST
                        </span>
                        <span
                          className={`font-bold mt-0.5 block ${
                            selectedCustomer.has_bast ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {selectedCustomer.has_bast ? 'Sudah Ada BAST' : 'Belum Ada BAST'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800 sm:col-span-2">
                        <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                          CATATAN LAPANGAN
                        </span>
                        <p className="font-sans text-slate-300 mt-0.5 text-xs">
                          {selectedCustomer.notes && selectedCustomer.notes !== '-'
                            ? selectedCustomer.notes
                            : 'Tidak ada catatan khusus untuk pelanggan ini.'}
                        </p>
                      </div>

                      {selectedCustomer.tickets && selectedCustomer.tickets.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800 sm:col-span-2 space-y-1.5">
                          <span className="font-sans text-[10px] text-slate-400 block font-semibold">
                            RIWAYAT PENGADUAN TERKAIT ({selectedCustomer.tickets.length})
                          </span>
                          <div className="space-y-1">
                            {selectedCustomer.tickets.map((t) => (
                              <div
                                key={t.id}
                                className="flex items-center justify-between p-1.5 bg-slate-950 rounded border border-slate-800 text-[11px]"
                              >
                                <span className="font-mono text-sky-400 font-bold">
                                  {t.ticket_number}
                                </span>
                                <span className="truncate max-w-[200px] text-slate-300">
                                  {t.title}
                                </span>
                                <span className="text-[10px] text-slate-500 uppercase">
                                  {t.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : customers.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <Users className="w-10 h-10 mx-auto mb-2 text-slate-400/60" />
              <p className="text-xs font-semibold">
                Tidak ada data pelanggan yang cocok dengan pencarian / filter ini.
              </p>
            </div>
          ) : (
            /* Customer List Cards */
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1">
                <span>Ditemukan {customers.length} data pelanggan:</span>
                <span>Klik kartu untuk melihat detail 35 parameter & peta</span>
              </div>
              {customers.map((cust) => (
                <div
                  key={cust.id}
                  onClick={() => handleSelectCustomer(cust)}
                  className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                    isDark
                      ? 'bg-slate-950/70 border-slate-800 hover:bg-slate-800/80 hover:border-slate-700'
                      : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sky-400 text-xs">
                        {cust.customer_code}
                      </span>
                      <span className="font-bold text-foreground text-xs truncate">
                        {cust.name}
                      </span>
                      {cust.is_online && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500" title="ONT Online" />
                      )}
                    </div>

                    <p className="text-[11px] text-slate-400 font-mono">
                      {cust.package_name} · {cust.odp_name} (Port {cust.odp_port})
                    </p>

                    <p className="text-[10px] text-slate-500 truncate max-w-sm flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{cust.address}</span>
                    </p>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <span
                      className={`inline-block font-bold px-2 py-0.5 rounded-full text-[10px] border ${
                        getStatusBadge(cust.status).bg
                      }`}
                    >
                      {getStatusBadge(cust.status).label}
                    </span>

                    <span className="block text-[10px] text-slate-400 font-mono">
                      {cust.phone}
                    </span>

                    {cust.latitude && cust.longitude && (
                      <span className="block text-[9px] text-sky-400 font-mono">
                        GPS Terpetakan
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer Bar */}
        <div
          className={`p-3 border-t shrink-0 flex items-center justify-between text-xs ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <span className="text-[11px] text-slate-500">
            Fibermedia Ops · Field Service App (PWA)
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
