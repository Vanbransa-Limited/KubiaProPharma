import React, { useEffect, useState } from "react";
import { Shield, Loader2, Save } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/AuthContext";
import { db } from "@/api/adapter";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

export default function PlatformSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canManage = user?.platformRole === "super_admin";

  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await db.functions.invoke("getPlatformSettings");
        setSettings(res.settings);
      } catch (e) {
        toast({ title: "Failed to load settings", description: toUserMessage(e), variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [toast]);

  const update = (key, value) => setSettings((prev) => ({ ...prev, [key]: value }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await db.functions.invoke("updatePlatformSettings", {
        support_email: settings.support_email || "",
        billing_email: settings.billing_email || "",
        default_trial_days: Number(settings.default_trial_days) || 0,
        signups_enabled: !!settings.signups_enabled,
        announcement: settings.announcement || "",
      });
      setSettings(res.settings);
      toast({ title: "Platform settings saved" });
    } catch (err) {
      toast({ title: "Could not save settings", description: toUserMessage(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Shield className="w-6 h-6 text-primary" /> Platform Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">Platform identity and global operator configuration.</p>
      </div>

      <Card className="p-6 space-y-2">
        <div className="font-medium">{user?.full_name || "Platform user"}</div>
        <div className="text-sm text-muted-foreground">{user?.email}</div>
        <div className="text-sm text-muted-foreground">Platform role: {user?.platformRole || "none"}</div>
        <div className="text-sm text-muted-foreground">Scoped org: {user?.orgId || "none"}</div>
      </Card>

      <form onSubmit={handleSave}>
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="font-semibold">Global configuration</h2>
            <p className="text-sm text-muted-foreground">
              {canManage ? "Applies across every tenant and the self-serve signup flow." : "Read-only — requires super admin to edit."}
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="support-email">Support email</Label>
              <Input
                id="support-email"
                type="email"
                placeholder="support@kubia.app"
                value={settings?.support_email || ""}
                onChange={(e) => update("support_email", e.target.value)}
                disabled={!canManage}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="billing-email">Billing email</Label>
              <Input
                id="billing-email"
                type="email"
                placeholder="billing@kubia.app"
                value={settings?.billing_email || ""}
                onChange={(e) => update("billing_email", e.target.value)}
                disabled={!canManage}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trial-days">Default trial length (days)</Label>
              <Input
                id="trial-days"
                type="number"
                min={0}
                max={90}
                value={settings?.default_trial_days ?? 7}
                onChange={(e) => update("default_trial_days", e.target.value)}
                disabled={!canManage}
              />
              <p className="text-xs text-muted-foreground">Applied to new self-serve organizations.</p>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <Label htmlFor="signups">Self-serve signups</Label>
                <p className="text-xs text-muted-foreground">Allow new pharmacies to create their own org.</p>
              </div>
              <Switch
                id="signups"
                checked={!!settings?.signups_enabled}
                onCheckedChange={(v) => update("signups_enabled", v)}
                disabled={!canManage}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="announcement">Announcement banner</Label>
            <Textarea
              id="announcement"
              placeholder="Optional message surfaced to operators."
              value={settings?.announcement || ""}
              onChange={(e) => update("announcement", e.target.value)}
              disabled={!canManage}
              rows={2}
            />
          </div>

          {canManage ? (
            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Save changes
              </Button>
            </div>
          ) : null}
        </Card>
      </form>
    </div>
  );
}
