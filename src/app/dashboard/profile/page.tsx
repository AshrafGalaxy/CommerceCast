'use client';

import { useEffect, useState, useRef, useMemo, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { useUser, useAuth, useFirestore } from '@/firebase';
import {
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Check,
  CheckCircle2,
  KeyRound,
  Loader2,
  MailCheck,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { PRESET_AVATARS, getDefaultAvatarUrl } from '@/lib/avatars';
import { getFirebaseAuthErrorMessage } from '@/lib/firebase-auth-errors';
import { cn } from '@/lib/utils';

type ProfileFormState = {
  displayName: string;
  jobTitle: string;
  phone: string;
  timezone: string;
  bio: string;
  companyName: string;
  companyWebsite: string;
  industry: string;
  teamSize: string;
  salesChannel: string;
  billingEmail: string;
  country: string;
  cityAddress: string;
  vatGst: string;
};

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

const COUNTRIES: Array<{ name: string; code: string }> = [
  { name: 'India', code: 'IN' },
  { name: 'United States', code: 'US' },
  { name: 'United Kingdom', code: 'GB' },
  { name: 'Canada', code: 'CA' },
  { name: 'Australia', code: 'AU' },
  { name: 'Germany', code: 'DE' },
  { name: 'France', code: 'FR' },
  { name: 'Netherlands', code: 'NL' },
  { name: 'Singapore', code: 'SG' },
  { name: 'United Arab Emirates', code: 'AE' },
  { name: 'Japan', code: 'JP' },
  { name: 'Brazil', code: 'BR' },
  { name: 'South Africa', code: 'ZA' },
  { name: 'Other', code: 'OTHER' },
];

function CountryFlag({ code }: { code: string }) {
  const cls = 'h-3.5 w-5 shrink-0 rounded-[2px] border border-border/60';
  switch (code) {
    case 'IN':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="6" fill="#FF9933" />
          <rect y="6" width="24" height="6" fill="#FFFFFF" />
          <rect y="12" width="24" height="6" fill="#138808" />
          <circle cx="12" cy="9" r="2.2" fill="none" stroke="#000080" strokeWidth="0.9" />
        </svg>
      );
    case 'US':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="18" fill="#FFFFFF" />
          <rect width="24" height="2.6" fill="#B22234" />
          <rect y="5.2" width="24" height="2.6" fill="#B22234" />
          <rect y="10.4" width="24" height="2.6" fill="#B22234" />
          <rect y="15.4" width="24" height="2.6" fill="#B22234" />
          <rect width="10.5" height="9.5" fill="#3C3B6E" />
        </svg>
      );
    case 'GB':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="18" fill="#012169" />
          <path d="M0 0L24 18M24 0L0 18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0L24 18M24 0L0 18" stroke="#C8102E" strokeWidth="1.6" />
          <path d="M12 0V18M0 9H24" stroke="#FFFFFF" strokeWidth="5" />
          <path d="M12 0V18M0 9H24" stroke="#C8102E" strokeWidth="3" />
        </svg>
      );
    case 'CA':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="6" height="18" fill="#FF0000" />
          <rect x="6" width="12" height="18" fill="#FFFFFF" />
          <rect x="18" width="6" height="18" fill="#FF0000" />
          <path d="M12 4.5L13.3 7.5L16 7L14 9.2L15 11.5L12 10.3L9 11.5L10 9.2L8 7L10.7 7.5Z" fill="#FF0000" />
        </svg>
      );
    case 'AU':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="18" fill="#00008B" />
          <rect width="10" height="8" fill="#012169" />
          <path d="M5 0V8M0 4H10" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M5 0V8M0 4H10" stroke="#C8102E" strokeWidth="1" />
          <circle cx="17.5" cy="5.5" r="1.1" fill="#FFFFFF" />
          <circle cx="19.5" cy="10.5" r="1.1" fill="#FFFFFF" />
          <circle cx="15.5" cy="13.5" r="1.1" fill="#FFFFFF" />
        </svg>
      );
    case 'DE':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="6" fill="#000000" />
          <rect y="6" width="24" height="6" fill="#DD0000" />
          <rect y="12" width="24" height="6" fill="#FFCE00" />
        </svg>
      );
    case 'FR':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="8" height="18" fill="#0055A4" />
          <rect x="8" width="8" height="18" fill="#FFFFFF" />
          <rect x="16" width="8" height="18" fill="#EF4135" />
        </svg>
      );
    case 'NL':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="6" fill="#AE1C28" />
          <rect y="6" width="24" height="6" fill="#FFFFFF" />
          <rect y="12" width="24" height="6" fill="#21468B" />
        </svg>
      );
    case 'SG':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="9" fill="#EF3340" />
          <rect y="9" width="24" height="9" fill="#FFFFFF" />
          <circle cx="6.2" cy="4.5" r="2.6" fill="#FFFFFF" />
          <circle cx="7.2" cy="4.5" r="2.2" fill="#EF3340" />
        </svg>
      );
    case 'AE':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="6" height="18" fill="#FF0000" />
          <rect x="6" width="18" height="6" fill="#00732F" />
          <rect x="6" y="6" width="18" height="6" fill="#FFFFFF" />
          <rect x="6" y="12" width="18" height="6" fill="#000000" />
        </svg>
      );
    case 'JP':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="18" fill="#FFFFFF" />
          <circle cx="12" cy="9" r="4.5" fill="#BC002D" />
        </svg>
      );
    case 'BR':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="18" fill="#009C3B" />
          <polygon points="12,2.5 21,9 12,15.5 3,9" fill="#FFDF00" />
          <circle cx="12" cy="9" r="3" fill="#002776" />
        </svg>
      );
    case 'ZA':
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="9" fill="#E03C31" />
          <rect y="9" width="24" height="9" fill="#001489" />
          <path d="M0 0L10 9L0 18Z" fill="#000000" />
          <path d="M0 2L9 9H24M0 16L9 9" fill="none" stroke="#007749" strokeWidth="3" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 18" className={cls} aria-hidden="true">
          <rect width="24" height="18" fill="#E2E8F0" />
          <circle cx="12" cy="9" r="5" fill="none" stroke="#475569" strokeWidth="1.4" />
          <path d="M7 9H17M12 4V14" stroke="#475569" strokeWidth="1.2" />
        </svg>
      );
  }
}

