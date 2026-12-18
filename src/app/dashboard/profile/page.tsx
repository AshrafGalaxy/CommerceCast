'use client';

import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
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
import { Loader2, Upload } from 'lucide-react';

function ProfileContent() {
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null | undefined>('');
  const [companyName, setCompanyName] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [country, setCountry] = useState('');
  const [vatGst, setVatGst] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const syncStateFromUser = useCallback(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      const savedAvatar =
        typeof window !== 'undefined'
          ? window.localStorage.getItem(`commercecast_avatar_${user.uid}`)
          : null;
      setAvatarUrl(savedAvatar || user.photoURL);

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
            if (!snap.exists()) return;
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
  }, [user, isUserLoading, firestore]);

  useEffect(() => {
    syncStateFromUser();
  }, [syncStateFromUser]);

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
        setAvatarUrl(dataUrl);
        window.localStorage.setItem(`commercecast_avatar_${user.uid}`, dataUrl);
        window.dispatchEvent(new Event('commercecast:profile-updated'));
        toast({
          title: 'Avatar Updated',
          description: 'Your profile picture has been updated.',
        });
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
        title: 'Not Authenticated',
        description: 'You must be logged in to update your profile.',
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
        description: 'There was an error updating your profile.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user || !auth?.currentUser) return;
    setIsUpdating(true);
    try {
      await updateProfile(auth.currentUser, { photoURL: '' });
      window.localStorage.removeItem(`commercecast_avatar_${user.uid}`);
      setAvatarUrl(null);
      window.dispatchEvent(new Event('commercecast:profile-updated'));
      toast({
        title: 'Avatar Removed',
        description: 'Your profile picture has been removed.',
      });
    } catch (error) {
      console.error('Avatar removal error:', error);
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: 'There was an error removing your avatar.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const getAvatarFallback = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  }

  if (isUserLoading) {
    return (
      <div className="flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold md:text-3xl font-headline">
        Business Profile
      </h1>

      <Card>
        <CardHeader>
          <CardTitle>Account &amp; Organization Details</CardTitle>
          <CardDescription>
            Manage your business information and personal details.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleProfileUpdate} className="space-y-6">
            <div className="flex items-center space-x-4">
              <Avatar className="h-20 w-20">
                <AvatarImage
                  src={avatarUrl || ''}
                  alt="User Avatar"
                />
                <AvatarFallback>{getAvatarFallback(displayName)}</AvatarFallback>
              </Avatar>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <Button
                variant="outline"
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={isUpdating}
              >
                <Upload className="h-4 w-4" />
                Change Avatar
              </Button>
              <Button variant="ghost" type="button" onClick={handleRemoveAvatar} disabled={isUpdating}>
                Remove
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                />
              </div>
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
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="vat-gst">VAT/GST Number</Label>
                <Input
                  id="vat-gst"
                  value={vatGst}
                  onChange={(e) => setVatGst(e.target.value)}
                  placeholder="e.g., 22AAAAA0000A1Z5"
                />
              </div>
            </div>
            <Button type="submit" disabled={isUpdating}>
              {isUpdating && <Loader2 className=" h-4 w-4 animate-spin" />}
              Update Profile
            </Button>
          </form>
        </CardContent>
      </Card>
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
