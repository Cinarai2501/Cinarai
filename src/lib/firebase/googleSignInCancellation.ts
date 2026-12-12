const GOOGLE_SIGN_IN_CANCELLATION_CODES = new Set([
  'USER_CANCELLED',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

export const isGoogleSignInCancelled = (error: unknown): boolean => {
  if (!error || typeof error !== 'object' || !('code' in error)) return false;
  return (
    typeof error.code === 'string' &&
    GOOGLE_SIGN_IN_CANCELLATION_CODES.has(error.code)
  );
};
