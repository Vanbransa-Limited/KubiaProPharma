import React, { useCallback, useEffect, useState } from "react";
import { db } from "@/api/adapter";
import { Megaphone, Loader2, Plus, Copy, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";
import moment from "moment";

const emptyForm = { code: "", marketerName: "", marketerEmail: "", marketerPhone: "", notes: "" };

/**
 * Marketers and their referral codes.
 *
 * A code is handed to a marketer, typed by the pharmacy during onboarding, and stamped
 * onto the organization — which is what makes the signup attributable. Counts here are
 * recomputed server-side from organizations rather than read off a counter, so a
 * signup that failed midway can never inflate someone's number.
 */
export default function PlatformMarketers() {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [busyCode, setBusyCode] = useState(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const res = await db.functions.invoke("listReferralCodes");
      setCodes(res?.codes || []);
    } catch (e) {
      toast({ title: "Couldn't load referral codes", description: toUserMessage(e, ""), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (!form.code.trim() || !form.marketerName.trim()) {
      toast({ title: "Code and marketer name are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await db.functions.invoke("createReferralCode", {
        code: form.code.trim(),
        marketerName: form.marketerName.trim(),
        marketerEmail: form.marketerEmail.trim() || undefined,
        marketerPhone: form.marketerPhone.trim() || undefined,
        notes: form.notes.trim() || undefined,
      });
      toast({ title: "Referral code created", variant: "success" });
      setShowAdd(false);
      setForm(emptyForm);
      load();
    } catch (e) {
      toast({ title: "Couldn't create the code", description: toUserMessage(e, ""), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (row) => {
    const next = row.status === "active" ? "disabled" : "active";
    setBusyCode(row.code);
    try {
      await db.functions.invoke("setReferralCodeStatus", { code: row.code, status: next });
      // Disabling stops new signups; organizations already attributed keep their code.
      toast({ title: next === "active" ? "Code re-enabled" : "Code disabled", variant: "success" });
      load();
    } catch (e) {
      toast({ title: "Couldn't update the code", description: toUserMessage(e, ""), variant: "destructive" });
    } finally {
      setBusyCode(null);
    }
  };

  const copy = (code) => {
    navigator.clipboard?.writeText(code);
    toast({ title: `Copied ${code}`, variant: "success" });
  };

  const filtered = codes.filter((c) =>
    (!statusFilter.length || statusFilter.includes(c.status)) &&
    (!search ||
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      c.marketer_name?.toLowerCase().includes(search.toLowerCase())),
  );

  const totalSignups = codes.reduce((n, c) => n + (c.signups || 0), 0);
  const totalActive = codes.reduce((n, c) => n + (c.active_subscriptions || 0), 0);

  if (loading) {
    return <div className="flex items-center justify-center h-[60vh]"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <PageHeader title="Marketers" subtitle="Referral codes, and the pharmacies each marketer has brought in.">
        <Button className="gap-2" onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4" /> New code
        </Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Referral codes", value: codes.length, icon: Megaphone, chip: "bg-primary/10 text-primary" },
        { label: "Pharmacies referred", value: totalSignups, icon: Plus, chip: "bg-success/10 text-success" },
        { label: "On a paid or trial plan", value: totalActive, icon: Power, chip: "bg-warning/10 text-warning" },
      ]} />

      <DataTable
        rows={filtered}
        rowKey={(c) => c.code}
        filterTitle="Filter marketers"
        search={
          <Input
            placeholder="Search code or marketer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
        columns={[
          {
            key: "code",
            header: "Code",
            className: "font-mono text-xs font-semibold",
            render: (c) => (
              <button onClick={() => copy(c.code)} className="inline-flex items-center gap-1.5 hover:text-primary" title="Copy">
                {c.code} <Copy className="w-3 h-3 opacity-60" />
              </button>
            ),
          },
          { key: "marketer", header: "Marketer", grow: true, className: "font-medium", render: (c) => c.marketer_name || "—" },
          { key: "contact", header: "Contact", className: "text-muted-foreground", render: (c) => c.marketer_email || c.marketer_phone || "—" },
          { key: "signups", header: "Referred", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (c) => c.signups || 0 },
          { key: "active", header: "Paid / trial", headClassName: "text-right", className: "text-right tabular-nums text-success", render: (c) => c.active_subscriptions || 0 },
          {
            key: "status",
            header: "Status",
            render: (c) => <Pill tone={c.status === "active" ? "success" : "muted"}>{c.status}</Pill>,
            filter: {
              label: "Status",
              values: statusFilter,
              onValuesChange: setStatusFilter,
              options: facetOptions(codes, (c) => c.status),
            },
          },
          { key: "created", header: "Created", className: "text-muted-foreground text-xs", render: (c) => (c.createdAt ? moment(c.createdAt).format("DD MMM YYYY") : "—") },
          {
            key: "actions",
            header: "",
            headClassName: "text-right",
            className: "text-right",
            render: (c) => (
              <Button
                size="sm"
                variant="outline"
                disabled={busyCode === c.code}
                onClick={() => toggleStatus(c)}
                className="gap-1.5"
              >
                {busyCode === c.code ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                {c.status === "active" ? "Disable" : "Enable"}
              </Button>
            ),
          },
        ]}
        renderCard={(c) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold truncate">{c.marketer_name || "—"}</p>
              <p className="font-mono text-[12px] text-muted-foreground">{c.code}</p>
              <p className="text-[11.5px] text-muted-foreground truncate">{c.marketer_email || c.marketer_phone || "—"}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-bold tabular-nums">{c.signups || 0}</p>
              <Pill tone={c.status === "active" ? "success" : "muted"}>{c.status}</Pill>
            </div>
          </div>
        )}
        empty={
          <div className="p-10 text-center text-muted-foreground">
            <Megaphone className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No referral codes yet. Create one to start attributing signups.</p>
          </div>
        }
      />

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent>
          <DialogHeader><DialogTitle>New referral code</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs">Code *</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="JANE-KE01"
                className="uppercase font-mono"
              />
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                Letters, numbers and dashes. This is what the pharmacy types at signup.
              </p>
            </div>
            <div>
              <Label className="text-xs">Marketer name *</Label>
              <Input value={form.marketerName} onChange={(e) => setForm({ ...form, marketerName: e.target.value })} placeholder="Jane Wanjiru" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Email</Label>
                <Input value={form.marketerEmail} onChange={(e) => setForm({ ...form, marketerEmail: e.target.value })} placeholder="jane@example.com" />
              </div>
              <div>
                <Label className="text-xs">Phone</Label>
                <Input value={form.marketerPhone} onChange={(e) => setForm({ ...form, marketerPhone: e.target.value })} placeholder="0712 345 678" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Notes</Label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Region, team, campaign…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button onClick={create} disabled={saving}>
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating…</> : "Create code"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
