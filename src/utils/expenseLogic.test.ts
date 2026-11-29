import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCategoryBreakdown,
  computeDailySeries,
  computeDashboardMetrics,
  computePaymentBreakdown,
  createSeedExpenses,
  diffLocalUnsyncedExpenses,
  expensesToCsv,
  filterExpenses,
  formatIDR,
  formatRelativeDateID,
  generateExpenseId,
  parseAmountInput,
  shiftDateISO,
  validateBudgetSettings,
  validateExpenseInput,
} from './expenseLogic';
import { DEFAULT_BUDGET_SETTINGS, EXPENSE_LIMITS } from '../types/expense';

test('formatIDR formats Indonesian Rupiah with dot thousand separators', () => {
  assert.equal(formatIDR(0), 'Rp 0');
  assert.equal(formatIDR(28000), 'Rp 28.000');
  assert.equal(formatIDR(1250000), 'Rp 1.250.000');
  assert.equal(formatIDR(-15000), '-Rp 15.000');
});

test('parseAmountInput handles formatted strings and rejects invalid numbers', () => {
  assert.equal(parseAmountInput('45.000'), 45000);
  assert.equal(parseAmountInput('Rp 120.500'), 120500);
  assert.equal(parseAmountInput(32000), 32000);
  assert.equal(Number.isNaN(parseAmountInput('')), true);
  assert.equal(Number.isNaN(parseAmountInput('abc')), true);
});

