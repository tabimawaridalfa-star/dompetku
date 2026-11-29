import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_LIMITS,
  ExpenseCategory,
  ExpenseInput,
  ExpenseRecord,
  PAYMENT_METHODS,
  PaymentMethod,
} from '../types/expense';
import { formatIDR, parseAmountInput, validateExpenseInput } from '../utils/expenseLogic';
import { CategoryIconTile } from './CategoryIconTile';

interface ExpenseFormModalProps {
  isOpen: boolean;
  editingExpense: ExpenseRecord | null;
  defaultDateISO: string;
  defaultPaymentMethod: PaymentMethod;
  onClose: () => void;
  onSubmit: (
    input: ExpenseInput,
    editingId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000];

export function ExpenseFormModal({
  isOpen,
  editingExpense,
  defaultDateISO,
  defaultPaymentMethod,
  onClose,
  onSubmit,
}: ExpenseFormModalProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('makanan');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultPaymentMethod);
  const [date, setDate] = useState(defaultDateISO);
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'title' | 'amount' | 'category' | 'paymentMethod' | 'date' | 'note', string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmount(String(editingExpense.amount));
      setCategory(editingExpense.category);
      setPaymentMethod(editingExpense.paymentMethod);
      setDate(editingExpense.date);
      setNote(editingExpense.note);
    } else {
      setTitle('');
      setAmount('');
      setCategory('makanan');
      setPaymentMethod(defaultPaymentMethod);
      setDate(defaultDateISO);
      setNote('');
    }
    setFieldErrors({});
    setSubmitError(null);
    setSubmitting(false);
  }, [isOpen, editingExpense, defaultDateISO, defaultPaymentMethod]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const parsedPreview = parseAmountInput(amount);

  const handleQuickAddAmount = (delta: number) => {
    const current = parseAmountInput(amount);
    const next = Number.isFinite(current) ? current + delta : delta;
    setAmount(String(next));
    setFieldErrors((prev) => ({ ...prev, amount: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const payload: ExpenseInput = {
      title,
      amount,
      category,
      paymentMethod,
      date,
      note,
    };

    const validation = validateExpenseInput(payload);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const result = await onSubmit(payload, editingExpense?.id);
    setSubmitting(false);

    if (result.ok) {
      onClose();
    } else {
      setSubmitError(result.error ?? 'Gagal menyimpan pengeluaran.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.button
            type="button"
            aria-label="Tutup dialog"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-[#111315]/55 backdrop-blur-[2px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-modal-title"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="relative z-10 w-full max-w-lg max-h-[92vh] flex flex-col bg-white border border-neutral-200 rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="shrink-0 px-6 py-3.5 border-b border-neutral-200 flex items-center justify-between bg-[#FAFAF8]">
              <div>
                <h2
                  id="expense-modal-title"
                  className="font-display text-lg font-bold tracking-tight text-[#111315]"
                >
                  {editingExpense ? 'Edit Pengeluaran' : 'Catat Pengeluaran Baru'}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Catat cepat biar anggaran harian tetap aman terkendali.
                </p>
              </div>
              <motion.button
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={onClose}
                aria-label="Tutup formulir pengeluaran"
                className="p-2 -mr-2 text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 rounded-xl focus-visible:outline-2 focus-visible:outline-[#111315]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </motion.button>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex flex-col flex-1 min-h-0"
            >
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              <AnimatePresence>
                {submitError && (
                  <motion.div
                    role="alert"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="px-3.5 py-2.5 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl"
                  >
                    {submitError}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: 0.03 }}
              >
                <label
                  htmlFor="expense-title"
                  className="block text-sm font-semibold text-[#111315] mb-1.5"
                >
                  Nama Pengeluaran
                </label>
                <input
                  id="expense-title"
                  type="text"
                  maxLength={EXPENSE_LIMITS.TITLE_MAX}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fieldErrors.title) setFieldErrors((p) => ({ ...p, title: undefined }));
                  }}
                  placeholder="Contoh: Es kopi susu oat atau makan siang"
                  className="w-full px-3.5 py-2.5 text-sm text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10"
                  autoFocus
                />
                <AnimatePresence>
                  {fieldErrors.title && (
                    <motion.p
                      role="alert"
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: [0, -4, 4, -2, 0] }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.24 }}
                      className="mt-1.5 text-xs font-medium text-rose-600"
                    >
                      {fieldErrors.title}
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: 0.06 }}
              >
                <div className="flex items-baseline justify-between mb-1.5">
                  <label
                    htmlFor="expense-amount"
                    className="block text-sm font-semibold text-[#111315]"
                  >
                    Nominal (Rp)
                  </label>
                  <AnimatePresence mode="wait">
                    {Number.isFinite(parsedPreview) && parsedPreview > 0 && (
                      <motion.span
                        key={parsedPreview}
                        initial={{ opacity: 0, y: -3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.14 }}
                        className="text-xs font-mono tabular-nums font-semibold text-emerald-700"
                      >
                        {formatIDR(parsedPreview)}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <input
                  id="expense-amount"
                  type="text"
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (fieldErrors.amount) setFieldErrors((p) => ({ ...p, amount: undefined }));
                  }}
                  placeholder="Contoh: 35000"
                  className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums font-medium text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10"
                />
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {QUICK_AMOUNTS.map((val) => (
                    <motion.button
                      key={val}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.93 }}
                      type="button"
                      onClick={() => handleQuickAddAmount(val)}
                      className="px-3 py-1.5 text-xs font-mono tabular-nums font-semibold text-[#111315] bg-[#F1F2EE] hover:bg-[#E4E7DF] rounded-lg whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#111315]"
                    >
                      +{val / 1000}rb
                    </motion.button>
                  ))}
                </div>
                <AnimatePresence>
                  {fieldErrors.amount && (
                    <motion.p
                      role="alert"
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: [0, -4, 4, -2, 0] }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.24 }}
                      className="mt-1.5 text-xs font-medium text-rose-600"
                    >
                      {fieldErrors.amount}
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: 0.09 }}
              >
                <span className="block text-sm font-semibold text-[#111315] mb-2">
                  Pilih Kategori
                </span>
                <div
                  role="group"
                  aria-label="Kategori pengeluaran"
                  className="grid grid-cols-2 gap-2"
                >
                  {EXPENSE_CATEGORIES.map((c) => {
                    const active = category === c.value;
                    return (
                      <motion.button
                        key={c.value}
                        whileHover={{ scale: 1.015 }}
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        onClick={() => setCategory(c.value)}
                        aria-pressed={active}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#111315] ${
                          active
                            ? 'bg-[#111315] text-white border-[#111315]'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                        }`}
                      >
                        <CategoryIconTile category={c.value} size="sm" />
                        <span className="text-xs font-semibold leading-tight truncate">
                          {c.label}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
                {fieldErrors.category && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                    {fieldErrors.category}
                  </p>
                )}
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: 0.12 }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <div>
                  <label
                    htmlFor="expense-payment"
                    className="block text-sm font-semibold text-[#111315] mb-1.5"
                  >
                    Metode Pembayaran
                  </label>
                  <select
                    id="expense-payment"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3.5 py-2.5 text-sm text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="expense-date"
                    className="block text-sm font-semibold text-[#111315] mb-1.5"
                  >
                    Tanggal Transaksi
                  </label>
                  <input
                    id="expense-date"
                    type="date"
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      if (fieldErrors.date) setFieldErrors((p) => ({ ...p, date: undefined }));
                    }}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10"
                  />
                  {fieldErrors.date && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                      {fieldErrors.date}
                    </p>
                  )}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: 0.15 }}
              >
                <label
                  htmlFor="expense-note"
                  className="block text-sm font-semibold text-[#111315] mb-1.5"
                >
                  Catatan <span className="text-neutral-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  id="expense-note"
                  rows={2}
                  maxLength={EXPENSE_LIMITS.NOTE_MAX}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Tambahkan lokasi atau detail singkat..."
                  className="w-full px-3.5 py-2.5 text-sm text-[#111315] bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#111315] focus:ring-2 focus:ring-[#111315]/10 resize-none"
                />
                {fieldErrors.note && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                    {fieldErrors.note}
                  </p>
                )}
              </motion.div>

              </div>

              <div className="shrink-0 px-6 py-3.5 flex items-center justify-end gap-3 border-t border-neutral-200/80 bg-[#FAFAF8]">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-semibold text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-xl whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#111315]"
                >
                  Batal
                </motion.button>
                <motion.button
                  whileHover={{ y: -1, scale: 1.01 }}
                  whileTap={{ scale: 0.96 }}
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-bold text-[#111315] bg-[#C8F547] hover:bg-[#B6E632] rounded-xl whitespace-nowrap disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111315]"
                >
                  {submitting
                    ? 'Menyimpan...'
                    : editingExpense
                      ? 'Simpan Perubahan'
                      : 'Simpan Pengeluaran'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
