# KasHarian Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Financial Privacy)**: A user can only read, create, update, or delete their own `/users/{userId}` profile, `/users/{userId}/expenses/{expenseId}` transactions, and `/users/{userId}/settings/{settingId}` preferences. No user may list `/users` or read another user's expenses or email.
2. **Verified Identity Gate**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate Parent Integrity**: An expense or budget setting under `/users/{userId}` cannot be created or updated unless the parent `/users/{userId}` document exists (or is atomically created in the same batch via `existsAfter`).
4. **Strict Schema & Boundary Enforcement**: Every string enforces `size()` bounds matching `firebase-blueprint.json`; amounts must be positive numbers within bounds; `category` and `paymentMethod` must match strict allowlists; `date` must match `^\d{4}-\d{2}-\d{2}$`; document IDs must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
5. **Immutable Identity & Server Timestamps**: `userId`, `id`, and `createdAt` are immutable after creation. `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
6. **Zero Shadow Fields**: Every `create` enforces both `hasAll` and `hasOnly`; every `update` enforces `affectedKeys().hasOnly(...)` combined with full `isValid[Entity]()` re-validation.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Expense Read**: `GET /users/userA/expenses/exp-1` with `auth = null`.
2. **Cross-User PII Read**: `GET /users/userA` as `userB` (email/PII theft attempt).
3. **Cross-User Expense List Scraping**: `LIST /users/userA/expenses` as `userB`.
4. **Unverified Email Write**: `CREATE /users/userA/expenses/exp-1` as `userA` with `email_verified = false`.
5. **Identity Spoofing on Create**: `CREATE /users/userA/expenses/exp-1` as `userA` with `userId: "userB"`.
6. **Shadow Field Injection on Create**: `CREATE /users/userA/expenses/exp-1` including extra ghost field `isAdmin: true`.
7. **Shadow Field Injection on Update**: `UPDATE /users/userA/expenses/exp-1` adding `role: "admin"` or `isVerified: true`.
8. **Immutable Field Tampering**: `UPDATE /users/userA/expenses/exp-1` changing `createdAt` or `userId`.
9. **Client Timestamp Forgery**: `CREATE /users/userA/expenses/exp-1` with a client-forged past `createdAt` instead of `request.time`.
10. **Value / Type Poisoning on Update**: `UPDATE /users/userA/expenses/exp-1` setting `amount: -50000` or `category: "hacked"` or `title` > 120 chars.
11. **Path ID Poisoning**: `CREATE /users/userA/expenses/bad$id!!` or 200-char document ID.
12. **Orphaned Expense Write**: `CREATE /users/userA/expenses/exp-1` when `/users/userA` parent profile does not exist.
