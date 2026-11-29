import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  DateRangePreset,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseFilters,
  ExpenseRecord,
  PAYMENT_METHODS,
  PaymentMethod,
  getCategoryLabel,
  getPaymentMethodLabel,
} from '../types/expense';
import {
  expensesToCsv,
  filterExpenses,
  formatIDR,
  formatShortDateID,
} from '../utils/expenseLogic';
import { CategoryIconTile } from './CategoryIconTile';
import { AnimatedRupiah } from './AnimatedRupiah';

interface HistoryViewProps {
  expenses: ExpenseRecord[];
  todayISO: string;
  isLoadingCloud: boolean;
  onOpenAddModal: () => void;
  onEditExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (expense: ExpenseRecord) => void;
}

const DATE_PRESETS: ReadonlyArray<{ value: DateRangePreset; label: string }> = [
  { value: 'semua', label: 'Semua' },
  { value: 'hari-ini', label: 'Hari Ini' },
  { value: '7-hari', label: '7 Hari' },
  { value: 'bulan-ini', label: 'Bulan Ini' },
];

export function HistoryView({
  expenses,
  todayISO,
  isLoadingCloud,
  onOpenAddModal,
  onEditExpense,
  onDeleteExpense,
}: HistoryViewProps) {
  const [filters, setFilters] = useState<ExpenseFilters>({
    search: '',
    category: 'semua',
    paymentMethod: 'semua',
    datePreset: 'semua',
  });

  const filtered = useMemo(
    () => filterExpenses(expenses, filters, todayISO),
    [expenses, filters, todayISO]
  );

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, item) => sum + item.amount, 0),
    [filtered]
  );

  const hasActiveFilter =
    filters.search.trim() !== '' ||
    filters.category !== 'semua' ||
    filters.paymentMethod !== 'semua' ||
    filters.datePreset !== 'semua';

  const handleResetFilters = () => {
    setFilters({
      search: '',
      category: 'semua',
      paymentMethod: 'semua',
      datePreset: 'semua',
    });
  };

  const handleDownloadCsv = () => {
    const csv = expensesToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kasharian-pengeluaran-${todayISO}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Filter riwayat pengeluaran"
        className="bg-white border border-neutral-200/90 rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Date Range Segmented Control with Spring Indicator */}
          <div
            role="group"
            aria-label="Rentang waktu"
            className="inline-flex items-center p-1 bg-[#F1F2EE] rounded-xl self-start overflow-x-auto max-w-full"
          >
            {DATE_PRESETS.map((preset) => {
              const active = filters.datePreset === preset.value;
              return (
                <motion.button
                  key={preset.value}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, datePreset: preset.value }))
                  }
                  aria-pressed={active}
                  className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#111315] ${
                    active ? 'text-white' : 'text-neutral-600 hover:text-[#111315]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="history-date-preset"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 bg-[#111315] rounded-lg"
                    />
                  )}
                  <span className="relative z-10">{preset.label}</span>
                </motion.button>
              );
            })}
          </div>

          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={handleDownloadCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#111315] bg-white border border-neutral-300 hover:bg-neutral-50 rounded-xl whitespace-nowrap shrink-0 self-start lg:self-auto disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#111315]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unduh CSV</span>
          </motion.button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <label htmlFor="history-search" className="sr-only">
              Cari pengeluaran
            </label>
            <Search
              className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="history-search"
              type="search"
              value={filters.search}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value }))
              }
              placeholder="Cari nama pengeluaran atau catatan..."
              className="w-full pl-10 pr-3.5 py-2.5 text-sm text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="history-category-filter" className="sr-only">
              Filter kategori
            </label>
            <select
              id="history-category-filter"
              value={filters.category}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  category: e.target.value as ExpenseCategory | 'semua',
                }))
              }
              className="w-full px-3.5 py-2.5 text-sm text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10"
            >
              <option value="semua">Semua Kategori</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="history-payment-filter" className="sr-only">
              Filter metode pembayaran
            </label>
            <select
              id="history-payment-filter"
              value={filters.paymentMethod}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  paymentMethod: e.target.value as PaymentMethod | 'semua',
                }))
              }
              className="w-full px-3.5 py-2.5 text-sm text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10"
            >
              <option value="semua">Semua Metode</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </motion.section>

      {/* Ledger Table Surface */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden"
      >
        <div className="px-6 py-3.5 border-b border-neutral-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600 bg-[#FAFAF8]">
          <span className="tabular-nums" data-testid="history-count">
            Menampilkan <strong className="font-semibold text-[#111315]">{filtered.length}</strong> transaksi
          </span>
          <span className="font-mono tabular-nums">
            Total:{' '}
            <AnimatedRupiah
              value={filteredTotal}
              className="font-bold text-[#111315]"
            />
          </span>
        </div>

        {isLoadingCloud ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-11 bg-neutral-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-12 text-center flex flex-col items-center"
          >
            <p className="font-display text-base font-bold text-[#111315]">
              {hasActiveFilter
                ? 'Tidak ada pengeluaran yang cocok dengan filter.'
                : 'Belum ada catatan pengeluaran tersimpan.'}
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              {hasActiveFilter
                ? 'Ubah kata kunci pencarian atau reset filter untuk melihat semua catatan.'
                : 'Mulai catat pengeluaran harian Anda sekarang.'}
            </p>
            <div className="mt-4 flex items-center gap-3">
              {hasActiveFilter && (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 text-xs font-semibold text-[#111315] bg-white border border-neutral-300 hover:bg-neutral-50 rounded-xl whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#111315]"
                >
                  Reset Filter
                </motion.button>
              )}
              <motion.button
                whileHover={{ y: -1, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={onOpenAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#111315] bg-[#C8F547] hover:bg-[#B6E632] rounded-xl whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#111315]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Catat Pengeluaran</span>
              </motion.button>
            </div>
          </motion.div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-white text-xs font-semibold text-neutral-500">
                    <th className="py-3.5 px-6">Tanggal</th>
                    <th className="py-3.5 px-4">Pengeluaran</th>
                    <th className="py-3.5 px-4">Kategori</th>
                    <th className="py-3.5 px-4">Metode</th>
                    <th className="py-3.5 px-4 text-right">Nominal</th>
                    <th className="py-3.5 px-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  <AnimatePresence initial={false}>
                    {filtered.map((exp, idx) => (
                      <motion.tr
                        key={exp.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 16 }}
                        transition={{
                          duration: 0.18,
                          delay: Math.min(idx * 0.025, 0.2),
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="group hover:bg-[#FAFAF8]"
                      >
                        <td className="py-3.5 px-6 text-xs font-mono tabular-nums text-neutral-600 whitespace-nowrap">
                          {formatShortDateID(exp.date)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="transition-transform duration-150 group-hover:scale-105">
                              <CategoryIconTile category={exp.category} size="sm" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#111315]">{exp.title}</p>
                              {exp.note && (
                                <p className="text-xs text-neutral-500 mt-0.5 line-clamp-1">
                                  {exp.note}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-neutral-600 whitespace-nowrap">
                          {getCategoryLabel(exp.category)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-neutral-600 whitespace-nowrap">
                          {getPaymentMethodLabel(exp.paymentMethod)}
                          {exp.syncedToCloud ? ' · Cloud' : ' · Lokal'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold font-mono tabular-nums text-[#111315] whitespace-nowrap">
                          {formatIDR(exp.amount)}
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <motion.button
                              whileHover={{ scale: 1.12 }}
                              whileTap={{ scale: 0.9 }}
                              type="button"
                              onClick={() => onEditExpense(exp)}
                              aria-label={`Edit ${exp.title}`}
                              className="p-1.5 text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 rounded-lg focus-visible:outline-2 focus-visible:outline-[#111315]"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.12 }}
                              whileTap={{ scale: 0.9 }}
                              type="button"
                              onClick={() => onDeleteExpense(exp)}
                              aria-label={`Hapus ${exp.title}`}
                              className="p-1.5 text-neutral-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg focus-visible:outline-2 focus-visible:outline-rose-600"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Ledger List */}
            <div className="md:hidden divide-y divide-neutral-100">
              <AnimatePresence initial={false}>
                {filtered.map((exp, idx) => (
                  <motion.div
                    key={exp.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.18, delay: Math.min(idx * 0.03, 0.2) }}
                    className="p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <CategoryIconTile category={exp.category} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#111315] truncate">
                            {exp.title}
                          </p>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            {formatShortDateID(exp.date)} · {getCategoryLabel(exp.category)} · {getPaymentMethodLabel(exp.paymentMethod)}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold font-mono tabular-nums text-[#111315] shrink-0">
                        {formatIDR(exp.amount)}
                      </span>
                    </div>
                    {exp.note && (
                      <p className="text-xs text-neutral-500 pl-11">{exp.note}</p>
                    )}
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        onClick={() => onEditExpense(exp)}
                        aria-label={`Edit ${exp.title}`}
                        className="px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg"
                      >
                        Edit
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        onClick={() => onDeleteExpense(exp)}
                        aria-label={`Hapus ${exp.title}`}
                        className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg"
                      >
                        Hapus
                      </motion.button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </>
        )}
      </motion.section>
    </div>
  );
}
