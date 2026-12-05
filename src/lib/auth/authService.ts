import type { User, UserCredential } from 'firebase/auth';
import { normalizeEmail } from '@/lib/userAudit';

export type AuthUser = User;

export interface AuthSignUpDependencies {
  firebaseSignUp: (email: string, password: string) => Promise<UserCredential>;
  updateUserProfile: (user: User, displayName: string) => Promise<void>;
  ensureUserProfile: (user: User, displayName: string) => Promise<void>;
}

export interface AuthSignInDependencies {
  firebaseSignIn: (email: string, password: string) => Promise<UserCredential>;
}

export function validateSignUpInput(
  displayName: string,
  password: string,
  confirmPassword: string,
): string | null {
  if (!displayName.trim()) return 'Nama lengkap wajib diisi.';
  if (password !== confirmPassword) return 'Password tidak cocok. Coba lagi ya! 😊';
  if (password.length < 6) return 'Password minimal 6 karakter.';
  return null;
}

export async function signUpUser(
  email: string,
  password: string,
  displayName: string,
  deps: AuthSignUpDependencies
): Promise<User> {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    throw new Error('Email tidak valid.');
  }

  const userCredential = await deps.firebaseSignUp(normalizedEmail, password);
  const firebaseUser = userCredential.user;

  try {
    await deps.updateUserProfile(firebaseUser, displayName);
    await deps.ensureUserProfile(firebaseUser, displayName);
  } catch (profileError) {
    throw new Error(
      `Akun Authentication sudah dibuat, tetapi profil belum tersedia. Masuk kembali untuk melanjutkan pemulihan profil. ${
        profileError instanceof Error ? profileError.message : ''
      }`.trim(),
    );
  }

  return firebaseUser;
}

export async function signInUser(
  email: string,
  password: string,
  deps: AuthSignInDependencies
): Promise<AuthUser> {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    throw new Error('Email tidak valid.');
  }

  const userCredential = await deps.firebaseSignIn(normalizedEmail, password);
  return userCredential.user;
}
