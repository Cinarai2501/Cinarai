import { NextResponse, type NextRequest } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth, adminFirestore, adminInitializationError } from '@/lib/firebase/admin';
import { getUsernameCandidates } from '@/lib/auth/username';
import { ensureAuthenticatedUserProfile } from '@/lib/auth/profileProvisioning';

export async function POST(request: NextRequest) {
  if (!adminAuth || !adminFirestore) {
    console.error('[api/auth/profile] Firebase Admin is unavailable', adminInitializationError);
    return NextResponse.json(
      { error: 'Layanan akun belum tersedia. Silakan coba lagi nanti.' },
      { status: 503 },
    );
  }
  const firestore = adminFirestore;

  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    return NextResponse.json({ error: 'Sesi tidak valid. Silakan masuk kembali.' }, { status: 401 });
  }

  let decodedToken: DecodedIdToken;
  try {
    decodedToken = await adminAuth.verifyIdToken(token);
  } catch {
    return NextResponse.json({ error: 'Sesi tidak valid. Silakan masuk kembali.' }, { status: 401 });
  }

  try {
    const email = typeof decodedToken.email === 'string' ? decodedToken.email.trim().toLowerCase() : '';
    if (!decodedToken.uid || !email) {
      return NextResponse.json({ error: 'Akun tidak memiliki email yang valid.' }, { status: 400 });
    }

    let displayName = '';
    try {
      const body: unknown = await request.json();
      if (body && typeof body === 'object' && 'displayName' in body) {
        const requestedName = (body as { displayName?: unknown }).displayName;
        if (typeof requestedName === 'string') displayName = requestedName.trim();
      }
    } catch {
      return NextResponse.json({ error: 'Data profil tidak valid.' }, { status: 400 });
    }
    displayName = (displayName || (typeof decodedToken.name === 'string' ? decodedToken.name.trim() : '') || email)
      .slice(0, 100);

    const profile = await ensureAuthenticatedUserProfile({
      uid: decodedToken.uid,
      email,
      displayName,
      roleClaim: decodedToken.role,
      ...(typeof decodedToken.picture === 'string' ? { photoURL: decodedToken.picture } : {}),
    }, {
      runTransaction: (work) => firestore.runTransaction((transaction) => work({
        getProfile: async (uid) => {
          const snapshot = await transaction.get(firestore.collection('users').doc(uid));
          return snapshot.exists ? snapshot.data() ?? null : null;
        },
        findAvailableUsername: async (emailLocalPart) => {
          for (const candidate of getUsernameCandidates(emailLocalPart)) {
            const reservation = await transaction.get(firestore.collection('usernames').doc(candidate));
            if (!reservation.exists) return candidate;
          }
          return null;
        },
        createStudentProfile: (data) => {
          const timestamp = FieldValue.serverTimestamp();
          transaction.create(firestore.collection('users').doc(data.uid), {
            ...data,
            role: 'student',
            isActive: true,
            duplicate: false,
            createdAt: timestamp,
            updatedAt: timestamp,
          });
          transaction.create(firestore.collection('usernames').doc(data.username), {
            uid: data.uid,
            username: data.username,
          });
        },
      })),
    });

    return NextResponse.json(profile);
  } catch (error) {
    if (error instanceof Error && error.message === 'PRIVILEGED_PROFILE_MISSING') {
      return NextResponse.json(
        { error: 'Profil admin atau guru belum tersedia. Hubungi administrator.' },
        { status: 403 },
      );
    }
    if (error instanceof Error && error.message === 'USERNAME_CANDIDATES_EXHAUSTED') {
      return NextResponse.json(
        { error: 'Username tidak dapat dibuat saat ini. Silakan coba kembali.' },
        { status: 409 },
      );
    }
    if (error instanceof Error && error.message === 'INVALID_EXISTING_PROFILE') {
      return NextResponse.json(
        { error: 'Profil akun tidak valid. Hubungi administrator.' },
        { status: 409 },
      );
    }

    console.error('[api/auth/profile] Failed to verify or provision profile', error);
    return NextResponse.json(
      { error: 'Profil akun gagal disimpan. Silakan coba lagi atau masuk kembali.' },
      { status: 500 },
    );
  }
}
