'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  applyActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode,
} from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  MailCheck,
} from 'lucide-react';
import { useAuth } from '@/firebase';
import { getFirebaseAuthErrorMessage } from '@/lib/firebase-auth-errors';
import { useToast } from '@/hooks/use-toast';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

type ActionStatus =
  | 'verifying'
  | 'ready-reset'
  | 'reset-success'
  | 'verify-success'
  | 'invalid';

function AuthActionContent() {
  const searchParams = useSearchParams();
  const auth = useAuth();
  const { toast } = useToast();

  const mode = searchParams.get('mode');
  const oobCode = searchParams.get('oobCode');

  const [status, setStatus] = useState<ActionStatus>('verifying');
  const [accountEmail, setAccountEmail] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasMinLength = newPassword.length >= 8;
  const hasNumber = /\d/.test(newPassword);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(newPassword);
  const isPasswordStrong = hasMinLength && hasNumber && hasSpecialChar;

  useEffect(() => {
    let active = true;

    const handleAction = async () => {
      if (!oobCode || !mode) {
        if (!active) return;
        setStatus('invalid');
        setErrorMessage('This link is missing required details or has expired.');
        return;
      }

      if (!auth) {
        if (!active) return;
        setStatus('invalid');
        setErrorMessage('Unable to reach the sign-in service right now. Please refresh and try again.');
        return;
      }

      if (mode === 'resetPassword') {
        try {
          const email = await verifyPasswordResetCode(auth, oobCode);
          if (!active) return;
          setAccountEmail(email);
          setStatus('ready-reset');
        } catch (error: unknown) {
          if (!active) return;
          setStatus('invalid');
          setErrorMessage(getFirebaseAuthErrorMessage(error, 'reset'));
        }
        return;
      }

      if (mode === 'verifyEmail' || mode === 'recoverEmail') {
        try {
          await applyActionCode(auth, oobCode);
          if (!active) return;
          setStatus('verify-success');
        } catch (error: unknown) {
          if (!active) return;
          setStatus('invalid');
          setErrorMessage(getFirebaseAuthErrorMessage(error, 'signin'));
        }
        return;
      }

      if (!active) return;
      setStatus('invalid');
      setErrorMessage('This link is not supported. Please request a new one from the sign-in page.');
    };

    const timer = window.setTimeout(handleAction, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [auth, mode, oobCode]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !oobCode) return;

    if (!isPasswordStrong) {
      toast({
        variant: 'destructive',
        title: 'Weak Password',
        description: 'Ensure your new password has at least 8 characters, a number, and a special character.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        variant: 'destructive',
        title: "Passwords Don't Match",
        description: 'Make sure both password fields match before saving.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus('reset-success');
      toast({
        title: 'Password Reset Complete',
        description: 'You can now sign in with your new password.',
      });
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: 'Reset Failed',
        description: getFirebaseAuthErrorMessage(error, 'reset'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <Link href="/" className="mb-6 flex items-center gap-2 text-foreground">
        <Logo className="h-6 w-6 text-primary" />
        <span className="text-lg font-bold font-headline tracking-tight">CommerceCast</span>
      </Link>

      <Card className="w-full max-w-md rounded-lg border border-border/70 bg-card/85 shadow-lg">
        {status === 'verifying' && (
          <CardHeader className="text-center space-y-3 py-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <CardTitle className="text-xl font-bold">Checking link...</CardTitle>
            <CardDescription>
              Please wait while we verify your request.
            </CardDescription>
          </CardHeader>
        )}

        {status === 'ready-reset' && (
          <>
            <CardHeader className="text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary">
                <KeyRound className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl font-bold">Set a new password</CardTitle>
              <CardDescription>
                Choose a strong password for <span className="font-medium text-foreground">{accountEmail}</span>.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password">New Password</Label>
                  <PasswordInput
                    id="new-password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Create a new password"
                    required
                  />
                  <div className="space-y-1 text-xs text-muted-foreground pt-1">
                    <p className={hasMinLength ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                      • At least 8 characters
                    </p>
                    <p className={hasNumber ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                      • At least 1 number
                    </p>
                    <p className={hasSpecialChar ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                      • At least 1 special character
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm Password</Label>
                  <PasswordInput
                    id="confirm-password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    required
                  />
                </div>

                <Button type="submit" className="w-full rounded-md" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Update Password
                </Button>
              </form>
            </CardContent>
          </>
        )}

        {status === 'reset-success' && (
          <>
            <CardHeader className="text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl font-bold">Password updated</CardTitle>
              <CardDescription>
                Your password has been changed. You can now sign in to your workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Button asChild className="w-full rounded-md">
                <Link href="/login">Continue to Sign In</Link>
              </Button>
            </CardContent>
          </>
        )}

        {status === 'verify-success' && (
          <>
            <CardHeader className="text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <MailCheck className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl font-bold">Email verified</CardTitle>
              <CardDescription>
                Your email address has been confirmed. You are ready to access your workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Button asChild className="flex-1 rounded-md">
                <Link href="/dashboard">Open Dashboard</Link>
              </Button>
              <Button asChild variant="outline" className="flex-1 rounded-md">
                <Link href="/login">Sign In</Link>
              </Button>
            </CardContent>
          </>
        )}

        {status === 'invalid' && (
          <>
            <CardHeader className="text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-destructive/30 bg-destructive/10 text-destructive">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl font-bold">Link expired or invalid</CardTitle>
              <CardDescription>{errorMessage}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Button asChild className="flex-1 rounded-md">
                <Link href="/login">Back to Sign In</Link>
              </Button>
              <Button asChild variant="outline" className="flex-1 rounded-md">
                <Link href="/">
                  <ArrowLeft className="h-4 w-4" />
                  Home
                </Link>
              </Button>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}

export default function AuthActionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <AuthActionContent />
    </Suspense>
  );
}
