import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Hash, Eye, Save, RotateCcw, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

interface NumberingSettingItem {
  id: number;
  type: string;
  label: string;
  prefix: string;
  date_format: string;
  delimiter: string;
  sequence_length: number;
  reset_cycle: string;
}

export const NumberingSettingsTab: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['superadmin-numbering-settings'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/numbering-settings');
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.data)) return res.data;
      return [];
    },
  });

  const [formState, setFormState] = useState<Record<string, NumberingSettingItem>>({});

  useEffect(() => {
    if (settings && Array.isArray(settings)) {
      const map: Record<string, NumberingSettingItem> = {};
      settings.forEach((s: NumberingSettingItem) => {
        map[s.type] = { ...s };
      });
      setFormState(map);
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: async ({ type, payload }: { type: string; payload: any }) => {
      return await apiClient.put(`/numbering-settings/${type}`, payload);
    },
    onSuccess: (res: any) => {
      toast.success(res?.message || 'Format penomoran berhasil disimpan.');
      queryClient.invalidateQueries({ queryKey: ['superadmin-numbering-settings'] });
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Gagal menyimpan format penomoran.');
    },
  });

  const handleChange = (type: string, field: keyof NumberingSettingItem, value: any) => {
    setFormState((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [field]: value,
      },
    }));
  };

  const computePreview = (item?: NumberingSettingItem) => {
    if (!item) return '-';
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');

    let datePart = '';
    if (item.date_format === 'YYYYMMDD') datePart = `${yyyy}${mm}${dd}`;
    else if (item.date_format === 'YYYYMM') datePart = `${yyyy}${mm}`;
    else if (item.date_format === 'YYYY') datePart = `${yyyy}`;

    const pad = Math.max(3, Math.min(8, Number(item.sequence_length) || 4));
    const seq = String(1).padStart(pad, '0');
    const delim = item.delimiter ?? '-';

    const parts = [item.prefix, datePart, seq].filter(Boolean);
    return parts.join(delim);
  };

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Memuat pengaturan format penomoran...</div>;
  }

  return (
    <div className="space-y-6">
      <Card className="border-border shadow-xs bg-card">
        <CardHeader className="border-b border-border bg-muted/20">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Hash className="w-4 h-4 text-primary" />
            Pengaturan Format Penomoran
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-1">
            Konfigurasi pola nomor Tiket PSB, Tiket Pengaduan, dan Nomor Sambungan Pelanggan sesuai PRD v1.4.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {['psb', 'complaint', 'customer'].map((typeKey) => {
            const item = formState[typeKey];
            if (!item) return null;

            const previewString = computePreview(item);

            return (
              <div
                key={typeKey}
                className="p-5 rounded-xl border border-border bg-background space-y-4 transition hover:border-primary/40 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/60">
                  <div>
                    <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary" />
                      {item.label}
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      Kunci: {item.type}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 bg-muted/40 px-3 py-1.5 rounded-lg border border-border">
                    <Eye className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs text-muted-foreground">Pratinjau:</span>
                    <span className="font-mono font-bold text-xs text-foreground tracking-wide">
                      {previewString}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 pt-1">
                  {/* Prefix */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Awalan (Prefix)</Label>
                    <Input
                      value={item.prefix}
                      onChange={(e) => handleChange(typeKey, 'prefix', e.target.value.toUpperCase())}
                      placeholder="Contoh: PSB"
                      className="text-xs font-mono font-bold"
                    />
                  </div>

                  {/* Format Tanggal */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Pola Tanggal</Label>
                    <select
                      value={item.date_format}
                      onChange={(e) => handleChange(typeKey, 'date_format', e.target.value)}
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs font-mono"
                    >
                      <option value="YYYYMMDD">YYYYMMDD (Harian)</option>
                      <option value="YYYYMM">YYYYMM (Bulanan)</option>
                      <option value="YYYY">YYYY (Tahunan)</option>
                      <option value="none">Tanpa Tanggal</option>
                    </select>
                  </div>

                  {/* Pemisah (Delimiter) */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Tanda Pemisah</Label>
                    <Input
                      value={item.delimiter}
                      onChange={(e) => handleChange(typeKey, 'delimiter', e.target.value)}
                      placeholder="-"
                      className="text-xs font-mono text-center"
                      maxLength={3}
                    />
                  </div>

                  {/* Panjang Digit Urutan */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Panjang Nomor Urut</Label>
                    <select
                      value={item.sequence_length}
                      onChange={(e) => handleChange(typeKey, 'sequence_length', Number(e.target.value))}
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs font-mono"
                    >
                      <option value={4}>4 Digit (0001)</option>
                      <option value={5}>5 Digit (00001)</option>
                      <option value={6}>6 Digit (000001)</option>
                    </select>
                  </div>

                  {/* Siklus Reset */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Siklus Reset Nomor</Label>
                    <select
                      value={item.reset_cycle}
                      onChange={(e) => handleChange(typeKey, 'reset_cycle', e.target.value)}
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs"
                    >
                      <option value="daily">Reset Tiap Hari</option>
                      <option value="monthly">Reset Tiap Bulan</option>
                      <option value="never">Tidak Pernah Reset</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      updateMutation.mutate({
                        type: item.type,
                        payload: {
                          prefix: item.prefix,
                          date_format: item.date_format,
                          delimiter: item.delimiter,
                          sequence_length: item.sequence_length,
                          reset_cycle: item.reset_cycle,
                        },
                      })
                    }
                    disabled={updateMutation.isPending}
                    className="flex items-center gap-1.5 font-semibold text-xs h-8"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan Format {item.label}</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};
