'use client';

import React, { createContext, useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  signUp as firebaseSignUp,
  signIn as firebaseSignIn,
  signInWithGoogle as firebaseSignInWithGoogle,
  logout as firebaseLogout,
  resetPassword as firebaseResetPassword,
  subscribeToAuthChanges,
  updateUserProfile as firebaseUpdateUserProfile,
  requestEmailChange as firebaseRequestEmailChange,
  sendVerificationEmail as firebaseSendVerificationEmail,
  refreshCurrentUser as firebaseRefreshCurrentUser,
  ensureUserProfile as firebaseEnsureUserProfile,
  getCurrentUser,
} from '@/lib/firebase/auth';
import { deleteField, serverTimestamp } from 'firebase/firestore';
import { initializeUserProgress } from '@/services/comicProgress';
import {
  getFirestoreDocument,
  updateFirestoreDocument,
  updateUserWithReservedUsername,
} from '@/services/firestore';
import {
  resolveUserRoleFromProfileAndClaims,
} from '@/lib/auth/role';
import { signUpUser, signInUser } from '@/lib/auth/authService';
import { registerWithGoogle } from '@/lib/auth/googleRegistration';
import {
  createProfileSyncCoordinator,
  getProfileSyncErrorMessage,
  ProfileSyncError,
  type ProfileSyncResult,
} from '@/lib/auth/profileSync';
import type { User, AuthContextType, AuthState, TeacherAccountProfileUpdate } from '@/types/auth';
import type { UserDocument, UserRole } from '@/types/firestore';

declare global {
  interface Window {
    __cinaraiAuthDebug?: {
      uid?: string;
      role?: string;
      route?: string;
    };
  }
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: React.ReactNode;
}

