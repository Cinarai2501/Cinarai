import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensureAuthenticatedUserProfile,
  type ProfileProvisioningDependencies,
  type ProfileProvisioningTransaction,
  type StudentProfileData,
} from './profileProvisioning';

function createDependencies(options: {
  existingProfile?: unknown;
  username?: string | null;
  create?: (profile: StudentProfileData) => void;
} = {}): ProfileProvisioningDependencies {
  const transaction: ProfileProvisioningTransaction = {
    getProfile: async () => options.existingProfile ?? null,
    findAvailableUsername: async () =>
      options.username !== undefined ? options.username : 'new.user',
    createStudentProfile: (profile) => options.create?.(profile),
  };
  return {
    runTransaction: async (work) => work(transaction),
  };
}

test('provisions a new authenticated profile as student using the auth uid', async () => {
  let createdProfile: StudentProfileData | undefined;
  const result = await ensureAuthenticatedUserProfile({
    uid: 'auth-uid',
    email: ' New.User@Example.test ',
    displayName: 'Nama Siswa',
    roleClaim: undefined,
  }, createDependencies({
    create: (profile) => {
      createdProfile = profile;
    },
  }));

  assert.deepEqual(result, { uid: 'auth-uid', role: 'student', created: true });
  assert.deepEqual(createdProfile, {
    uid: 'auth-uid',
    email: 'new.user@example.test',
    displayName: 'Nama Siswa',
    username: 'new.user',
  });
});

test('returns an existing teacher profile without changing its role or data', async () => {
  let created = false;
  const result = await ensureAuthenticatedUserProfile({
    uid: 'teacher-uid',
    email: 'teacher@example.test',
    displayName: 'Teacher',
    roleClaim: 'teacher',
  }, createDependencies({
    existingProfile: { uid: 'teacher-uid', role: 'teacher', displayName: 'Existing Teacher' },
    create: () => {
      created = true;
    },
  }));

  assert.deepEqual(result, { uid: 'teacher-uid', role: 'teacher', created: false });
  assert.equal(created, false);
});

test('returns an existing admin profile without changing its role or data', async () => {
  const result = await ensureAuthenticatedUserProfile({
    uid: 'admin-uid',
    email: 'admin@example.test',
    displayName: 'Admin',
    roleClaim: 'admin',
  }, createDependencies({
    existingProfile: { uid: 'admin-uid', role: 'admin', displayName: 'Existing Admin' },
  }));

  assert.deepEqual(result, { uid: 'admin-uid', role: 'admin', created: false });
});

test('preserves legacy student profiles using the verified student claim', async () => {
  const result = await ensureAuthenticatedUserProfile({
    uid: 'legacy-uid',
    email: 'legacy@example.test',
    displayName: 'Legacy',
    roleClaim: 'student',
  }, createDependencies({
    existingProfile: { uid: 'legacy-uid', displayName: 'Existing Student' },
  }));

  assert.deepEqual(result, { uid: 'legacy-uid', role: 'student', created: false });
});

test('does not self-provision a missing privileged profile', async () => {
  let created = false;
  await assert.rejects(
    () => ensureAuthenticatedUserProfile({
      uid: 'admin-uid',
      email: 'admin@example.test',
      displayName: 'Admin',
      roleClaim: 'admin',
    }, createDependencies({
      create: () => {
        created = true;
      },
    })),
    /PRIVILEGED_PROFILE_MISSING/,
  );
  assert.equal(created, false);
});

test('rejects malformed existing profiles instead of replacing their role', async () => {
  let created = false;
  await assert.rejects(
    () => ensureAuthenticatedUserProfile({
      uid: 'existing-uid',
      email: 'existing@example.test',
      displayName: 'Existing',
      roleClaim: undefined,
    }, createDependencies({
      existingProfile: { uid: 'different-uid', role: 'admin' },
      create: () => {
        created = true;
      },
    })),
    /INVALID_EXISTING_PROFILE/,
  );
  assert.equal(created, false);
});
