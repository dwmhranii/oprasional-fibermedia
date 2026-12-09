import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { INITIAL_ODPS } from '../data/mockData';
import { parseGoogleMapsCoordinates, isValidLatLng } from '../../shared/utils/googleMapsParser';
import { MESSAGES } from '../../shared/i18n/id';
import {
  X,
  Plus,
  MessageSquare,
  AlertTriangle,
  User,
  Phone,
  MapPin,
  Radio,
  CheckCircle2,
} from 'lucide-react';

interface CreateComplaintModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CreateComplaintModal: React.FC<CreateComplaintModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { token, currentGps, workOrders, isTeamReady, teams, currentUser, showToast } = useApp();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [mapsSharelockInput, setMapsSharelockInput] = useState('');
  const [customerLat, setCustomerLat] = useState<string>(currentGps.lat ? String(currentGps.lat) : '');
  const [customerLng, setCustomerLng] = useState<string>(currentGps.lng ? String(currentGps.lng) : '');
  const [category, setCategory] = useState<string>('Internet Mati Total (LOS Merah / Kabel Putus)');
  const [priority, setPriority] = useState<'kritis' | 'tinggi' | 'normal'>('tinggi');
  const [rawWhatsAppMessage, setRawWhatsAppMessage] = useState('');
  const [selectedOdp, setSelectedOdp] = useState(INITIAL_ODPS[0].name);

  // Dynamic types & SLA
  const [complaintTypes, setComplaintTypes] = useState<Array<{ id: number; name: string; default_priority: string }>>([]);
  const [slaDurations, setSlaDurations] = useState<Record<string, number>>({
    critical: 3,
    high: 6,
    medium: 24,
    low: 48,
  });

  useEffect(() => {
    if (!token) return;
    const headers: HeadersInit = {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Client-Type': 'pwa',
    };

    fetch('/api/complaint-types?active_only=1', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const list = Array.isArray(data) ? data : (data?.data || []);
        if (list.length > 0) {
          setComplaintTypes(list);
          setCategory(list[0].name);
        }
      })
      .catch(() => {});

    fetch('/api/sla-settings', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const list = Array.isArray(data) ? data : (data?.data || []);
        if (list.length > 0) {
          const map: Record<string, number> = {};
          list.forEach((s: any) => {
            map[s.priority] = s.resolution_hours;
          });
          setSlaDurations((prev) => ({ ...prev, ...map }));
        }
      })
      .catch(() => {});
  }, [token]);

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !customerPhone || !customerAddress) {
      alert('Nama pelanggan, nomor WhatsApp, dan alamat wajib diisi.');
      return;
    }

    const parsedLat = parseFloat(customerLat);
    const parsedLng = parseFloat(customerLng);
    if (!isValidLatLng(parsedLat, parsedLng)) {
      alert(MESSAGES.ticketMapsRequired);
      return;
    }

    // Generate complaint ticket
    const ticketId = Date.now();
    const ticketNumber = `GNG-2026-1026-${Math.floor(100 + Math.random() * 900)}`;

    // TeamDispatchService: Find next ready team
    const readyTeams = teams
      .filter((t) => t.is_active)
      .sort((a, b) => a.order_index - b.order_index)
      .filter((t) => isTeamReady(t.id).isReady);

    const assignedTeam = readyTeams.length > 0 ? readyTeams[0] : null;

    const newTicket = {
      id: ticketId,
      ticket_number: ticketNumber,
      type: 'complaint' as const,
      title: `[${category}] ${rawWhatsAppMessage ? rawWhatsAppMessage.slice(0, 35) + '...' : 'Gangguan Jaringan'}`,
      customer_name: customerName,
      customer_code: `FM-CUST-${Math.floor(1000 + Math.random() * 9000)}`,
      phone: customerPhone,
      address: customerAddress,
      latitude: parsedLat,
      longitude: parsedLng,
      package_name: 'Fiber Home 20 Mbps',
      area: 'Kec. Bululawang, Kab. Malang',
      odp_name: selectedOdp,
      odp_port: Math.floor(1 + Math.random() * 8),
      status: (assignedTeam ? 'in_progress' : 'unassigned') as any,
      assigned_team_id: assignedTeam?.id,
      assigned_team_name: assignedTeam?.name,
      assigned_at: assignedTeam ? new Date().toISOString() : undefined,
      accepted_at: assignedTeam ? new Date().toISOString() : undefined,
      response_deadline_at: undefined,
      reassign_count: 0,
      phase2_requirements: [],
      history_logs: [
        {
          timestamp: new Date().toISOString(),
          action: `Tiket Pengaduan Dibuat oleh ${currentUser.name} (Admin / CS)`,
          actor_name: currentUser.name,
          note: rawWhatsAppMessage ? `Pesan Asli WA: "${rawWhatsAppMessage}"` : undefined,
        },
        ...(assignedTeam
          ? [
              {
                timestamp: new Date().toISOString(),
                action: `Otomatis Ditugaskan ke ${assignedTeam.name} via TeamDispatchService`,
                actor_name: 'TeamDispatchService',
              },
            ]
          : [
              {
                timestamp: new Date().toISOString(),
                action: 'Menunggu di Antrean Belum Ditugaskan (Tidak ada tim yang siap)',
                actor_name: 'TeamDispatchService',
              },
            ]),
      ],
    };

    // Inject into work orders
    workOrders.unshift(newTicket as any);

    showToast(`Tiket ${ticketNumber} berhasil dibuat dan ${assignedTeam ? `ditugaskan ke ${assignedTeam.name}` : 'masuk antrean tertunda'}!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-white">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Input Pengaduan Gangguan (CS)</h2>
              <p className="text-[11px] text-slate-400">Aturan PRD: Diisi manual oleh admin dari laporan WhatsApp</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleCreate} className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
          {/* Raw WhatsApp Message Input */}
          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <label className="font-bold text-emerald-900 flex items-center gap-1.5 mb-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
              Pesan Asli dari WhatsApp Pelanggan (Disimpan untuk Audit)
            </label>
            <textarea
              rows={2}
              value={rawWhatsAppMessage}
              onChange={(e) => setRawWhatsAppMessage(e.target.value)}
              placeholder="Contoh: 'Selamat siang min, internet rumah saya los merah blinking dari jam 9 pagi...'"
              className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Nama Pelanggan *</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Ibu Rina Anggraini"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">No. WhatsApp *</label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Alamat Pelanggan *</label>
            <textarea
              rows={2}
              required
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              placeholder="Alamat lengkap lokasi gangguan..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
            />
          </div>

          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-blue-950 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-700" />
                Titik Lokasi / Maps Pelanggan (Wajib) *
              </label>
              <button
                type="button"
                onClick={() => {
                  if (currentGps.lat && currentGps.lng) {
                    setCustomerLat(String(currentGps.lat));
                    setCustomerLng(String(currentGps.lng));
                    showToast('Koordinat GPS saat ini berhasil digunakan.');
                  }
                }}
                className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
              >
                Gunakan GPS Saat Ini
              </button>
            </div>
            <input
              type="text"
              value={mapsSharelockInput}
              onChange={(e) => {
                const val = e.target.value;
                setMapsSharelockInput(val);
                const parsed = parseGoogleMapsCoordinates(val);
                if (parsed) {
                  setCustomerLat(String(parsed.lat));
                  setCustomerLng(String(parsed.lng));
                  showToast(`Koordinat Maps berhasil diekstrak (${parsed.lat.toFixed(6)}, ${parsed.lng.toFixed(6)})`);
                }
              }}
              placeholder={MESSAGES.mapsSharelockPlaceholder}
              className="w-full px-3 py-2 rounded-lg border border-blue-200 bg-white text-xs text-slate-800"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Latitude *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={customerLat}
                  onChange={(e) => setCustomerLat(e.target.value)}
                  placeholder="-8.113200"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Longitude *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={customerLng}
                  onChange={(e) => setCustomerLng(e.target.value)}
                  placeholder="112.641500"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Kategori Gangguan</label>
              <select
                value={category}
                onChange={(e) => {
                  const val = e.target.value;
                  setCategory(val);
                  const found = complaintTypes.find((t) => t.name === val);
                  if (found?.default_priority) {
                    const p = found.default_priority;
                    setPriority(p === 'critical' ? 'kritis' : p === 'high' ? 'tinggi' : 'normal');
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
              >
                {complaintTypes.length > 0 ? (
                  complaintTypes.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="LOS Merah">LOS Merah (Kabel/Redaman)</option>
                    <option value="Koneksi Lambat">Koneksi Lambat / RTO</option>
                    <option value="Kabel Putus">Kabel Dropcore Putus</option>
                    <option value="ONT Rusak">ONT Mati Total / Adaptor</option>
                    <option value="Lainnya">Lain-lain</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Prioritas & SLA</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold"
              >
                <option value="kritis">Kritis (SLA {slaDurations.critical || 3} Jam)</option>
                <option value="tinggi">Tinggi (SLA {slaDurations.high || 6} Jam)</option>
                <option value="normal">Sedang (SLA {slaDurations.medium || 24} Jam)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">ODP Terdekat</label>
            <select
              value={selectedOdp}
              onChange={(e) => setSelectedOdp(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
            >
              {INITIAL_ODPS.map((odp) => (
                <option key={odp.code} value={odp.name}>
                  {odp.code} - {odp.name} ({odp.address})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-500 shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Buat Tiket & Masukkan Giliran Dispatch
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
