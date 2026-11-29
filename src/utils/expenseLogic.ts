import {
  BudgetSettings,
  EXPENSE_CATEGORIES,
  EXPENSE_LIMITS,
  ExpenseCategory,
  ExpenseFilters,
  ExpenseInput,
  ExpenseRecord,
  PAYMENT_METHODS,
  PaymentMethod,
  ValidationResult,
  getCategoryBarColor,
  getCategoryLabel,
  getPaymentMethodLabel,
} from '../types/expense';

const VALID_CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES.map((c) => c.value));
const VALID_PAYMENT_SET = new Set<string>(PAYMENT_METHODS.map((m) => m.value));

const MONTHS_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const DAYS_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Generates a Firestore-safe document ID matching ^[a-zA-Z0-9_-]{1,128}$
 */
export function generateExpenseId(prefix = 'exp'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'exp';
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${safePrefix}_${ts}_${rand}`;
}

/**
 * Returns local calendar date formatted as YYYY-MM-DD
 */
export function getLocalTodayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD date string by deltaDays (can be negative).
 */
export function shiftDateISO(baseDateISO: string, deltaDays: number): string {
  const [y, m, d] = baseDateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats an IDR numeric amount cleanly, e.g. "Rp 45.000"
 */
export function formatIDR(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const isNegative = rounded < 0;
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return isNegative ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

/**
 * Formats a YYYY-MM-DD string into compact Indonesian date, e.g. "29 Nov 2026"
 */
export function formatShortDateID(dateISO: string): string {
  if (!EXPENSE_LIMITS.DATE_PATTERN.test(dateISO)) return dateISO;
  const [y, m, d] = dateISO.split('-').map(Number);
  return `${d} ${MONTHS_SHORT_ID[m - 1] ?? ''} ${y}`;
}

/**
 * Returns relative label ("Hari Ini", "Kemarin") or formatted date
 */
export function formatRelativeDateID(dateISO: string, todayISO: string): string {
  if (dateISO === todayISO) return 'Hari Ini';
  if (dateISO === shiftDateISO(todayISO, -1)) return 'Kemarin';
  return formatShortDateID(dateISO);
}

/**
 * Returns short Indonesian weekday label for YYYY-MM-DD
 */
export function getShortWeekdayID(dateISO: string): string {
  if (!EXPENSE_LIMITS.DATE_PATTERN.test(dateISO)) return '';
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return DAYS_SHORT_ID[dt.getUTCDay()] ?? '';
}

/**
 * Parses numeric amount input (supports strings with dot/comma thousand separators like "45.000")
 */
export function parseAmountInput(raw: string | number): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : NaN;
  }
  const cleaned = raw.trim().replace(/[Rp\s.,]/gi, '');
  if (!cleaned || !/^\d+$/.test(cleaned)) return NaN;
  return Number.parseInt(cleaned, 10);
}

/**
 * Validates and sanitizes an ExpenseInput against firebase-blueprint.json bounds.
 * Never silently fills empty required values.
 */
export function validateExpenseInput(input: ExpenseInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  const trimmedTitle = input.title.trim();
  if (trimmedTitle.length < EXPENSE_LIMITS.TITLE_MIN) {
    errors.title = 'Nama pengeluaran wajib diisi.';
  } else if (trimmedTitle.length > EXPENSE_LIMITS.TITLE_MAX) {
    errors.title = `Nama pengeluaran maksimal ${EXPENSE_LIMITS.TITLE_MAX} karakter.`;
  }

  const parsedAmount = parseAmountInput(input.amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount < EXPENSE_LIMITS.AMOUNT_MIN) {
    errors.amount = 'Masukkan nominal pengeluaran lebih dari Rp 0.';
  } else if (parsedAmount > EXPENSE_LIMITS.AMOUNT_MAX) {
    errors.amount = `Nominal maksimal ${formatIDR(EXPENSE_LIMITS.AMOUNT_MAX)}.`;
  }

  if (!VALID_CATEGORY_SET.has(input.category)) {
    errors.category = 'Pilih kategori pengeluaran yang valid.';
  }

  if (!VALID_PAYMENT_SET.has(input.paymentMethod)) {
    errors.paymentMethod = 'Pilih metode pembayaran yang valid.';
  }

  const trimmedDate = input.date.trim();
  if (!EXPENSE_LIMITS.DATE_PATTERN.test(trimmedDate)) {
    errors.date = 'Format tanggal harus YYYY-MM-DD.';
  } else {
    const [y, m, d] = trimmedDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const isRealDate =
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d;
    if (!isRealDate) {
      errors.date = 'Tanggal yang dipilih tidak valid.';
    }
  }

  const trimmedNote = (input.note ?? '').trim();
  if (trimmedNote.length > EXPENSE_LIMITS.NOTE_MAX) {
    errors.note = `Catatan maksimal ${EXPENSE_LIMITS.NOTE_MAX} karakter.`;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      title: trimmedTitle,
      amount: parsedAmount,
      category: input.category,
      paymentMethod: input.paymentMethod,
      date: trimmedDate,
      note: trimmedNote,
    },
  };
}

/**
 * Validates budget settings before saving locally or to Firestore
 */
export function validateBudgetSettings(input: {
  dailyLimit: string | number;
  monthlyLimit: string | number;
  defaultPaymentMethod: PaymentMethod;
}): {
  valid: boolean;
  errors: Partial<Record<'dailyLimit' | 'monthlyLimit' | 'defaultPaymentMethod', string>>;
  sanitized?: BudgetSettings;
} {
  const errors: Partial<Record<'dailyLimit' | 'monthlyLimit' | 'defaultPaymentMethod', string>> = {};

  const daily = parseAmountInput(input.dailyLimit);
  const monthly = parseAmountInput(input.monthlyLimit);

  if (!Number.isFinite(daily) || daily < 0 || daily > EXPENSE_LIMITS.DAILY_LIMIT_MAX) {
    errors.dailyLimit = 'Batas harian harus berupa angka positif yang wajar.';
  }

  if (!Number.isFinite(monthly) || monthly < 0 || monthly > EXPENSE_LIMITS.MONTHLY_LIMIT_MAX) {
    errors.monthlyLimit = 'Batas bulanan harus berupa angka positif yang wajar.';
  }

  if (!VALID_PAYMENT_SET.has(input.defaultPaymentMethod)) {
    errors.defaultPaymentMethod = 'Metode pembayaran bawaan tidak valid.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      dailyLimit: daily,
      monthlyLimit: monthly,
      defaultPaymentMethod: input.defaultPaymentMethod,
    },
  };
}

export type BudgetHealthStatus = 'aman' | 'mendekati' | 'melebihi';

export interface DashboardMetrics {
  todayTotal: number;
  todayCount: number;
  dailyLimit: number;
  dailyRemaining: number;
  dailyPercent: number;
  dailyStatus: BudgetHealthStatus;
  monthTotal: number;
  monthCount: number;
  monthlyLimit: number;
  monthPercent: number;
  monthStatus: BudgetHealthStatus;
  dailyAverage7d: number;
  total7d: number;
}

export function getBudgetStatus(spent: number, limit: number): BudgetHealthStatus {
  if (limit <= 0) return 'aman';
  const ratio = spent / limit;
  if (ratio > 1) return 'melebihi';
  if (ratio >= 0.8) return 'mendekati';
  return 'aman';
}

export function computeDashboardMetrics(
  expenses: ReadonlyArray<ExpenseRecord>,
  budget: BudgetSettings,
  todayISO: string
): DashboardMetrics {
  const monthPrefix = todayISO.slice(0, 7); // YYYY-MM
  const sevenDayStart = shiftDateISO(todayISO, -6);

  let todayTotal = 0;
  let todayCount = 0;
  let monthTotal = 0;
  let monthCount = 0;
  let total7d = 0;

  for (const exp of expenses) {
    if (exp.date === todayISO) {
      todayTotal += exp.amount;
      todayCount += 1;
    }
    if (exp.date.startsWith(monthPrefix)) {
      monthTotal += exp.amount;
      monthCount += 1;
    }
    if (exp.date >= sevenDayStart && exp.date <= todayISO) {
      total7d += exp.amount;
    }
  }

  const dailyRemaining = budget.dailyLimit - todayTotal;
  const dailyPercent =
    budget.dailyLimit > 0 ? Math.round((todayTotal / budget.dailyLimit) * 100) : 0;
  const monthPercent =
    budget.monthlyLimit > 0 ? Math.round((monthTotal / budget.monthlyLimit) * 100) : 0;

  return {
    todayTotal,
    todayCount,
    dailyLimit: budget.dailyLimit,
    dailyRemaining,
    dailyPercent,
    dailyStatus: getBudgetStatus(todayTotal, budget.dailyLimit),
    monthTotal,
    monthCount,
    monthlyLimit: budget.monthlyLimit,
    monthPercent,
    monthStatus: getBudgetStatus(monthTotal, budget.monthlyLimit),
    dailyAverage7d: Math.round(total7d / 7),
    total7d,
  };
}

export interface DailySeriesPoint {
  date: string;
  weekday: string;
  shortDate: string;
  total: number;
  count: number;
  isToday: boolean;
}

export function computeDailySeries(
  expenses: ReadonlyArray<ExpenseRecord>,
  days: number,
  todayISO: string
): DailySeriesPoint[] {
  const totalsByDate = new Map<string, { total: number; count: number }>();
  for (const exp of expenses) {
    const prev = totalsByDate.get(exp.date) ?? { total: 0, count: 0 };
    prev.total += exp.amount;
    prev.count += 1;
    totalsByDate.set(exp.date, prev);
  }

  const series: DailySeriesPoint[] = [];
  for (let offset = -(days - 1); offset <= 0; offset += 1) {
    const date = shiftDateISO(todayISO, offset);
    const bucket = totalsByDate.get(date) ?? { total: 0, count: 0 };
    const [, m, d] = date.split('-').map(Number);
    series.push({
      date,
      weekday: getShortWeekdayID(date),
      shortDate: `${d} ${MONTHS_SHORT_ID[m - 1] ?? ''}`,
      total: bucket.total,
      count: bucket.count,
      isToday: date === todayISO,
    });
  }
  return series;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  label: string;
  color: string;
  total: number;
  count: number;
  percentage: number;
}

export function computeCategoryBreakdown(
  expenses: ReadonlyArray<ExpenseRecord>
): CategoryBreakdownItem[] {
  const grandTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
  const buckets = new Map<ExpenseCategory, { total: number; count: number }>();

  for (const exp of expenses) {
    const curr = buckets.get(exp.category) ?? { total: 0, count: 0 };
    curr.total += exp.amount;
    curr.count += 1;
    buckets.set(exp.category, curr);
  }

  return Array.from(buckets.entries())
    .map(([category, stats]) => ({
      category,
      label: getCategoryLabel(category),
      color: getCategoryBarColor(category),
      total: stats.total,
      count: stats.count,
      percentage: grandTotal > 0 ? Math.round((stats.total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export interface PaymentBreakdownItem {
  method: PaymentMethod;
  label: string;
  total: number;
  count: number;
  percentage: number;
}

export function computePaymentBreakdown(
  expenses: ReadonlyArray<ExpenseRecord>
): PaymentBreakdownItem[] {
  const grandTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
  const buckets = new Map<PaymentMethod, { total: number; count: number }>();

  for (const exp of expenses) {
    const curr = buckets.get(exp.paymentMethod) ?? { total: 0, count: 0 };
    curr.total += exp.amount;
    curr.count += 1;
    buckets.set(exp.paymentMethod, curr);
  }

  return Array.from(buckets.entries())
    .map(([method, stats]) => ({
      method,
      label: getPaymentMethodLabel(method),
      total: stats.total,
      count: stats.count,
      percentage: grandTotal > 0 ? Math.round((stats.total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function sortExpensesNewestFirst(
  expenses: ReadonlyArray<ExpenseRecord>
): ExpenseRecord[] {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAtMs - a.createdAtMs;
  });
}

export function filterExpenses(
  expenses: ReadonlyArray<ExpenseRecord>,
  filters: ExpenseFilters,
  todayISO: string
): ExpenseRecord[] {
  const q = filters.search.trim().toLowerCase();
  const sevenDayStart = shiftDateISO(todayISO, -6);
  const monthPrefix = todayISO.slice(0, 7);

  const filtered = expenses.filter((exp) => {
    if (filters.category !== 'semua' && exp.category !== filters.category) {
      return false;
    }
    if (filters.paymentMethod !== 'semua' && exp.paymentMethod !== filters.paymentMethod) {
      return false;
    }
    if (filters.datePreset === 'hari-ini' && exp.date !== todayISO) {
      return false;
    }
    if (filters.datePreset === '7-hari' && (exp.date < sevenDayStart || exp.date > todayISO)) {
      return false;
    }
    if (filters.datePreset === 'bulan-ini' && !exp.date.startsWith(monthPrefix)) {
      return false;
    }
    if (q) {
      const hay = `${exp.title} ${exp.note} ${getCategoryLabel(exp.category)} ${getPaymentMethodLabel(exp.paymentMethod)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return sortExpensesNewestFirst(filtered);
}

/**
 * Identifies local expenses that do not yet exist in the cloud dataset (by ID)
 * and produces a deduplicated merged list.
 */
export function diffLocalUnsyncedExpenses(
  localExpenses: ReadonlyArray<ExpenseRecord>,
  cloudExpenses: ReadonlyArray<ExpenseRecord>
): ExpenseRecord[] {
  const cloudIdSet = new Set(cloudExpenses.map((e) => e.id));
  return localExpenses.filter((item) => !item.syncedToCloud && !cloudIdSet.has(item.id));
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function expensesToCsv(expenses: ReadonlyArray<ExpenseRecord>): string {
  const header = ['Tanggal', 'Pengeluaran', 'Kategori', 'Metode Pembayaran', 'Nominal (IDR)', 'Catatan', 'Status Cloud'];
  const rows = sortExpensesNewestFirst(expenses).map((exp) => [
    exp.date,
    exp.title,
    getCategoryLabel(exp.category),
    getPaymentMethodLabel(exp.paymentMethod),
    String(exp.amount),
    exp.note,
    exp.syncedToCloud ? 'Tersinkron Cloud' : 'Lokal',
  ]);

  return [header, ...rows]
    .map((cols) => cols.map(escapeCsvCell).join(','))
    .join('\n');
}

/**
 * Deterministic initial seed data for immediate Local Mode usability before signing in to Cloud.
 */
export function createSeedExpenses(
  todayISO: string,
  nowMs: number = Date.now()
): ExpenseRecord[] {
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  return [
    {
      id: 'seed_exp_01',
      title: 'Kopi Susu Gula Aren',
      amount: 28000,
      category: 'makanan',
      paymentMethod: 'qris',
      date: todayISO,
      note: 'Kopi pagi sebelum mulai kerja',
      createdAtMs: nowMs - 2 * hour,
      updatedAtMs: nowMs - 2 * hour,
      syncedToCloud: false,
    },
    {
      id: 'seed_exp_02',
      title: 'Makan Siang Nasi Padang',
      amount: 42000,
      category: 'makanan',
      paymentMethod: 'qris',
      date: todayISO,
      note: 'Ayam pop dan sayur daun singkong',
      createdAtMs: nowMs - 45 * minute,
      updatedAtMs: nowMs - 45 * minute,
      syncedToCloud: false,
    },
    {
      id: 'seed_exp_03',
      title: 'Isi Saldo Kartu MRT',
      amount: 50000,
      category: 'transportasi',
      paymentMethod: 'ewallet',
      date: todayISO,
      note: 'Perjalanan pulang pergi kantor',
      createdAtMs: nowMs - 4 * hour,
      updatedAtMs: nowMs - 4 * hour,
      syncedToCloud: false,
    },
    {
      id: 'seed_exp_04',
      title: 'Belanja Buah & Sayur Mingguan',
      amount: 115000,
      category: 'belanja',
      paymentMethod: 'debit',
      date: shiftDateISO(todayISO, -1),
      note: 'Supermarket dekat rumah',
      createdAtMs: nowMs - 1 * day,
      updatedAtMs: nowMs - 1 * day,
      syncedToCloud: false,
    },
    {
      id: 'seed_exp_05',
      title: 'Token Listrik Prabayar',
      amount: 202500,
      category: 'tagihan',
      paymentMethod: 'transfer',
      date: shiftDateISO(todayISO, -2),
      note: 'Isi ulang token bulanan rumah',
      createdAtMs: nowMs - 2 * day,
      updatedAtMs: nowMs - 2 * day,
      syncedToCloud: false,
    },
    {
      id: 'seed_exp_06',
      title: 'Vitamin C & Obat Flu',
      amount: 64000,
      category: 'kesehatan',
      paymentMethod: 'qris',
      date: shiftDateISO(todayISO, -3),
      note: 'Apotek terdekat',
      createdAtMs: nowMs - 3 * day,
      updatedAtMs: nowMs - 3 * day,
      syncedToCloud: false,
    },
    {
      id: 'seed_exp_07',
      title: 'Tiket Bioskop Akhir Pekan',
      amount: 95000,
      category: 'hiburan',
      paymentMethod: 'ewallet',
      date: shiftDateISO(todayISO, -4),
      note: 'Nonton sore bersama teman',
      createdAtMs: nowMs - 4 * day,
      updatedAtMs: nowMs - 4 * day,
      syncedToCloud: false,
    },
    {
      id: 'seed_exp_08',
      title: 'Makan Malam Soto Betawi',
      amount: 48000,
      category: 'makanan',
      paymentMethod: 'tunai',
      date: shiftDateISO(todayISO, -5),
      note: '',
      createdAtMs: nowMs - 5 * day,
      updatedAtMs: nowMs - 5 * day,
      syncedToCloud: false,
    },
  ];
}
