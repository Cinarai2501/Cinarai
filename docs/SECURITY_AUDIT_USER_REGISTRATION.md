# User Registration & Profile Provisioning Audit

## Audit date and scope

- **Date:** 2026-12-05
- **Scope:** email/password registration, Google authentication, AuthContext profile loading, user profile provisioning, Firestore Rules, and role-based redirects.

## Root causes found

1. Email registration queried `users` by email from the client before creating the account. Firestore Rules only permit a user to read their own profile (or a teacher to read student data), so this query could be denied. The error handler only ignored one exact permission error code; Firebase may report a namespaced code, causing registration to stop with “Missing or insufficient permissions”.
2. The browser then created the Auth account and wrote its profile through a client transaction involving username reservations. If that write failed, the client attempted to delete the Auth user; failed cleanup left an account that could not safely retry registration.
3. Google registration authenticated first and paused at a separate profile-completion modal. The regular Google login path only read a profile and did not provision a missing one. This left new or partially registered Google accounts without a profile and made profile existence handling inconsistent.
4. The legacy `/api/auth/signup` endpoint read a `role` value from the request, although self-service registration must not accept a client-selected role.

## Current flow

- Email/password and Google authentication both use the Firebase Auth UID and call the authenticated `/api/auth/profile` endpoint when the profile is missing.
- The endpoint verifies the Firebase ID token, then creates `users/{uid}` and its username reservation in one Admin SDK transaction. New profiles are assigned `student` on the server and receive Firestore server timestamps.
- The transaction returns an existing valid profile without changing its role or data. It refuses to self-provision an absent profile when the verified token contains a non-student role claim.
- AuthContext waits for profile provisioning and validation before exposing a user or routing to a dashboard. A profile write failure leaves the Auth account intact; a subsequent sign-in can retry profile recovery without creating a duplicate Auth account.
- The signup UI has no role selector. The legacy signup endpoint also ignores role payloads and always writes `student`.

## Firestore security

`firestore.rules` was not loosened or changed. Existing self-service profile creation remains limited to the authenticated user's own UID and `student` role; updates cannot change `uid`, `role`, or protected account fields. Reads of other users' profiles remain restricted. Privileged roles must be written by a trusted server/admin mechanism, never by registration payloads.

Rules Emulator coverage includes student profile creation, rejection of self-assigned `teacher` and `admin` roles, role immutability, and denial of access to another user's profile.

## Production setup and validation notes

- `/api/auth/profile` requires the existing Firebase Admin server credentials to be configured in the deployment environment.
- Firebase Console must have Google as an enabled sign-in provider and the production Vercel hostname (and localhost for development) in Authentication **Authorized domains**. These external settings cannot be verified from this repository.
- Automated unit tests and Firestore Rules Emulator tests do not verify a real Google account, production credentials, or the Vercel OAuth redirect. Those require manual validation.
- The production build was run with npm lifecycle scripts disabled to avoid the repository's `prebuild` rewriting generated comic assets. Run the normal `npm run build` in the release pipeline if regenerating those assets is intended.
