export type ExpenseCategory =
  | 'makanan'
  | 'transportasi'
  | 'belanja'
  | 'tagihan'
  | 'kesehatan'
  | 'hiburan'
  | 'lainnya';

export type PaymentMethod =
  | 'tunai'
  | 'qris'
  | 'debit'
  | 'kredit'
  | 'ewallet'
  | 'transfer';

export type DateRangePreset = 'semua' | 'hari-ini' | '7-hari' | 'bulan-ini';

export type ActiveTab = 'ringkasan' | 'riwayat' | 'analisis' | 'anggaran-cloud';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export interface ExpenseRecord {
  id: string;
  userId?: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  paymentMethod: PaymentMethod;
  date: string; // YYYY-MM-DD
  note: string;
  createdAtMs: number;
  updatedAtMs: number;
  syncedToCloud: boolean;
}

export interface ExpenseInput {
  title: string;
  amount: string | number;
  category: ExpenseCategory;
  paymentMethod: PaymentMethod;
  date: string;
  note: string;
}

export interface BudgetSettings {
  dailyLimit: number;
  monthlyLimit: number;
  defaultPaymentMethod: PaymentMethod;
}

export interface ExpenseFilters {
  search: string;
  category: ExpenseCategory | 'semua';
  paymentMethod: PaymentMethod | 'semua';
  datePreset: DateRangePreset;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<'title' | 'amount' | 'category' | 'paymentMethod' | 'date' | 'note', string>>;
  sanitized?: {
    title: string;
    amount: number;
    category: ExpenseCategory;
    paymentMethod: PaymentMethod;
    date: string;
    note: string;
  };
}

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const EXPENSE_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
  TITLE_MIN: 1,
  TITLE_MAX: 120,
  NOTE_MAX: 300,
  AMOUNT_MIN: 1,
  AMOUNT_MAX: 1_000_000_000,
  DAILY_LIMIT_MAX: 1_000_000_000,
  MONTHLY_LIMIT_MAX: 10_000_000_000,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
} as const;

export const EXPENSE_CATEGORIES: ReadonlyArray<{
  value: ExpenseCategory;
  label: string;
  barColor: string;
}> = [
  { value: 'makanan', label: 'Makanan & Minuman', barColor: '#0f766e' },
  { value: 'transportasi', label: 'Transportasi', barColor: '#0369a1' },
  { value: 'belanja', label: 'Belanja Harian', barColor: '#4338ca' },
  { value: 'tagihan', label: 'Tagihan & Utilitas', barColor: '#b45309' },
  { value: 'kesehatan', label: 'Kesehatan', barColor: '#be123c' },
  { value: 'hiburan', label: 'Hiburan', barColor: '#6d28d9' },
  { value: 'lainnya', label: 'Lainnya', barColor: '#475569' },
];

export const PAYMENT_METHODS: ReadonlyArray<{
  value: PaymentMethod;
  label: string;
}> = [
  { value: 'qris', label: 'QRIS' },
  { value: 'tunai', label: 'Tunai' },
  { value: 'ewallet', label: 'E-Wallet' },
  { value: 'debit', label: 'Kartu Debit' },
  { value: 'transfer', label: 'Transfer Bank' },
  { value: 'kredit', label: 'Kartu Kredit' },
];

export const DEFAULT_BUDGET_SETTINGS: BudgetSettings = {
  dailyLimit: 150_000,
  monthlyLimit: 4_500_000,
  defaultPaymentMethod: 'qris',
};

export function getCategoryLabel(category: ExpenseCategory): string {
  return EXPENSE_CATEGORIES.find((c) => c.value === category)?.label ?? 'Lainnya';
}

export function getCategoryBarColor(category: ExpenseCategory): string {
  return EXPENSE_CATEGORIES.find((c) => c.value === category)?.barColor ?? '#475569';
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? 'Tunai';
}
