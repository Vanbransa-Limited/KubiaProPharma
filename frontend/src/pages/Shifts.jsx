import React, { useState, useEffect } from "react";
import { db } from "@/api/adapter";
import { Clock, Play, Square, AlertTriangle, CheckCircle2, ChevronRight, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

const card = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

export default function Shifts() {
  const [shifts, setShifts] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showOpen, setShowOpen] = useState(false);
  const [showClose, setShowClose] = useState(false);
  const [activeShift, setActiveShift] = useState(null);
  const [staff, setStaff] = useState([]);
  const [openForm, setOpenForm] = useState({ cashier_uid: "", cashier_name: "", opening_float: "" });
  const [closeForm, setCloseForm] = useState({ closing_float: "", notes: "" });
  const [closing, setClosing] = useState(false);
  const [viewShift, setViewShift] = useState(null);
  const { toast } = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [s, sl, users] = await Promise.all([
        db.entities.Shift.list("-created_date", 100),
        db.entities.Sale.list("-created_date", 500),
        db.entities.User.list(),
      ]);
      setShifts(s); setSales(sl);
      // Only registered, still-active staff may hold a shift.
      setStaff((users || []).filter((u) => u.status !== "removed"));
      const open = s.find(sh => sh.status === "open");
      setActiveShift(open || null);
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const openShift = async () => {
    try {
      await db.entities.Shift.create({
        cashier_uid: openForm.cashier_uid,
        cashier_name: openForm.cashier_name,
        start_time: new Date().toISOString(),
        opening_float: parseFloat(openForm.opening_float) || 0,
        status: "open",
      });
      toast({ title: "Shift opened" });
      setShowOpen(false);
      setOpenForm({ cashier_uid: "", cashier_name: "", opening_float: "" });
      load();
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
  };

  const computeShiftData = (shift) => {
    const start = moment(shift.start_time);
    const end = shift.end_time ? moment(shift.end_time) : moment();
    // Prefer explicit shift_id link; fall back to time window for legacy sales
    const shiftSales = sales.filter(s => {
      if (s.shift_id) return s.shift_id === shift.id;
      return moment(s.created_date).isSameOrAfter(start) && moment(s.created_date).isSameOrBefore(end);
    });
    const cashSales = shiftSales.filter(s => s.payment_method === "cash").reduce((sum, s) => sum + (s.grand_total || 0), 0);
    const cardSales = shiftSales.filter(s => ["visa", "mastercard", "card", "a_card"].includes(s.payment_method)).reduce((sum, s) => sum + (s.grand_total || 0), 0);
    const mpesaSales = shiftSales.filter(s => s.payment_method === "mpesa").reduce((sum, s) => sum + (s.grand_total || 0), 0);
    const totalSales = shiftSales.reduce((sum, s) => sum + (s.grand_total || 0), 0);
    const expectedCash = (shift.opening_float || 0) + cashSales;
    return { cashSales, cardSales, mpesaSales, totalSales, expectedCash, transactionCount: shiftSales.length, shiftSales };
  };

  const closeShift = async () => {
    setClosing(true);
    try {
      const data = computeShiftData(activeShift);
      const closingFloat = parseFloat(closeForm.closing_float) || 0;
      const variance = closingFloat - data.expectedCash;
      await db.entities.Shift.update(activeShift.id, {
        end_time: new Date().toISOString(),
        closing_float: closingFloat,
        expected_cash: data.expectedCash,
        cash_sales: data.cashSales,
        card_sales: data.cardSales,
        mpesa_sales: data.mpesaSales,
        total_sales: data.totalSales,
        transaction_count: data.transactionCount,
        variance,
        status: "closed",
        notes: closeForm.notes,
      });
      toast({ title: "Shift closed", description: `Variance: KSh ${variance.toLocaleString()}` });
      setShowClose(false);
      setCloseForm({ closing_float: "", notes: "" });
      load();
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    finally { setClosing(false); }
  };

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  const totalShiftSales = shifts.reduce((s, sh) => s + (sh.total_sales || 0), 0);
  const flaggedVariances = shifts.filter(sh => Math.abs(sh.variance || 0) > 100).length;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px]">
      <PageHeader title="Shifts & Cash Drawer" subtitle="Manage cashier shifts and end-of-day reconciliation">
        {activeShift ? (
          <Button variant="destructive" className="gap-2" onClick={() => setShowClose(true)}><Square className="w-4 h-4" /> Close Shift</Button>
        ) : (
          <Button className="gap-2" onClick={() => setShowOpen(true)}><Play className="w-4 h-4" /> Open Shift</Button>
        )}
      </PageHeader>

      <StatStrip items={[
        { label: "Shifts logged", value: shifts.length, icon: Clock, chip: "bg-primary/10 text-primary" },
        { label: "Open shifts", value: activeShift ? 1 : 0, icon: Play, chip: "bg-success/10 text-success" },
        { label: "Total sales", value: `KSh ${totalShiftSales.toLocaleString()}`, icon: Coins, chip: "bg-primary/10 text-primary" },
        { label: "Flagged variances", value: flaggedVariances, icon: AlertTriangle, chip: "bg-warning/10 text-warning" },
      ]} />

      {activeShift && (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
            <span className="text-sm font-semibold">Active Shift — {activeShift.cashier_name}</span>
            <span className="text-xs text-muted-foreground">Started {moment(activeShift.start_time).format("DD MMM YYYY, HH:mm")}</span>
          </div>
          {(() => {
            const data = computeShiftData(activeShift);
            return (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="rounded-xl bg-card border p-3"><p className="text-xs text-muted-foreground">Opening Float</p><p className="text-lg font-bold tabular-nums">KSh {(activeShift.opening_float || 0).toLocaleString()}</p></div>
                <div className="rounded-xl bg-card border p-3"><p className="text-xs text-muted-foreground">Cash Sales</p><p className="text-lg font-bold text-success tabular-nums">KSh {data.cashSales.toLocaleString()}</p></div>
                <div className="rounded-xl bg-card border p-3"><p className="text-xs text-muted-foreground">Card Sales</p><p className="text-lg font-bold tabular-nums">KSh {data.cardSales.toLocaleString()}</p></div>
                <div className="rounded-xl bg-card border p-3"><p className="text-xs text-muted-foreground">Mpesa Sales</p><p className="text-lg font-bold tabular-nums">KSh {data.mpesaSales.toLocaleString()}</p></div>
                <div className="rounded-xl bg-card border p-3"><p className="text-xs text-muted-foreground">Expected Cash</p><p className="text-lg font-bold text-primary tabular-nums">KSh {data.expectedCash.toLocaleString()}</p></div>
              </div>
            );
          })()}
        </div>
      )}

      <div className={`${card} overflow-hidden`}>
        <div className="p-4 border-b"><h3 className="text-sm font-semibold">Shift History</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-secondary/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <th className="p-3 font-semibold">Cashier</th><th className="p-3 font-semibold">Start</th><th className="p-3 font-semibold">End</th>
              <th className="p-3 font-semibold text-right">Opening</th><th className="p-3 font-semibold text-right">Cash Sales</th>
              <th className="p-3 font-semibold text-right">Total</th><th className="p-3 font-semibold text-right">Variance</th><th className="p-3 font-semibold">Txns</th><th className="p-3 font-semibold">Status</th><th></th>
            </tr></thead>
            <tbody>
              {shifts.length === 0 ? <tr><td colSpan={10} className="p-8 text-center text-muted-foreground">No shifts recorded</td></tr> :
                shifts.map(s => (
                  <tr key={s.id} className="border-b last:border-0 hover:bg-background">
                    <td className="p-3 font-medium">{s.cashier_name}</td>
                    <td className="p-3 whitespace-nowrap">{moment(s.start_time).format("DD MMM HH:mm")}</td>
                    <td className="p-3 whitespace-nowrap">{s.end_time ? moment(s.end_time).format("DD MMM HH:mm") : "—"}</td>
                    <td className="p-3 text-right tabular-nums">KSh {(s.opening_float || 0).toLocaleString()}</td>
                    <td className="p-3 text-right tabular-nums">KSh {(s.cash_sales || 0).toLocaleString()}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">KSh {(s.total_sales || 0).toLocaleString()}</td>
                    <td className={`p-3 text-right font-semibold tabular-nums ${Math.abs(s.variance || 0) > 100 ? "text-danger" : "text-success"}`}>
                      {s.variance != null ? `KSh ${s.variance.toLocaleString()}` : "—"}
                    </td>
                    <td className="p-3 tabular-nums">{s.transaction_count || 0}</td>
                    <td className="p-3">{s.status === "open" ? <Pill tone="success">Open</Pill> : <Pill tone="muted">Closed</Pill>}</td>
                    <td className="p-3 text-right">
                      <button onClick={() => setViewShift(s)} className="text-primary hover:underline text-xs flex items-center gap-0.5">View <ChevronRight className="w-3 h-3" /></button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={showOpen} onOpenChange={setShowOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Open New Shift</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Cashier</Label>
              <Select
                value={openForm.cashier_uid}
                onValueChange={(uid) => {
                  const m = staff.find((u) => u.id === uid);
                  setOpenForm({ ...openForm, cashier_uid: uid, cashier_name: m?.full_name || m?.email || "" });
                }}
              >
                <SelectTrigger><SelectValue placeholder={staff.length ? "Select a staff member" : "No staff registered"} /></SelectTrigger>
                <SelectContent>
                  {staff.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.full_name || u.email}{u.role ? ` — ${u.role}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!staff.length && (
                <p className="text-xs text-muted-foreground mt-1">Invite staff on the Staff page before opening a shift.</p>
              )}
            </div>
            <div><Label className="text-xs">Opening Cash Float (KSh)</Label><Input type="number" value={openForm.opening_float} onChange={e => setOpenForm({...openForm, opening_float: e.target.value})} placeholder="e.g. 5000" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setShowOpen(false)}>Cancel</Button><Button onClick={openShift} disabled={!openForm.cashier_uid}>Open Shift</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showClose} onOpenChange={setShowClose}>
        <DialogContent>
          <DialogHeader><DialogTitle>Close Shift — {activeShift?.cashier_name}</DialogTitle></DialogHeader>
          {activeShift && (() => {
            const data = computeShiftData(activeShift);
            return (
              <div className="space-y-3">
                <div className="rounded-xl bg-secondary/60 p-3 text-sm space-y-1">
                  <div className="flex justify-between"><span className="text-muted-foreground">Opening Float</span><span className="tabular-nums">KSh {(activeShift.opening_float || 0).toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Cash Sales</span><span className="tabular-nums">KSh {data.cashSales.toLocaleString()}</span></div>
                  <div className="flex justify-between font-semibold"><span>Expected Cash</span><span className="text-primary tabular-nums">KSh {data.expectedCash.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Total Sales</span><span className="tabular-nums">KSh {data.totalSales.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Transactions</span><span className="tabular-nums">{data.transactionCount}</span></div>
                </div>
                <div><Label className="text-xs">Counted Cash (KSh)</Label><Input type="number" value={closeForm.closing_float} onChange={e => setCloseForm({...closeForm, closing_float: e.target.value})} placeholder="Enter actual cash counted" /></div>
                {closeForm.closing_float && (
                  <div className={`rounded-xl p-2 text-sm flex items-center gap-2 ${Math.abs(parseFloat(closeForm.closing_float) - data.expectedCash) > 100 ? "bg-danger/10 text-danger" : "bg-success/10 text-success"}`}>
                    {Math.abs(parseFloat(closeForm.closing_float) - data.expectedCash) > 100 ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    Variance: KSh {(parseFloat(closeForm.closing_float) - data.expectedCash).toLocaleString()}
                  </div>
                )}
                <div><Label className="text-xs">Notes (optional)</Label><Input value={closeForm.notes} onChange={e => setCloseForm({...closeForm, notes: e.target.value})} placeholder="e.g. shortage explanation" /></div>
              </div>
            );
          })()}
          <DialogFooter><Button variant="outline" onClick={() => setShowClose(false)}>Cancel</Button><Button variant="destructive" onClick={closeShift} disabled={closing}>Close Shift</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewShift} onOpenChange={() => setViewShift(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Sales — {viewShift?.cashier_name}</DialogTitle></DialogHeader>
          {viewShift && (() => {
            const data = computeShiftData(viewShift);
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div className="rounded-xl bg-secondary/60 p-2"><p className="text-xs text-muted-foreground">Transactions</p><p className="font-bold tabular-nums">{data.transactionCount}</p></div>
                  <div className="rounded-xl bg-secondary/60 p-2"><p className="text-xs text-muted-foreground">Total Sales</p><p className="font-bold tabular-nums">KSh {data.totalSales.toLocaleString()}</p></div>
                  <div className="rounded-xl bg-secondary/60 p-2"><p className="text-xs text-muted-foreground">Cash Sales</p><p className="font-bold text-success tabular-nums">KSh {data.cashSales.toLocaleString()}</p></div>
                </div>
                <div className="rounded-xl border max-h-[400px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-secondary/60"><tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                      <th className="p-2 font-semibold">Invoice</th><th className="p-2 font-semibold">Time</th><th className="p-2 font-semibold">Payment</th><th className="p-2 font-semibold text-right">Amount</th>
                    </tr></thead>
                    <tbody>
                      {data.shiftSales.length === 0 ? <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No transactions linked</td></tr> :
                        data.shiftSales.map(sale => (
                          <tr key={sale.id} className="border-b last:border-0">
                            <td className="p-2 font-mono text-xs">{sale.invoice_number}</td>
                            <td className="p-2 whitespace-nowrap text-xs">{moment(sale.created_date).format("DD MMM HH:mm")}</td>
                            <td className="p-2 text-xs capitalize">{(sale.payment_method || "cash").replace("_", " ")}</td>
                            <td className="p-2 text-right font-medium tabular-nums">KSh {(sale.grand_total || 0).toLocaleString()}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
