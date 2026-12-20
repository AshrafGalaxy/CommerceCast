'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useUser, useAuth, useFirestore } from '@/firebase';
import { updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Building2, Loader2, RotateCcw, Upload, User as UserIcon } from 'lucide-react';
import { PRESET_AVATARS, getDefaultAvatarUrl } from '@/lib/avatars';
import { cn } from '@/lib/utils';

function ProfileContent() {
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [country, setCountry] = useState('');
  const [vatGst, setVatGst] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const syncId = window.setTimeout(() => {
      if (!active) return;
      if (user) {
        setDisplayName(user.displayName || '');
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
              setCompanyName(parsed.companyName || '');
              setCompanyWebsite(parsed.companyWebsite || '');
              setIndustry(parsed.industry || '');
              setCountry(parsed.country || '');
              setVatGst(parsed.vatGst || '');
            } catch {
              // ignore malformed saved profile
            }
          }
        }
        if (firestore) {
          getDoc(doc(firestore, 'users', user.uid))
            .then((snap) => {
              if (!active || !snap.exists()) return;
              const data = snap.data();
              if (data.displayName) setDisplayName(String(data.displayName));
              if (data.companyName) setCompanyName(String(data.companyName));
              if (data.companyWebsite) setCompanyWebsite(String(data.companyWebsite));
              if (data.industry) setIndustry(String(data.industry));
              if (data.country) setCountry(String(data.country));
              if (data.vatGst) setVatGst(String(data.vatGst));
            })
            .catch(() => {
              // Firestore rules/network fallback: localStorage state remains active
            });
        }
      } else if (!isUserLoading) {
        setDisplayName('');
        setAvatarUrl(null);
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(syncId);
    };
  }, [user, isUserLoading, firestore]);

  const applyAvatar = (dataUrl: string, description: string) => {
    if (!user) return;
    setAvatarUrl(dataUrl);
    window.localStorage.setItem(`commercecast_avatar_${user.uid}`, dataUrl);
    window.dispatchEvent(new Event('commercecast:profile-updated'));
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
        applyAvatar(dataUrl, 'Your profile picture has been updated.');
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

    setIsUpdating(true);
    try {
      await updateProfile(auth.currentUser, {
        displayName: displayName.trim(),
      });

      if (typeof window !== 'undefined') {
        const payload = {
          companyName: companyName.trim(),
          companyWebsite: companyWebsite.trim(),
          industry,
          country: country.trim(),
          vatGst: vatGst.trim(),
        };
        window.localStorage.setItem(`commercecast_profile_${user.uid}`, JSON.stringify(payload));
        if (payload.companyName) {
          window.localStorage.setItem('companyName', payload.companyName);
        }
        window.dispatchEvent(new Event('commercecast:profile-updated'));

        if (firestore) {
          setDoc(
            doc(firestore, 'users', user.uid),
            {
              uid: user.uid,
              displayName: displayName.trim(),
              ...payload,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {
            // Keep localStorage persistence if Firestore write is offline/unprovisioned
          });
        }
      }

      toast({
        title: 'Profile Updated',
        description: 'Your personal and company details have been saved.',
      });

      const isOnboarding = searchParams.get('onboarding') === 'true';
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
      await updateProfile(auth.currentUser, { photoURL: '' });
      window.localStorage.removeItem(`commercecast_avatar_${user.uid}`);
      const defaultPeep = getDefaultAvatarUrl(user.uid || user.email);
      setAvatarUrl(defaultPeep);
      window.dispatchEvent(new Event('commercecast:profile-updated'));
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

  const getAvatarFallback = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  if (isUserLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const effectiveAvatar = avatarUrl || getDefaultAvatarUrl(user?.uid || user?.email);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight font-headline">
          Account &amp; Organization
        </h1>
        <p className="text-sm text-muted-foreground">
          Customize your workspace identity, organization details, and tax registration.
        </p>
      </div>

      <form onSubmit={handleProfileUpdate} className="space-y-6">
        {/* Identity & Avatar Card */}
        <Card className="rounded-lg border-border/70">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
                <UserIcon className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">Personal Identity</CardTitle>
                <CardDescription>
                  Upload a photo or choose a human portrait for your workspace profile.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-border/60 bg-muted/25 p-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16 border border-border/80 shadow-sm">
                  <AvatarImage src={effectiveAvatar} alt="User Avatar" />
                  <AvatarFallback>{getAvatarFallback(displayName)}</AvatarFallback>
                </Avatar>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    {displayName || 'Workspace Owner'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {user?.email || 'Not signed in'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUpdating}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Change Avatar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={handleResetAvatar}
                  disabled={isUpdating}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Default
                </Button>
              </div>
            </div>

            {/* Human Peep Preset Selector */}
            <div className="space-y-2.5">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                Preset Portraits
              </Label>
              <div className="flex flex-wrap items-center gap-2.5">
                {PRESET_AVATARS.map((preset) => {
                  const isSelected = effectiveAvatar === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyAvatar(preset.url, `Switched portrait to ${preset.label}.`)}
                      title={`Use ${preset.label} portrait`}
                      className={cn(
                        'group relative rounded-full p-0.5 border-2 transition-colors',
                        isSelected
                          ? 'border-blue-600 ring-2 ring-blue-600/20'
                          : 'border-transparent hover:border-border'
                      )}
                    >
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={preset.url} alt={preset.label} />
                        <AvatarFallback>{preset.label[0]}</AvatarFallback>
                      </Avatar>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border/50">
              <div className="space-y-2">
                <Label htmlFor="name">Owner Name</Label>
                <Input
                  id="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your Name"
                />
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
            </div>
          </CardContent>
        </Card>

        {/* Organization Card */}
        <Card className="rounded-lg border-border/70">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">Organization Details</CardTitle>
                <CardDescription>
                  Used across executive reports, workspace headers, and tax summaries.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="company-name">Company Name</Label>
                <Input
                  id="company-name"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g., Acme Innovations"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company-website">Company Website</Label>
                <Input
                  id="company-website"
                  value={companyWebsite}
                  onChange={(e) => setCompanyWebsite(e.target.value)}
                  placeholder="e.g., https://acme.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="business-industry">Business Industry</Label>
                <Select value={industry} onValueChange={setIndustry}>
                  <SelectTrigger id="business-industry">
                    <SelectValue placeholder="Select an industry" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ecommerce">E-commerce</SelectItem>
                    <SelectItem value="retail">Retail</SelectItem>
                    <SelectItem value="manufacturing">Manufacturing</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="country">Country</Label>
                <Input
                  id="country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g., India"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vat-gst">VAT / GST Number</Label>
                <Input
                  id="vat-gst"
                  value={vatGst}
                  onChange={(e) => setVatGst(e.target.value)}
                  placeholder="e.g., 22AAAAA0000A1Z5"
                />
              </div>
            </div>

            <div className="flex items-center justify-end pt-4 border-t border-border/50">
              <Button type="submit" disabled={isUpdating}>
                {isUpdating && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Profile
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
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
