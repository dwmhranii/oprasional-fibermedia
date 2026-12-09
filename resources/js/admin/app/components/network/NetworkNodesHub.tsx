import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Network, Server, Layers, Cable } from 'lucide-react';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { OltManagement } from './OltManagement';
import { OdpManagement } from './OdpManagement';
import { OdcManagement } from './OdcManagement';
import { NetworkCableManagement } from './NetworkCableManagement';
import { PageHeader } from '@shared/ui/PageHeader';
import { StatCards } from '@shared/ui/StatCards';

type TabKey = 'olt' | 'odc' | 'odp' | 'cable';

interface NetworkNodesHubProps {
  defaultTab?: TabKey;
}

export const NetworkNodesHub: React.FC<NetworkNodesHubProps> = ({ defaultTab = 'odp' }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabKey) || defaultTab;
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const { can, isSuperadmin } = useAuth();

  const canViewNetwork = isSuperadmin || can('network.view');

  const { data: olts = [] } = useQuery<any[]>({
    queryKey: ['networkOltsCount'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/network/olts');
      return Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
    },
    enabled: canViewNetwork,
  });

  const { data: odcsRes } = useQuery<any>({
    queryKey: ['networkOdcsCount'],
    queryFn: async () => apiClient.get<any>('/odcs', { params: { per_page: 1 } }),
    enabled: canViewNetwork,
  });

  const { data: odpsRes } = useQuery<any>({
    queryKey: ['networkOdpsCount'],
    queryFn: async () => apiClient.get<any>('/odps', { params: { per_page: 1 } }),
    enabled: canViewNetwork,
  });

  const { data: cablesRes } = useQuery<any>({
    queryKey: ['networkCablesCount'],
    queryFn: async () => apiClient.get<any>('/network/cables', { params: { per_page: 1 } }),
    enabled: canViewNetwork,
  });

  useEffect(() => {
    const tabFromUrl = searchParams.get('tab') as TabKey;
    if (tabFromUrl && ['olt', 'odc', 'odp', 'cable'].includes(tabFromUrl)) {
      setActiveTab(tabFromUrl);
    } else if (!tabFromUrl && defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [searchParams, defaultTab]);

  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const statItems = [
    {
      title: 'Total OLT',
      value: olts.length,
      variant: 'info' as const,
      icon: Server,
    },
    {
      title: 'Total ODC',
      value: odcsRes?.meta?.total ?? odcsRes?.data?.length ?? 0,
      variant: 'neutral' as const,
      icon: Layers,
    },
    {
      title: 'Total ODP',
      value: odpsRes?.meta?.total ?? odpsRes?.data?.length ?? 0,
      variant: 'success' as const,
      icon: Network,
    },
    {
      title: 'Total Jalur Kabel',
      value: cablesRes?.meta?.total ?? cablesRes?.data?.length ?? 0,
      variant: 'warning' as const,
      icon: Cable,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="OLT, ODC, ODP & Kabel"
        subtitle="Manajemen simpul perangkat pasif dan aktif jaringan FTTH Fibermedia"
      />

      {/* Network Stats Cards */}
      <StatCards columns={4} items={statItems} />

      {/* Tab Navigation */}
      <div className="flex border-b border-border space-x-2">
        <button
          type="button"
          onClick={() => handleTabChange('olt')}
          className={`flex items-center space-x-2 px-4 py-2 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'olt'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Server className="w-4 h-4" />
          <span>OLT</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('odc')}
          className={`flex items-center space-x-2 px-4 py-2 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'odc'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>ODC</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('odp')}
          className={`flex items-center space-x-2 px-4 py-2 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'odp'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Network className="w-4 h-4" />
          <span>ODP</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('cable')}
          className={`flex items-center space-x-2 px-4 py-2 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'cable'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Cable className="w-4 h-4" />
          <span>Kabel Distribusi & Feeder</span>
        </button>
      </div>

      {/* Content Rendering */}
      <div>
        {activeTab === 'olt' && <OltManagement />}

        {activeTab === 'odc' && <OdcManagement />}

        {activeTab === 'odp' && <OdpManagement />}

        {activeTab === 'cable' && <NetworkCableManagement />}
      </div>
    </div>
  );
};

export default NetworkNodesHub;