const mapFirebaseUserToUser = (
  firebaseUser: FirebaseUser,
  role: UserRole,
  userDocument?: UserDocument | null
): User => ({
  uid: firebaseUser.uid,
  email: firebaseUser.email ?? userDocument?.email ?? null,
  displayName: userDocument?.displayName ?? firebaseUser.displayName ?? null,
  username: userDocument?.username,
  nickname: userDocument?.nickname,
  gender: userDocument?.gender,
  classLevel: userDocument?.classLevel,
  bio: userDocument?.bio,
  avatar: userDocument?.avatar,
  phoneNumber: userDocument?.phoneNumber,
  schoolName: userDocument?.schoolName,
  nip: userDocument?.nip,
  nuptk: userDocument?.nuptk,
  subject: userDocument?.subject,
  photoURL: userDocument?.photoURL ?? firebaseUser.photoURL ?? null,
  emailVerified: firebaseUser.emailVerified,
  createdAt: firebaseUser.metadata.creationTime
    ? new Date(firebaseUser.metadata.creationTime)
    : new Date(),
  role,
});

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
    error: null,
  });
  const router = useRouter();
  const profileSyncCoordinator = useRef(createProfileSyncCoordinator<UserDocument>());

  const syncUserFromFirestore = useCallback(async (
    firebaseUser: FirebaseUser
  ): Promise<ProfileSyncResult<UserDocument>> => {
    const coordinator = profileSyncCoordinator.current;
    setState((prev) => ({ ...prev, loading: true, error: null }));

    const result = await coordinator.run(firebaseUser.uid, async () => {
      const [initialUserDocument, claimsResult] = await Promise.all([
        getFirestoreDocument('users', firebaseUser.uid),
        firebaseUser.getIdTokenResult().catch(() => {
          throw new ProfileSyncError(
            'token-verification-failed',
            'Firebase ID token could not be verified.',
          );
        }),
      ]);
      let storedUserDocument = initialUserDocument;
      if (!storedUserDocument) {
        await firebaseEnsureUserProfile(firebaseUser);
        storedUserDocument = await getFirestoreDocument('users', firebaseUser.uid);
        if (!storedUserDocument) return { status: 'profile-not-found' };
      }

      const resolvedRole = resolveUserRoleFromProfileAndClaims(
        storedUserDocument?.role,
        claimsResult.claims.role
      );
      if (!resolvedRole) {
        return {
          status: 'unexpected-error',
          error: new Error('Stored profile does not contain a valid role.'),
        };
      }

      let userDocument = storedUserDocument;
      if (
        userDocument
        && firebaseUser.emailVerified
        && firebaseUser.email
        && userDocument.email !== firebaseUser.email
      ) {
        await firebaseUser.getIdToken(true);
        await updateFirestoreDocument('users', firebaseUser.uid, {
          email: firebaseUser.email,
          updatedAt: serverTimestamp(),
        });
        userDocument = { ...userDocument, email: firebaseUser.email };
      }

      return { status: 'success', role: resolvedRole, profile: userDocument };
    });

    if (result.status === 'cancelled' || !coordinator.isCurrent(firebaseUser.uid)) {
      return { status: 'cancelled' };
    }

    if (result.status !== 'success') {
      const errorMessage = getProfileSyncErrorMessage(result.status);
      console.error('Failed to sync authenticated user profile:', { status: result.status });
      if (typeof window !== 'undefined') {
        window.__cinaraiAuthDebug = {
          ...(window.__cinaraiAuthDebug ?? {}),
          uid: firebaseUser.uid,
          role: undefined,
        };
      }
      setState({ user: null, loading: false, error: errorMessage });
      return result;
    }

    const user = mapFirebaseUserToUser(firebaseUser, result.role, result.profile);
    if (typeof window !== 'undefined') {
      window.__cinaraiAuthDebug = {
        ...(window.__cinaraiAuthDebug ?? {}),
        uid: firebaseUser.uid,
        role: result.role,
      };
    }
    setState({ user, loading: false, error: null });
    initializeUserProgress(firebaseUser.uid).catch(() => {
      /* ignore progress init errors */
    });
    return result;
  }, []);

  // Subscribe to auth changes on mount
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribeToAuthChanges((firebaseUser) => {
        if (firebaseUser) {
          void syncUserFromFirestore(firebaseUser);
        } else {
          profileSyncCoordinator.current.cancel();
          if (typeof window !== 'undefined') {
            window.__cinaraiAuthDebug = {
              ...(window.__cinaraiAuthDebug ?? {}),
              uid: undefined,
              role: undefined,
            };
          }
          setState({
            user: null,
            loading: false,
            error: null,
          });
        }
      });
    } catch (error) {
      const errorMessage = error instanceof Error
        ? error.message
        : 'Firebase authentication could not be initialized.';
      console.error('Firebase authentication could not be initialized:', error);
      setState({ user: null, loading: false, error: errorMessage });
    }

    return () => unsubscribe?.();
  }, [syncUserFromFirestore]);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string) => {
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const firebaseUser = await signUpUser(email, password, displayName, {
          firebaseSignUp,
          updateUserProfile: firebaseUpdateUserProfile,
        });

        const syncResult = await syncUserFromFirestore(firebaseUser);
        if (syncResult.status === 'cancelled') return null;
        if (syncResult.status !== 'success') {
          throw new Error(getProfileSyncErrorMessage(syncResult.status));
        }
        return syncResult.role;
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Failed to sign up';
        setState((prev) => ({
          ...prev,
          loading: false,
          error: errorMessage,
        }));
        throw error;
      }
    },
    [syncUserFromFirestore]
  );

  const signIn = useCallback(async (email: string, password: string) => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const firebaseUser = await signInUser(email, password, {
        firebaseSignIn,
      });
      await syncUserFromFirestore(firebaseUser);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to sign in';
      setState((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
      throw error;
    }
  }, [syncUserFromFirestore]);

  const signInWithGoogle = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const credential = await firebaseSignInWithGoogle();
      if (!credential) {
        setState((prev) => ({ ...prev, loading: false }));
        return;
      }
      const { user: firebaseUser } = credential;
      await syncUserFromFirestore(firebaseUser);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to sign in with Google';
      setState((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
      throw error;
    }
  }, [syncUserFromFirestore]);

  const authenticateWithGoogleForRegistration = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const credential = await firebaseSignInWithGoogle();
      if (!credential) {
        setState((prev) => ({ ...prev, loading: false }));
        return { status: 'cancelled' as const };
      }
      return await registerWithGoogle(
        async () => credential.user,
        syncUserFromFirestore,
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to sign in with Google';
      setState((prev) => ({ ...prev, loading: false, error: errorMessage }));
      throw error;
    }
  }, [syncUserFromFirestore]);

  const updateUserProfile = useCallback(async (profile: {
    displayName: string;
    photoURL?: string;
    nickname?: string;
    gender?: UserDocument['gender'];
    classLevel?: UserDocument['classLevel'];
    bio?: string;
    avatar?: string;
  }) => {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      throw new Error('unauthenticated');
    }

    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      await firebaseUpdateUserProfile(currentUser, profile.displayName, profile.photoURL);

      const role = state.user?.role ?? 'student';
      await updateFirestoreDocument('users', currentUser.uid, {
        displayName: profile.displayName,
        ...(profile.photoURL !== undefined ? { photoURL: profile.photoURL } : {}),
        ...(profile.nickname !== undefined ? { nickname: profile.nickname } : {}),
        ...(profile.gender !== undefined ? { gender: profile.gender } : {}),
        ...(profile.classLevel !== undefined ? { classLevel: profile.classLevel } : {}),
        ...(profile.bio !== undefined ? { bio: profile.bio } : {}),
        ...(profile.avatar !== undefined ? { avatar: profile.avatar } : {}),
        updatedAt: serverTimestamp(),
      });

      const updatedUser: User = {
        ...(state.user ?? {
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName,
          photoURL: currentUser.photoURL,
          emailVerified: currentUser.emailVerified,
          createdAt: currentUser.metadata.creationTime
            ? new Date(currentUser.metadata.creationTime)
            : new Date(),
          role,
        }),
        displayName: profile.displayName,
        photoURL: profile.photoURL ?? state.user?.photoURL ?? currentUser.photoURL,
        nickname: profile.nickname ?? state.user?.nickname,
        gender: profile.gender ?? state.user?.gender,
        classLevel: profile.classLevel ?? state.user?.classLevel,
        bio: profile.bio ?? state.user?.bio,
        avatar: profile.avatar ?? state.user?.avatar,
      } as User;

      setState({ user: updatedUser, loading: false, error: null });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to update profile';
      setState((prev) => ({ ...prev, loading: false, error: errorMessage }));
      throw error;
    }
  }, [state.user]);

  const updateTeacherAccountProfile = useCallback(async (profile: TeacherAccountProfileUpdate) => {
    const currentUser = getCurrentUser();
    if (!currentUser || state.user?.uid !== currentUser.uid || state.user.role !== 'teacher') {
      throw new Error('Akun guru aktif tidak ditemukan.');
    }

    const profileUpdate = {
      ...(profile.displayName !== undefined ? { displayName: profile.displayName } : {}),
      ...(profile.phoneNumber !== undefined ? { phoneNumber: profile.phoneNumber } : {}),
      ...(profile.schoolName !== undefined ? { schoolName: profile.schoolName } : {}),
      ...(profile.nip !== undefined ? { nip: profile.nip } : {}),
      ...(profile.nuptk !== undefined ? { nuptk: profile.nuptk } : {}),
      ...(profile.subject !== undefined ? { subject: profile.subject } : {}),
      ...(profile.bio !== undefined ? { bio: profile.bio } : {}),
      ...(profile.classLevel !== undefined
        ? { classLevel: profile.classLevel ?? deleteField() }
        : {}),
      ...(profile.photoURL !== undefined ? { photoURL: profile.photoURL } : {}),
    };
    if (profile.displayName !== undefined || profile.photoURL !== undefined) {
      await firebaseUpdateUserProfile(
        currentUser,
        profile.displayName ?? currentUser.displayName ?? '',
        profile.photoURL ?? currentUser.photoURL ?? undefined,
      );
    }
    if (profile.username !== undefined) {
      await updateUserWithReservedUsername(currentUser.uid, profileUpdate, profile.username);
    } else {
      await updateFirestoreDocument('users', currentUser.uid, {
        ...profileUpdate,
        updatedAt: serverTimestamp(),
      });
    }

    const updatedUser: User = {
      ...state.user,
      ...profile,
      classLevel: profile.classLevel === null
        ? undefined
        : profile.classLevel ?? state.user.classLevel,
      email: currentUser.email ?? state.user.email,
      emailVerified: currentUser.emailVerified,
    };
    setState((prev) => ({ ...prev, user: updatedUser, error: null }));
  }, [state.user]);

  const requestEmailChange = useCallback(async (email: string, password?: string) => {
    const currentUser = getCurrentUser();
    if (!currentUser || state.user?.uid !== currentUser.uid || state.user.role !== 'teacher') {
      throw new Error('Akun guru aktif tidak ditemukan.');
    }
    await firebaseRequestEmailChange(currentUser, email, password);
  }, [state.user]);

  const sendVerificationEmail = useCallback(async () => {
    const currentUser = getCurrentUser();
    if (!currentUser || state.user?.uid !== currentUser.uid || state.user.role !== 'teacher') {
      throw new Error('Akun guru aktif tidak ditemukan.');
    }
    await firebaseSendVerificationEmail(currentUser);
  }, [state.user]);

  const refreshTeacherAuthUser = useCallback(async () => {
    const currentUser = getCurrentUser();
    if (!currentUser || state.user?.uid !== currentUser.uid || state.user.role !== 'teacher') {
      throw new Error('Akun guru aktif tidak ditemukan.');
    }
    await firebaseRefreshCurrentUser(currentUser);
    const [userDocument, claimsResult] = await Promise.all([
      getFirestoreDocument('users', currentUser.uid),
      currentUser.getIdTokenResult(),
    ]);
    const role = resolveUserRoleFromProfileAndClaims(userDocument?.role, claimsResult.claims.role);
    if (role !== 'teacher' || !userDocument) {
      throw new Error('Status akun tidak dapat disinkronkan.');
    }
    let updatedDocument = userDocument;
    if (currentUser.emailVerified && currentUser.email && userDocument.email !== currentUser.email) {
      await updateFirestoreDocument('users', currentUser.uid, {
        email: currentUser.email,
        updatedAt: serverTimestamp(),
      });
      updatedDocument = { ...userDocument, email: currentUser.email };
    }

    const refreshedUser = mapFirebaseUserToUser(currentUser, role, updatedDocument);
    setState((prev) => ({ ...prev, user: refreshedUser, error: null }));
  }, [state.user]);

  const logout = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      await firebaseLogout();
      setState({
        user: null,
        loading: false,
        error: null,
      });
      router.push('/auth/login');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to logout';
      setState((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
      throw error;
    }
  }, [router]);

  const resetPassword = useCallback(async (email: string) => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      await firebaseResetPassword(email);
      setState((prev) => ({
        ...prev,
        loading: false,
        error: null,
      }));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to reset password';
      setState((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
      throw error;
    }
  }, []);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  const value: AuthContextType = {
    ...state,
    signUp,
    signIn,
    signInWithGoogle,
    authenticateWithGoogleForRegistration,
    logout,
    resetPassword,
    updateUserProfile,
    updateTeacherAccountProfile,
    requestEmailChange,
    sendVerificationEmail,
    refreshTeacherAuthUser,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
