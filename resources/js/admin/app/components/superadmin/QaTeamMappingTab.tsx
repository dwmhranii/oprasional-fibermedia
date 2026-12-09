import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../ui/table';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../ui/dialog';
import { Checkbox } from '../ui/checkbox';
import { Users, UserCheck, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface TeamItem {
  id: number;
  name: string;
  code?: string;
}

interface QaMappingRow {
  qa_user_id: number;
  qa_user_name: string;
  qa_user_email: string;
  mapped_teams: Array<{ mapping_id: number; team_id: number; team_name: string }>;
  monitors_all: boolean;
}

export const QaTeamMappingTab: React.FC = () => {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['superadmin-qa-team-mappings'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/qa-team-mappings');
      return res?.data || { qa_users: [], teams: [], mappings: [] };
    },
  });

  const teams: TeamItem[] = data?.teams || [];
  const mappings: QaMappingRow[] = data?.mappings || [];

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedQa, setSelectedQa] = useState<QaMappingRow | null>(null);
  const [selectedTeamIds, setSelectedTeamIds] = useState<number[]>([]);

  const handleOpenDialog = (row: QaMappingRow) => {
    setSelectedQa(row);
    setSelectedTeamIds(row.mapped_teams.map((t) => t.team_id));
    setDialogOpen(true);
  };

  const handleToggleTeam = (teamId: number) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const syncMutation = useMutation({
    mutationFn: async () => {
      if (!selectedQa) return;
      return await apiClient.post('/qa-team-mappings/sync', {
        qa_user_id: selectedQa.qa_user_id,
        team_ids: selectedTeamIds,
      });
    },
    onSuccess: (res: any) => {
      toast.success(res?.message || 'Alokasi tim teknisi berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['superadmin-qa-team-mappings'] });
      setDialogOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Gagal menyimpan pemetaan tim.');
    },
  });

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Memuat data pemetaan tim QA...</div>;
  }

  return (
    <div className="space-y-6">
      <Card className="border-border shadow-xs bg-card">
        <CardHeader className="border-b border-border bg-muted/20">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            Pemetaan QA / PIC & Tim Teknisi
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-1">
            Atur tim teknisi yang berada di bawah wewenang validasi masing-masing akun QA (Ketua Teknisi). Secara bawaan (kosong), akun QA memantau semua tim teknisi.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="text-xs">Nama QA / PIC</TableHead>
                <TableHead className="text-xs">Email Akun</TableHead>
                <TableHead className="text-xs">Cakupan Wilayah & Tim Teknisi</TableHead>
                <TableHead className="text-xs text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mappings.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-xs text-muted-foreground">
                    Belum ada akun dengan peran QA/PIC terdaftar di sistem.
                  </TableCell>
                </TableRow>
              ) : (
                mappings.map((row) => (
                  <TableRow key={row.qa_user_id} className="text-xs hover:bg-muted/30">
                    <TableCell className="font-semibold text-foreground">
                      <div className="flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5 text-primary" />
                        <span>{row.qa_user_name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-muted-foreground">{row.qa_user_email}</TableCell>
                    <TableCell>
                      {row.monitors_all ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" />
                          Memantau Semua Tim (Bawaan)
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.mapped_teams.map((t) => (
                            <span
                              key={t.team_id}
                              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20"
                            >
                              {t.team_name}
                            </span>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenDialog(row)}
                        className="h-8 text-xs font-semibold"
                      >
                        Kelola Alokasi Tim
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal Alokasi Tim Teknisi */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Alokasi Tim Teknisi untuk {selectedQa?.qa_user_name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Pilih tim yang akan dipantau oleh akun ini. Jika tidak ada tim yang dicentang, akun akan otomatis memantau seluruh tim.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-3">
            <div className="flex items-center justify-between pb-2 border-b border-border text-xs text-muted-foreground">
              <span>Daftar Tim Lapangan Aktif:</span>
              <button
                type="button"
                onClick={() => setSelectedTeamIds([])}
                className="text-primary hover:underline font-semibold"
              >
                Pilih Semua (Reset)
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {teams.map((t) => {
                const isChecked = selectedTeamIds.includes(t.id);
                return (
                  <label
                    key={t.id}
                    className={`flex items-center justify-between p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                      isChecked
                        ? 'border-primary bg-primary/5 text-foreground font-semibold'
                        : 'border-border hover:bg-muted/30 text-muted-foreground'
                    }`}
                  >
                    <span>{t.name}</span>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleTeam(t.id)}
                      className="rounded border-input text-primary focus:ring-primary w-4 h-4"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
            <Button
              size="sm"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="bg-primary text-primary-foreground font-semibold text-xs"
            >
              {syncMutation.isPending ? 'Menyimpan...' : 'Simpan Alokasi'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
