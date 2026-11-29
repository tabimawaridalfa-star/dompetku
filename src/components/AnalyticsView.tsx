import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { DateRangePreset, ExpenseRecord, getCategoryLabel } from '../types/expense';
import {
  computeCategoryBreakdown,
  computePaymentBreakdown,
  filterExpenses,
  formatIDR,
  formatShortDateID,
} from '../utils/expenseLogic';
import { CategoryIconTile } from './CategoryIconTile';
import { AnimatedRupiah } from './AnimatedRupiah';

interface AnalyticsViewProps {
  expenses: ExpenseRecord[];
  todayISO: string;
}

const PERIOD_OPTIONS: ReadonlyArray<{ value: DateRangePreset; label: string }> = [
  { value: '7-hari', label: '7 Hari Terakhir' },
  { value: 'bulan-ini', label: 'Bulan Ini' },
  { value: 'semua', label: 'Semua Data' },
];

export function AnalyticsView({ expenses, todayISO }: AnalyticsViewProps) {
  const [period, setPeriod] = useState<DateRangePreset>('bulan-ini');

  const scopedExpenses = useMemo(
    () =>
      filterExpenses(
        expenses,
        {
          search: '',
          category: 'semua',
          paymentMethod: 'semua',
          datePreset: period,
        },
        todayISO
      ),
    [expenses, period, todayISO]
  );

  const totalSpent = useMemo(
    () => scopedExpenses.reduce((sum, item) => sum + item.amount, 0),
    [scopedExpenses]
  );

  const largestExpense = useMemo(() => {
    if (scopedExpenses.length === 0) return null;
    return scopedExpenses.reduce((max, item) =>
      item.amount > max.amount ? item : max
    );
  }, [scopedExpenses]);

  const categories = useMemo(
    () => computeCategoryBreakdown(scopedExpenses),
    [scopedExpenses]
  );

  const payments = useMemo(
    () => computePaymentBreakdown(scopedExpenses),
    [scopedExpenses]
  );

  return (
    <div className="space-y-6">
      {/* Period Selector Row */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-[#111315]">
            Distribusi Pengeluaran
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Lihat ke mana saja uangmu mengalir berdasarkan kategori dan metode bayar
          </p>
        </div>

        <div
          role="group"
          aria-label="Periode analisis"
          className="inline-flex items-center p-1 bg-[#E9EBE5] rounded-xl self-start"
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.value;
            return (
              <motion.button
                key={opt.value}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => setPeriod(opt.value)}
                aria-pressed={active}
                className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#111315] ${
                  active ? 'text-white' : 'text-neutral-600 hover:text-[#111315]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="analytics-period-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 bg-[#111315] rounded-lg"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      {/* Summary Strip */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white border border-neutral-200/90 rounded-2xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-neutral-200/80 overflow-hidden"
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="p-5 bg-[#111315] text-white"
        >
          <p className="text-xs font-medium text-neutral-400">Total Periode Terpilih</p>
          <div className="mt-2">
            <AnimatedRupiah
              value={totalSpent}
              className="text-2xl font-bold font-mono tabular-nums text-[#C8F547]"
            />
          </div>
          <p className="mt-1 text-xs text-neutral-400 tabular-nums">
            {scopedExpenses.length} transaksi tercatat
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ x: 2 }}
          className="p-5"
        >
          <p className="text-xs font-medium text-neutral-500">Kategori Terbesar</p>
          <p className="mt-2 font-display text-xl font-bold text-[#111315] truncate">
            {categories[0] ? categories[0].label : 'Belum ada data'}
          </p>
          <p className="mt-1 text-xs text-neutral-500 font-mono tabular-nums">
            {categories[0]
              ? `${formatIDR(categories[0].total)} (${categories[0].percentage}%)`
              : '-'}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ x: 2 }}
          className="p-5"
        >
          <p className="text-xs font-medium text-neutral-500">Transaksi Terbesar</p>
          <div className="mt-2">
            <AnimatedRupiah
              value={largestExpense ? largestExpense.amount : 0}
              className="text-xl font-bold font-mono tabular-nums text-[#111315]"
            />
          </div>
          <p className="mt-1 text-xs text-neutral-500 truncate">
            {largestExpense
              ? `${largestExpense.title} · ${getCategoryLabel(largestExpense.category)} · ${formatShortDateID(largestExpense.date)}`
              : 'Belum ada transaksi pada periode ini'}
          </p>
        </motion.div>
      </motion.section>

      {/* Breakdown 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 bg-white border border-neutral-200/90 rounded-2xl p-6"
        >
          <h3 className="font-display text-base font-bold text-[#111315]">
            Pengeluaran per Kategori
          </h3>
          {categories.length === 0 ? (
            <p className="mt-6 text-sm text-neutral-500">
              Belum ada data pengeluaran untuk periode ini.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {categories.map((cat, idx) => (
                <motion.div
                  key={`${period}-${cat.category}`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ x: 3 }}
                  transition={{
                    duration: 0.22,
                    delay: Math.min(idx * 0.04, 0.22),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="group space-y-2"
                >
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="transition-transform duration-200 group-hover:scale-105 shrink-0">
                        <CategoryIconTile category={cat.category} size="sm" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-semibold text-[#111315]">{cat.label}</span>
                        <span className="ml-2 text-xs text-neutral-500 tabular-nums">
                          {cat.count} transaksi
                        </span>
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-right shrink-0">
                      <span className="font-bold text-[#111315]">
                        {formatIDR(cat.total)}
                      </span>
                      <span className="ml-2 text-xs text-neutral-500">
                        {cat.percentage}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full bg-neutral-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.max(cat.percentage / 100, 0.03) }}
                      transition={{
                        type: 'spring',
                        stiffness: 260,
                        damping: 28,
                        delay: Math.min(idx * 0.04, 0.22),
                      }}
                      className="h-full w-full origin-left rounded-full"
                      style={{
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-white border border-neutral-200/90 rounded-2xl p-6"
        >
          <h3 className="font-display text-base font-bold text-[#111315]">
            Metode Pembayaran
          </h3>
          {payments.length === 0 ? (
            <p className="mt-6 text-sm text-neutral-500">
              Belum ada transaksi pada periode ini.
            </p>
          ) : (
            <div className="mt-5 divide-y divide-neutral-100">
              {payments.map((pm, idx) => (
                <motion.div
                  key={`${period}-${pm.method}`}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ x: 3 }}
                  transition={{
                    duration: 0.22,
                    delay: Math.min(idx * 0.045, 0.22),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="py-3.5 first:pt-0 last:pb-0 space-y-2"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#111315]">{pm.label}</p>
                      <p className="text-xs text-neutral-500 tabular-nums">
                        {pm.count} transaksi · {pm.percentage}% dari total
                      </p>
                    </div>
                    <span className="text-sm font-bold font-mono tabular-nums text-[#111315] shrink-0">
                      {formatIDR(pm.total)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-neutral-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.max(pm.percentage / 100, 0.04) }}
                      transition={{
                        type: 'spring',
                        stiffness: 260,
                        damping: 28,
                        delay: Math.min(idx * 0.05, 0.24),
                      }}
                      className="h-full w-full origin-left rounded-full bg-[#111315]"
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
}
