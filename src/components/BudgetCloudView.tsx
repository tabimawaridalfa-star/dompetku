import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Cloud,
  CloudOff,
  CloudUpload,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BudgetSettings,
  ExpenseRecord,
  PAYMENT_METHODS,
  PaymentMethod,
  SyncStatus,
} from '../types/expense';
import {
  expensesToCsv,
  formatIDR,
  parseAmountInput,
  validateBudgetSettings,
} from '../utils/expenseLogic';

interface BudgetCloudViewProps {
  budget: BudgetSettings;
  expenses: ExpenseRecord[];
  todayISO: string;
  user: User | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: Date | null;
  localUnsyncedCount: number;
  isAuthActionPending: boolean;
  onUpdateBudget: (next: BudgetSettings) => Promise<{ ok: boolean; error?: string }>;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncLocalNow: () => void;
}

export function BudgetCloudView({
  budget,
  expenses,
  todayISO,
  user,
  syncStatus,
  syncError,
  lastSyncedAt,
  localUnsyncedCount,
  isAuthActionPending,
  onUpdateBudget,
  onSignIn,
  onSignOut,
  onSyncLocalNow,
}: BudgetCloudViewProps) {
  const [dailyLimit, setDailyLimit] = useState(String(budget.dailyLimit));
  const [monthlyLimit, setMonthlyLimit] = useState(String(budget.monthlyLimit));
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState<PaymentMethod>(
    budget.defaultPaymentMethod
  );
  const [errors, setErrors] = useState<
    Partial<Record<'dailyLimit' | 'monthlyLimit' | 'defaultPaymentMethod', string>>
  >({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDailyLimit(String(budget.dailyLimit));
    setMonthlyLimit(String(budget.monthlyLimit));
    setDefaultPaymentMethod(budget.defaultPaymentMethod);
  }, [budget]);

  const handleBudgetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(null);

    const check = validateBudgetSettings({
      dailyLimit,
      monthlyLimit,
      defaultPaymentMethod,
    });
    if (!check.valid || !check.sanitized) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSaving(true);
    const res = await onUpdateBudget(check.sanitized);
    setSaving(false);

    if (res.ok) {
      setSavedNotice(
        user
          ? 'Target anggaran disimpan dan disinkronkan ke cloud.'
          : 'Target anggaran disimpan di perangkat ini.'
      );
    }
  };

  const handleExportBackup = () => {
    const csv = expensesToCsv(expenses);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kasharian-cadangan-${todayISO}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left: Budget Target Configuration */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        className="lg:col-span-6 bg-white border border-neutral-200/90 rounded-2xl p-6"
      >
        <h2 className="font-display text-lg font-bold tracking-tight text-[#111315]">
          Target Anggaran Pengeluaran
        </h2>
        <p className="text-xs text-neutral-500 mt-1">
          Atur batas pengeluaran harian dan bulanan untuk memantau sisa anggaran secara otomatis.
        </p>

        <form onSubmit={handleBudgetSubmit} noValidate className="mt-6 space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          >
            <label
              htmlFor="budget-daily-limit"
              className="block text-sm font-semibold text-[#111315] mb-1.5"
            >
              Batas Pengeluaran Harian (Rp)
            </label>
            <input
              id="budget-daily-limit"
              type="text"
              inputMode="numeric"
              value={dailyLimit}
              onChange={(e) => {
                setDailyLimit(e.target.value);
                if (errors.dailyLimit) setErrors((p) => ({ ...p, dailyLimit: undefined }));
              }}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10 transition-colors"
            />
            <AnimatePresence mode="wait">
              {!errors.dailyLimit && Number.isFinite(parseAmountInput(dailyLimit)) && (
                <motion.p
                  key="daily-preview"
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.16 }}
                  className="mt-1.5 text-xs font-mono tabular-nums text-neutral-500"
                >
                  Terbaca: {formatIDR(parseAmountInput(dailyLimit))} / hari
                </motion.p>
              )}
              {errors.dailyLimit && (
                <motion.p
                  key="daily-error"
                  role="alert"
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: [0, -4, 4, -2, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28 }}
                  className="mt-1.5 text-xs font-medium text-rose-600"
                >
                  {errors.dailyLimit}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          >
            <label
              htmlFor="budget-monthly-limit"
              className="block text-sm font-semibold text-[#111315] mb-1.5"
            >
              Batas Pengeluaran Bulanan (Rp)
            </label>
            <input
              id="budget-monthly-limit"
              type="text"
              inputMode="numeric"
              value={monthlyLimit}
              onChange={(e) => {
                setMonthlyLimit(e.target.value);
                if (errors.monthlyLimit) setErrors((p) => ({ ...p, monthlyLimit: undefined }));
              }}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10 transition-colors"
            />
            <AnimatePresence mode="wait">
              {!errors.monthlyLimit && Number.isFinite(parseAmountInput(monthlyLimit)) && (
                <motion.p
                  key="monthly-preview"
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.16 }}
                  className="mt-1.5 text-xs font-mono tabular-nums text-neutral-500"
                >
                  Terbaca: {formatIDR(parseAmountInput(monthlyLimit))} / bulan
                </motion.p>
              )}
              {errors.monthlyLimit && (
                <motion.p
                  key="monthly-error"
                  role="alert"
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: [0, -4, 4, -2, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28 }}
                  className="mt-1.5 text-xs font-medium text-rose-600"
                >
                  {errors.monthlyLimit}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            <label
              htmlFor="budget-default-payment"
              className="block text-sm font-semibold text-[#111315] mb-1.5"
            >
              Metode Pembayaran Bawaan
            </label>
            <select
              id="budget-default-payment"
              value={defaultPaymentMethod}
              onChange={(e) => setDefaultPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3.5 py-2.5 text-sm text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10 transition-colors"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </motion.div>

          <AnimatePresence>
            {savedNotice && (
              <motion.p
                key="saved-notice"
                role="status"
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="text-xs font-semibold text-emerald-700"
              >
                {savedNotice}
              </motion.p>
            )}
          </AnimatePresence>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="pt-2"
          >
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-bold text-white bg-[#111315] hover:bg-neutral-800 rounded-xl whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111315]"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan Anggaran'}
            </motion.button>
          </motion.div>
        </form>
      </motion.section>

      {/* Right: Cloud Synchronization Center */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
        className="lg:col-span-6 bg-white border border-neutral-200/90 rounded-2xl overflow-hidden flex flex-col justify-between"
      >
        <div>
          <div className="bg-[#111315] text-white px-6 py-5 flex items-start justify-between gap-4 relative overflow-hidden">
            <div className="relative z-10">
              <h2 className="font-display text-lg font-bold tracking-tight text-white">
                Sinkronisasi Cloud Firebase
              </h2>
              <p className="text-xs text-neutral-400 mt-1">
                Simpan dan sinkronkan seluruh catatan pengeluaran Anda secara real-time lintas perangkat.
              </p>
            </div>
            <motion.div
              animate={{ y: [0, -3, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0 relative z-10"
            >
              {user ? (
                <Cloud className="w-5 h-5 text-[#C8F547]" aria-hidden="true" />
              ) : (
                <CloudOff className="w-5 h-5 text-neutral-400" aria-hidden="true" />
              )}
            </motion.div>
          </div>

          <div className="p-6 space-y-5">
            <dl className="divide-y divide-neutral-100 border-b border-neutral-100 text-sm">
              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ x: 2 }}
                transition={{ duration: 0.2, delay: 0.08 }}
                className="py-3 first:pt-0 flex items-center justify-between gap-4"
              >
                <dt className="text-neutral-500">Status Koneksi</dt>
                <dd
                  className={`font-semibold ${
                    syncStatus === 'error'
                      ? 'text-rose-700'
                      : user
                        ? 'text-emerald-700'
                        : 'text-[#111315]'
                  }`}
                >
                  {!user
                    ? 'Mode Lokal (Belum terhubung)'
                    : syncStatus === 'syncing'
                      ? 'Sedang menyinkronkan...'
                      : syncStatus === 'error'
                        ? 'Sinkronisasi bermasalah'
                        : 'Terhubung & Real-time'}
                </dd>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ x: 2 }}
                transition={{ duration: 0.2, delay: 0.12 }}
                className="py-3 flex items-center justify-between gap-4"
              >
                <dt className="text-neutral-500">Akun Cloud</dt>
                <dd className="font-semibold text-[#111315] truncate max-w-[240px]">
                  {user ? user.email || user.displayName : 'Belum masuk'}
                </dd>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ x: 2 }}
                transition={{ duration: 0.2, delay: 0.16 }}
                className="py-3 flex items-center justify-between gap-4"
              >
                <dt className="text-neutral-500">Catatan Aktif</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#111315]">
                  {expenses.length} transaksi · {formatIDR(expenses.reduce((s, e) => s + e.amount, 0))}
                </dd>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ x: 2 }}
                transition={{ duration: 0.2, delay: 0.2 }}
                className="py-3 flex items-center justify-between gap-4"
              >
                <dt className="text-neutral-500">Catatan Lokal Belum Diunggah</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#111315]">
                  {localUnsyncedCount} catatan
                </dd>
              </motion.div>

              {lastSyncedAt && user && (
                <motion.div
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ x: 2 }}
                  transition={{ duration: 0.2, delay: 0.24 }}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <dt className="text-neutral-500">Sinkron Terakhir</dt>
                  <dd className="font-mono tabular-nums text-neutral-700">
                    {lastSyncedAt.toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </dd>
                </motion.div>
              )}
            </dl>

            <AnimatePresence>
              {syncError && (
                <motion.div
                  key="sync-error"
                  role="alert"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="px-3.5 py-2.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl"
                >
                  {syncError}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="px-6 pb-6 space-y-3"
        >
          {!user ? (
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              type="button"
              onClick={onSignIn}
              disabled={isAuthActionPending}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#111315] bg-[#C8F547] hover:bg-[#B6E632] rounded-xl whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111315]"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>
                {isAuthActionPending
                  ? 'Membuka jendela masuk Google...'
                  : 'Masuk dengan Google untuk Sinkronisasi Cloud'}
              </span>
            </motion.button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3">
              <motion.button
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                type="button"
                onClick={onSyncLocalNow}
                disabled={syncStatus === 'syncing'}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-[#111315] bg-[#C8F547] hover:bg-[#B6E632] rounded-xl whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#111315]"
              >
                {syncStatus === 'syncing' ? (
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudUpload className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {localUnsyncedCount > 0
                    ? `Unggah ${localUnsyncedCount} Catatan Lokal`
                    : 'Sinkronkan Ulang'}
                </span>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                type="button"
                onClick={onSignOut}
                disabled={isAuthActionPending}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-xl whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#111315]"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Keluar</span>
              </motion.button>
            </div>
          )}

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            type="button"
            onClick={handleExportBackup}
            disabled={expenses.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-xl whitespace-nowrap disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#111315]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unduh Cadangan Data (CSV)</span>
          </motion.button>
        </motion.div>
      </motion.section>
    </div>
  );
}
