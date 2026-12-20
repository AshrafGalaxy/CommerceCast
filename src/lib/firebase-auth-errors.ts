/**
 * Maps Firebase Auth error codes to clear, actionable user-facing messages
 * while preserving the error code in logs and fallback descriptions.
 */
const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/email-already-in-use':
    'An account with this email already exists. Please sign in instead.',
  'auth/invalid-email': 'Please enter a valid work email address.',
  'auth/weak-password': 'Password does not meet security requirements.',
  'auth/invalid-credential':
    'Invalid email or password. Please verify your credentials.',
  'auth/user-not-found':
    'Invalid email or password. Please verify your credentials.',
  'auth/wrong-password':
    'Invalid email or password. Please verify your credentials.',
  'auth/too-many-requests':
    'Access temporarily locked due to multiple attempts. Please try again later.',
  'auth/user-disabled':
    'This account has been deactivated. Please contact support.',
  'auth/operation-not-allowed':
    'Email/Password sign-in is not enabled in Firebase Authentication.',
  'auth/configuration-not-found':
    'Firebase Authentication is not configured for this project yet.',
  'auth/unauthorized-domain':
    'This domain is not authorized in Firebase Authentication settings.',
  'auth/network-request-failed':
    'Network error while contacting Firebase. Check your connection and try again.',
  'auth/invalid-api-key':
    'Firebase API key is invalid or the Firebase project was deleted.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    'Firebase API key is invalid or the Firebase project was deleted.',
  'auth/popup-blocked':
    'Sign-in popup was blocked by your browser. Please allow popups and try again.',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using a different sign-in method.',
  'auth/requires-recent-login':
    'For security, please sign out and sign back in to complete this action.',
  'auth/user-token-expired':
    'Your session has expired. Please sign in again.',
  'auth/internal-error':
    'Authentication service encountered a temporary error. Please try again.',
  'auth/quota-exceeded':
    'Authentication quota exceeded. Please try again later.',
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

  console.warn(`[Firebase Auth:${context}]`, code ?? 'unknown-error', err?.message ?? error);

  if (code && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
  }

  if (code) {
    return `Authentication failed (${code}). Please verify your Firebase project configuration.`;
  }

  return err?.message || 'An unexpected error occurred. Please try again.';
}
