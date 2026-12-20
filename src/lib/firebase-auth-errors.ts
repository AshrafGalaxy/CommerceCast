/**
 * Maps authentication error codes to clear, user-friendly messages
 * while preserving diagnostic codes in console warnings.
 */
const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/email-already-in-use':
    'An account with this email already exists. Try signing in instead.',
  'auth/invalid-email': 'Please enter a valid work email address.',
  'auth/weak-password':
    'Please choose a stronger password that meets all security requirements.',
  'auth/invalid-credential':
    'Incorrect email or password. Please double-check and try again.',
  'auth/user-not-found':
    'Incorrect email or password. Please double-check and try again.',
  'auth/wrong-password':
    'Incorrect email or password. Please double-check and try again.',
  'auth/too-many-requests':
    'Too many attempts. Please wait a few minutes before trying again.',
  'auth/user-disabled':
    'This account has been deactivated. Please contact support for help.',
  'auth/operation-not-allowed':
    'This sign-in method is currently unavailable. Please try another option or contact support.',
  'auth/configuration-not-found':
    'Sign-in is not configured yet. Please try again later or contact support.',
  'auth/unauthorized-domain':
    'Sign-in is not available from this web address. Please contact support.',
  'auth/network-request-failed':
    'Unable to connect right now. Please check your internet connection and try again.',
  'auth/invalid-api-key':
    'Sign-in service is temporarily unavailable. Please try again later.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    'Sign-in service is temporarily unavailable. Please try again later.',
  'auth/popup-blocked':
    'The sign-in window was blocked by your browser. Please allow popups and try again.',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using a different sign-in method.',
  'auth/requires-recent-login':
    'For your security, please sign out and sign back in before making this change.',
  'auth/user-token-expired':
    'Your session has expired. Please sign in again to continue.',
  'auth/internal-error':
    'The sign-in service hit a temporary issue. Please try again in a moment.',
  'auth/quota-exceeded':
    'Too many sign-in requests right now. Please try again shortly.',
  'auth/expired-action-code':
    'This verification or reset link has expired. Please request a new one.',
  'auth/invalid-action-code':
    'This verification or reset link is invalid. Please request a new one.',
};

export function getFirebaseAuthErrorMessage(
  error: unknown,
  context: 'signup' | 'signin' | 'reset' = 'signin'
): string {
  const err = error as { code?: string; message?: string } | null;
  const code = err?.code;

  console.warn(`[Auth:${context}]`, code ?? 'unknown-error', err?.message ?? error);

  if (code && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
  }

  return "We couldn't complete your request right now. Please try again.";
}
