import test from 'node:test';
import assert from 'node:assert/strict';
import { registerWithGoogle } from './googleRegistration';
import {
  createProfileSyncCoordinator,
  ProfileSyncError,
  requestProfileProvisioning,
  type ProfileSyncResult,
} from './profileSync';
import {
  ensureAuthenticatedUserProfile,
  type ProfileProvisioningDependencies,
  type ProfileProvisioningTransaction,
  type StudentProfileData,
} from './profileProvisioning';

function success(role: 'student' | 'teacher' | 'admin'): ProfileSyncResult {
  return { status: 'success', role, profile: { role } };
}

function createInMemoryProvisioner(initialProfile: unknown = null) {
  let profile = initialProfile;
  let createCount = 0;
  const transaction: ProfileProvisioningTransaction = {
    getProfile: async () => profile,
    findAvailableUsername: async () => 'new.user',
    createStudentProfile: (data: StudentProfileData) => {
      createCount += 1;
      profile = { ...data, role: 'student' };
    },
  };
  const dependencies: ProfileProvisioningDependencies = {
    runTransaction: async (work) => work(transaction),
  };
  return {
    dependencies,
    getProfile: () => profile,
    getCreateCount: () => createCount,
  };
}

test('concurrent profile syncs for one uid share a single operation', async () => {
  const coordinator = createProfileSyncCoordinator();
  let resolveOperation!: (result: ProfileSyncResult) => void;
  const operationResult = new Promise<ProfileSyncResult>((resolve) => {
    resolveOperation = resolve;
  });
  let operationCount = 0;
  const operation = () => {
    operationCount += 1;
    return operationResult;
  };

  const first = coordinator.run('same-uid', operation);
  const second = coordinator.run('same-uid', operation);
  assert.strictEqual(first, second);
  resolveOperation(success('student'));

  assert.deepEqual(await Promise.all([first, second]), [
    success('student'),
    success('student'),
  ]);
  assert.equal(operationCount, 1);
});

test('a superseded sync is cancelled while the current uid succeeds', async () => {
  const coordinator = createProfileSyncCoordinator();
  let resolveOld!: (result: ProfileSyncResult) => void;
  const oldOperation = new Promise<ProfileSyncResult>((resolve) => {
    resolveOld = resolve;
  });

  const oldSync = coordinator.run('old-uid', () => oldOperation);
  const currentSync = coordinator.run('current-uid', async () => success('student'));
  resolveOld(success('student'));

  assert.deepEqual(await oldSync, { status: 'cancelled' });
  assert.deepEqual(await currentSync, success('student'));
});

test('Google registration preserves a cancelled result without converting it to failure', async () => {
  const result = await registerWithGoogle(
    async () => ({ uid: 'cancelled-uid' }),
    async () => ({ status: 'cancelled' }),
  );
  assert.deepEqual(result, { status: 'cancelled' });
});

test('Google registration provisions a new Google account as student', async () => {
  const store = createInMemoryProvisioner();
  const identity = {
    uid: 'new-google-uid',
    email: 'new.user@example.test',
    displayName: 'New User',
    roleClaim: undefined,
  };

  const result = await registerWithGoogle(
    async () => identity,
    async (user) => {
      const profile = await ensureAuthenticatedUserProfile(user, store.dependencies);
      return { status: 'success', role: profile.role, profile };
    },
  );

  assert.equal(result.status, 'success');
  if (result.status === 'success') assert.equal(result.role, 'student');
  assert.equal(store.getCreateCount(), 1);
  assert.equal((store.getProfile() as { role: string }).role, 'student');
});

