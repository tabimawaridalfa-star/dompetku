import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Cloud,
  CloudOff,
  LayoutDashboard,
  ListOrdered,
  LogIn,
  LogOut,
  RefreshCw,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { ActiveTab, SyncStatus } from '../types/expense';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  user: User | null;
  syncStatus: SyncStatus;
  lastSyncedAt: Date | null;
  isAuthActionPending: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: ReadonlyArray<{
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'riwayat', label: 'Riwayat', icon: ListOrdered },
  { id: 'analisis', label: 'Analisis', icon: BarChart3 },
  { id: 'anggaran-cloud', label: 'Anggaran & Cloud', icon: SlidersHorizontal },
];

function formatSyncTime(date: Date | null): string {
  if (!date) return '';
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function Sidebar({
  activeTab,
  onSelectTab,
  user,
  syncStatus,
  lastSyncedAt,
  isAuthActionPending,
  onSignIn,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const renderSyncLabel = () => {
    if (!user) return 'Mode Lokal';
    if (syncStatus === 'syncing') return 'Menyinkronkan...';
    if (syncStatus === 'error') return 'Gagal Sinkron';
    if (lastSyncedAt) return `Tersinkron · ${formatSyncTime(lastSyncedAt)}`;
    return 'Tersinkron Cloud';
  };

  const renderSyncIcon = () => {
    if (!user) return <CloudOff className="w-4 h-4 text-neutral-500 shrink-0" aria-hidden="true" />;
    if (syncStatus === 'syncing') {
      return <RefreshCw className="w-4 h-4 text-[#111315] animate-spin shrink-0" aria-hidden="true" />;
    }
    if (syncStatus === 'error') {
      return <CloudOff className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />;
    }
    return (
      <motion.div
        animate={{ y: [0, -2, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Cloud className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
      </motion.div>
    );
  };

  const renderSidebarBody = (layoutPrefix: string) => (
    <div className="flex flex-col h-full bg-white border-r border-neutral-200/90 w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-neutral-200/80 shrink-0">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <motion.div
            whileHover={{ rotate: -8, scale: 1.08 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 20 }}
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-[#111315] text-[#C8F547] flex items-center justify-center shrink-0"
          >
            <Wallet className="w-4 h-4" />
          </motion.div>
          <span className="font-display text-lg font-bold tracking-tight text-[#111315]">
            KasHarian
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-2 -mr-2 text-neutral-500 hover:text-[#111315] rounded-xl focus-visible:outline-2 focus-visible:outline-[#111315]"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Navigasi utama" className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ x: isActive ? 0 : 3 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#111315] ${
                isActive ? 'text-white' : 'text-neutral-600 hover:bg-neutral-100 hover:text-[#111315]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={`${layoutPrefix}-active-nav`}
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                  className="absolute inset-0 bg-[#111315] rounded-xl"
                />
              )}
              <Icon
                className={`relative z-10 w-4 h-4 shrink-0 transition-transform ${
                  isActive ? 'text-[#C8F547] scale-105' : 'text-neutral-400'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10">{item.label}</span>
            </motion.button>
          );
        })}
      </nav>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: 0.14 }}
        className="p-4 border-t border-neutral-200/80 space-y-3 shrink-0 bg-[#FAFAF8]"
      >
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5">{renderSyncIcon()}</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#111315] truncate">
              {user ? user.displayName || 'Akun Google' : 'Penyimpanan Lokal'}
            </p>
            <p className="text-xs text-neutral-500 truncate mt-0.5">
              {user ? user.email : 'Tersimpan di perangkat ini'}
            </p>
            <p
              className={`text-xs mt-1 font-medium ${
                syncStatus === 'error'
                  ? 'text-rose-600'
                  : user
                    ? 'text-emerald-700'
                    : 'text-neutral-500'
              }`}
            >
              {renderSyncLabel()}
            </p>
          </div>
        </div>

        {user ? (
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={onSignOut}
            disabled={isAuthActionPending}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 hover:bg-neutral-100 rounded-xl whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#111315]"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Keluar Akun</span>
          </motion.button>
        ) : (
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={onSignIn}
            disabled={isAuthActionPending}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-white bg-[#111315] hover:bg-neutral-800 rounded-xl whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#111315]"
          >
            <LogIn className="w-3.5 h-3.5 text-[#C8F547] shrink-0" aria-hidden="true" />
            <span>{isAuthActionPending ? 'Menghubungkan...' : 'Sinkronkan dengan Google'}</span>
          </motion.button>
        )}
      </motion.div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {renderSidebarBody('desktop')}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.button
              type="button"
              aria-label="Tutup latar belakang menu"
              onClick={onCloseMobile}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-[#111315]/50 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              className="relative z-10 h-full"
            >
              {renderSidebarBody('mobile')}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
