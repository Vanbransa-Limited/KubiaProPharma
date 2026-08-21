import React, { useEffect, useRef, useState } from 'react';
import { Building2, Loader2, ShieldCheck, Check, X, Tag } from 'lucide-react';
import { db } from "@/api/adapter";
import { refreshClaims } from '@/api/firebase';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toUserMessage } from "@/lib/errors";

export default function UserNotRegisteredError() {
  const { user, logout } = useAuth();
  const [organizationName, setOrganizationName] = useState('');
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  // null = not checked yet, otherwise { valid, marketerName }
  const [referral, setReferral] = useState(null);
  const [checking, setChecking] = useState(false);
  const checkSeq = useRef(0);

  /*
   * Validate as they type, debounced. A code is read off a card or a WhatsApp message
   * and mistyped often, so telling them at the field beats failing the whole signup on
   * submit. The sequence guard drops out-of-order replies — without it a slow response
   * for an earlier prefix can overwrite the result for what is now in the box.
   */
  useEffect(() => {
    const code = referralCode.trim();
    if (code.length < 3) { setReferral(null); setChecking(false); return; }

    const seq = ++checkSeq.current;
    setChecking(true);
    const t = setTimeout(async () => {
      try {
        const res = await db.functions.invoke('validateReferralCode', { code });
        if (seq === checkSeq.current) setReferral(res);
      } catch {
        if (seq === checkSeq.current) setReferral({ valid: false });
      } finally {
        if (seq === checkSeq.current) setChecking(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [referralCode]);

  const handleSetup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await db.functions.invoke('bootstrapOrganization', {
        organizationName,
        fullName,
        referralCode: referralCode.trim() || undefined,
      });
      await refreshClaims();
      window.location.href = '/dashboard';
    } catch (err) {
      setError(toUserMessage(err, 'Could not complete setup'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-card border rounded-xl shadow-sm p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 text-primary mb-4">
            <Building2 className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold">Set up your pharmacy</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Finish one quick step to start your 7-day premium trial.
          </p>
        </div>

        <form onSubmit={handleSetup} className="space-y-4">
          {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
          <div>
            <Label>Your Name</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Jane Doe" required />
          </div>
          <div>
            <Label>Pharmacy Name</Label>
            <Input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="Sunrise Pharmacy" required />
          </div>

          <div>
            <Label className="flex items-center gap-1.5">
              Marketer referral code
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <div className="relative">
              <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="e.g. JANE-KE01"
                autoCapitalize="characters"
                spellCheck={false}
                className="pl-9 pr-9 uppercase"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {checking && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                {!checking && referral?.valid && <Check className="w-4 h-4 text-success" />}
                {!checking && referral && !referral.valid && <X className="w-4 h-4 text-danger" />}
              </span>
            </div>
            {!checking && referral?.valid && (
              <p className="mt-1 text-xs text-success">
                Referred by {referral.marketerName || 'a Kubia marketer'}.
              </p>
            )}
            {!checking && referral && !referral.valid && (
              <p className="mt-1 text-xs text-danger">
                We don't recognise that code. Leave it blank if you don't have one.
              </p>
            )}
          </div>

          <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <ShieldCheck className="w-4 h-4 text-primary" />
              What happens next
            </div>
            <p className="mt-2">We will create your pharmacy workspace, make you the first admin, and activate a 7-day premium trial automatically.</p>
          </div>

          <Button type="submit" className="w-full" disabled={loading || checking || (!!referralCode.trim() && referral && !referral.valid)}>
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating workspace...</> : 'Start 7-day premium trial'}
          </Button>
        </form>

        <Button variant="ghost" className="w-full mt-3" onClick={() => logout()}>
          Use a different account
        </Button>
      </div>
    </div>
  );
}