test('validateExpenseInput enforces required fields and blueprint limits without silent fallbacks', () => {
  const emptyResult = validateExpenseInput({
    title: '   ',
    amount: '',
    category: 'makanan',
    paymentMethod: 'qris',
    date: '2026-11-29',
    note: '',
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.title);
  assert.ok(emptyResult.errors.amount);

  const oversizedTitle = validateExpenseInput({
    title: 'A'.repeat(121),
    amount: '25000',
    category: 'makanan',
    paymentMethod: 'qris',
    date: '2026-11-29',
    note: '',
  });
  assert.equal(oversizedTitle.valid, false);
  assert.ok(oversizedTitle.errors.title);

  const invalidDate = validateExpenseInput({
    title: 'Kopi',
    amount: '25000',
    category: 'makanan',
    paymentMethod: 'qris',
    date: '2026-02-30',
    note: '',
  });
  assert.equal(invalidDate.valid, false);
  assert.ok(invalidDate.errors.date);

  const validResult = validateExpenseInput({
    title: '  Kopi Susu Oat  ',
    amount: '38.000',
    category: 'makanan',
    paymentMethod: 'qris',
    date: '2026-11-29',
    note: '  Tanpa gula  ',
  });
  assert.equal(validResult.valid, true);
  assert.equal(validResult.sanitized?.title, 'Kopi Susu Oat');
  assert.equal(validResult.sanitized?.amount, 38000);
  assert.equal(validResult.sanitized?.note, 'Tanpa gula');
});

test('validateBudgetSettings rejects negative numbers and accepts valid limits', () => {
  const invalid = validateBudgetSettings({
    dailyLimit: '-5000',
    monthlyLimit: 'abc',
    defaultPaymentMethod: 'qris',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.dailyLimit);
  assert.ok(invalid.errors.monthlyLimit);

  const valid = validateBudgetSettings({
    dailyLimit: '200.000',
    monthlyLimit: '5.000.000',
    defaultPaymentMethod: 'ewallet',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized?.dailyLimit, 200000);
  assert.equal(valid.sanitized?.monthlyLimit, 5000000);
});

test('computeDashboardMetrics calculates today, 7-day average, and budget health accurately', () => {
  const today = '2026-11-29';
  const expenses = createSeedExpenses(today);
  const metrics = computeDashboardMetrics(expenses, DEFAULT_BUDGET_SETTINGS, today);

  // Today's seed items: 28000 + 42000 + 50000 = 120000
  assert.equal(metrics.todayTotal, 120000);
  assert.equal(metrics.todayCount, 3);
  assert.equal(metrics.dailyRemaining, 30000);
  assert.equal(metrics.dailyPercent, 80);
  assert.equal(metrics.dailyStatus, 'mendekati');
  assert.equal(metrics.monthTotal, 644500);
});

test('computeDailySeries returns exactly 7 ordered days ending on today', () => {
  const today = '2026-11-29';
  const expenses = createSeedExpenses(today);
  const series = computeDailySeries(expenses, 7, today);

  assert.equal(series.length, 7);
  assert.equal(series[0].date, shiftDateISO(today, -6));
  assert.equal(series[6].date, today);
  assert.equal(series[6].isToday, true);
  assert.equal(series[6].total, 120000);
});

test('computeCategoryBreakdown and computePaymentBreakdown sort descending by amount', () => {
  const today = '2026-11-29';
  const expenses = createSeedExpenses(today);
  const categories = computeCategoryBreakdown(expenses);
  const payments = computePaymentBreakdown(expenses);

  assert.equal(categories[0].category, 'tagihan');
  assert.equal(categories[0].total, 202500);
  assert.equal(payments[0].method, 'transfer');
  assert.equal(payments[0].total, 202500);
});

test('filterExpenses supports search, category, payment method, and date range', () => {
  const today = '2026-11-29';
  const expenses = createSeedExpenses(today);

  const todayOnly = filterExpenses(
    expenses,
    { search: '', category: 'semua', paymentMethod: 'semua', datePreset: 'hari-ini' },
    today
  );
  assert.equal(todayOnly.length, 3);

  const qrisFood = filterExpenses(
    expenses,
    { search: 'padang', category: 'makanan', paymentMethod: 'qris', datePreset: 'semua' },
    today
  );
  assert.equal(qrisFood.length, 1);
  assert.equal(qrisFood[0].id, 'seed_exp_02');
});

test('diffLocalUnsyncedExpenses deduplicates already-synced cloud records', () => {
  const today = '2026-11-29';
  const local = createSeedExpenses(today).slice(0, 3);
  const cloud = [{ ...local[0], syncedToCloud: true }];
  const toUpload = diffLocalUnsyncedExpenses(local, cloud);

  assert.equal(toUpload.length, 2);
  assert.deepEqual(
    toUpload.map((e) => e.id),
    ['seed_exp_02', 'seed_exp_03']
  );
});

test('generateExpenseId matches Firestore rule pattern and expensesToCsv escapes commas', () => {
  const id = generateExpenseId('exp');
  assert.match(id, EXPENSE_LIMITS.ID_PATTERN);

  const csv = expensesToCsv([
    {
      id: 'exp_1',
      title: 'Kopi, Roti & Kue',
      amount: 35000,
      category: 'makanan',
      paymentMethod: 'qris',
      date: '2026-11-29',
      note: 'Catatan "penting"',
      createdAtMs: 1000,
      updatedAtMs: 1000,
      syncedToCloud: true,
    },
  ]);

  assert.ok(csv.includes('"Kopi, Roti & Kue"'));
  assert.ok(csv.includes('"Catatan ""penting"""'));
  assert.equal(formatRelativeDateID('2026-11-29', '2026-11-29'), 'Hari Ini');
  assert.equal(formatRelativeDateID('2026-11-28', '2026-11-29'), 'Kemarin');
});

test('newly added expense today always sorts at the top above seeded expenses', () => {
  const today = '2026-11-29';
  const now = 1_795_940_000_000;
  const seeded = createSeedExpenses(today, now);
  const newest = {
    id: 'exp_new_1',
    title: 'Kopi Susu Oat',
    amount: 38000,
    category: 'makanan' as const,
    paymentMethod: 'qris' as const,
    date: today,
    note: '',
    createdAtMs: now + 1000,
    updatedAtMs: now + 1000,
    syncedToCloud: false,
  };
  const filtered = filterExpenses(
    [...seeded, newest],
    { search: '', category: 'semua', paymentMethod: 'semua', datePreset: 'hari-ini' },
    today
  );
  assert.equal(filtered[0].id, 'exp_new_1');
});
