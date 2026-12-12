'use client';

import { Capacitor } from '@capacitor/core';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  deleteUser as deleteFirebaseUser,
  onAuthStateChanged,
  updateProfile,
  signInWithPopup,
  signInWithCredential,
  fetchSignInMethodsForEmail,
  GoogleAuthProvider,
  EmailAuthProvider,
  verifyBeforeUpdateEmail,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  updatePassword as firebaseUpdatePassword,
  reload,
  type User,
  type UserCredential,
  type Unsubscribe,
} from 'firebase/auth';
import { FirebaseClientInitializationError, getFirebaseAuth } from './client';
import { requestProfileProvisioning } from '@/lib/auth/profileSync';
import { isGoogleSignInCancelled } from './googleSignInCancellation';

let googleSignInPromise: Promise<UserCredential | null> | null = null;

const performGoogleSignIn = async (): Promise<UserCredential | null> => {
  try {
    if (Capacitor.isNativePlatform()) {
      if (Capacitor.getPlatform() !== 'android') {
        throw new Error('Google sign-in is currently supported only on Android native and web.');
      }

      const webClientId = process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID;
      if (!webClientId) {
        throw new Error(
          'Google sign-in is not configured. Set NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID to the Google OAuth Web client ID.',
        );
      }

      const { SocialLogin } = await import('@capgo/capacitor-social-login');
      await SocialLogin.initialize({
        google: {
          webClientId,
          mode: 'online',
          skipAuthOnlyAuthorizationAfterSignIn: true,
        },
      });

      const { result } = await SocialLogin.login({
        provider: 'google',
        options: {},
      });
      const idToken = result.responseType === 'online' ? result.idToken : null;
      if (!idToken) {
        throw new Error('Google sign-in did not return an ID token. Please try again.');
      }

      return await signInWithCredential(
        getFirebaseAuth(),
        GoogleAuthProvider.credential(idToken),
      );
    }

    return await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
  } catch (error) {
    if (isGoogleSignInCancelled(error)) return null;
    console.error('Google sign in error:', error);
    throw error;
  }
};

export const signUp = async (
  email: string,
  password: string
): Promise<UserCredential> => {
  try {
    return await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
  } catch (error) {
    console.error('Sign up error:', error);
    throw error;
  }
};

export const getSignInMethods = async (email: string): Promise<string[]> => {
  try {
    return await fetchSignInMethodsForEmail(getFirebaseAuth(), email);
  } catch (error) {
    console.error('Fetch sign-in methods error:', error);
    throw error;
  }
};

export const deleteAuthUser = async (user: User): Promise<void> => {
  try {
    await deleteFirebaseUser(user);
  } catch (error) {
    console.error('Delete newly-created auth user error:', error);
    throw error;
  }
};

export const signIn = async (
  email: string,
  password: string
): Promise<UserCredential> => {
  try {
    return await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
  } catch (error) {
    console.error('Sign in error:', error);
    throw error;
  }
};

export const logout = async (): Promise<void> => {
  try {
    await signOut(getFirebaseAuth());
  } catch (error) {
    console.error('Sign out error:', error);
    throw error;
  }
};

export const updateUserProfile = async (
  user: User,
  displayName: string,
  photoURL?: string
): Promise<void> => {
  try {
    await updateProfile(user, { displayName, photoURL });
  } catch (error) {
    console.error('Update profile error:', error);
    throw error;
  }
};

export const resetPassword = async (email: string): Promise<void> => {
  try {
    await sendPasswordResetEmail(getFirebaseAuth(), email);
  } catch (error) {
    console.error('Reset password error:', error);
    throw error;
  }
};

export const requestEmailChange = async (
  user: User,
  newEmail: string,
  password?: string
): Promise<void> => {
  try {
    await verifyBeforeUpdateEmail(user, newEmail);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== 'auth/requires-recent-login') {
      console.error('Request email change error:', error);
      throw error;
    }

    const providers = user.providerData.map(({ providerId }) => providerId);
    if (providers.includes(EmailAuthProvider.PROVIDER_ID)) {
      if (!password) {
        const passwordRequiredError = new Error('Masukkan password saat ini untuk mengonfirmasi perubahan email.');
        Object.assign(passwordRequiredError, { code: 'auth/current-password-required' });
        throw passwordRequiredError;
      }

      await reauthenticateWithCredential(
        user,
        EmailAuthProvider.credential(user.email ?? '', password)
      );
    } else if (providers.includes(GoogleAuthProvider.PROVIDER_ID)) {
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
    } else {
      throw new Error('Sesi perlu diperbarui. Silakan keluar dan masuk kembali sebelum mengubah email.');
    }

    await verifyBeforeUpdateEmail(user, newEmail);
  }
};

export const sendVerificationEmail = async (user: User): Promise<void> => {
  try {
    await sendEmailVerification(user);
  } catch (error) {
    console.error('Send verification email error:', error);
    throw error;
  }
};

export const refreshCurrentUser = async (user: User): Promise<void> => {
  try {
    await reload(user);
    await user.getIdToken(true);
  } catch (error) {
    console.error('Refresh authenticated user error:', error);
    throw error;
  }
};

export const changePassword = async (
  user: User,
  currentPassword: string,
  newPassword: string,
): Promise<void> => {
  const providers = user.providerData.map(({ providerId }) => providerId);
  if (providers.includes(EmailAuthProvider.PROVIDER_ID)) {
    if (!currentPassword) {
      throw new Error('Masukkan password saat ini untuk mengonfirmasi perubahan.');
    }
    await reauthenticateWithCredential(
      user,
      EmailAuthProvider.credential(user.email ?? '', currentPassword),
    );
  } else if (providers.includes(GoogleAuthProvider.PROVIDER_ID)) {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
  } else {
    throw new Error('Metode autentikasi ini belum mendukung perubahan password.');
  }
  await firebaseUpdatePassword(user, newPassword);
};

export const signInWithGoogle = async (): Promise<UserCredential | null> => {
  if (googleSignInPromise) return googleSignInPromise;

  const pendingSignIn = performGoogleSignIn();
  googleSignInPromise = pendingSignIn;
  try {
    return await pendingSignIn;
  } finally {
    if (googleSignInPromise === pendingSignIn) googleSignInPromise = null;
  }
};

export const ensureUserProfile = async (user: User, displayName?: string): Promise<void> => {
  await requestProfileProvisioning(
    () => user.getIdToken(),
    displayName ?? user.displayName ?? '',
  );
};

export const subscribeToAuthChanges = (
  callback: (user: User | null) => void
): Unsubscribe => {
  return onAuthStateChanged(getFirebaseAuth(), callback);
};

export const getCurrentUser = (): User | null => {
  return getFirebaseAuth().currentUser;
};

export const getUserToken = async (): Promise<string | null> => {
  try {
    const user = getFirebaseAuth().currentUser;
    if (!user) return null;
    return await user.getIdToken();
  } catch (error) {
    if (error instanceof FirebaseClientInitializationError) throw error;
    console.error('Get user token error:', error);
    return null;
  }
};
