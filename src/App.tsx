import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Menu, Plus, X } from 'lucide-react';
import { ActiveTab, ExpenseInput, ExpenseRecord } from './types/expense';
import { useExpenseStore } from './hooks/useExpenseStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { HistoryView } from './components/HistoryView';
import { AnalyticsView } from './components/AnalyticsView';
import { BudgetCloudView } from './components/BudgetCloudView';
import { ExpenseFormModal } from './components/ExpenseFormModal';

const TAB_TITLES: Record<ActiveTab, string> = {
  ringkasan: 'Ringkasan Harian',
  riwayat: 'Riwayat Pengeluaran',
  analisis: 'Analisis Kategori',
  'anggaran-cloud': 'Anggaran & Sinkronisasi Cloud',
};

function KasHarianApp() {
  const store = useExpenseStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);

  useEffect(() => {
    if (!store.statusMessage) return;
    const timer = window.setTimeout(() => {
      store.clearStatusMessage();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [store.statusMessage, store.clearStatusMessage]);

  const handleOpenAddModal = () => {
    setEditingExpense(null);
    setModalOpen(true);
  };

  const handleEditExpense = (expense: ExpenseRecord) => {
    setEditingExpense(expense);
    setModalOpen(true);
  };

  const handleDeleteExpense = async (expense: ExpenseRecord) => {
    await store.removeExpense(expense.id);
  };

  const handleModalSubmit = async (input: ExpenseInput, editingId?: string) => {
    if (editingId) {
      return store.editExpense(editingId, input);
    }
    return store.addExpense(input);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen canvas-dots text-[#111315] flex">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          user={store.user}
          syncStatus={store.syncStatus}
          lastSyncedAt={store.lastSyncedAt}
          isAuthActionPending={store.isAuthActionPending}
          onSignIn={store.signInWithGoogle}
          onSignOut={store.signOutFromCloud}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Workspace Header */}
          <header className="h-16 bg-white/90 backdrop-blur-md border-b border-neutral-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden p-2 -ml-2 text-neutral-600 hover:text-[#111315] hover:bg-neutral-100 rounded-xl focus-visible:outline-2 focus-visible:outline-[#111315]"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="min-w-0 flex items-center gap-2 text-sm overflow-hidden">
                <span className="text-neutral-400 hidden sm:inline whitespace-nowrap">
                  KasHarian
                </span>
                <span className="text-neutral-300 hidden sm:inline" aria-hidden="true">
                  /
                </span>
                <AnimatePresence mode="wait">
                  <motion.h1
                    key={activeTab}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="font-display text-base sm:text-lg font-bold tracking-tight text-[#111315] truncate"
                  >
                    {TAB_TITLES[activeTab]}
                  </motion.h1>
                </AnimatePresence>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              type="button"
              onClick={handleOpenAddModal}
              aria-label="Catat Pengeluaran"
              className="group inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-sm font-bold text-[#111315] bg-[#C8F547] hover:bg-[#B6E632] rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111315]"
            >
              <Plus
                className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90"
                aria-hidden="true"
              />
              <span className="sm:hidden">Catat</span>
              <span className="hidden sm:inline">Catat Pengeluaran</span>
            </motion.button>
          </header>

          {/* Main Viewport */}
          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto space-y-5">
            <AnimatePresence>
              {store.statusMessage && (
                <motion.div
                  key="status-banner"
                  role="status"
                  initial={{ opacity: 0, y: -12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className="bg-[#111315] text-white rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium"
                >
                  <span>{store.statusMessage}</span>
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    type="button"
                    onClick={store.clearStatusMessage}
                    aria-label="Tutup notifikasi"
                    className="p-1 text-neutral-400 hover:text-white rounded-lg"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === 'ringkasan' && (
                  <OverviewView
                    expenses={store.expenses}
                    budget={store.budget}
                    todayISO={store.todayISO}
                    user={store.user}
                    localUnsyncedCount={store.localUnsyncedCount}
                    isLoadingCloud={store.isLoadingCloud}
                    isAuthActionPending={store.isAuthActionPending}
                    onOpenAddModal={handleOpenAddModal}
                    onEditExpense={handleEditExpense}
                    onDeleteExpense={handleDeleteExpense}
                    onNavigateHistory={() => setActiveTab('riwayat')}
                    onSignIn={store.signInWithGoogle}
                    onSyncLocalNow={store.syncLocalToCloudNow}
                  />
                )}

                {activeTab === 'riwayat' && (
                  <HistoryView
                    expenses={store.expenses}
                    todayISO={store.todayISO}
                    isLoadingCloud={store.isLoadingCloud}
                    onOpenAddModal={handleOpenAddModal}
                    onEditExpense={handleEditExpense}
                    onDeleteExpense={handleDeleteExpense}
                  />
                )}

                {activeTab === 'analisis' && (
                  <AnalyticsView
                    expenses={store.expenses}
                    todayISO={store.todayISO}
                  />
                )}

                {activeTab === 'anggaran-cloud' && (
                  <BudgetCloudView
                    budget={store.budget}
                    expenses={store.expenses}
                    todayISO={store.todayISO}
                    user={store.user}
                    syncStatus={store.syncStatus}
                    syncError={store.syncError}
                    lastSyncedAt={store.lastSyncedAt}
                    localUnsyncedCount={store.localUnsyncedCount}
                    isAuthActionPending={store.isAuthActionPending}
                    onUpdateBudget={store.updateBudget}
                    onSignIn={store.signInWithGoogle}
                    onSignOut={store.signOutFromCloud}
                    onSyncLocalNow={store.syncLocalToCloudNow}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <ExpenseFormModal
          isOpen={modalOpen}
          editingExpense={editingExpense}
          defaultDateISO={store.todayISO}
          defaultPaymentMethod={store.budget.defaultPaymentMethod}
          onClose={() => setModalOpen(false)}
          onSubmit={handleModalSubmit}
        />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KasHarianApp />
    </ErrorBoundary>
  );
}
