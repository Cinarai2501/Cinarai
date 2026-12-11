import type { GoogleRegistrationResult, ProfileSyncResult } from './profileSync';

export async function registerWithGoogle<TUser, TProfile>(
  authenticate: () => Promise<TUser>,
  syncProfile: (user: TUser) => Promise<ProfileSyncResult<TProfile>>,
): Promise<GoogleRegistrationResult<TProfile>> {
  const user = await authenticate();
  const result = await syncProfile(user);

  if (result.status === 'success' && result.role !== 'student') {
    return { status: 'role-not-allowed', role: result.role };
  }

  return result;
}
