import type { UserRole } from '@/types/firestore';

export type ProfileSyncFailureStatus =
  | 'profile-not-found'
  | 'permission-denied'
  | 'token-verification-failed'
  | 'provisioning-failed'
  | 'unexpected-error';

export type ProfileSyncResult<TProfile = unknown> =
  | { status: 'success'; role: UserRole; profile: TProfile }
  | { status: 'cancelled' }
  | { status: ProfileSyncFailureStatus; error?: unknown };

export type GoogleRegistrationResult<TProfile = unknown> =
  | ProfileSyncResult<TProfile>
  | { status: 'role-not-allowed'; role: Exclude<UserRole, 'student'> };

export class ProfileSyncError extends Error {
  constructor(
    readonly status: ProfileSyncFailureStatus,
    message: string,
  ) {
    super(message);
    this.name = 'ProfileSyncError';
  }
}

export async function requestProfileProvisioning(
  getIdToken: () => Promise<string>,
  displayName: string,
  fetchProfile: typeof fetch = fetch,
): Promise<void> {
  let token: string;
  try {
    token = await getIdToken();
  } catch {
    throw new ProfileSyncError(
      'token-verification-failed',
      'Firebase ID token could not be obtained.',
    );
  }

  let response: Response;
  try {
    response = await fetchProfile('/api/auth/profile', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ displayName }),
    });
  } catch {
    throw new ProfileSyncError(
      'provisioning-failed',
      'Profile provisioning request failed.',
    );
  }

  if (response.ok) return;

  let message = 'Profil akun gagal disimpan. Silakan coba lagi atau masuk kembali.';
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      message = body.error;
    }
  } catch {
    // Keep the user-facing fallback when the server does not return JSON.
  }

  throw new ProfileSyncError(
    response.status === 401 ? 'token-verification-failed' : 'provisioning-failed',
    message,
  );
}

function getErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object' || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

export function classifyProfileSyncError<TProfile = unknown>(
  error: unknown,
): ProfileSyncResult<TProfile> {
  if (error instanceof ProfileSyncError) {
    return { status: error.status, error };
  }

  const code = getErrorCode(error);
  if (code === 'permission-denied' || code?.endsWith('/permission-denied')) {
    return { status: 'permission-denied', error };
  }

  return { status: 'unexpected-error', error };
}

export function createProfileSyncCoordinator<TProfile = unknown>() {
  let generation = 0;
  let activeUid: string | null = null;
  const inFlight = new Map<string, {
    generation: number;
    promise: Promise<ProfileSyncResult<TProfile>>;
  }>();

  return {
    run(
      uid: string,
      operation: () => Promise<ProfileSyncResult<TProfile>>,
    ): Promise<ProfileSyncResult<TProfile>> {
      const current = inFlight.get(uid);
      if (activeUid === uid && current?.generation === generation) {
        return current.promise;
      }

      const operationGeneration = ++generation;
      activeUid = uid;
      const promise: Promise<ProfileSyncResult<TProfile>> = Promise.resolve()
        .then<ProfileSyncResult<TProfile>>(operation)
        .catch((error): ProfileSyncResult<TProfile> => classifyProfileSyncError<TProfile>(error))
        .then((result): ProfileSyncResult<TProfile> => (
          operationGeneration === generation && activeUid === uid
            ? result
            : { status: 'cancelled' as const }
        ));
      const entry = { generation: operationGeneration, promise };
      inFlight.set(uid, entry);

      const cleanUp = () => {
        if (inFlight.get(uid) === entry) inFlight.delete(uid);
      };
      void promise.then(cleanUp, cleanUp);

      return promise;
    },

    cancel(): void {
      generation += 1;
      activeUid = null;
    },

    isCurrent(uid: string): boolean {
      return activeUid === uid;
    },
  };
}

export function getProfileSyncErrorMessage(status: ProfileSyncFailureStatus): string {
  switch (status) {
    case 'profile-not-found':
      return 'Profil akun tidak ditemukan setelah proses pemulihan. Silakan coba lagi.';
    case 'permission-denied':
      return 'Akses ke profil akun ditolak. Hubungi administrator jika masalah berlanjut.';
    case 'token-verification-failed':
      return 'Sesi Google tidak dapat diverifikasi. Silakan masuk kembali.';
    case 'provisioning-failed':
      return 'Profil akun gagal disimpan. Silakan coba lagi atau masuk kembali.';
    case 'unexpected-error':
      return 'Profil akun gagal dibaca. Periksa koneksi atau hubungi administrator.';
  }
}
