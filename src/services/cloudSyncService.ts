import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BudgetSettings,
  EXPENSE_LIMITS,
  ExpenseCategory,
  ExpenseRecord,
  PaymentMethod,
} from '../types/expense';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';

function timestampToMs(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  if (typeof ts === 'number' && Number.isFinite(ts)) {
    return ts;
  }
  return Date.now();
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

/**
 * Ensures the parent /users/{uid} document exists to satisfy the Firestore Master Gate.
 */
export async function ensureUserProfile(user: User): Promise<void> {
  const profilePath = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);
  const safeDisplayName = (user.displayName || user.email || 'Pengguna KasHarian')
    .trim()
    .slice(0, 100);
  const safeEmail = user.email ? user.email.trim().slice(0, 150) : undefined;

  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName: safeDisplayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safeEmail) {
        payload.email = safeEmail;
      }
      await setDoc(profileRef, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        displayName: safeDisplayName,
        updatedAt: serverTimestamp(),
      };
      if (safeEmail) {
        updatePayload.email = safeEmail;
      }
      await updateDoc(profileRef, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export function subscribeCloudExpenses(
  uid: string,
  onData: (expenses: ExpenseRecord[]) => void,
  onError: (error: Error) => void
): () => void {
  const path = `users/${uid}/expenses`;
  const q = query(collection(db, 'users', uid, 'expenses'), where('userId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ExpenseRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: typeof data.id === 'string' ? data.id : docSnap.id,
          userId: typeof data.userId === 'string' ? data.userId : uid,
          title: typeof data.title === 'string' ? data.title : '',
          amount: typeof data.amount === 'number' ? data.amount : 0,
          category: (data.category as ExpenseCategory) || 'lainnya',
          paymentMethod: (data.paymentMethod as PaymentMethod) || 'tunai',
          date: typeof data.date === 'string' ? data.date : '',
          note: typeof data.note === 'string' ? data.note : '',
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
          syncedToCloud: true,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeCloudBudget(
  uid: string,
  onData: (budget: BudgetSettings | null) => void,
  onError: (error: Error) => void
): () => void {
  const path = `users/${uid}/settings/budget`;
  const ref = doc(db, 'users', uid, 'settings', 'budget');

  return onSnapshot(
    ref,
    (docSnap) => {
      if (!docSnap.exists()) {
        onData(null);
        return;
      }
      const data = docSnap.data();
      onData({
        dailyLimit: typeof data.dailyLimit === 'number' ? data.dailyLimit : 150_000,
        monthlyLimit: typeof data.monthlyLimit === 'number' ? data.monthlyLimit : 4_500_000,
        defaultPaymentMethod: (data.defaultPaymentMethod as PaymentMethod) || 'qris',
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCloudExpense(
  uid: string,
  expense: ExpenseRecord
): Promise<void> {
  const path = `users/${uid}/expenses/${expense.id}`;
  const ref = doc(db, 'users', uid, 'expenses', expense.id);

  const payload = {
    id: expense.id.slice(0, EXPENSE_LIMITS.ID_MAX),
    userId: uid,
    title: expense.title.trim().slice(0, EXPENSE_LIMITS.TITLE_MAX),
    amount: Math.min(Math.max(Math.round(expense.amount), EXPENSE_LIMITS.AMOUNT_MIN), EXPENSE_LIMITS.AMOUNT_MAX),
    category: expense.category,
    paymentMethod: expense.paymentMethod,
    date: expense.date,
    note: expense.note.trim().slice(0, EXPENSE_LIMITS.NOTE_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudExpense(
  uid: string,
  expense: ExpenseRecord
): Promise<void> {
  const path = `users/${uid}/expenses/${expense.id}`;
  const ref = doc(db, 'users', uid, 'expenses', expense.id);

  const updatePayload = {
    title: expense.title.trim().slice(0, EXPENSE_LIMITS.TITLE_MAX),
    amount: Math.min(Math.max(Math.round(expense.amount), EXPENSE_LIMITS.AMOUNT_MIN), EXPENSE_LIMITS.AMOUNT_MAX),
    category: expense.category,
    paymentMethod: expense.paymentMethod,
    date: expense.date,
    note: expense.note.trim().slice(0, EXPENSE_LIMITS.NOTE_MAX),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(ref, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudExpense(
  uid: string,
  expenseId: string
): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  const ref = doc(db, 'users', uid, 'expenses', expenseId);

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudBudgetSettings(
  uid: string,
  budget: BudgetSettings
): Promise<void> {
  const path = `users/${uid}/settings/budget`;
  const ref = doc(db, 'users', uid, 'settings', 'budget');

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        dailyLimit: Math.min(Math.max(Math.round(budget.dailyLimit), 0), EXPENSE_LIMITS.DAILY_LIMIT_MAX),
        monthlyLimit: Math.min(Math.max(Math.round(budget.monthlyLimit), 0), EXPENSE_LIMITS.MONTHLY_LIMIT_MAX),
        defaultPaymentMethod: budget.defaultPaymentMethod,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        dailyLimit: Math.min(Math.max(Math.round(budget.dailyLimit), 0), EXPENSE_LIMITS.DAILY_LIMIT_MAX),
        monthlyLimit: Math.min(Math.max(Math.round(budget.monthlyLimit), 0), EXPENSE_LIMITS.MONTHLY_LIMIT_MAX),
        defaultPaymentMethod: budget.defaultPaymentMethod,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Batch-uploads local expenses to Firestore in chunks of 400 (Firestore batch limit is 500).
 */
export async function batchUploadExpensesToCloud(
  user: User,
  expenses: ReadonlyArray<ExpenseRecord>
): Promise<number> {
  if (expenses.length === 0) return 0;

  await ensureUserProfile(user);

  const chunkSize = 400;
  let uploaded = 0;

  for (let i = 0; i < expenses.length; i += chunkSize) {
    const chunk = expenses.slice(i, i + chunkSize);
    const batch = writeBatch(db);

    for (const exp of chunk) {
      const safeId = EXPENSE_LIMITS.ID_PATTERN.test(exp.id)
        ? exp.id
        : `sync_${Date.now()}_${uploaded}`;
      const ref = doc(db, 'users', user.uid, 'expenses', safeId);
      batch.set(ref, {
        id: safeId,
        userId: user.uid,
        title: exp.title.trim().slice(0, EXPENSE_LIMITS.TITLE_MAX),
        amount: Math.min(Math.max(Math.round(exp.amount), EXPENSE_LIMITS.AMOUNT_MIN), EXPENSE_LIMITS.AMOUNT_MAX),
        category: exp.category,
        paymentMethod: exp.paymentMethod,
        date: exp.date,
        note: exp.note.trim().slice(0, EXPENSE_LIMITS.NOTE_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      uploaded += 1;
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/expenses`);
    }
  }

  return uploaded;
}
