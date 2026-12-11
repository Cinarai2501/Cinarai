import test from 'node:test';
import assert from 'node:assert/strict';
import { signUpUser, signInUser, validateSignUpInput } from './authService';
import type { User, UserCredential } from 'firebase/auth';

const makeMockEmailUser = (email: string, uid = 'user-123') => ({
  uid,
  email,
  displayName: 'Test User',
  photoURL: null,
  metadata: { creationTime: new Date().toISOString() },
  getIdTokenResult: async () => ({ token: 'token' }),
});

const createSignUpDeps = (overrides: Partial<Record<string, unknown>> = {}) => {
  return {
    firebaseSignUp: overrides.firebaseSignUp as ((email: string, password: string) => Promise<UserCredential>) ?? (async (email: string) => ({ user: makeMockEmailUser(email) as User, providerId: 'password', operationType: 'signIn' } as unknown as UserCredential)),
    updateUserProfile: overrides.updateUserProfile as ((user: User, displayName: string) => Promise<void>) ?? (async () => undefined),
  } as const;
};

const createSignInDeps = (overrides: Partial<Record<string, unknown>> = {}) => {
  return {
    firebaseSignIn: overrides.firebaseSignIn as ((email: string, password: string) => Promise<UserCredential>) ?? (async (email: string) => ({ user: makeMockEmailUser(email) as User, providerId: 'password', operationType: 'signIn' } as unknown as UserCredential)),
  } as const;
};

test('validateSignUpInput rejects missing names, mismatched passwords, and weak passwords', () => {
  assert.match(validateSignUpInput(' ', 'password123', 'password123') ?? '', /Nama lengkap wajib/);
  assert.match(validateSignUpInput('Nama', 'password123', 'different') ?? '', /Password tidak cocok/);
  assert.match(validateSignUpInput('Nama', '12345', '12345') ?? '', /minimal 6 karakter/);
  assert.equal(validateSignUpInput('Nama', 'password123', 'password123'), null);
});

test('signUpUser updates the auth profile and returns the created auth user', async () => {
  let userProfileUpdated = false;

  const deps = createSignUpDeps({
    updateUserProfile: async (user: User, displayName: string) => {
      assert.equal(user.email, 'new@example.com');
      assert.equal(displayName, 'Nama Baru');
      userProfileUpdated = true;
    },
  });

  const result = await signUpUser('new@example.com', 'password123', 'Nama Baru', deps);

  assert.equal(result.email, 'new@example.com');
  assert.equal(userProfileUpdated, true);
});

test('signUpUser propagates Firebase duplicate-email errors without creating another account', async () => {
  const deps = createSignUpDeps({
    firebaseSignUp: async () => {
      throw Object.assign(new Error('duplicate'), { code: 'auth/email-already-in-use' });
    },
  });

  await assert.rejects(
    () => signUpUser('exists@example.com', 'password123', 'Nama', deps),
    (error: unknown) => (error as { code?: string }).code === 'auth/email-already-in-use',
  );
});

test('signUpUser keeps the auth account recoverable when profile update fails', async () => {
  let authUserCreated = false;
  const deps = createSignUpDeps({
    firebaseSignUp: async (email: string) => {
      authUserCreated = true;
      return { user: makeMockEmailUser(email) as User } as UserCredential;
    },
    updateUserProfile: async () => {
      throw new Error('Profile update unavailable');
    },
  });

  await assert.rejects(
    () => signUpUser('new@example.com', 'password123', 'Nama Baru', deps),
    /Akun Authentication sudah dibuat.*Profile update unavailable/,
  );
  assert.equal(authUserCreated, true);
});

test('signInUser signs in an existing account', async () => {
  const deps = createSignInDeps({
    firebaseSignIn: async (email: string) => ({ user: makeMockEmailUser(email, 'existing-uid') }),
  });

  const result = await signInUser('existing@example.com', 'password123', deps);

  assert.equal(result.uid, 'existing-uid');
  assert.equal(result.email, 'existing@example.com');
});
