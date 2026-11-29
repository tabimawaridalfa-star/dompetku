import { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BudgetSettings,
  DEFAULT_BUDGET_SETTINGS,
  ExpenseInput,
  ExpenseRecord,
  SyncStatus,
} from '../types/expense';
import {
  createSeedExpenses,
  diffLocalUnsyncedExpenses,
  generateExpenseId,
  getLocalTodayISO,
  sortExpensesNewestFirst,
  validateBudgetSettings,
  validateExpenseInput,
} from '../utils/expenseLogic';
import {
  batchUploadExpensesToCloud,
  createCloudExpense,
  deleteCloudExpense,
  ensureUserProfile,
  saveCloudBudgetSettings,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuthState,
  subscribeCloudBudget,
  subscribeCloudExpenses,
  updateCloudExpense,
} from '../services/cloudSyncService';

const STORAGE_EXPENSES_KEY = 'kasharian_local_expenses_v1';
const STORAGE_BUDGET_KEY = 'kasharian_local_budget_v1';
const STORAGE_SEEDED_KEY = 'kasharian_seeded_v1';

function loadLocalExpenses(todayISO: string): ExpenseRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_EXPENSES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as ExpenseRecord[];
      }
    }
    const alreadySeeded = window.localStorage.getItem(STORAGE_SEEDED_KEY);
    if (!alreadySeeded) {
      const seeded = createSeedExpenses(todayISO);
      window.localStorage.setItem(STORAGE_EXPENSES_KEY, JSON.stringify(seeded));
      window.localStorage.setItem(STORAGE_SEEDED_KEY, '1');
      return seeded;
    }
  } catch {
    // Fallback to deterministic in-memory seed if storage is unavailable
  }
  return createSeedExpenses(todayISO);
}

function loadLocalBudget(): BudgetSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_BUDGET_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.dailyLimit === 'number' &&
        typeof parsed.monthlyLimit === 'number'
      ) {
        return {
          dailyLimit: parsed.dailyLimit,
          monthlyLimit: parsed.monthlyLimit,
          defaultPaymentMethod: parsed.defaultPaymentMethod || 'qris',
        };
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return DEFAULT_BUDGET_SETTINGS;
}

export interface ExpenseStoreValue {
  todayISO: string;
  user: User | null;
  authReady: boolean;
  expenses: ExpenseRecord[];
  localUnsyncedCount: number;
  budget: BudgetSettings;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: Date | null;
  isLoadingCloud: boolean;
  isAuthActionPending: boolean;
  statusMessage: string | null;
  clearStatusMessage: () => void;
  addExpense: (input: ExpenseInput) => Promise<{ ok: boolean; error?: string }>;
  editExpense: (id: string, input: ExpenseInput) => Promise<{ ok: boolean; error?: string }>;
  removeExpense: (id: string) => Promise<void>;
  updateBudget: (next: BudgetSettings) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogle: () => Promise<void>;
  signOutFromCloud: () => Promise<void>;
  syncLocalToCloudNow: () => Promise<void>;
}

