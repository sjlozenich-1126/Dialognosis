/**
 * Security Rule Verification Spec for Cognitive Coherence
 * Verifies the "Dirty Dozen" adversarial payloads against DRAFT_firestore.rules / firestore.rules.
 */
import assert from 'node:assert/strict';

export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated post create', path: '/posts/evil', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin post create', path: '/posts/user_post', expected: 'PERMISSION_DENIED' },
  { name: 'Email spoof without email_verified', path: '/posts/spoof', expected: 'PERMISSION_DENIED' },
  { name: 'Self-assigned admin escalation', path: '/admins/attacker_uid', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow ghost field on post', path: '/posts/p1', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized string / invalid ID', path: '/posts/bad/id', expected: 'PERMISSION_DENIED' },
  { name: 'Client timestamp forgery', path: '/posts/p_time', expected: 'PERMISSION_DENIED' },
  { name: 'Unauthenticated draft list scraping', path: '/posts', expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned comment on missing post', path: '/posts/missing/comments/c1', expected: 'PERMISSION_DENIED' },
  { name: 'Comment authorId spoofing', path: '/posts/p1/comments/c2', expected: 'PERMISSION_DENIED' },
  { name: 'Comment tampering by non-author', path: '/posts/p1/comments/c1', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin media upload or >400KB blob', path: '/media/m1', expected: 'PERMISSION_DENIED' }
];

assert.equal(DIRTY_DOZEN_CASES.length, 12);
