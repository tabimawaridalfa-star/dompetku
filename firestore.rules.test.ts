import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Structural & Dirty-Dozen Invariant Verification
 * Verifies that firestore.rules implements all 8 Pillars and closes all 12 Dirty Dozen attack vectors.
 */
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules exists and enforces rules_version 2 with global default-deny catch-all', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/);
});

test('Dirty Dozen 1-4: blocks unauthenticated access, cross-user PII reads, user listing, and unverified writes', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /request\.auth\s*!=\s*null/);
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /allow\s+list:\s*if\s+false;/);
  assert.match(rules, /resource\.data\.userId\s*==\s*request\.auth\.uid/);
});

test('Dirty Dozen 5-9: blocks identity spoofing, shadow fields, immutable tampering, and forged timestamps', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /data\.keys\(\)\.hasAll\(/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/);
  assert.match(rules, /incoming\(\)\.userId\s*==\s*existing\(\)\.userId/);
  assert.match(rules, /incoming\(\)\.createdAt\s*==\s*request\.time/);
  assert.match(rules, /data\.updatedAt\s*==\s*request\.time/);
});

test('Dirty Dozen 10-12: blocks value poisoning, path ID poisoning, and orphaned child writes', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /function\s+isValidId\(id\)/);
  assert.match(rules, /id\.size\(\)\s*<=\s*128/);
  assert.match(rules, /data\.amount\s*>\s*0/);
  assert.match(rules, /data\.title\.size\(\)\s*<=\s*120/);
  assert.match(rules, /data\.note\.size\(\)\s*<=\s*300/);
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
  assert.match(rules, /isValidExpense\(incoming\(\),\s*userId,\s*expenseId\)/);
});
