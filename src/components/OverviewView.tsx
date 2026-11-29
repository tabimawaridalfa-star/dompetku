import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Cloud,
  CloudUpload,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BudgetSettings,
  ExpenseRecord,
  getCategoryLabel,
  getPaymentMethodLabel,
} from '../types/expense';
import {
  computeDailySeries,
  computeDashboardMetrics,
  formatIDR,
  formatRelativeDateID,
  formatShortDateID,
} from '../utils/expenseLogic';
import { CategoryIconTile } from './CategoryIconTile';
import { AnimatedRupiah } from './AnimatedRupiah';

interface OverviewViewProps {
  expenses: ExpenseRecord[];
  budget: BudgetSettings;
  todayISO: string;
  user: User | null;
  localUnsyncedCount: number;
  isLoadingCloud: boolean;
  isAuthActionPending: boolean;
  onOpenAddModal: () => void;
  onEditExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (expense: ExpenseRecord) => void;
  onNavigateHistory: () => void;
  onSignIn: () => void;
  onSyncLocalNow: () => void;
}

const BUDGET_STATUS_META = {
  aman: {
    label: 'Aman terkendali',
    heroText: 'text-[#C8F547]',
    cardText: 'text-emerald-700',
    barColor: 'bg-[#C8F547]',
  },
  mendekati: {
    label: 'Mendekati batas harian',
    heroText: 'text-amber-300',
    cardText: 'text-amber-700',
    barColor: 'bg-amber-400',
  },
  melebihi: {
    label: 'Melebihi batas harian',
    heroText: 'text-rose-300',
    cardText: 'text-rose-700',
    barColor: 'bg-rose-400',
  },
} as const;

