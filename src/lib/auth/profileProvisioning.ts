import type { UserRole } from '@/types/firestore';

export interface AuthenticatedProfileIdentity {
  uid: string;
  email: string;
  displayName: string;
  roleClaim: unknown;
  photoURL?: string;
}

export interface StudentProfileData {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  photoURL?: string;
}

export interface ProfileProvisioningTransaction {
  getProfile: (uid: string) => Promise<unknown | null>;
  findAvailableUsername: (emailLocalPart: string) => Promise<string | null>;
  createStudentProfile: (profile: StudentProfileData) => void;
}

export interface ProfileProvisioningDependencies {
  runTransaction: <T>(
    work: (transaction: ProfileProvisioningTransaction) => Promise<T>,
  ) => Promise<T>;
}

export interface ProvisionedProfileResult {
  uid: string;
  role: UserRole;
  created: boolean;
}

function isProfileRole(role: unknown): role is UserRole {
  return role === 'student' || role === 'teacher' || role === 'admin';
}

export async function ensureAuthenticatedUserProfile(
  identity: AuthenticatedProfileIdentity,
  dependencies: ProfileProvisioningDependencies,
): Promise<ProvisionedProfileResult> {
  const uid = identity.uid.trim();
  const email = identity.email.trim().toLowerCase();
  if (!uid || !email) throw new Error('Authenticated profile requires a uid and email.');

  return dependencies.runTransaction(async (transaction) => {
    const existing = await transaction.getProfile(uid);
    if (existing !== null) {
      if (typeof existing !== 'object' || existing === null) {
        throw new Error('INVALID_EXISTING_PROFILE');
      }
      const profile = existing as { uid?: unknown; role?: unknown };
      if (profile.uid !== undefined && profile.uid !== uid) {
        throw new Error('INVALID_EXISTING_PROFILE');
      }
      if (isProfileRole(profile.role)) {
        return { uid, role: profile.role, created: false };
      }
      if ((profile.role === undefined || profile.role === null) && identity.roleClaim === 'student') {
        return { uid, role: 'student', created: false };
      }
      throw new Error('INVALID_EXISTING_PROFILE');
    }

    if (identity.roleClaim !== undefined && identity.roleClaim !== 'student') {
      throw new Error('PRIVILEGED_PROFILE_MISSING');
    }

    const username = await transaction.findAvailableUsername(email.split('@')[0] ?? '');
    if (!username) throw new Error('USERNAME_CANDIDATES_EXHAUSTED');

    transaction.createStudentProfile({
      uid,
      email,
      displayName: identity.displayName.trim() || email,
      username,
      ...(identity.photoURL ? { photoURL: identity.photoURL } : {}),
    });
    return { uid, role: 'student', created: true };
  });
}
