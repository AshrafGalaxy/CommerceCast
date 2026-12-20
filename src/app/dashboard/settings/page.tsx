'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUser, useAuth, useFirestore } from '@/firebase';
import {
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { deleteDoc, doc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { getFirebaseAuthErrorMessage } from '@/lib/firebase-auth-errors';
import {
  CONSENT_UPDATED_EVENT,
  getConsentPreferences,
  setConsentPreferences,
} from '@/lib/consent';
import useLocalStorage from '@/hooks/use-local-storage';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useTheme } from '@/contexts/theme-context';
import { useCurrency, currencyMap, type CurrencyCode } from '@/contexts/currency-context';

type ForecastDefaults = {
  horizon: number;
  model: 'dynamic' | 'prophet' | 'arima' | 'xgboost' | 'holtwinters';
};

type PasswordErrors = {
  current?: string;
  next?: string;
  confirm?: string;
};

const FORECAST_DEFAULTS_KEY = 'commercecast-forecast-defaults';

const MODEL_OPTIONS: Array<{ value: ForecastDefaults['model']; label: string }> = [
  { value: 'dynamic', label: 'Dynamic Auto-Select' },
  { value: 'prophet', label: 'Prophet' },
  { value: 'arima', label: 'ARIMA' },
  { value: 'xgboost', label: 'XGBoost' },
  { value: 'holtwinters', label: 'Holt-Winters' },
];

function validateNewPassword(pw: string): string | undefined {
  if (pw.length < 8) return 'Must be at least 8 characters.';
  if (!/\d/.test(pw)) return 'Must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Must include at least one special character.';
  return undefined;
}

export default function SettingsPage() {
  const { toast } = useToast();
  const router = useRouter();
  const auth = useAuth();
  const firestore = useFirestore();
  const { user } = useUser();
  const { theme, setTheme } = useTheme();
  const { currency, setCurrency } = useCurrency();

  const [loginRedirectPref, setLoginRedirectPref] = useLocalStorage<string>('login-redirect-preference', 'dashboard');
  const [forecastDefaults, setForecastDefaults] = useLocalStorage<ForecastDefaults>(FORECAST_DEFAULTS_KEY, {
    horizon: 30,
    model: 'dynamic',
  });

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({});
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  // Session & privacy state
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [hasGoogleSheets, setHasGoogleSheets] = useState(false);
  const [analyticsConsent, setAnalyticsConsent] = useState(false);

  // Delete account re-auth state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  useEffect(() => {
    const readGoogleStatus = () => {
      const consent = getConsentPreferences();
      setAnalyticsConsent(consent?.analytics ?? false);
      if (typeof window === 'undefined') return;
      let connected = false;
      try {
        const rawToken = window.localStorage.getItem('google-auth-token');
        if (rawToken) {
          const parsedToken = JSON.parse(rawToken) as { accessToken?: string | null };
          if (parsedToken?.accessToken) connected = true;
        }
      } catch {
        // ignore malformed token
      }
      try {
        const rawConfig = window.localStorage.getItem('google-sheet-sync-config');
        if (rawConfig) {
          const parsedConfig = JSON.parse(rawConfig) as {
            sheetId?: string;
            spreadsheetId?: string;
            sheetUrl?: string;
          };
          if (parsedConfig?.sheetId?.trim() || parsedConfig?.spreadsheetId || parsedConfig?.sheetUrl) {
            connected = true;
          }
        }
      } catch {
        // ignore malformed config
      }
      setHasGoogleSheets(connected);
    };

    const syncTimer = window.setTimeout(readGoogleStatus, 0);
    window.addEventListener('storage', readGoogleStatus);
    window.addEventListener('commercecast:data-updated', readGoogleStatus);
    window.addEventListener(CONSENT_UPDATED_EVENT, readGoogleStatus);
    return () => {
      window.clearTimeout(syncTimer);
      window.removeEventListener('storage', readGoogleStatus);
      window.removeEventListener('commercecast:data-updated', readGoogleStatus);
      window.removeEventListener(CONSENT_UPDATED_EVENT, readGoogleStatus);
    };
  }, []);

  const hasPasswordProvider = user?.providerData?.some((p) => p.providerId === 'password') ?? false;
  const hasGoogleProvider = user?.providerData?.some((p) => p.providerId === 'google.com') ?? false;
  const providerLabel = hasGoogleProvider && hasPasswordProvider
    ? 'Google & Password'
    : hasGoogleProvider
      ? 'Google Account'
      : 'Email & Password';

  const handleToggleRedirect = (checked: boolean) => {
    const newValue = checked ? 'data-sources' : 'dashboard';
    setLoginRedirectPref(newValue);
    toast({
      title: 'Preference Saved',
      description: `Post-login destination set to ${newValue === 'dashboard' ? 'Dashboard' : 'Data Sources'}.`,
    });
  };

  const handleCurrencyChange = (nextCurrency: string) => {
    setCurrency(nextCurrency as CurrencyCode);
    toast({
      title: 'Currency Updated',
      description: `Default display currency changed to ${nextCurrency}.`,
    });
  };

  const handleForecastDefaultChange = (patch: Partial<ForecastDefaults>) => {
    setForecastDefaults((prev) => ({
      horizon: prev?.horizon ?? 30,
      model: prev?.model ?? 'dynamic',
      ...patch,
    }));
    toast({
      title: 'Forecast Defaults Saved',
      description: 'New forecasting runs will use your updated defaults.',
    });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !auth?.currentUser || !user.email) {
      toast({
        variant: 'destructive',
        title: 'Sign-In Required',
        description: 'Please sign in again before updating your password.',
      });
      return;
    }

    const errors: PasswordErrors = {};
    if (!currentPassword) {
      errors.current = 'Enter your current password.';
    }
    const strengthErr = validateNewPassword(newPassword);
    if (strengthErr) {
      errors.next = strengthErr;
    } else if (newPassword === currentPassword) {
      errors.next = 'New password must differ from your current password.';
    }
    if (newPassword !== confirmPassword) {
      errors.confirm = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setPasswordErrors(errors);
      toast({
        variant: 'destructive',
        title: 'Check Password Fields',
        description: Object.values(errors)[0] || 'Please review your password inputs.',
      });
      return;
    }
    setPasswordErrors({});

    setIsChangingPassword(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, newPassword);

      toast({
        title: 'Password Updated',
        description: 'Your password has been changed successfully.',
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordErrors({});
      setIsPasswordModalOpen(false);
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: 'Password Change Failed',
        description: getFirebaseAuthErrorMessage(error, 'signin'),
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!auth || !user?.email) return;
    setIsSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      toast({
        title: 'Reset Link Sent',
        description: `Check ${user.email} for instructions to set or reset your password.`,
      });
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: 'Request Failed',
        description: getFirebaseAuthErrorMessage(error, 'reset'),
      });
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    setIsSigningOut(true);
    try {
      await signOut(auth);
      toast({
        title: 'Signed Out',
        description: 'Your current session has been ended.',
      });
      router.push('/login');
    } catch {
      toast({
        variant: 'destructive',
        title: 'Sign Out Failed',
        description: 'Could not end your session right now. Please try again.',
      });
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleDisconnectGoogleSheets = () => {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem('google-auth-token');
    window.localStorage.removeItem('google-sheet-sync-config');
    setHasGoogleSheets(false);
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Google Sheets Disconnected',
      description: 'Removed saved Google Sheets credentials from this browser.',
    });
  };

  const handleExportWorkspaceData = () => {
    if (typeof window === 'undefined') return;
    let profileData: unknown = null;
    if (user) {
      try {
        const raw = window.localStorage.getItem(`commercecast_profile_${user.uid}`);
        profileData = raw ? JSON.parse(raw) : null;
      } catch {
        profileData = null;
      }
    }

    let salesHistoryCount = 0;
    try {
      const rawSales = window.localStorage.getItem('sales-data');
      const parsedSales = rawSales ? JSON.parse(rawSales) : null;
      salesHistoryCount = Array.isArray(parsedSales?.history) ? parsedSales.history.length : 0;
    } catch {
      salesHistoryCount = 0;
    }

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      account: {
        uid: user?.uid || null,
        email: user?.email || null,
        displayName: user?.displayName || null,
        emailVerified: user?.emailVerified || false,
      },
      profile: profileData,
      preferences: {
        theme,
        currency,
        loginRedirect: loginRedirectPref,
        forecastDefaults,
      },
      workspaceSummary: {
        savedDatasetHistoryCount: salesHistoryCount,
        googleSheetsConnected: hasGoogleSheets,
      },
    };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `commercecast-export-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    toast({
      title: 'Data Exported',
      description: 'Downloaded your account preferences and workspace metadata.',
    });
  };

  const handleClearLocalCache = () => {
    if (typeof window === 'undefined') return;
    ['sales-data', 'forecast-data', 'past-promotions'].forEach((k) =>
      window.localStorage.removeItem(k)
    );
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Local Cache Cleared',
      description: 'Removed uploaded datasets, forecasts, and promotions from browser storage.',
    });
  };

  const handleDeleteAccount = async () => {
    if (!user || !auth?.currentUser) {
      toast({
        variant: 'destructive',
        title: 'Sign-In Required',
        description: 'Please sign in before deleting your account.',
      });
      return;
    }

    if (hasPasswordProvider && !deletePassword) {
      setDeleteError('Enter your current password to confirm account deletion.');
      return;
    }

    setDeleteError(null);
    setIsDeletingAccount(true);
    try {
      if (hasPasswordProvider && user.email) {
        const cred = EmailAuthProvider.credential(user.email, deletePassword);
        await reauthenticateWithCredential(auth.currentUser, cred);
      } else if (hasGoogleProvider) {
        await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider());
      }

      if (firestore) {
        await deleteDoc(doc(firestore, 'users', user.uid)).catch(() => {
          // Non-blocking cleanup if doc does not exist
        });
      }

      const uid = user.uid;
      await deleteUser(auth.currentUser);

      if (typeof window !== 'undefined') {
        const keysToClear = [
          'sales-data',
          'forecast-data',
          'past-promotions',
          'google-auth-token',
          'google-sheet-sync-config',
          `commercecast_profile_${uid}`,
          `commercecast_avatar_${uid}`,
          'companyName',
          'workspace-store-name',
          'workspace-platform',
          'app-currency',
          'workspace-goal',
          'has-completed-onboarding',
          'login-redirect-preference',
          FORECAST_DEFAULTS_KEY,
        ];
        keysToClear.forEach((k) => window.localStorage.removeItem(k));
      }

      setDeleteDialogOpen(false);
      toast({
        title: 'Account Deleted',
        description: 'Your account and saved data have been permanently deleted.',
      });
      router.push('/');
    } catch (error: unknown) {
      const msg = getFirebaseAuthErrorMessage(error, 'signin');
      setDeleteError(msg);
      toast({
        variant: 'destructive',
        title: 'Deletion Failed',
        description: msg,
      });
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const hasMinLen = newPassword.length >= 8;
  const hasNumber = /\d/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure workspace defaults, forecasting preferences, account security, and privacy controls.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Session Status & Privacy Controls */}
        <div className="space-y-6 lg:col-span-4">
          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Session
              </p>
              <CardTitle className="text-base">Active Session</CardTitle>
              <CardDescription>
                Current sign-in state and quick session controls.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Account</dt>
                  <dd className="font-medium text-foreground truncate max-w-[170px]">
                    {user?.email || 'Not signed in'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Provider</dt>
                  <dd className="font-medium text-foreground flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    {providerLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    {user?.emailVerified ? (
                      <Badge variant="outline" className="rounded-full border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Verified
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="rounded-full border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        Unverified
                      </Badge>
                    )}
                  </dd>
                </div>
              </dl>

              <div className="flex items-center justify-between gap-3 text-sm pt-3 border-t border-border/50">
                <div>
                  <p className="font-medium text-foreground">Analytics &amp; Telemetry</p>
                  <p className="text-xs text-muted-foreground">
                    Share Core Web Vitals and anonymous page metrics
                  </p>
                </div>
                <Switch
                  checked={analyticsConsent}
                  onCheckedChange={(checked) => {
                    setConsentPreferences(checked);
                    setAnalyticsConsent(checked);
                    toast({
                      title: checked ? 'Analytics enabled' : 'Analytics disabled',
                      description: checked
                        ? 'Performance and usage telemetry is now active.'
                        : 'Optional analytics telemetry has been turned off.',
                    });
                  }}
                  aria-label="Toggle analytics and performance telemetry"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border/50">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSignOut}
                  disabled={isSigningOut || !user}
                  className="rounded-md"
                >
                  {isSigningOut ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LogOut className="h-3.5 w-3.5" />
                  )}
                  Sign Out
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSendResetEmail}
                  disabled={isSendingReset || !user?.email}
                  className="rounded-md"
                >
                  {isSendingReset ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  Reset Link
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Privacy
              </p>
              <CardTitle className="text-base">Data &amp; Privacy</CardTitle>
              <CardDescription>
                Manage connected integrations, local dataset cache, and exports.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-foreground">Google Sheets</p>
                  <p className="text-xs text-muted-foreground">
                    {hasGoogleSheets ? 'Connected in this browser' : 'Not connected'}
                  </p>
                </div>
                {hasGoogleSheets ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDisconnectGoogleSheets}
                    className="rounded-md"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    Disconnect
                  </Button>
                ) : (
                  <Button asChild type="button" variant="outline" size="sm" className="rounded-md">
                    <Link href="/dashboard/data-sources">Connect</Link>
                  </Button>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 text-sm pt-3 border-t border-border/50">
                <div>
                  <p className="font-medium text-foreground">Analytics &amp; Telemetry</p>
                  <p className="text-xs text-muted-foreground">
                    Share Core Web Vitals and anonymous page metrics
                  </p>
                </div>
                <Switch
                  checked={analyticsConsent}
                  onCheckedChange={(checked) => {
                    setConsentPreferences(checked);
                    setAnalyticsConsent(checked);
                    toast({
                      title: checked ? 'Analytics enabled' : 'Analytics disabled',
                      description: checked
                        ? 'Performance and usage telemetry is now active.'
                        : 'Optional analytics telemetry has been turned off.',
                    });
                  }}
                  aria-label="Toggle analytics and performance telemetry"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border/50">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleExportWorkspaceData}
                  className="rounded-md"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </Button>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="outline" size="sm" className="rounded-md">
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear Cache
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="rounded-lg">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Clear local dataset cache?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This removes uploaded CSV datasets, forecast outputs, and saved promotions from this browser. Your account and profile remain intact.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="rounded-md">Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleClearLocalCache} className="rounded-md">
                        Clear Cache
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>

              <div className="flex items-center gap-4 pt-2 text-xs text-muted-foreground">
                <Link href="/privacy" className="hover:text-foreground underline underline-offset-4">
                  Privacy Policy
                </Link>
                <Link href="/terms" className="hover:text-foreground underline underline-offset-4">
                  Terms of Service
                </Link>
                <Link href="/cookies" className="hover:text-foreground underline underline-offset-4">
                  Cookie Policy
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Workspace & Domain Preferences, Password, Danger Zone */}
        <div className="space-y-6 lg:col-span-8">
          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Workspace
              </p>
              <CardTitle className="text-base">Appearance &amp; Domain Defaults</CardTitle>
              <CardDescription>
                Customize theme, currency display, login routing, and default forecasting behavior.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label htmlFor="theme-toggle" className="font-medium">Dark Mode</Label>
                  <p className="text-xs text-muted-foreground">
                    Switch between light and dark workspace themes.
                  </p>
                </div>
                <Switch
                  id="theme-toggle"
                  checked={theme === 'dark'}
                  onCheckedChange={(checked: boolean) => {
                    const nextTheme = checked ? 'dark' : 'light';
                    setTheme(nextTheme);
                    toast({
                      title: 'Appearance Updated',
                      description: `Switched workspace theme to ${nextTheme} mode.`,
                    });
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-4 border-t border-border/50">
                <div className="space-y-0.5">
                  <Label htmlFor="login-redirect" className="font-medium">
                    Redirect to Data Sources on Login
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Open Data Sources first after signing in instead of the Dashboard overview.
                  </p>
                </div>
                <Switch
                  id="login-redirect"
                  checked={loginRedirectPref === 'data-sources'}
                  onCheckedChange={handleToggleRedirect}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-border/50">
                <div className="space-y-2">
                  <Label htmlFor="default-currency">Default Currency</Label>
                  <Select value={currency} onValueChange={handleCurrencyChange}>
                    <SelectTrigger id="default-currency">
                      <SelectValue placeholder="Currency" />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(currencyMap) as CurrencyCode[]).map((code) => (
                        <SelectItem key={code} value={code}>
                          {currencyMap[code].symbol} {code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="default-horizon">Forecast Horizon</Label>
                  <Select
                    value={String(forecastDefaults?.horizon ?? 30)}
                    onValueChange={(val) => handleForecastDefaultChange({ horizon: Number(val) })}
                  >
                    <SelectTrigger id="default-horizon">
                      <SelectValue placeholder="Horizon" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="14">14 days</SelectItem>
                      <SelectItem value="30">30 days</SelectItem>
                      <SelectItem value="60">60 days</SelectItem>
                      <SelectItem value="90">90 days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="default-model">Forecast Model</Label>
                  <Select
                    value={forecastDefaults?.model ?? 'dynamic'}
                    onValueChange={(val) =>
                      handleForecastDefaultChange({ model: val as ForecastDefaults['model'] })
                    }
                  >
                    <SelectTrigger id="default-model">
                      <SelectValue placeholder="Model" />
                    </SelectTrigger>
                    <SelectContent>
                      {MODEL_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Security
              </p>
              <CardTitle className="text-base">Password &amp; Credentials</CardTitle>
              <CardDescription>
                {hasPasswordProvider
                  ? 'Update your account password using an 8+ character passphrase.'
                  : 'Your account signs in with Google. You can also send a password-setup link to add email login.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {hasPasswordProvider ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-sm text-muted-foreground">
                    Protect your account with an 8+ character password containing a number and symbol.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsPasswordModalOpen(true)}
                    className="rounded-md"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Change Password
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-sm text-muted-foreground">
                    Signed in via Google OAuth ({user?.email || 'active account'}).
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSendResetEmail}
                    disabled={isSendingReset || !user?.email}
                    className="rounded-md"
                  >
                    {isSendingReset ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="h-3.5 w-3.5" />
                    )}
                    Set Password via Email
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog
            open={isPasswordModalOpen}
            onOpenChange={(open) => {
              setIsPasswordModalOpen(open);
              if (!open) {
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
                setPasswordErrors({});
                setShowCurrentPw(false);
                setShowNewPw(false);
                setShowConfirmPw(false);
              }
            }}
          >
            <DialogContent className="sm:max-w-md rounded-lg">
              <DialogHeader>
                <DialogTitle>Change Password</DialogTitle>
                <DialogDescription>
                  Enter your current password and choose a new 8+ character passphrase.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleChangePassword} className="space-y-4 pt-1">
                <div className="space-y-2">
                  <Label htmlFor="current-password">Current Password</Label>
                  <div className="relative">
                    <Input
                      id="current-password"
                      name="currentPassword"
                      autoComplete="current-password"
                      type={showCurrentPw ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        if (passwordErrors.current) {
                          setPasswordErrors((p) => ({ ...p, current: undefined }));
                        }
                      }}
                      className={passwordErrors.current ? 'pr-9 border-destructive' : 'pr-9'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {passwordErrors.current && (
                    <p className="text-xs text-destructive">{passwordErrors.current}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="new-password">New Password</Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                      name="newPassword"
                      autoComplete="new-password"
                      type={showNewPw ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (passwordErrors.next) {
                          setPasswordErrors((p) => ({ ...p, next: undefined }));
                        }
                      }}
                      className={passwordErrors.next ? 'pr-9 border-destructive' : 'pr-9'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {passwordErrors.next && (
                    <p className="text-xs text-destructive">{passwordErrors.next}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm New Password</Label>
                  <div className="relative">
                    <Input
                      id="confirm-password"
                      name="confirmPassword"
                      autoComplete="new-password"
                      type={showConfirmPw ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (passwordErrors.confirm) {
                          setPasswordErrors((p) => ({ ...p, confirm: undefined }));
                        }
                      }}
                      className={passwordErrors.confirm ? 'pr-9 border-destructive' : 'pr-9'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? 'Hide confirmation password' : 'Show confirmation password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {passwordErrors.confirm && (
                    <p className="text-xs text-destructive">{passwordErrors.confirm}</p>
                  )}
                </div>

                {newPassword.length > 0 && (
                  <div className="flex flex-wrap gap-3 text-xs">
                    <span className={hasMinLen ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                      {hasMinLen ? '✓' : '•'} 8+ characters
                    </span>
                    <span className={hasNumber ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                      {hasNumber ? '✓' : '•'} At least 1 number
                    </span>
                    <span className={hasSpecial ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                      {hasSpecial ? '✓' : '•'} At least 1 special character
                    </span>
                  </div>
                )}

                <DialogFooter className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsPasswordModalOpen(false)}
                    disabled={isChangingPassword}
                    className="rounded-md"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isChangingPassword} className="rounded-md">
                    {isChangingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Update Password
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          <Card className="rounded-lg border-destructive/60">
            <CardHeader className="pb-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-destructive">
                Danger Zone
              </p>
              <CardTitle className="text-base">Delete Account</CardTitle>
              <CardDescription>
                Permanently remove your account, profile document, and browser workspace data.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                This action is permanent and cannot be undone.
              </p>
              <AlertDialog
                open={deleteDialogOpen}
                onOpenChange={(open) => {
                  setDeleteDialogOpen(open);
                  if (!open) {
                    setDeletePassword('');
                    setDeleteError(null);
                  }
                }}
              >
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm" className="rounded-md">
                    Delete Account
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-lg">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete your CommerceCast account?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes your account and saved cloud profile.
                      {hasPasswordProvider
                        ? ' Enter your current password to confirm.'
                        : ' You will be asked to re-verify with Google.'}
                    </AlertDialogDescription>
                  </AlertDialogHeader>

                  {hasPasswordProvider && (
                    <div className="space-y-2 py-2">
                      <Label htmlFor="delete-confirm-password">Current Password</Label>
                      <Input
                        id="delete-confirm-password"
                        type="password"
                        value={deletePassword}
                        onChange={(e) => {
                          setDeletePassword(e.target.value);
                          if (deleteError) setDeleteError(null);
                        }}
                        placeholder="Enter password to confirm"
                      />
                      {deleteError && <p className="text-xs text-destructive">{deleteError}</p>}
                    </div>
                  )}

                  {!hasPasswordProvider && deleteError && (
                    <p className="text-xs text-destructive">{deleteError}</p>
                  )}

                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isDeletingAccount} className="rounded-md">
                      Cancel
                    </AlertDialogCancel>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={isDeletingAccount}
                      onClick={handleDeleteAccount}
                      className="rounded-md"
                    >
                      {isDeletingAccount && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Yes, Delete Account
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
