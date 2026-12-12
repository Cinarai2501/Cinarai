import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { parseFirebasePrivateKey } from './privateKey';

const generatedPrivateKey = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
}).privateKey;

function assertNormalizedKey(raw: string): void {
  const result = parseFirebasePrivateKey(raw);
  assert.equal(result.valid, true);
  if (!result.valid) return;

  assert.equal(result.privateKey.includes('\n'), true);
  assert.equal(result.privateKey.includes('\\n'), false);
  assert.equal(
    createHash('sha256').update(result.privateKey).digest('hex'),
    createHash('sha256').update(generatedPrivateKey.trim()).digest('hex'),
  );
}

test('rejects an empty Firebase private key', () => {
  assert.deepEqual(parseFirebasePrivateKey('   '), { valid: false, reason: 'empty' });
});

test('rejects a value that is not a valid PEM private key', () => {
  assert.deepEqual(parseFirebasePrivateKey('not a PEM private key'), {
    valid: false,
    reason: 'invalid-pem',
  });
});

test('normalizes literal newline escapes in a PEM private key', () => {
  assertNormalizedKey(generatedPrivateKey.trim().replace(/\n/g, '\\n'));
});

test('accepts a PEM private key containing actual newlines', () => {
  assertNormalizedKey(generatedPrivateKey);
});