export function useExpenseStore(): ExpenseStoreValue {
  const todayISO = useMemo(() => getLocalTodayISO(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthActionPending, setIsAuthActionPending] = useState(false);

  const [localExpenses, setLocalExpenses] = useState<ExpenseRecord[]>(() =>
    loadLocalExpenses(todayISO)
  );
  const [cloudExpenses, setCloudExpenses] = useState<ExpenseRecord[]>([]);
  const [hasLoadedCloudSnapshot, setHasLoadedCloudSnapshot] = useState(false);

  const [localBudget, setLocalBudget] = useState<BudgetSettings>(() => loadLocalBudget());
  const [cloudBudget, setCloudBudget] = useState<BudgetSettings | null>(null);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const clearStatusMessage = useCallback(() => setStatusMessage(null), []);

  // Persist local expenses & budget to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_EXPENSES_KEY, JSON.stringify(localExpenses));
    } catch {
      // Ignore storage quota errors
    }
  }, [localExpenses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_BUDGET_KEY, JSON.stringify(localBudget));
    } catch {
      // Ignore storage quota errors
    }
  }, [localBudget]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = subscribeAuthState((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudExpenses([]);
        setCloudBudget(null);
        setHasLoadedCloudSnapshot(false);
        setSyncStatus('local');
        setSyncError(null);
      }
    });
    return unsubscribe;
  }, []);

  // Attach Firestore real-time listeners only when authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    let active = true;
    setSyncStatus('syncing');
    setSyncError(null);

    let unsubExpenses: (() => void) | null = null;
    let unsubBudget: (() => void) | null = null;

    void (async () => {
      try {
        await ensureUserProfile(user);
        if (!active) return;

        unsubExpenses = subscribeCloudExpenses(
          user.uid,
          (items) => {
            if (!active) return;
            setCloudExpenses(sortExpensesNewestFirst(items));
            setHasLoadedCloudSnapshot(true);
            setSyncStatus('synced');
            setSyncError(null);
            setLastSyncedAt(new Date());
          },
          (err) => {
            if (!active) return;
            setSyncStatus('error');
            setSyncError(err.message);
            setHasLoadedCloudSnapshot(true);
          }
        );

        unsubBudget = subscribeCloudBudget(
          user.uid,
          (remoteBudget) => {
            if (!active) return;
            setCloudBudget(remoteBudget);
          },
          (err) => {
            if (!active) return;
            setSyncStatus('error');
            setSyncError(err.message);
          }
        );
      } catch (err) {
        if (!active) return;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Gagal terhubung ke cloud.');
        setHasLoadedCloudSnapshot(true);
      }
    })();

    return () => {
      active = false;
      unsubExpenses?.();
      unsubBudget?.();
    };
  }, [authReady, user]);

  const unsyncedLocalItems = useMemo(() => {
    if (!user) {
      return localExpenses.filter((e) => !e.syncedToCloud);
    }
    return diffLocalUnsyncedExpenses(localExpenses, cloudExpenses);
  }, [user, localExpenses, cloudExpenses]);

  const expenses = useMemo(() => {
    if (user) {
      return sortExpensesNewestFirst(cloudExpenses);
    }
    return sortExpensesNewestFirst(localExpenses);
  }, [user, cloudExpenses, localExpenses]);

  const budget = useMemo(() => {
    if (user && cloudBudget) {
      return cloudBudget;
    }
    return localBudget;
  }, [user, cloudBudget, localBudget]);

  const addExpense = useCallback(
    async (input: ExpenseInput): Promise<{ ok: boolean; error?: string }> => {
      const check = validateExpenseInput(input);
      if (!check.valid || !check.sanitized) {
        return {
          ok: false,
          error: Object.values(check.errors)[0] ?? 'Data pengeluaran belum valid.',
        };
      }

      const now = Date.now();
      const record: ExpenseRecord = {
        id: generateExpenseId('exp'),
        userId: user?.uid,
        title: check.sanitized.title,
        amount: check.sanitized.amount,
        category: check.sanitized.category,
        paymentMethod: check.sanitized.paymentMethod,
        date: check.sanitized.date,
        note: check.sanitized.note,
        createdAtMs: now,
        updatedAtMs: now,
        syncedToCloud: Boolean(user),
      };

      if (user) {
        setSyncStatus('syncing');
        setSyncError(null);
        try {
          await createCloudExpense(user.uid, record);
          setSyncStatus('synced');
          setLastSyncedAt(new Date());
          setStatusMessage('Pengeluaran tersimpan dan tersinkron ke cloud.');
          return { ok: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Gagal menyimpan ke cloud.';
          setSyncStatus('error');
          setSyncError(msg);
          return { ok: false, error: 'Gagal menyimpan ke cloud. Periksa koneksi Anda.' };
        }
      } else {
        setLocalExpenses((prev) => sortExpensesNewestFirst([record, ...prev]));
        setStatusMessage('Pengeluaran dicatat di penyimpanan lokal.');
        return { ok: true };
      }
    },
    [user]
  );

  const editExpense = useCallback(
    async (id: string, input: ExpenseInput): Promise<{ ok: boolean; error?: string }> => {
      const check = validateExpenseInput(input);
      if (!check.valid || !check.sanitized) {
        return {
          ok: false,
          error: Object.values(check.errors)[0] ?? 'Data pengeluaran belum valid.',
        };
      }

      const existing = expenses.find((item) => item.id === id);
      if (!existing) {
        return { ok: false, error: 'Catatan pengeluaran tidak ditemukan.' };
      }

      const updated: ExpenseRecord = {
        ...existing,
        title: check.sanitized.title,
        amount: check.sanitized.amount,
        category: check.sanitized.category,
        paymentMethod: check.sanitized.paymentMethod,
        date: check.sanitized.date,
        note: check.sanitized.note,
        updatedAtMs: Date.now(),
      };

      if (user) {
        setSyncStatus('syncing');
        setSyncError(null);
        try {
          await updateCloudExpense(user.uid, updated);
          setSyncStatus('synced');
          setLastSyncedAt(new Date());
          setStatusMessage('Perubahan pengeluaran tersinkron ke cloud.');
          return { ok: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Gagal memperbarui di cloud.';
          setSyncStatus('error');
          setSyncError(msg);
          return { ok: false, error: 'Gagal memperbarui data di cloud.' };
        }
      } else {
        setLocalExpenses((prev) =>
          sortExpensesNewestFirst(prev.map((item) => (item.id === id ? updated : item)))
        );
        setStatusMessage('Perubahan pengeluaran disimpan.');
        return { ok: true };
      }
    },
    [user, expenses]
  );

  const removeExpense = useCallback(
    async (id: string): Promise<void> => {
      if (user) {
        setSyncStatus('syncing');
        setSyncError(null);
        try {
          await deleteCloudExpense(user.uid, id);
          setSyncStatus('synced');
          setLastSyncedAt(new Date());
          setStatusMessage('Pengeluaran dihapus dari cloud.');
        } catch (err) {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Gagal menghapus dari cloud.');
        }
      } else {
        setLocalExpenses((prev) => prev.filter((item) => item.id !== id));
        setStatusMessage('Pengeluaran dihapus.');
      }
    },
    [user]
  );

  const updateBudget = useCallback(
    async (next: BudgetSettings): Promise<{ ok: boolean; error?: string }> => {
      const check = validateBudgetSettings(next);
      if (!check.valid || !check.sanitized) {
        return {
          ok: false,
          error: Object.values(check.errors)[0] ?? 'Pengaturan anggaran tidak valid.',
        };
      }

      setLocalBudget(check.sanitized);

      if (user) {
        setSyncStatus('syncing');
        setSyncError(null);
        try {
          await saveCloudBudgetSettings(user.uid, check.sanitized);
          setSyncStatus('synced');
          setLastSyncedAt(new Date());
          setStatusMessage('Target anggaran tersinkron ke cloud.');
          return { ok: true };
        } catch (err) {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Gagal menyinkronkan anggaran.');
          return { ok: false, error: 'Gagal menyinkronkan anggaran ke cloud.' };
        }
      }

      setStatusMessage('Target anggaran harian dan bulanan diperbarui.');
      return { ok: true };
    },
    [user]
  );

  const signInWithGoogle = useCallback(async () => {
    setIsAuthActionPending(true);
    setSyncError(null);
    try {
      await signInWithGoogleAccount();
      setStatusMessage('Berhasil masuk dengan akun Google. Sinkronisasi cloud aktif.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setSyncError(msg);
      }
    } finally {
      setIsAuthActionPending(false);
    }
  }, []);

  const signOutFromCloud = useCallback(async () => {
    setIsAuthActionPending(true);
    try {
      await signOutAccount();
      setStatusMessage('Keluar dari akun cloud. Aplikasi kembali ke mode lokal.');
    } finally {
      setIsAuthActionPending(false);
    }
  }, []);

  const syncLocalToCloudNow = useCallback(async () => {
    if (!user) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const count = await batchUploadExpensesToCloud(user, unsyncedLocalItems);
      await saveCloudBudgetSettings(user.uid, budget);
      if (count > 0) {
        const uploadedIds = new Set(unsyncedLocalItems.map((i) => i.id));
        setLocalExpenses((prev) =>
          prev.map((item) =>
            uploadedIds.has(item.id) ? { ...item, syncedToCloud: true, userId: user.uid } : item
          )
        );
      }
      setSyncStatus('synced');
      setLastSyncedAt(new Date());
      setStatusMessage(
        count > 0
          ? `${count} catatan lokal berhasil diunggah ke cloud.`
          : 'Semua data dan anggaran sudah sinkron dengan cloud.'
      );
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Gagal mengunggah data lokal ke cloud.');
    }
  }, [user, unsyncedLocalItems, budget]);

  return {
    todayISO,
    user,
    authReady,
    expenses,
    localUnsyncedCount: unsyncedLocalItems.length,
    budget,
    syncStatus,
    syncError,
    lastSyncedAt,
    isLoadingCloud: Boolean(user && !hasLoadedCloudSnapshot),
    isAuthActionPending,
    statusMessage,
    clearStatusMessage,
    addExpense,
    editExpense,
    removeExpense,
    updateBudget,
    signInWithGoogle,
    signOutFromCloud,
    syncLocalToCloudNow,
  };
}
