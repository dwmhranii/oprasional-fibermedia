import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FileText,
  Server,
  Layers,
  Wrench,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Plus,
  ClipboardCheck,
  XCircle,
  UserPlus,
  CheckCheck,
} from 'lucide-react';

import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { ValidationQueue } from './ValidationQueue';
import { ProvisioningManagement } from './ProvisioningManagement';
import { WalkInPsbModal } from './WalkInPsbModal';
import { apiClient } from '../../lib/api';

type HubTabKey =
  | 'waiting_acc'
  | 'unassigned'
  | 'installation'
  | 'qa_validation'
  | 'admin_approval'
  | 'completed'
  | 'cancelled';

interface ProvisioningValidationHubProps {
  defaultTab?: HubTabKey | 'validation' | 'provisioning';
}

export const ProvisioningValidationHub: React.FC<ProvisioningValidationHubProps> = ({
  defaultTab = 'installation',
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Walk-in modal state
  const [isWalkInModalOpen, setIsWalkInModalOpen] = useState(false);

  // Auto open Walk-in modal if query param action=walkin is present
  useEffect(() => {
    if (searchParams.get('action') === 'walkin') {
      setIsWalkInModalOpen(true);
    }
  }, [searchParams]);

  // Determine active tab from URL query params or prop default
  const tabParam = searchParams.get('tab');
  const normalizeTab = (tab: string | null): HubTabKey => {
    if (!tab) {
      if (defaultTab === 'validation' || defaultTab === 'waiting_acc') return 'waiting_acc';
      if (defaultTab === 'unassigned') return 'unassigned';
      if (defaultTab === 'provisioning' || defaultTab === 'installation') return 'installation';
      if (defaultTab === 'qa_validation') return 'qa_validation';
      if (defaultTab === 'admin_approval') return 'admin_approval';
      if (defaultTab === 'completed') return 'completed';
      if (defaultTab === 'cancelled') return 'cancelled';
      return 'installation';
    }
    if (tab === 'validation' || tab === 'waiting_acc') return 'waiting_acc';
    if (tab === 'unassigned') return 'unassigned';
    if (tab === 'provisioning' || tab === 'installation') return 'installation';
    if (tab === 'qa_validation' || tab === 'qa' || tab === 'qa_review') return 'qa_validation';
    if (tab === 'admin_approval') return 'admin_approval';
    if (tab === 'completed') return 'completed';
    if (tab === 'cancelled') return 'cancelled';
    return 'installation';
  };

  const [activeTab, setActiveTab] = useState<HubTabKey>(() => normalizeTab(tabParam));

  // Sync state if URL query param changes
  useEffect(() => {
    setActiveTab(normalizeTab(tabParam));
  }, [tabParam, defaultTab]);

  const handleTabChange = (value: string) => {
    setActiveTab(value as HubTabKey);
    setSearchParams({ tab: value });
  };

  // Single unified stats endpoint for all PSB lifecycle tab badges
  const { data: hubStats } = useQuery({
    queryKey: ['provisioningStats'],
    queryFn: async () => {
      try {
        const res = await apiClient.get<any>('/provisionings/stats');
        return res?.data ?? res ?? {};
      } catch {
        return {};
      }
    },
    refetchInterval: 20000,
    refetchIntervalInBackground: false,
  });

  const validationStats = Number(hubStats?.waiting_acc ?? 0);
  const unassignedStats = Number(hubStats?.unassigned ?? 0);
  const installationStats = Number(hubStats?.installation ?? 0);
  const qaStats = Number(hubStats?.qa_validation ?? 0);
  const adminApprovalStats = Number(hubStats?.admin_approval ?? 0);
  const completedStats = Number(hubStats?.completed ?? 0);
  const cancelledStats = Number(hubStats?.cancelled ?? 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header Hub */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 flex items-center justify-end pr-8 pointer-events-none">
          <Layers className="w-56 h-56" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Siklus Pemasangan Sambungan Baru (PSB)
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              Pemasangan Sambungan Baru (PSB)
            </h1>
            <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
              Pusat satu pintu pendaftaran PSB (Sales &amp; Walk-in Kantor), verifikasi berkas NIK/Blacklist,
              manajemen provisi jaringan BFASS/NAS, dan pemantauan pekerjaan tim teknisi lapangan.
            </p>

            {/* Alur Siklus Pemasangan PSB */}
            <div className="pt-2 flex items-center gap-2 flex-wrap text-xs">
              <span className="text-indigo-300 font-semibold text-[11px] uppercase tracking-wider mr-1">
                Alur Siklus:
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-400/30 text-xs font-semibold backdrop-blur-xs">
                1. ACC Admin
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-400/30 text-xs font-semibold backdrop-blur-xs">
                2. Instalasi Teknisi
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-400/30 text-xs font-semibold backdrop-blur-xs">
                3. Validasi QA (15 mnt)
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 text-xs font-semibold backdrop-blur-xs">
                4. Approval Admin
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-semibold backdrop-blur-xs">
                5. Layanan Aktif
              </span>
            </div>
          </div>

          {/* Primary Action Button: Tambah PSB Walk-in Kantor */}
          <div className="flex items-center gap-3 shrink-0">
            <Button
              onClick={() => setIsWalkInModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs h-10 px-5 rounded-xl shadow-lg flex items-center gap-2 border border-indigo-400/30 hover:scale-[1.02] transition-transform"
            >
              <Plus className="w-4 h-4" />
              <span>+ Tambah PSB (Walk-in Kantor)</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Unified Tab Filter Antrean Container */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <div className="bg-card p-2.5 sm:p-3 rounded-2xl border border-border shadow-sm overflow-x-auto">
          <TabsList className="flex items-center w-max bg-muted/80 p-1.5 rounded-xl border border-border gap-1 sm:gap-1.5 shrink-0">
            {/* TAB 1: Menunggu ACC */}
            <TabsTrigger
              value="waiting_acc"
              className="flex-initial shrink-0 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-amber-600 dark:data-[state=active]:text-amber-400 data-[state=active]:shadow-sm data-[state=active]:font-bold text-muted-foreground whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>1. Menunggu ACC</span>
              <Badge className="ml-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] h-5 px-1.5 font-bold rounded-full shrink-0">
                {validationStats}
              </Badge>
            </TabsTrigger>

            {/* TAB 2: Provisioning (BFASS & Penugasan) */}
            <TabsTrigger
              value="unassigned"
              className="flex-initial shrink-0 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-orange-600 dark:data-[state=active]:text-orange-400 data-[state=active]:shadow-sm data-[state=active]:font-bold text-muted-foreground whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>2. Provisioning</span>
              <Badge className="ml-1 bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30 text-[10px] h-5 px-1.5 font-bold rounded-full shrink-0">
                {unassignedStats}
              </Badge>
            </TabsTrigger>

            {/* TAB 3: Dikerjakan (Instalasi) */}
            <TabsTrigger
              value="installation"
              className="flex-initial shrink-0 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-blue-600 dark:data-[state=active]:text-blue-400 data-[state=active]:shadow-sm data-[state=active]:font-bold text-muted-foreground whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span>3. Dikerjakan (Instalasi)</span>
              <Badge className="ml-1 bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 text-[10px] h-5 px-1.5 font-bold rounded-full shrink-0">
                {installationStats}
              </Badge>
            </TabsTrigger>

            {/* TAB 4: Validasi QA/PIC */}
            <TabsTrigger
              value="qa_validation"
              className="flex-initial shrink-0 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-purple-600 dark:data-[state=active]:text-purple-400 data-[state=active]:shadow-sm data-[state=active]:font-bold text-muted-foreground whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>4. Validasi QA/PIC</span>
              <Badge className="ml-1 bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 text-[10px] h-5 px-1.5 font-bold rounded-full shrink-0">
                {qaStats}
              </Badge>
            </TabsTrigger>

            {/* TAB 5: Approval Admin */}
            <TabsTrigger
              value="admin_approval"
              className="flex-initial shrink-0 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-indigo-600 dark:data-[state=active]:text-indigo-400 data-[state=active]:shadow-sm data-[state=active]:font-bold text-muted-foreground whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5 shrink-0" />
              <span>5. Approval Admin</span>
              <Badge className="ml-1 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 text-[10px] h-5 px-1.5 font-bold rounded-full shrink-0">
                {adminApprovalStats}
              </Badge>
            </TabsTrigger>

            {/* TAB 6: Selesai */}
            <TabsTrigger
              value="completed"
              className="flex-initial shrink-0 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-400 data-[state=active]:shadow-sm data-[state=active]:font-bold text-muted-foreground whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>6. Selesai</span>
              <Badge className="ml-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] h-5 px-1.5 font-bold rounded-full shrink-0">
                {completedStats}
              </Badge>
            </TabsTrigger>

            {/* TAB 7: Dibatalkan */}
            <TabsTrigger
              value="cancelled"
              className="flex-initial shrink-0 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all data-[state=active]:bg-card data-[state=active]:text-rose-600 dark:data-[state=active]:text-rose-400 data-[state=active]:shadow-sm data-[state=active]:font-bold text-muted-foreground whitespace-nowrap"
            >
              <XCircle className="w-3.5 h-3.5 shrink-0" />
              <span>7. Dibatalkan</span>
              <Badge className="ml-1 bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-[10px] h-5 px-1.5 font-bold rounded-full shrink-0">
                {cancelledStats}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="waiting_acc" className="mt-0 focus-visible:outline-none">
          <ValidationQueue isEmbedded={true} initialStatusFilter="pending" onOpenWalkInModal={() => setIsWalkInModalOpen(true)} />
        </TabsContent>

        <TabsContent value="unassigned" className="mt-0 focus-visible:outline-none">
          <ProvisioningManagement isEmbedded={true} queueTab="unassigned" initialStatusFilter="all" onOpenWalkInModal={() => setIsWalkInModalOpen(true)} />
        </TabsContent>

        <TabsContent value="installation" className="mt-0 focus-visible:outline-none">
          <ProvisioningManagement isEmbedded={true} queueTab="installation" initialStatusFilter="all" onOpenWalkInModal={() => setIsWalkInModalOpen(true)} />
        </TabsContent>

        <TabsContent value="qa_validation" className="mt-0 focus-visible:outline-none">
          <ProvisioningManagement isEmbedded={true} queueTab="qa_validation" initialStatusFilter="all" onOpenWalkInModal={() => setIsWalkInModalOpen(true)} />
        </TabsContent>

        <TabsContent value="admin_approval" className="mt-0 focus-visible:outline-none">
          <ProvisioningManagement isEmbedded={true} queueTab="admin_approval" initialStatusFilter="all" onOpenWalkInModal={() => setIsWalkInModalOpen(true)} />
        </TabsContent>

        <TabsContent value="completed" className="mt-0 focus-visible:outline-none">
          <ProvisioningManagement isEmbedded={true} queueTab="completed" initialStatusFilter="all" onOpenWalkInModal={() => setIsWalkInModalOpen(true)} />
        </TabsContent>

        <TabsContent value="cancelled" className="mt-0 focus-visible:outline-none">
          <ProvisioningManagement isEmbedded={true} queueTab="cancelled" initialStatusFilter="all" onOpenWalkInModal={() => setIsWalkInModalOpen(true)} />
        </TabsContent>
      </Tabs>

      {/* Modal Form Tambah PSB (Walk-in Kantor) */}
      <WalkInPsbModal
        open={isWalkInModalOpen}
        onOpenChange={setIsWalkInModalOpen}
      />
    </div>
  );
};