export function OverviewView({
  expenses,
  budget,
  todayISO,
  user,
  localUnsyncedCount,
  isLoadingCloud,
  isAuthActionPending,
  onOpenAddModal,
  onEditExpense,
  onDeleteExpense,
  onNavigateHistory,
  onSignIn,
  onSyncLocalNow,
}: OverviewViewProps) {
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);

  const metrics = useMemo(
    () => computeDashboardMetrics(expenses, budget, todayISO),
    [expenses, budget, todayISO]
  );

  const dailySeries = useMemo(
    () => computeDailySeries(expenses, 7, todayISO),
    [expenses, todayISO]
  );

  const maxBarValue = useMemo(() => {
    const maxData = Math.max(...dailySeries.map((d) => d.total), 0);
    return Math.max(maxData, budget.dailyLimit, 50_000);
  }, [dailySeries, budget.dailyLimit]);

  const selectedDayExpenses = useMemo(
    () => expenses.filter((e) => e.date === selectedDate),
    [expenses, selectedDate]
  );

  const selectedDayTotal = useMemo(
    () => selectedDayExpenses.reduce((sum, e) => sum + e.amount, 0),
    [selectedDayExpenses]
  );

  const statusMeta = BUDGET_STATUS_META[metrics.dailyStatus];
  const progressClamped = Math.min(metrics.dailyPercent, 100);

  return (
    <div className="space-y-6">
      {/* Contextual Cloud Sync Action Strip */}
      {!user ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white border border-neutral-200/90 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <motion.div
              animate={{ y: [0, -2.5, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-9 h-9 rounded-xl bg-[#ECFCCB] text-[#365314] flex items-center justify-center shrink-0"
            >
              <Cloud className="w-4 h-4" aria-hidden="true" />
            </motion.div>
            <div>
              <p className="text-sm font-semibold text-[#111315]">
                Aktifkan Sinkronisasi Cloud
              </p>
              <p className="text-xs text-neutral-600 mt-0.5">
                Saat ini tersimpan lokal ({localUnsyncedCount} catatan). Masuk dengan Google biar catatan pengeluaran otomatis sinkron di semua perangkat.
              </p>
            </div>
          </div>
          <motion.button
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={onSignIn}
            disabled={isAuthActionPending}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#111315] hover:bg-neutral-800 rounded-xl whitespace-nowrap shrink-0 self-start sm:self-center disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#111315]"
          >
            {isAuthActionPending ? 'Menghubungkan...' : 'Masuk dengan Google'}
          </motion.button>
        </motion.div>
      ) : localUnsyncedCount > 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-neutral-200/90 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <motion.div
              animate={{ y: [0, -2.5, 0] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              className="w-9 h-9 rounded-xl bg-[#ECFCCB] text-[#365314] flex items-center justify-center shrink-0"
            >
              <CloudUpload className="w-4 h-4" aria-hidden="true" />
            </motion.div>
            <div>
              <p className="text-sm font-semibold text-[#111315]">
                Ada {localUnsyncedCount} catatan lokal belum diunggah
              </p>
              <p className="text-xs text-neutral-600 mt-0.5">
                Gabungkan catatan dari perangkat ini ke akun cloud Anda sekarang.
              </p>
            </div>
          </div>
          <motion.button
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={onSyncLocalNow}
            className="px-4 py-2 text-xs font-semibold text-[#111315] bg-[#C8F547] hover:bg-[#B6E632] rounded-xl whitespace-nowrap shrink-0 self-start sm:self-center focus-visible:outline-2 focus-visible:outline-[#111315]"
          >
            Unggah ke Cloud
          </motion.button>
        </motion.div>
      ) : null}

      {/* Top Bento Row: Obsidian Hero Anchor (7 cols) + Secondary Metrics Stack (5 cols) */}
      <section
        aria-label="Ringkasan metrik pengeluaran"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Focal Anchor: Obsidian Ink Hero Card */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 relative overflow-hidden bg-[#111315] text-white rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          {/* Ambient Animated Geometric Contour Line Art */}
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 400 220"
            fill="none"
            animate={{ rotate: [0, 8, 0], scale: [1, 1.04, 1] }}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -right-10 -top-6 w-72 h-52 opacity-[0.11] origin-center"
          >
            <circle cx="280" cy="70" r="90" stroke="#C8F547" strokeWidth="1.2" />
            <circle cx="280" cy="70" r="130" stroke="#FFFFFF" strokeWidth="1" />
            <circle cx="280" cy="70" r="170" stroke="#FFFFFF" strokeWidth="0.8" />
          </motion.svg>

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-neutral-400">
                Pengeluaran Hari Ini · {formatShortDateID(todayISO)}
              </p>
              <div className="mt-2.5">
                <AnimatedRupiah
                  data-testid="kpi-today-total"
                  value={metrics.todayTotal}
                  className="text-3xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight text-white"
                />
              </div>
              <p className="mt-2 text-xs text-neutral-300 tabular-nums">
                {metrics.todayCount} transaksi tercatat hari ini
              </p>
            </div>

            <motion.button
              whileHover={{ y: -1, scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={onOpenAddModal}
              className="group inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#111315] bg-[#C8F547] hover:bg-[#B6E632] rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8F547]"
            >
              <Plus
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-90"
                aria-hidden="true"
              />
              <span>Tambah Cepat</span>
            </motion.button>
          </div>

          <div className="relative z-10 space-y-2.5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between gap-4 text-xs">
              <span className={`font-semibold ${statusMeta.heroText}`}>
                {statusMeta.label} ({metrics.dailyPercent}%)
              </span>
              <span className="font-mono tabular-nums text-neutral-300">
                Target {formatIDR(metrics.dailyLimit)} / hari
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressClamped}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Persentase pemakaian anggaran harian"
              className="relative h-2.5 w-full bg-white/12 rounded-full overflow-hidden"
            >
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.max(progressClamped / 100, 0.02) }}
                transition={{ type: 'spring', stiffness: 220, damping: 28 }}
                className={`relative h-full w-full origin-left rounded-full overflow-hidden ${statusMeta.barColor}`}
              >
                <motion.span
                  aria-hidden="true"
                  animate={{ x: ['-100%', '220%'] }}
                  transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 2.2, ease: 'easeInOut' }}
                  className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                />
              </motion.div>
            </div>
            <p className="text-xs text-neutral-400">
              {metrics.dailyRemaining >= 0
                ? `Masih ada ruang ${formatIDR(metrics.dailyRemaining)} buat sisa hari ini.`
                : `Sudah melewati batas harian sebesar ${formatIDR(Math.abs(metrics.dailyRemaining))}.`}
            </p>
          </div>
        </motion.div>

        {/* Secondary Metrics Stack: Single Unified White Surface with Staggered Rows */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-white border border-neutral-200/90 rounded-2xl divide-y divide-neutral-100 flex flex-col justify-between overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22, delay: 0.08 }}
            whileHover={{ x: 3 }}
            className="p-5 flex items-center justify-between gap-4 hover:bg-[#FAFAF8]"
          >
            <div>
              <p className="text-xs font-medium text-neutral-500">Sisa Anggaran Harian</p>
              <p className={`mt-1 text-xs font-medium ${statusMeta.cardText}`}>
                {statusMeta.label}
              </p>
            </div>
            <AnimatedRupiah
              data-testid="kpi-daily-remaining"
              value={metrics.dailyRemaining}
              className={`text-xl font-bold font-mono tabular-nums ${
                metrics.dailyRemaining < 0 ? 'text-rose-600' : 'text-[#111315]'
              }`}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22, delay: 0.13 }}
            whileHover={{ x: 3 }}
            className="p-5 flex items-center justify-between gap-4 hover:bg-[#FAFAF8]"
          >
            <div>
              <p className="text-xs font-medium text-neutral-500">Total Bulan Ini</p>
              <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                {metrics.monthPercent}% dari {formatIDR(metrics.monthlyLimit)}
              </p>
            </div>
            <AnimatedRupiah
              data-testid="kpi-month-total"
              value={metrics.monthTotal}
              className="text-xl font-bold font-mono tabular-nums text-[#111315]"
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22, delay: 0.18 }}
            whileHover={{ x: 3 }}
            className="p-5 flex items-center justify-between gap-4 hover:bg-[#FAFAF8]"
          >
            <div>
              <p className="text-xs font-medium text-neutral-500">Rata-rata 7 Hari</p>
              <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                Total 7 hari: {formatIDR(metrics.total7d)}
              </p>
            </div>
            <AnimatedRupiah
              value={metrics.dailyAverage7d}
              className="text-xl font-bold font-mono tabular-nums text-[#111315]"
            />
          </motion.div>
        </motion.div>
      </section>

      {/* Main 2-Column Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Kinetic 7-Day Trend Bar Chart */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-white border border-neutral-200/90 rounded-2xl p-6 flex flex-col justify-between gap-6"
        >
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-[#111315]">
                  Tren 7 Hari Terakhir
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Klik batang hari buat cek rincian transaksinya
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                Batas {formatIDR(budget.dailyLimit)}
              </span>
            </div>

            {/* Interactive Spring-Animated 7-Day Bar Chart */}
            <div className="mt-6">
              <div className="relative h-44 flex items-end justify-between gap-2.5 pt-6 border-b border-neutral-200">
                {budget.dailyLimit > 0 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-0 right-0 border-t border-dashed border-neutral-300 pointer-events-none"
                    style={{
                      bottom: `${Math.min(Math.round((budget.dailyLimit / maxBarValue) * 100), 100)}%`,
                    }}
                  />
                )}

                {dailySeries.map((point, idx) => {
                  const heightPct =
                    point.total > 0
                      ? Math.max(Math.round((point.total / maxBarValue) * 100), 7)
                      : 3;
                  const isSelected = point.date === selectedDate;
                  const overLimit = budget.dailyLimit > 0 && point.total > budget.dailyLimit;

                  return (
                    <motion.button
                      key={point.date}
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={() => setSelectedDate(point.date)}
                      aria-pressed={isSelected}
                      aria-label={`${point.weekday} ${point.shortDate}: ${formatIDR(point.total)}`}
                      className="group relative flex-1 flex flex-col items-center justify-end h-full focus-visible:outline-2 focus-visible:outline-[#111315] rounded-t-lg"
                    >
                      <motion.span
                        animate={{
                          opacity: isSelected ? 1 : undefined,
                          y: isSelected ? 0 : 2,
                        }}
                        className={`text-[11px] font-mono tabular-nums mb-1.5 transition-opacity whitespace-nowrap ${
                          isSelected
                            ? 'opacity-100 text-[#111315] font-semibold'
                            : 'opacity-0 text-neutral-500 group-hover:opacity-100 group-focus-visible:opacity-100'
                        }`}
                      >
                        {point.total > 0 ? `${Math.round(point.total / 1000)}rb` : '0'}
                      </motion.span>
                      <div className="w-full flex items-end justify-center flex-1">
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            type: 'spring',
                            stiffness: 320,
                            damping: 26,
                            delay: idx * 0.04,
                          }}
                          className={`w-full max-w-[36px] origin-bottom rounded-t-xl transition-colors ${
                            overLimit
                              ? isSelected
                                ? 'bg-rose-600 ring-2 ring-[#111315]/20'
                                : 'bg-rose-400/85 group-hover:bg-rose-500'
                              : isSelected
                                ? 'bg-[#C8F547] border border-[#111315]/25'
                                : 'bg-neutral-200/90 group-hover:bg-[#111315]/80'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-start justify-between gap-2.5">
                {dailySeries.map((point) => {
                  const isSelected = point.date === selectedDate;
                  return (
                    <button
                      key={`axis-${point.date}`}
                      type="button"
                      onClick={() => setSelectedDate(point.date)}
                      tabIndex={-1}
                      className="flex-1 flex flex-col items-center focus:outline-none"
                    >
                      <span
                        className={`text-xs whitespace-nowrap ${
                          isSelected ? 'text-[#111315] font-bold' : 'text-neutral-500 font-medium'
                        }`}
                      >
                        {point.weekday}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-neutral-400 whitespace-nowrap">
                        {point.date.slice(8)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
            <span>Hari terpilih: {formatShortDateID(selectedDate)}</span>
            <AnimatedRupiah
              value={selectedDayTotal}
              className="font-mono tabular-nums font-semibold text-[#111315]"
            />
          </div>
        </motion.section>

        {/* Right Column: Selected Day Expense Ledger with AnimatePresence */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 bg-white border border-neutral-200/90 rounded-2xl flex flex-col overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-neutral-200/80 flex items-center justify-between gap-4">
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedDate}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
              >
                <h2 className="font-display text-lg font-bold tracking-tight text-[#111315]">
                  Catatan {formatRelativeDateID(selectedDate, todayISO)}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  {formatShortDateID(selectedDate)} · {selectedDayExpenses.length} transaksi · Total {formatIDR(selectedDayTotal)}
                </p>
              </motion.div>
            </AnimatePresence>
            {selectedDate !== todayISO && (
              <motion.button
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => setSelectedDate(todayISO)}
                className="text-xs font-semibold text-[#111315] underline underline-offset-4 hover:text-neutral-600 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#111315] rounded"
              >
                Kembali ke Hari Ini
              </motion.button>
            )}
          </div>

          <div className="flex-1 divide-y divide-neutral-100" data-testid="selected-day-list">
            {isLoadingCloud ? (
              <div className="p-6 space-y-4" aria-label="Memuat data cloud">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center justify-between gap-4 animate-pulse">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-neutral-200" />
                      <div className="space-y-2 flex-1">
                        <div className="h-4 w-44 bg-neutral-200 rounded" />
                        <div className="h-3 w-32 bg-neutral-100 rounded" />
                      </div>
                    </div>
                    <div className="h-4 w-24 bg-neutral-200 rounded" />
                  </div>
                ))}
              </div>
            ) : selectedDayExpenses.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="p-10 text-center flex flex-col items-center justify-center"
              >
                <p className="font-display text-base font-bold text-[#111315]">
                  Belum ada pengeluaran pada {formatRelativeDateID(selectedDate, todayISO).toLowerCase()}
                </p>
                <p className="text-xs text-neutral-500 mt-1 max-w-xs">
                  Yuk catat pengeluaran harianmu supaya arus kas dan sisa budget selalu akurat.
                </p>
                <motion.button
                  whileHover={{ y: -1, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={onOpenAddModal}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#111315] bg-[#C8F547] hover:bg-[#B6E632] rounded-xl whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#111315]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Catat Pengeluaran Pertama</span>
                </motion.button>
              </motion.div>
            ) : (
              <AnimatePresence initial={false} mode="popLayout">
                {selectedDayExpenses.map((exp, idx) => (
                  <motion.div
                    key={exp.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 18 }}
                    transition={{
                      duration: 0.2,
                      delay: Math.min(idx * 0.035, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ x: 3 }}
                    className="group px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAFAF8]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="transition-transform duration-150 group-hover:scale-105">
                        <CategoryIconTile category={exp.category} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#111315] truncate">
                          {exp.title}
                        </p>
                        <p className="mt-0.5 text-xs text-neutral-500 flex flex-wrap items-center gap-1.5">
                          <span>{getCategoryLabel(exp.category)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getPaymentMethodLabel(exp.paymentMethod)}</span>
                          {exp.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[200px]">{exp.note}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold font-mono tabular-nums text-[#111315]">
                        {formatIDR(exp.amount)}
                      </span>
                      <div className="flex items-center gap-1">
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          type="button"
                          onClick={() => onEditExpense(exp)}
                          aria-label={`Edit ${exp.title}`}
                          className="p-2 text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 rounded-lg focus-visible:outline-2 focus-visible:outline-[#111315]"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          type="button"
                          onClick={() => onDeleteExpense(exp)}
                          aria-label={`Hapus ${exp.title}`}
                          className="p-2 text-neutral-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg focus-visible:outline-2 focus-visible:outline-rose-600"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>

          <div className="px-6 py-3.5 border-t border-neutral-100 flex items-center justify-between bg-[#FAFAF8]">
            <span className="text-xs text-neutral-500 tabular-nums">
              Total keseluruhan: {expenses.length} catatan tersimpan
            </span>
            <motion.button
              whileHover={{ x: 2 }}
              type="button"
              onClick={onNavigateHistory}
              className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#111315] hover:text-neutral-600 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#111315] rounded"
            >
              <span>Lihat Semua Riwayat</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </motion.button>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
