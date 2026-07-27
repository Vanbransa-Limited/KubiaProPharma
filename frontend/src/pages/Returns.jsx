import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { RotateCcw, Search, ArrowLeft, Check, Coins, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

const card = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

const RETURN_REASONS = [
  { value: "damaged", label: "Damaged / Defective" },
  { value: "expired", label: "Expired Stock" },
  { value: "wrong_item", label: "Wrong Item Sold" },
  { value: "customer_request", label: "Customer Request" },
  { value: "side_effect", label: "Adverse Reaction" },
  { value: "other", label: "Other" },
];

const makeId = (prefix) => `${prefix}_${crypto.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`;

export default function Returns() {
  const [returns, setReturns] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [step, setStep] = useState("list"); // list | select | process
  const [selectedSale, setSelectedSale] = useState(null);
  const [returnQty, setReturnQty] = useState({});
  const [itemReasons, setItemReasons] = useState({});
  const [primaryReason, setPrimaryReason] = useState("customer_request");
  const [refundMethod, setRefundMethod] = useState("original_method");
  const [notes, setNotes] = useState("");
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    try {
      const [returnData, saleData] = await Promise.all([
        base44.entities.SaleReturn.list("-created_date", 200),
        base44.entities.Sale.filter({ status: "completed" }, "-created_date", 100),
      ]);
      setReturns(returnData);
      setSales(saleData);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filteredReturns = returns.filter(r =>
    !search || r.return_number?.toLowerCase().includes(search.toLowerCase()) ||
    r.invoice_number?.toLowerCase().includes(search.toLowerCase()) ||
    r.customer_name?.toLowerCase().includes(search.toLowerCase())
  );

  const filteredSales = sales.filter(s =>
    !search || s.invoice_number?.toLowerCase().includes(search.toLowerCase()) ||
    s.customer_name?.toLowerCase().includes(search.toLowerCase())
  );

  const startReturn = (sale) => {
    setSelectedSale(sale);
    setStep("process");
    setReturnQty({});
    setItemReasons({});
    setPrimaryReason("customer_request");
    setRefundMethod("original_method");
    setNotes("");
  };

  const toggleItem = (idx) => {
    setReturnQty(prev => {
      const next = { ...prev };
      if (next[idx]) delete next[idx];
      else {
        const item = selectedSale.items[idx];
        next[idx] = { qty: item.quantity, max: item.quantity };
      }
      return next;
    });
  };

  const setQty = (idx, qty) => {
    setReturnQty(prev => ({ ...prev, [idx]: { ...prev[idx], qty: Math.min(qty, prev[idx].max) } }));
  };

  const setReason = (idx, reason) => {
    setItemReasons(prev => ({ ...prev, [idx]: reason }));
  };

  const selectedItems = Object.entries(returnQty).map(([idx, data]) => {
    const item = selectedSale.items[Number(idx)];
    const refund = (item.unit_price || 0) * data.qty;
    return { ...item, idx: Number(idx), quantity_returned: data.qty, refund_amount: refund, reason: itemReasons[Number(idx)] || primaryReason };
  });

  const totalRefund = selectedItems.reduce((s, i) => s + (i.refund_amount || 0), 0);

  const processReturnViaCallable = async () => {
    if (selectedItems.length === 0) {
      toast({ title: "Select at least one item to return", variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      const result = await base44.functions.invoke("processSaleReturn", {
        returnId: makeId("return"),
        saleId: selectedSale.id,
        reason: primaryReason,
        refundMethod,
        notes,
        items: selectedItems.map(i => ({
          productId: i.product_id,
          batchId: i.batch_id,
          quantityReturned: i.quantity_returned,
          unitPrice: i.unit_price,
          reason: i.reason,
        })),
      });

      toast({ title: "Return processed", description: `${result?.returnNumber || "Return"} · KSh ${(result?.totalRefund ?? totalRefund).toLocaleString()} refunded` });
      setStep("list");
      setSelectedSale(null);
      load();
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setProcessing(false); }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  // Return processing view
  if (step === "process" && selectedSale) {
    return (
      <div className="p-4 sm:p-6 space-y-5 max-w-[900px]">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => { setStep("select"); setSelectedSale(null); }}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Process Return</h1>
            <p className="text-sm text-muted-foreground">Invoice {selectedSale.invoice_number} · {selectedSale.customer_name || "Walk-in"}</p>
          </div>
        </div>

        <div className={card}>
          <div className="p-4 border-b">
            <h3 className="text-sm font-semibold">Select items to return</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Tap items to return, set quantity, and choose a reason for each</p>
          </div>
          <div className="divide-y">
            {(selectedSale.items || []).map((item, idx) => {
              const isSelected = !!returnQty[idx];
              return (
                <div key={idx} className={`p-4 ${isSelected ? "bg-warning/5" : ""}`}>
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => toggleItem(idx)}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                        isSelected ? "bg-primary border-primary" : "border-input hover:border-primary"
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-primary-foreground" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-sm">{item.product_name}</p>
                          <p className="text-xs text-muted-foreground">Qty sold: {item.quantity} · Batch: {item.batch_no || "—"} · KSh {(item.unit_price || 0).toLocaleString()}</p>
                        </div>
                        <span className="text-sm font-semibold tabular-nums">KSh {(item.total || 0).toLocaleString()}</span>
                      </div>
                      {isSelected && (
                        <div className="flex flex-wrap items-center gap-3 mt-3">
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-muted-foreground">Return qty:</label>
                            <Input
                              type="number"
                              min="1"
                              max={returnQty[idx].max}
                              value={returnQty[idx].qty}
                              onChange={e => setQty(idx, parseInt(e.target.value) || 1)}
                              className="w-20 h-8"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-muted-foreground">Reason:</label>
                            <Select value={itemReasons[idx] || primaryReason} onValueChange={v => setReason(idx, v)}>
                              <SelectTrigger className="w-[180px] h-8"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {RETURN_REASONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <span className="text-sm font-medium text-danger tabular-nums">Refund: KSh {((item.unit_price || 0) * returnQty[idx].qty).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`${card} p-4 space-y-4`}>
          <h3 className="text-sm font-semibold">Return Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground">Primary reason</label>
              <Select value={primaryReason} onValueChange={setPrimaryReason}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RETURN_REASONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Refund method</label>
              <Select value={refundMethod} onValueChange={setRefundMethod}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="original_method">Original payment method</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="store_credit">Store credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Notes</label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes about this return..." className="mt-1" rows={2} />
          </div>
          <div className="flex items-center justify-between border-t pt-3">
            <div>
              <p className="text-xs text-muted-foreground">Total refund</p>
              <p className="text-2xl font-bold text-danger tabular-nums">KSh {totalRefund.toLocaleString()}</p>
            </div>
            <Button onClick={processReturnViaCallable} disabled={processing || selectedItems.length === 0} className="gap-2">
              <RotateCcw className="w-4 h-4" />
              {processing ? "Processing..." : "Process Return"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Sale selection view
  if (step === "select") {
    return (
      <div className="p-4 sm:p-6 space-y-5 max-w-[1400px]">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setStep("list")}><ArrowLeft className="w-4 h-4" /></Button>
          <PageHeader title="New Return" subtitle="Select the original sale to process a return" />
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by invoice or customer..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className={`${card} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-secondary/60">
                  <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Invoice</th>
                  <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Customer</th>
                  <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Date</th>
                  <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Items</th>
                  <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Total</th>
                  <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.length === 0 ? (
                  <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No completed sales found</td></tr>
                ) : filteredSales.map(s => (
                  <tr key={s.id} className="border-b last:border-0 hover:bg-background">
                    <td className="p-3 font-mono text-xs font-medium">{s.invoice_number}</td>
                    <td className="p-3">{s.customer_name || "Walk-in"}</td>
                    <td className="p-3 text-muted-foreground">{moment(s.created_date).format("DD MMM YYYY")}</td>
                    <td className="p-3 text-right tabular-nums">{s.items?.length || 0}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">KSh {(s.grand_total || 0).toLocaleString()}</td>
                    <td className="p-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => startReturn(s)} className="gap-1.5">
                        <RotateCcw className="w-3.5 h-3.5" /> Return
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Default: return history list
  const totalRefunded = returns.reduce((s, r) => s + (r.total_refund || 0), 0);
  const itemsReturned = returns.reduce((s, r) => s + (r.items?.length || 0), 0);
  const monthReturns = returns.filter(r => moment(r.created_date).isSame(moment(), "month")).length;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px]">
      <PageHeader title="Returns" subtitle={`${returns.length} return records`}>
        <Button onClick={() => { setStep("select"); setSearch(""); }} className="gap-2">
          <RotateCcw className="w-4 h-4" /> New Return
        </Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Total returns", value: returns.length, icon: RotateCcw, chip: "bg-primary/10 text-primary" },
        { label: "Total refunded", value: `KSh ${totalRefunded.toLocaleString()}`, icon: Coins, chip: "bg-danger/10 text-danger" },
        { label: "Items returned", value: itemsReturned, icon: Receipt, chip: "bg-warning/10 text-warning" },
        { label: "This month", value: monthReturns, icon: RotateCcw, chip: "bg-success/10 text-success" },
      ]} />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search returns..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-secondary/60">
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Return #</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Invoice</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Customer</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Date</th>
                <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Items</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Reason</th>
                <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Refund</th>
                <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredReturns.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">No returns yet</td></tr>
              ) : filteredReturns.map(r => (
                <tr key={r.id} className="border-b last:border-0 hover:bg-background">
                  <td className="p-3 font-mono text-xs font-medium">{r.return_number}</td>
                  <td className="p-3 font-mono text-xs">{r.invoice_number}</td>
                  <td className="p-3">{r.customer_name || "Walk-in"}</td>
                  <td className="p-3 text-muted-foreground">{moment(r.created_date).format("DD MMM YYYY")}</td>
                  <td className="p-3 text-right tabular-nums">{r.items?.length || 0}</td>
                  <td className="p-3">
                    <Pill tone="warning">{r.reason?.replace("_", " ")}</Pill>
                  </td>
                  <td className="p-3 text-right font-semibold text-danger tabular-nums">KSh {(r.total_refund || 0).toLocaleString()}</td>
                  <td className="p-3 text-right">
                    <button onClick={() => setSelectedSale(r)} className="p-1.5 rounded-lg hover:bg-secondary text-xs text-primary font-medium transition-colors">View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Return details dialog */}
      <Dialog open={!!selectedSale} onOpenChange={() => setSelectedSale(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Return Details</DialogTitle></DialogHeader>
          {selectedSale && (
            <div className="space-y-4 mt-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Return #</span><span className="font-mono font-medium">{selectedSale.return_number}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Original Invoice</span><span className="font-mono">{selectedSale.invoice_number}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Customer</span><span>{selectedSale.customer_name || "Walk-in"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Processed by</span><span>{selectedSale.processed_by || "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Refund method</span><span className="capitalize">{selectedSale.refund_method?.replace("_", " ")}</span></div>
              <div className="border-t pt-3 space-y-3">
                <p className="text-xs font-medium text-muted-foreground uppercase">Returned Items</p>
                {(selectedSale.items || []).map((item, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between">
                      <span>{item.product_name} × {item.quantity_returned}</span>
                      <span className="font-medium text-danger tabular-nums">KSh {(item.refund_amount || 0).toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Reason: {item.reason?.replace("_", " ") || "—"}</p>
                  </div>
                ))}
              </div>
              {selectedSale.notes && (
                <div className="border-t pt-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase mb-1">Notes</p>
                  <p className="text-sm">{selectedSale.notes}</p>
                </div>
              )}
              <div className="border-t pt-3 flex justify-between font-bold text-base">
                <span>Total Refund</span>
                <span className="text-danger tabular-nums">KSh {(selectedSale.total_refund || 0).toLocaleString()}</span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedSale(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
