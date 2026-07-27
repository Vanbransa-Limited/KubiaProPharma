import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Search, Eye, RotateCcw, Receipt, TrendingUp, ShoppingCart, Coins } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import InvoiceDialog from "@/components/shared/InvoiceDialog";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

export default function Sales() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedSale, setSelectedSale] = useState(null);
  const [invoiceSale, setInvoiceSale] = useState(null);
  const { toast } = useToast();

  const load = async () => {
    try {
      const data = await base44.entities.Sale.list("-created_date", 200);
      setSales(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = sales.filter(s => {
    const matchSearch = !search || s.invoice_number?.toLowerCase().includes(search.toLowerCase()) || s.customer_name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleReturn = async (sale) => {
    if (!confirm(`Process return for ${sale.invoice_number}? This will restore stock.`)) return;
    try {
      await base44.entities.Sale.update(sale.id, { status: "returned", payment_status: "refunded" });
      // Restore batch quantities
      for (const item of (sale.items || [])) {
        if (item.batch_id) {
          const batch = await base44.entities.Batch.get(item.batch_id);
          if (batch) {
            await base44.entities.Batch.update(batch.id, {
              quantity_available: (batch.quantity_available || 0) + item.quantity,
              quantity_sold: Math.max(0, (batch.quantity_sold || 0) - item.quantity),
              quantity_returned: (batch.quantity_returned || 0) + item.quantity,
              status: "available",
            });
          }
        }
        if (item.product_id) {
          const product = await base44.entities.Product.get(item.product_id);
          if (product) {
            await base44.entities.Product.update(product.id, {
              current_stock: (product.current_stock || 0) + item.quantity,
            });
          }
        }
      }
      toast({ title: "Return processed" });
      load();
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const totalRevenue = sales.reduce((s, sale) => s + (sale.grand_total || 0), 0);
  const avgOrder = sales.length > 0 ? Math.round(totalRevenue / sales.length) : 0;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px]">
      <PageHeader title="Sales" subtitle={`${sales.length} total transactions`} />

      <StatStrip items={[
        { label: "Total revenue", value: `KSh ${totalRevenue.toLocaleString()}`, icon: TrendingUp, chip: "bg-success/10 text-success" },
        { label: "Transactions", value: sales.length, icon: ShoppingCart, chip: "bg-primary/10 text-primary" },
        { label: "Avg order value", value: `KSh ${avgOrder.toLocaleString()}`, icon: Coins, chip: "bg-warning/10 text-warning" },
      ]} />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search sales..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
            <SelectItem value="voided">Voided</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-secondary/60">
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">Invoice</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">Customer</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">Date</th>
                <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase">Items</th>
                <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase">Total</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">Payment</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">Status</th>
                <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">No sales found</td></tr>
              ) : filtered.map(s => (
                <tr key={s.id} className="border-b last:border-0 hover:bg-background transition-colors">
                  <td className="p-3 font-mono text-xs font-medium">{s.invoice_number}</td>
                  <td className="p-3">{s.customer_name || "Walk-in"}</td>
                  <td className="p-3 text-muted-foreground">{moment(s.created_date).format("DD MMM YYYY, h:mm A")}</td>
                  <td className="p-3 text-right tabular-nums">{s.items?.length || 0}</td>
                  <td className="p-3 text-right font-semibold tabular-nums">KSh {(s.grand_total || 0).toLocaleString()}</td>
                  <td className="p-3"><span className="capitalize">{s.payment_method}</span></td>
                  <td className="p-3">
                    <Pill tone={s.status === "completed" ? "success" : s.status === "returned" ? "danger" : "muted"}>{s.status}</Pill>
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => setSelectedSale(s)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors"><Eye className="w-3.5 h-3.5 text-muted-foreground" /></button>
                      {s.status === "completed" && (
                        <button onClick={() => setInvoiceSale(s)} className="p-1.5 rounded-lg hover:bg-success/10 transition-colors" title="View invoice"><Receipt className="w-3.5 h-3.5 text-success" /></button>
                      )}
                      {s.status === "completed" && (
                        <button onClick={() => handleReturn(s)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-danger/10 hover:text-danger transition-colors"><RotateCcw className="w-3.5 h-3.5" /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={!!selectedSale} onOpenChange={() => setSelectedSale(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Sale Details</DialogTitle></DialogHeader>
          {selectedSale && (
            <div className="space-y-4 mt-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Invoice</span><span className="font-mono font-medium">{selectedSale.invoice_number}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Customer</span><span>{selectedSale.customer_name || "Walk-in"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{moment(selectedSale.created_date).format("DD MMM YYYY, h:mm A")}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Cashier</span><span>{selectedSale.cashier_name || "—"}</span></div>
              <div className="border-t pt-3 space-y-2">
                {selectedSale.items?.map((item, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{item.product_name} × {item.quantity}</span>
                    <span className="font-medium">KSh {(item.total || 0).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="border-t pt-3 space-y-1">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>KSh {(selectedSale.subtotal || 0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>KSh {(selectedSale.total_tax || 0).toLocaleString()}</span></div>
                <div className="flex justify-between font-bold text-base pt-1 border-t"><span>Total</span><span>KSh {(selectedSale.grand_total || 0).toLocaleString()}</span></div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <InvoiceDialog sale={invoiceSale} open={!!invoiceSale} onOpenChange={() => setInvoiceSale(null)} />
    </div>
  );
}