type ProfileFieldErrors = Partial<Record<keyof ProfileFormState, string>>;

function validateProfileForm(form: ProfileFormState): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};

  if (!form.displayName.trim() || form.displayName.trim().length < 2) {
    errors.displayName = 'Enter at least 2 characters for your full name.';
  }

  const phone = form.phone.trim();
  if (phone) {
    const digits = phone.replace(/\D/g, '');
    if (!/^[+\d\s().-]+$/.test(phone) || digits.length < 7 || digits.length > 15) {
      errors.phone = 'Enter a valid phone number (7–15 digits).';
    }
  }

  const website = form.companyWebsite.trim();
  if (website) {
    try {
      const parsed = new URL(website);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errors.companyWebsite = 'Website must start with http:// or https://.';
      }
    } catch {
      errors.companyWebsite = 'Enter a valid URL (e.g., https://acme.com).';
    }
  }

  const billingEmail = form.billingEmail.trim();
  if (billingEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail)) {
    errors.billingEmail = 'Enter a valid email address.';
  }

  const vat = form.vatGst.trim();
  if (vat && !/^[A-Za-z0-9-]{5,20}$/.test(vat)) {
    errors.vatGst = 'Enter 5–20 letters, numbers, or hyphens.';
  }

  return errors;
}

function getDetectedTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function createEmptyProfileState(): ProfileFormState {
  return {
    displayName: '',
    jobTitle: '',
    phone: '',
    timezone: getDetectedTimezone(),
    bio: '',
    companyName: '',
    companyWebsite: '',
    industry: '',
    teamSize: '',
    salesChannel: '',
    billingEmail: '',
    country: '',
    cityAddress: '',
    vatGst: '',
  };
}