test('Google registration preserves an existing student profile', async () => {
  const existing = {
    uid: 'existing-student-uid',
    role: 'student',
    displayName: 'Original Name',
    username: 'original.name',
  };
  const store = createInMemoryProvisioner(existing);
  const result = await registerWithGoogle(
    async () => ({
      uid: 'existing-student-uid',
      email: 'student@example.test',
      displayName: 'Changed Name',
      roleClaim: undefined,
    }),
    async (user) => {
      const profile = await ensureAuthenticatedUserProfile(user, store.dependencies);
      return { status: 'success', role: profile.role, profile };
    },
  );

  assert.equal(result.status, 'success');
  assert.equal(store.getCreateCount(), 0);
  assert.deepEqual(store.getProfile(), existing);
});

test('Google registration rejects existing teacher/admin profiles without changing them', async () => {
  for (const role of ['teacher', 'admin'] as const) {
    const existing = { uid: `${role}-uid`, role, displayName: 'Admin-managed profile' };
    const store = createInMemoryProvisioner(existing);
    const result = await registerWithGoogle(
      async () => ({
        uid: `${role}-uid`,
        email: `${role}@example.test`,
        displayName: 'Google Name',
        roleClaim: role,
      }),
      async (user) => {
        const profile = await ensureAuthenticatedUserProfile(user, store.dependencies);
        return { status: 'success', role: profile.role, profile };
      },
    );

    assert.deepEqual(result, { status: 'role-not-allowed', role });
    assert.equal(store.getCreateCount(), 0);
    assert.deepEqual(store.getProfile(), existing);
  }
});

test('repeated Google login provisioning does not create duplicate profiles', async () => {
  const store = createInMemoryProvisioner();
  const identity = {
    uid: 'google-uid',
    email: 'student@example.test',
    displayName: 'Student',
    roleClaim: undefined,
  };

  await ensureAuthenticatedUserProfile(identity, store.dependencies);
  await ensureAuthenticatedUserProfile(identity, store.dependencies);

  assert.equal(store.getCreateCount(), 1);
});

test('ID token acquisition failure is distinct from provisioning failure', async () => {
  let requestCount = 0;
  await assert.rejects(
    () => requestProfileProvisioning(
      async () => {
        throw new Error('token unavailable');
      },
      'Student',
      async () => {
        requestCount += 1;
        return new Response(null, { status: 200 });
      },
    ),
    (error: unknown) => error instanceof ProfileSyncError
      && error.status === 'token-verification-failed',
  );
  assert.equal(requestCount, 0);
});

test('a rejected Firebase ID token is reported as token-verification-failed', async () => {
  await assert.rejects(
    () => requestProfileProvisioning(
      async () => 'test-token',
      'Student',
      async () => new Response(JSON.stringify({ error: 'invalid session' }), { status: 401 }),
    ),
    (error: unknown) => error instanceof ProfileSyncError
      && error.status === 'token-verification-failed',
  );
});

test('provisioning endpoint errors are reported as provisioning-failed', async () => {
  await assert.rejects(
    () => requestProfileProvisioning(
      async () => 'test-token',
      'Student',
      async (input, init) => {
        assert.equal(input, '/api/auth/profile');
        assert.equal(init?.method, 'POST');
        assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer test-token');
        return new Response(JSON.stringify({ error: 'server unavailable' }), { status: 503 });
      },
    ),
    (error: unknown) => error instanceof ProfileSyncError
      && error.status === 'provisioning-failed',
  );
});

test('permission-denied Firestore errors retain a distinct sync status', async () => {
  const coordinator = createProfileSyncCoordinator();
  const result = await coordinator.run('permission-uid', async () => {
    throw Object.assign(new Error('permission denied'), { code: 'firestore/permission-denied' });
  });
  assert.equal(result.status, 'permission-denied');
});

test('profile absence and unexpected errors have distinct statuses', async () => {
  const coordinator = createProfileSyncCoordinator();
  const missing = await coordinator.run('missing-uid', async () => ({
    status: 'profile-not-found',
  }));
  const unexpected = await coordinator.run('error-uid', async () => {
    throw new Error('unexpected');
  });

  assert.equal(missing.status, 'profile-not-found');
  assert.equal(unexpected.status, 'unexpected-error');
});
