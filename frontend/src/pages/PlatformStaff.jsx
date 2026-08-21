import React, { useCallback, useEffect, useState } from "react";
import { db } from "@/api/adapter";
import { useAuth } from "@/lib/AuthContext";
import { Briefcase, Loader2, UserPlus, ShieldOff } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

// Kept in sync with PlatformRole in backend lib/auth.ts.
const PLATFORM_ROLES = [
  { value: "super_admin", label: "Super Admin" },
  { value: "support_admin", label: "Support Admin" },
  { value: "support_agent", label: "Support Agent" },
  { value: "finance_admin", label: "Finance Admin" },
  { value: "hr_admin", label: "HR Admin" },
  { value: "ops_admin", label: "Operations Admin" },
  { value: "compliance_admin", label: "Compliance Admin" },
];

const roleLabel = (value) => PLATFORM_ROLES.find((r) => r.value === value)?.label || value || "platform user";

export default function PlatformStaff() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canManage = user?.platformRole === "super_admin";

  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [platformRole, setPlatformRole] = useState("support_agent");
  const [assigning, setAssigning] = useState(false);
  const [busyUid, setBusyUid] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await db.functions.invoke("listPlatformStaff");
      setStaff(res.staff || []);
    } catch (e) {
      toast({ title: "Failed to load staff", description: toUserMessage(e), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      toast({ title: "Email is required", variant: "destructive" });
      return;
    }
    setAssigning(true);
    try {
      await db.functions.invoke("setPlatformRole", { email: email.trim(), platformRole });
      toast({ title: "Platform role assigned", description: `${email.trim()} → ${roleLabel(platformRole)}` });
      setEmail("");
      await load();
    } catch (err) {
      toast({ title: "Could not assign role", description: toUserMessage(err), variant: "destructive" });
    } finally {
      setAssigning(false);
    }
  };

  const handleRevoke = async (member) => {
    setBusyUid(member.uid);
    try {
      await db.functions.invoke("revokePlatformRole", { uid: member.uid });
      toast({ title: "Platform access revoked", description: member.email || member.uid });
      await load();
    } catch (err) {
      toast({ title: "Could not revoke access", description: toUserMessage(err), variant: "destructive" });
    } finally {
      setBusyUid(null);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Briefcase className="w-6 h-6 text-primary" /> Internal Staff</h1>
        <p className="text-sm text-muted-foreground mt-1">Platform-side staff identities and role assignments.</p>
      </div>

      {canManage ? (
        <Card className="p-6">
          <h2 className="font-semibold mb-1 flex items-center gap-2"><UserPlus className="w-4 h-4" /> Assign platform role</h2>
          <p className="text-sm text-muted-foreground mb-4">
            The person must already have a Kubia account. Assigning a role grants access to this operations console.
          </p>
          <form onSubmit={handleAssign} className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="staff-email">Email</Label>
              <Input
                id="staff-email"
                type="email"
                placeholder="person@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:w-56">
              <Label>Role</Label>
              <Select value={platformRole} onValueChange={setPlatformRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PLATFORM_ROLES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={assigning}>
              {assigning ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
              Assign
            </Button>
          </form>
        </Card>
      ) : null}

      <div className="grid gap-4">
        {staff.map((member) => {
          const isSelf = member.uid === user?.id;
          return (
            <Card key={member.uid} className="p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium">
                  {member.fullName || member.email || member.uid}
                  {isSelf ? <span className="ml-2 text-xs text-muted-foreground">(you)</span> : null}
                </div>
                <div className="text-sm text-muted-foreground">{member.email || "No email recorded"}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{roleLabel(member.platformRole)}</Badge>
                <Badge variant="outline">{member.role || "admin"}</Badge>
                {canManage && !isSelf ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    disabled={busyUid === member.uid}
                    onClick={() => handleRevoke(member)}
                  >
                    {busyUid === member.uid ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldOff className="w-4 h-4" />}
                    <span className="ml-1">Revoke</span>
                  </Button>
                ) : null}
              </div>
            </Card>
          );
        })}
        {staff.length === 0 ? <Card className="p-8 text-center text-sm text-muted-foreground">No platform staff records yet.</Card> : null}
      </div>
    </div>
  );
}
