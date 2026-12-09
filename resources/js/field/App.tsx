/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { BottomNav, TabKey } from './components/BottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OutboxModal } from './components/OutboxModal';
import { DashboardScreen } from './screens/DashboardScreen';
import { AttendanceScreen } from './screens/AttendanceScreen';
import { WorkOrdersScreen } from './screens/WorkOrdersScreen';
import { SalesScreen } from './screens/SalesScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { PwaLoginScreen } from './screens/PwaLoginScreen';
import { PwaBrowserInstallPrompt } from './components/PwaBrowserInstallPrompt';
import { NotificationPermissionBanner } from './components/NotificationPermissionBanner';
import { FieldLayout, ToastItem } from './design-system';
import { WorkOrderFilterKey } from './utils/qaStatus';

const MainContent: React.FC = () => {
  const { currentUser, toastMessage } = useApp();
  const [activeTab, setActiveTab] = useState<TabKey>('beranda');
  const [salesMode, setSalesMode] = useState<'list' | 'new_form'>('list');
  const [workOrdersMode, setWorkOrdersMode] = useState<'list' | 'map'>('list');
  const [workOrdersFilter, setWorkOrdersFilter] = useState<WorkOrderFilterKey | undefined>(undefined);
  const [isOutboxOpen, setIsOutboxOpen] = useState<boolean>(false);

  // Terima navigasi tab dari URL query (?tab=...) maupun klik Push Notification Service Worker
  useEffect(() => {
    const applyTargetUrl = (rawUrl: string) => {
      try {
        const parsed = new URL(rawUrl, window.location.origin);
        const tabParam = parsed.searchParams.get('tab');
        if (tabParam === 'tugas' || tabParam === 'sales' || tabParam === 'absensi' || tabParam === 'profil' || tabParam === 'beranda') {
          setActiveTab(tabParam);
        }
      } catch {
        // Abaikan format URL tidak valid
      }
    };

    applyTargetUrl(window.location.href);

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PWA_NOTIFICATION_NAVIGATE' && event.data?.url) {
        applyTargetUrl(String(event.data.url));
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, []);

  // Ensure activeTab is always valid for the current user's role when switching users
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'teknisi' && activeTab === 'sales') {
      setActiveTab('beranda');
    } else if (currentUser.role === 'qa' && activeTab === 'sales') {
      setActiveTab('beranda');
    } else if (currentUser.role === 'sales' && activeTab === 'tugas') {
      setActiveTab('beranda');
    } else if (
      (currentUser.role === 'admin' || currentUser.role === 'superadmin') &&
      (activeTab === 'tugas' || activeTab === 'sales')
    ) {
      setActiveTab('beranda');
    }
  }, [currentUser?.role, activeTab]);

  const handleNavigateTab = (
    tab: TabKey,
    options?: {
      salesMode?: 'list' | 'new_form';
      workOrdersMode?: 'list' | 'map';
      workOrdersFilter?: WorkOrderFilterKey;
    }
  ) => {
    if (options?.salesMode) {
      setSalesMode(options.salesMode);
    } else if (tab === 'sales') {
      setSalesMode('list');
    }
    if (options?.workOrdersMode) {
      setWorkOrdersMode(options.workOrdersMode);
    } else if (tab === 'tugas' && !options?.workOrdersMode) {
      setWorkOrdersMode('list');
    }
    if (options?.workOrdersFilter) {
      setWorkOrdersFilter(options.workOrdersFilter);
    } else if (tab === 'tugas' && !options?.workOrdersFilter) {
      setWorkOrdersFilter(currentUser?.role === 'qa' ? 'needs_review' : 'active');
    }
    setActiveTab(tab);
  };

  return (
    <>
      <FieldLayout
        maxWidth="pwa"
        header={
          <Header
            onOpenOutbox={() => setIsOutboxOpen(true)}
            onNavigateTab={handleNavigateTab}
          />
        }
        toast={toastMessage ? <ToastItem message={toastMessage} tone="safe" /> : undefined}
        offlineBanner={<OfflineIndicator />}
        bottomNav={
          <BottomNav
            activeTab={activeTab}
            onChangeTab={(tab) => handleNavigateTab(tab)}
          />
        }
      >
        <NotificationPermissionBanner />
        {activeTab === 'beranda' && (
          <DashboardScreen onNavigateTab={handleNavigateTab} />
        )}
        {activeTab === 'tugas' && (currentUser?.role === 'teknisi' || currentUser?.role === 'qa') && (
          <WorkOrdersScreen initialViewMode={workOrdersMode} initialFilter={workOrdersFilter} />
        )}
        {activeTab === 'sales' && currentUser?.role === 'sales' && (
          <SalesScreen initialMode={salesMode} />
        )}
        {activeTab === 'absensi' && <AttendanceScreen />}
        {activeTab === 'profil' && (
          <ProfileScreen onOpenOutbox={() => setIsOutboxOpen(true)} />
        )}
      </FieldLayout>

      {/* Outbox Modal */}
      <OutboxModal isOpen={isOutboxOpen} onClose={() => setIsOutboxOpen(false)} />
    </>
  );
};

const AuthGuard: React.FC = () => {
  const { currentUser, token } = useApp();

  // Jika belum masuk atau token sesi PWA tidak aktif, tampilkan Layar Masuk PWA
  if (!currentUser || !token) {
    return <PwaLoginScreen />;
  }

  return <MainContent />;
};

export default function App() {
  return (
    <AppProvider>
      <AuthGuard />
      <PwaBrowserInstallPrompt />
    </AppProvider>
  );
}
