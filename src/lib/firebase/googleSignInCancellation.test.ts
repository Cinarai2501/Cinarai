import test from 'node:test';
import assert from 'node:assert/strict';
import { isGoogleSignInCancelled } from './googleSignInCancellation';

test('recognizes native and Firebase Google sign-in cancellation codes', () => {
  for (const code of [
    'USER_CANCELLED',
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
  ]) {
    assert.equal(isGoogleSignInCancelled({ code }), true);
  }
});

test('does not classify other failures as user cancellation', () => {
  assert.equal(isGoogleSignInCancelled({ code: 'auth/network-request-failed' }), false);
  assert.equal(isGoogleSignInCancelled(new Error('cancelled')), false);
  assert.equal(isGoogleSignInCancelled(null), false);
});
