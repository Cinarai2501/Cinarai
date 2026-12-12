import { createPrivateKey } from 'node:crypto';

export type FirebasePrivateKeyResult =
  | { valid: true; privateKey: string }
  | { valid: false; reason: 'empty' | 'invalid-pem' };

export function parseFirebasePrivateKey(raw: string | undefined): FirebasePrivateKeyResult {
  if (!raw || raw.trim().length === 0) {
    return { valid: false, reason: 'empty' };
  }

  const privateKey = raw.replace(/\\n/g, '\n').trim();

  try {
    createPrivateKey(privateKey);
  } catch {
    return { valid: false, reason: 'invalid-pem' };
  }

  return { valid: true, privateKey };
}
