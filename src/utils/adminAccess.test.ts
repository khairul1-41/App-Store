import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_LOCKOUT_DURATION_MS,
  ADMIN_LOCKOUT_MAX_ATTEMPTS,
  buildAdminRouteHash,
  evaluateAdminLockout,
  isAdminRouteHash,
  nextLockoutAfterFailure,
  normalizeAdminRouteSlug,
} from './adminAccess.ts';

test('normalizeAdminRouteSlug accepts strong custom slugs and rejects common/weak slugs', () => {
  assert.equal(normalizeAdminRouteSlug('my-secret-ops-77'), 'my-secret-ops-77');
  assert.equal(normalizeAdminRouteSlug('#/my-secret-ops-77'), 'my-secret-ops-77');
  // Reject guessable or too-short values -> fall back to default non-obvious slug
  assert.equal(normalizeAdminRouteSlug('admin'), 'pb-vault-9k4m');
  assert.equal(normalizeAdminRouteSlug('wp-admin'), 'pb-vault-9k4m');
  assert.equal(normalizeAdminRouteSlug('login'), 'pb-vault-9k4m');
  assert.equal(normalizeAdminRouteSlug('short'), 'pb-vault-9k4m');
  assert.equal(normalizeAdminRouteSlug('../bad/path'), 'pb-vault-9k4m');
});

test('isAdminRouteHash matches exact secret hash only and ignores public/guessable routes', () => {
  const slug = 'pb-vault-9k4m';
  assert.equal(isAdminRouteHash('#pb-vault-9k4m', slug), true);
  assert.equal(isAdminRouteHash('#/pb-vault-9k4m/', slug), true);
  assert.equal(isAdminRouteHash('#admin', slug), false);
  assert.equal(isAdminRouteHash('#login', slug), false);
  assert.equal(isAdminRouteHash('#file-clipcraft-video-editor', slug), false);
  assert.equal(isAdminRouteHash('#pb-vault-9k4m-extra', slug), false);
  assert.equal(isAdminRouteHash('', slug), false);
  assert.equal(buildAdminRouteHash(slug), '#pb-vault-9k4m');
});

test('nextLockoutAfterFailure escalates to cooldown after max unauthorized attempts and resets after expiry', () => {
  const t0 = 1_000_000;
  let state = { attempts: 0, lockedUntilMs: 0 };
  for (let i = 1; i < ADMIN_LOCKOUT_MAX_ATTEMPTS; i += 1) {
    state = nextLockoutAfterFailure(state, t0);
    assert.equal(evaluateAdminLockout(state, t0).locked, false);
    assert.equal(state.attempts, i);
  }
  state = nextLockoutAfterFailure(state, t0);
  const lockedEval = evaluateAdminLockout(state, t0);
  assert.equal(lockedEval.locked, true);
  assert.equal(lockedEval.waitSeconds, Math.ceil(ADMIN_LOCKOUT_DURATION_MS / 1000));

  // After cooldown passes, lockout clears and attempts restart cleanly
  const afterExpiry = t0 + ADMIN_LOCKOUT_DURATION_MS + 1000;
  assert.equal(evaluateAdminLockout(state, afterExpiry).locked, false);
  const restarted = nextLockoutAfterFailure(state, afterExpiry);
  assert.equal(restarted.attempts, 1);
  assert.equal(restarted.lockedUntilMs, 0);
});