function formatAccountDate(dateStr?: string | null): string {
  if (!dateStr) return 'Unavailable';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return 'Unavailable';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function ProfileContent() {
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const router = useRouter();

  const [form, setForm] = useState<ProfileFormState>(createEmptyProfileState);
  const [savedSnapshot, setSavedSnapshot] = useState<ProfileFormState>(createEmptyProfileState);
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isSendingVerification, setIsSendingVerification] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const timezoneOptions = useMemo(() => {
    const detected = getDetectedTimezone();
    const list = new Set(COMMON_TIMEZONES);
    if (detected) list.add(detected);
    if (form.timezone) list.add(form.timezone);
    return Array.from(list);
  }, [form.timezone]);

  const countryOptions = useMemo(() => {
    const current = form.country.trim();
    if (current && !COUNTRIES.some((c) => c.name.toLowerCase() === current.toLowerCase())) {
      return [{ name: current, code: 'OTHER' }, ...COUNTRIES];
    }
    return COUNTRIES;
  }, [form.country]);

  useEffect(() => {
    let active = true;
    const syncId = window.setTimeout(() => {
      if (!active) return;
      if (user) {
        const nextState: ProfileFormState = {
          ...createEmptyProfileState(),
          displayName: user.displayName || '',
        };

        const savedAvatar =
          typeof window !== 'undefined'
            ? window.localStorage.getItem(`commercecast_avatar_${user.uid}`)
            : null;
        setAvatarUrl(savedAvatar || user.photoURL || getDefaultAvatarUrl(user.uid || user.email));

        if (typeof window !== 'undefined') {
          const raw = window.localStorage.getItem(`commercecast_profile_${user.uid}`);
          if (raw) {
            try {
              const parsed = JSON.parse(raw);
              nextState.jobTitle = parsed.jobTitle || '';
              nextState.phone = parsed.phone || '';
              nextState.timezone = parsed.timezone || nextState.timezone;
              nextState.bio = parsed.bio || '';
              nextState.companyName = parsed.companyName || '';
              nextState.companyWebsite = parsed.companyWebsite || '';
              nextState.industry = parsed.industry || '';
              nextState.teamSize = parsed.teamSize || '';
              nextState.salesChannel = parsed.salesChannel || '';
              nextState.billingEmail = parsed.billingEmail || '';
              nextState.country = parsed.country || '';
              nextState.cityAddress = parsed.cityAddress || '';
              nextState.vatGst = parsed.vatGst || '';
            } catch {
              // ignore malformed saved profile
            }
          }
        }

        setForm(nextState);
        setSavedSnapshot(nextState);

        const isOnline = typeof navigator === 'undefined' || navigator.onLine;
        if (firestore && isOnline) {
          getDoc(doc(firestore, 'users', user.uid))
            .then((snap) => {
              if (!active || !snap.exists()) return;
              const data = snap.data();
              const merged: ProfileFormState = {
                displayName: data.displayName ? String(data.displayName) : nextState.displayName,
                jobTitle: data.jobTitle ? String(data.jobTitle) : nextState.jobTitle,
                phone: data.phone ? String(data.phone) : nextState.phone,
                timezone: data.timezone ? String(data.timezone) : nextState.timezone,
                bio: data.bio ? String(data.bio) : nextState.bio,
                companyName: data.companyName ? String(data.companyName) : nextState.companyName,
                companyWebsite: data.companyWebsite ? String(data.companyWebsite) : nextState.companyWebsite,
                industry: data.industry ? String(data.industry) : nextState.industry,
                teamSize: data.teamSize ? String(data.teamSize) : nextState.teamSize,
                salesChannel: data.salesChannel ? String(data.salesChannel) : nextState.salesChannel,
                billingEmail: data.billingEmail ? String(data.billingEmail) : nextState.billingEmail,
                country: data.country ? String(data.country) : nextState.country,
                cityAddress: data.cityAddress ? String(data.cityAddress) : nextState.cityAddress,
                vatGst: data.vatGst ? String(data.vatGst) : nextState.vatGst,
              };
              setForm(merged);
              setSavedSnapshot(merged);
              if (!savedAvatar && data.avatarUrl) {
                setAvatarUrl(String(data.avatarUrl));
              }
            })
            .catch(() => {
              // Firestore rules/network fallback: localStorage state remains active
            });
        }
      } else if (!isUserLoading) {
        const empty = createEmptyProfileState();
        setForm(empty);
        setSavedSnapshot(empty);
        setAvatarUrl(null);
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(syncId);
    };
  }, [user, isUserLoading, firestore]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(savedSnapshot),
    [form, savedSnapshot]
  );

  const updateField = <K extends keyof ProfileFormState>(key: K, value: ProfileFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const applyAvatar = async (nextUrl: string, description: string) => {
    if (!user) return;
    setAvatarUrl(nextUrl);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(`commercecast_avatar_${user.uid}`, nextUrl);
      window.dispatchEvent(new Event('commercecast:profile-updated'));
    }
    setIsAvatarModalOpen(false);

    // Sync hosted URLs (like DiceBear presets) to Firebase Auth + Firestore; keep large base64 uploads local
    const isRemoteUrl = nextUrl.startsWith('https://');
    if (isRemoteUrl && auth?.currentUser) {
      updateProfile(auth.currentUser, { photoURL: nextUrl }).catch(() => {
        // Non-blocking sync
      });
    }
    const isOnline = typeof navigator === 'undefined' || navigator.onLine;
    if (isRemoteUrl && firestore && isOnline) {
      setDoc(
        doc(firestore, 'users', user.uid),
        { avatarUrl: nextUrl, updatedAt: serverTimestamp() },
        { merge: true }
      ).catch(() => {
        // Ignore offline/rules fallback
      });
    }

    toast({
      title: 'Avatar Updated',
      description,
    });
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 160;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        void applyAvatar(dataUrl, 'Your profile picture has been updated.');
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !auth?.currentUser) {
      toast({
        variant: 'destructive',
        title: 'Sign-In Required',
        description: 'Please sign in before updating your profile.',
      });
      return;
    }

    const errors = validateProfileForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      toast({
        variant: 'destructive',
        title: 'Check Highlighted Fields',
        description: Object.values(errors)[0] || 'Please fix the highlighted profile fields.',
      });
      return;
    }
    setFieldErrors({});

    const trimmedWebsite = form.companyWebsite.trim();
    const trimmedBillingEmail = form.billingEmail.trim();

    setIsUpdating(true);
    try {
      const cleaned: ProfileFormState = {
        displayName: form.displayName.trim(),
        jobTitle: form.jobTitle.trim(),
        phone: form.phone.trim(),
        timezone: form.timezone,
        bio: form.bio.trim(),
        companyName: form.companyName.trim(),
        companyWebsite: trimmedWebsite,
        industry: form.industry,
        teamSize: form.teamSize,
        salesChannel: form.salesChannel,
        billingEmail: trimmedBillingEmail,
        country: form.country.trim(),
        cityAddress: form.cityAddress.trim(),
        vatGst: form.vatGst.trim(),
      };

      await updateProfile(auth.currentUser, {
        displayName: cleaned.displayName,
      });

      if (typeof window !== 'undefined') {
        const { displayName: _dn, ...profilePayload } = cleaned;
        void _dn;
        window.localStorage.setItem(`commercecast_profile_${user.uid}`, JSON.stringify(profilePayload));
        if (cleaned.companyName) {
          window.localStorage.setItem('companyName', cleaned.companyName);
        } else {
          window.localStorage.removeItem('companyName');
        }
        window.dispatchEvent(new Event('commercecast:profile-updated'));

        const isOnline = typeof navigator === 'undefined' || navigator.onLine;
        if (firestore && isOnline) {
          setDoc(
            doc(firestore, 'users', user.uid),
            {
              uid: user.uid,
              ...cleaned,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {
            // Keep localStorage persistence if Firestore write is offline/unprovisioned
          });
        }
      }

      setForm(cleaned);
      setSavedSnapshot(cleaned);

      toast({
        title: 'Profile Updated',
        description: 'Your personal and organization details have been saved.',
      });

      const isOnboarding =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('onboarding') === 'true';
      if (isOnboarding) {
        window.localStorage?.setItem('start-tour', 'true');
        router.push('/dashboard');
      }
    } catch (error) {
      console.error('Profile update error:', error);
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: 'We could not save your profile changes. Please try again.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResetAvatar = async () => {
    if (!user || !auth?.currentUser) return;
    setIsUpdating(true);
    try {
      const defaultAvatar = getDefaultAvatarUrl(user.uid || user.email);
      await updateProfile(auth.currentUser, { photoURL: defaultAvatar });
      window.localStorage.removeItem(`commercecast_avatar_${user.uid}`);
      setAvatarUrl(defaultAvatar);
      window.dispatchEvent(new Event('commercecast:profile-updated'));
      setIsAvatarModalOpen(false);
      toast({
        title: 'Avatar Reset',
        description: 'Restored your default workspace portrait.',
      });
    } catch (error) {
      console.error('Avatar reset error:', error);
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: 'We could not reset your avatar right now.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSendVerification = async () => {
    if (!auth?.currentUser) return;
    setIsSendingVerification(true);
    try {
      await sendEmailVerification(auth.currentUser);
      toast({
        title: 'Verification Email Sent',
        description: `Check ${auth.currentUser.email} for your verification link.`,
      });
    } catch (error) {
      const message = getFirebaseAuthErrorMessage(error, 'signin');
      toast({
        variant: 'destructive',
        title: 'Could Not Send Verification',
        description: message,
      });
    } finally {
      setIsSendingVerification(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!auth || !user?.email) return;
    setIsSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      toast({
        title: 'Password Reset Sent',
        description: `We sent a reset link to ${user.email}.`,
      });
    } catch (error) {
      const message = getFirebaseAuthErrorMessage(error, 'reset');
      toast({
        variant: 'destructive',
        title: 'Reset Request Failed',
        description: message,
      });
    } finally {
      setIsSendingReset(false);
    }
  };

  const getAvatarFallback = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  if (isUserLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const effectiveAvatar = avatarUrl || getDefaultAvatarUrl(user?.uid || user?.email);
  const providerLabel =
    user?.providerData?.some((p) => p.providerId === 'google.com')
      ? 'Google Account'
      : 'Email & Password';

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
          <p className="text-sm text-muted-foreground">
            Manage your portrait, role details, organization profile, and account security.
          </p>
        </div>
        {isDirty && (
          <Badge variant="outline" className="w-fit rounded-full border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400">
            Unsaved changes
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Portrait Summary & Account Security */}
        <div className="space-y-6 lg:col-span-4">
          <Card className="rounded-lg border-border/70">
            <CardContent className="pt-6 space-y-5">
              <div className="flex flex-col items-center text-center space-y-3">
                <button
                  type="button"
                  onClick={() => setIsAvatarModalOpen(true)}
                  aria-label="Edit profile picture"
                  className="group/avatar relative h-24 w-24 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <Avatar className="h-24 w-24 border border-border/80 shadow-sm">
                    <AvatarImage src={effectiveAvatar} alt="User Avatar" />
                    <AvatarFallback className="text-lg">{getAvatarFallback(form.displayName)}</AvatarFallback>
                  </Avatar>
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/55 opacity-0 transition-opacity duration-150 group-hover/avatar:opacity-100">
                    <Pencil className="h-5 w-5 text-white" />
                  </span>
                </button>

                <div className="space-y-1 min-w-0 w-full">
                  <p className="text-base font-semibold text-foreground truncate">
                    {form.displayName || 'Workspace Owner'}
                  </p>
                  {(form.jobTitle || form.companyName) && (
                    <p className="text-xs font-medium text-muted-foreground truncate">
                      {[form.jobTitle, form.companyName].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground truncate">
                    {user?.email || 'Not signed in'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {user?.emailVerified ? (
                    <Badge variant="outline" className="rounded-full border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      Email Verified
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="rounded-full border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      Unverified Email
                    </Badge>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-3 border-t border-border/50">
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => setIsAvatarModalOpen(true)}
                  disabled={isUpdating}
                  className="rounded-md"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Change Avatar
                </Button>
                {user && !user.emailVerified && (
                  <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    onClick={handleSendVerification}
                    disabled={isSendingVerification}
                    className="rounded-md"
                  >
                    {isSendingVerification ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MailCheck className="h-3.5 w-3.5" />
                    )}
                    Resend Verification
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Security
              </p>
              <CardTitle className="text-base">Account Metadata</CardTitle>
              <CardDescription>
                Sign-in method and quick credential recovery.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Sign-in Method</dt>
                  <dd className="font-medium text-foreground flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    {providerLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Member Since</dt>
                  <dd className="font-medium text-foreground">
                    {formatAccountDate(user?.metadata?.creationTime)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Last Sign-In</dt>
                  <dd className="font-medium text-foreground">
                    {formatAccountDate(user?.metadata?.lastSignInTime)}
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-border/50 flex justify-start">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSendPasswordReset}
                  disabled={isSendingReset || !user?.email}
                  className="rounded-md"
                >
                  {isSendingReset ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  Send Reset Email
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Personal Details & Organization Forms */}
        <form onSubmit={handleProfileUpdate} className="space-y-6 lg:col-span-8">
          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Account
              </p>
              <CardTitle className="text-base">Personal Details</CardTitle>
              <CardDescription>
                Your name, role, contact info, and preferred timezone.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    value={form.displayName}
                    onChange={(e) => updateField('displayName', e.target.value)}
                    placeholder="Your Name"
                    aria-invalid={!!fieldErrors.displayName}
                    className={fieldErrors.displayName ? 'border-destructive focus-visible:ring-destructive' : ''}
                  />
                  {fieldErrors.displayName && (
                    <p className="text-xs text-destructive">{fieldErrors.displayName}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Account Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="bg-muted/40 text-muted-foreground"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="job-title">Job Title / Role</Label>
                  <Input
                    id="job-title"
                    value={form.jobTitle}
                    onChange={(e) => updateField('jobTitle', e.target.value)}
                    placeholder="e.g., Founder, Operations Lead"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="e.g., +91 98765 43210"
                    aria-invalid={!!fieldErrors.phone}
                    className={fieldErrors.phone ? 'border-destructive focus-visible:ring-destructive' : ''}
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs text-destructive">{fieldErrors.phone}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select
                    value={form.timezone}
                    onValueChange={(value) => updateField('timezone', value)}
                  >
                    <SelectTrigger id="timezone">
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent>
                      {timezoneOptions.map((tz) => (
                        <SelectItem key={tz} value={tz}>
                          {tz}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio">Bio / Workspace Role Note</Label>
                <Textarea
                  id="bio"
                  value={form.bio}
                  onChange={(e) => updateField('bio', e.target.value)}
                  placeholder="Briefly describe your role or forecasting focus..."
                  className="min-h-[84px] resize-y"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Workspace
              </p>
              <CardTitle className="text-base">Organization &amp; Billing</CardTitle>
              <CardDescription>
                Used across executive reports, workspace headers, and tax summaries.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="company-name">Company Name</Label>
                  <Input
                    id="company-name"
                    value={form.companyName}
                    onChange={(e) => updateField('companyName', e.target.value)}
                    placeholder="e.g., Acme Innovations"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company-website">Company Website</Label>
                  <Input
                    id="company-website"
                    value={form.companyWebsite}
                    onChange={(e) => updateField('companyWebsite', e.target.value)}
                    placeholder="https://acme.com"
                    aria-invalid={!!fieldErrors.companyWebsite}
                    className={fieldErrors.companyWebsite ? 'border-destructive focus-visible:ring-destructive' : ''}
                  />
                  {fieldErrors.companyWebsite && (
                    <p className="text-xs text-destructive">{fieldErrors.companyWebsite}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="business-industry">Business Industry</Label>
                  <Select
                    value={form.industry}
                    onValueChange={(value) => updateField('industry', value)}
                  >
                    <SelectTrigger id="business-industry">
                      <SelectValue placeholder="Select an industry" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ecommerce">E-commerce</SelectItem>
                      <SelectItem value="retail">Retail</SelectItem>
                      <SelectItem value="wholesale">Wholesale</SelectItem>
                      <SelectItem value="manufacturing">Manufacturing</SelectItem>
                      <SelectItem value="saas">SaaS / Digital</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="team-size">Team Size</Label>
                  <Select
                    value={form.teamSize}
                    onValueChange={(value) => updateField('teamSize', value)}
                  >
                    <SelectTrigger id="team-size">
                      <SelectValue placeholder="Select team size" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1-5">1 - 5 people</SelectItem>
                      <SelectItem value="6-20">6 - 20 people</SelectItem>
                      <SelectItem value="21-50">21 - 50 people</SelectItem>
                      <SelectItem value="51-200">51 - 200 people</SelectItem>
                      <SelectItem value="200+">200+ people</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sales-channel">Primary Sales Channel</Label>
                  <Select
                    value={form.salesChannel}
                    onValueChange={(value) => updateField('salesChannel', value)}
                  >
                    <SelectTrigger id="sales-channel">
                      <SelectValue placeholder="Select primary channel" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="shopify">Shopify</SelectItem>
                      <SelectItem value="amazon">Amazon</SelectItem>
                      <SelectItem value="woocommerce">WooCommerce</SelectItem>
                      <SelectItem value="omnichannel">Omnichannel</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="billing-email">Billing / Support Email</Label>
                  <Input
                    id="billing-email"
                    type="email"
                    value={form.billingEmail}
                    onChange={(e) => updateField('billingEmail', e.target.value)}
                    placeholder="billing@acme.com"
                    aria-invalid={!!fieldErrors.billingEmail}
                    className={fieldErrors.billingEmail ? 'border-destructive focus-visible:ring-destructive' : ''}
                  />
                  {fieldErrors.billingEmail && (
                    <p className="text-xs text-destructive">{fieldErrors.billingEmail}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="country">Country</Label>
                  <Select
                    value={form.country}
                    onValueChange={(value) => updateField('country', value)}
                  >
                    <SelectTrigger id="country">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      {countryOptions.map((c) => (
                        <SelectItem key={c.name} value={c.name}>
                          <span className="inline-flex items-center gap-2">
                            <CountryFlag code={c.code} />
                            <span>{c.name}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vat-gst">VAT / GST Number</Label>
                  <Input
                    id="vat-gst"
                    value={form.vatGst}
                    onChange={(e) => updateField('vatGst', e.target.value)}
                    placeholder="e.g., 22AAAAA0000A1Z5"
                    aria-invalid={!!fieldErrors.vatGst}
                    className={fieldErrors.vatGst ? 'border-destructive focus-visible:ring-destructive' : ''}
                  />
                  {fieldErrors.vatGst && (
                    <p className="text-xs text-destructive">{fieldErrors.vatGst}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="city-address">City / Business Address</Label>
                  <Input
                    id="city-address"
                    value={form.cityAddress}
                    onChange={(e) => updateField('cityAddress', e.target.value)}
                    placeholder="e.g., Bengaluru, Karnataka"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-4 border-t border-border/50">
                {isDirty && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setForm(savedSnapshot);
                      setFieldErrors({});
                    }}
                    disabled={isUpdating}
                    className="rounded-md"
                  >
                    Reset
                  </Button>
                )}
                <Button type="submit" disabled={isUpdating} className="rounded-md">
                  {isUpdating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Profile
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>

      {/* Avatar Picker Modal */}
      <Dialog open={isAvatarModalOpen} onOpenChange={setIsAvatarModalOpen}>
        <DialogContent className="sm:max-w-md rounded-lg">
          <DialogHeader>
            <DialogTitle>Customize Profile Portrait</DialogTitle>
            <DialogDescription>
              Upload your own photo or pick a Notionist portrait matching your workspace.
            </DialogDescription>
          </DialogHeader>

          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarChange}
            className="hidden"
          />

          <div className="space-y-5 pt-2">
            <div className="grid grid-cols-3 gap-3">
              {PRESET_AVATARS.map((preset) => {
                const isSelected = effectiveAvatar === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyAvatar(preset.url, `Switched portrait to ${preset.label}.`)}
                    className={cn(
                      'relative flex flex-col items-center gap-2 rounded-lg border p-3 transition-colors',
                      isSelected
                        ? 'border-blue-600 bg-blue-600/5 ring-2 ring-blue-600/20'
                        : 'border-border/70 hover:bg-muted/50'
                    )}
                  >
                    <Avatar className="h-14 w-14">
                      <AvatarImage src={preset.url} alt={preset.label} />
                      <AvatarFallback>{preset.label[0]}</AvatarFallback>
                    </Avatar>
                    <span className="text-xs font-medium">{preset.label}</span>
                    {isSelected && (
                      <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-border/60">
              <Button
                type="button"
                className="flex-1 rounded-md"
                onClick={() => avatarInputRef.current?.click()}
                disabled={isUpdating}
              >
                <Upload className="h-4 w-4" />
                Upload Photo
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleResetAvatar}
                disabled={isUpdating}
                className="rounded-md"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Default
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center p-8">Loading Profile...</div>}>
      <ProfileContent />
    </Suspense>
  );
}
