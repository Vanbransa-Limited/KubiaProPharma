import React, { useCallback, useEffect, useRef, useState } from "react";
import { db } from "@/api/adapter";
import { useAuth } from "@/lib/AuthContext";
import { Users, UserPlus, Loader2, Trash2, Copy, ShieldCheck, Camera, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

const ROLES = [
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "pharmacist", label: "Pharmacist" },
  { value: "cashier", label: "Cashier" },
];
const roleLabel = (v) => ROLES.find((r) => r.value === v)?.label || v || "—";
const roleTone = (v) => ({
  admin: "bg-primary/10 text-primary",
  manager: "bg-warning/10 text-warning",
  pharmacist: "bg-success/10 text-success",
  cashier: "bg-secondary text-foreground",
}[v] || "bg-secondary text-foreground");

const initials = (s) => (s || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("");

export default function Staff() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phoneNo, setPhoneNo] = useState("");
  const [role, setRole] = useState("cashier");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [inviting, setInviting] = useState(false);
  const [busyUid, setBusyUid] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [orgOwnerUid, setOrgOwnerUid] = useState(null);
  const fileRef = useRef(null);

  const pickPhoto = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast({ title: "Choose an image file", variant: "destructive" }); return; }
    if (f.size > 5 * 1024 * 1024) { toast({ title: "Image too large", description: "Keep it under 5 MB.", variant: "destructive" }); return; }
    setPhotoFile(f);
    setPhotoPreview(URL.createObjectURL(f));
  };
  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, org] = await Promise.all([
        db.entities.User.list(),
        user?.orgId ? db.entities.Organization.get(user.orgId).catch(() => null) : Promise.resolve(null),
      ]);
      setMembers((list || []).filter((m) => m.status !== "removed"));
      setOrgOwnerUid(org?.owner_uid || null);
      setIsOwner(!!org && org.owner_uid === user?.id);
    } catch (e) {
      toast({ title: "Couldn't load staff", description: toUserMessage(e), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast, user?.orgId, user?.id]);

  useEffect(() => { load(); }, [load]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim()) { toast({ title: "Email is required", variant: "destructive" }); return; }
    setInviting(true);
    try {
      // Upload the profile photo first (org-scoped Storage), then invite.
      let photoUrl;
      if (photoFile) {
        const up = await db.integrations.Core.UploadFile({ file: photoFile });
        photoUrl = up.file_url;
      }
      const res = await db.functions.invoke("inviteStaff", {
        email: email.trim(),
        role,
        fullName: fullName.trim() || undefined,
        phone: phoneNo.trim() || undefined,
        photoUrl,
      });
      if (res.inviteLink) {
        toast({
          title: "Invited — share this set-password link",
          description: "Email isn't configured locally. Copy the link from the row below.",
        });
        setMembers((prev) => [{ id: res.uid, email: res.email, role: res.role, full_name: fullName.trim() || null, phone: phoneNo.trim() || null, photo_url: photoUrl || null, status: "active", _inviteLink: res.inviteLink }, ...prev.filter((m) => m.id !== res.uid)]);
      } else {
        toast({ title: "Invitation sent", description: `${res.email} · ${roleLabel(res.role)}` });
        await load();
      }
      setEmail(""); setFullName(""); setPhoneNo(""); clearPhoto();
    } catch (err) {
      toast({ title: "Could not invite", description: toUserMessage(err), variant: "destructive" });
    } finally {
      setInviting(false);
    }
  };

  const changeRole = async (member, nextRole) => {
    if (nextRole === member.role) return;
    setBusyUid(member.id);
    try {
      await db.functions.invoke("setUserRole", { targetUid: member.id, role: nextRole });
      toast({ title: "Role updated", description: `${member.email} → ${roleLabel(nextRole)}` });
      await load();
    } catch (err) {
      toast({ title: "Could not change role", description: toUserMessage(err), variant: "destructive" });
    } finally {
      setBusyUid(null);
    }
  };

  const removeMember = async (member) => {
    setBusyUid(member.id);
    try {
      await db.functions.invoke("removeStaff", { targetUid: member.id });
      toast({ title: "Access removed", description: member.email });
      await load();
    } catch (err) {
      toast({ title: "Could not remove", description: toUserMessage(err), variant: "destructive" });
    } finally {
      setBusyUid(null);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-[60vh]"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2"><Users className="w-6 h-6 text-primary" /> Staff</h1>
        <p className="text-sm text-muted-foreground mt-1">Invite your team and set what each person can access. A role is their access.</p>
      </div>

      <Card className="p-6">
        <h2 className="font-bold mb-1 flex items-center gap-2"><UserPlus className="w-4 h-4 text-primary" /> Invite a team member</h2>
        <p className="text-sm text-muted-foreground mb-4">They'll get a link to set their password, then land in the right place for their role.</p>
        <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-5">
          {/* Profile photo */}
          <div className="flex flex-col items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative w-20 h-20 rounded-2xl border-2 border-dashed hover:border-primary grid place-items-center overflow-hidden bg-secondary/50 transition-colors"
              title="Add a profile photo"
            >
              {photoPreview
                ? <img src={photoPreview} alt="Profile preview" className="w-full h-full object-cover" />
                : <Camera className="w-6 h-6 text-muted-foreground" />}
            </button>
            {photoPreview ? (
              <button type="button" onClick={clearPhoto} className="text-[11px] font-semibold text-muted-foreground hover:text-danger inline-flex items-center gap-1">
                <X className="w-3 h-3" /> Remove
              </button>
            ) : (
              <span className="text-[11px] text-muted-foreground">Photo (optional)</span>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickPhoto} />
          </div>

          <div className="flex-1 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" placeholder="Jane Doe" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="person@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input id="phone" placeholder="07XX XXX XXX" value={phoneNo} onChange={(e) => setPhoneNo(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Role — this is their access</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={inviting} className="h-10 px-6">
                {inviting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
                {inviting ? "Inviting…" : "Send invite"}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      <div className="space-y-3">
        {members.map((m) => {
          const isSelf = m.id === user?.id;
          return (
            <Card key={m.id} className="p-4 flex flex-wrap items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary grid place-items-center font-bold text-sm flex-shrink-0 overflow-hidden">
                {m.photo_url
                  ? <img src={m.photo_url} alt={m.full_name || m.email} className="w-full h-full object-cover" />
                  : initials(m.full_name || m.email)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold truncate">
                  {m.full_name || m.email}
                  {isSelf && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                </div>
                <div className="text-sm text-muted-foreground truncate">{m.email}{m.phone ? ` · ${m.phone}` : ""}</div>
                {m._inviteLink && (
                  <button
                    onClick={() => { navigator.clipboard?.writeText(m._inviteLink); toast({ title: "Link copied" }); }}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs text-primary font-semibold hover:underline"
                  >
                    <Copy className="w-3 h-3" /> Copy set-password link
                  </button>
                )}
              </div>
              <Badge variant="secondary" className={`${roleTone(m.role)} border-0`}>{roleLabel(m.role)}</Badge>
              {m.id === (orgOwnerUid) && <Badge variant="secondary" className="bg-primary/10 text-primary border-0">Owner</Badge>}
              <div className="flex items-center gap-2">
                {/* Only the owner can re-role/remove, and never their own account. */}
                {isOwner && !isSelf ? (
                  <>
                    <Select value={m.role} onValueChange={(v) => changeRole(m, v)} disabled={busyUid === m.id}>
                      <SelectTrigger className="h-9 w-[140px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-danger" disabled={busyUid === m.id} onClick={() => removeMember(m)} title="Remove access">
                      {busyUid === m.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </Button>
                  </>
                ) : null}
              </div>
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-success" />
        {isOwner
          ? "As the pharmacy owner you can invite staff and change anyone's role — except your own."
          : "You can invite new staff, but only the pharmacy owner can change existing roles or remove members."}
      </p>
    </div>
  );
}
