import React, { useState, useEffect } from "react";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { Search, Eye, RotateCcw, Receipt, TrendingUp, ShoppingCart, Coins } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import InvoiceDialog from "@/components/shared/InvoiceDialog";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";
import { toUserMessage } from "@/lib/errors";

export default function Sales() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState([]);
  const [payFilter, setPayFilter] = useState([]);
  const [selectedSale, setSelectedSale] = useState(null);
  const [invoiceSale, setInvoiceSale] = useState(null);
  const { toast } = useToast();

  const load = async () => {
    try {
      const data = await db.entities.Sale.list("-created_date", 200);
      setSales(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = sales.filter(s => {
    const matchSearch = !search || s.invoice_number?.toLowerCase().includes(search.toLowerCase()) || s.customer_name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter.length || statusFilter.includes(s.status);
    const matchPay = !payFilter.length || payFilter.includes(s.payment_method);
    return matchSearch && matchStatus && matchPay;
  });

  const handleReturn = async (sale) => {
    if (!confirm(`Process return for ${sale.invoice_number}? This will restore stock.`)) return;
    try {
      await db.entities.Sale.update(sale.id, { status: "returned", payment_status: "refunded" });
      // Restore batch quantities
      for (const item of (sale.items || [])) {
        if (item.batch_id) {
          const batch = await db.entities.Batch.get(item.batch_id);
          if (batch) {
            await db.entities.Batch.update(batch.id, {
              quantity_available: (batch.quantity_available || 0) + item.quantity,
              quantity_sold: Math.max(0, (batch.quantity_sold || 0) - item.quantity),
              quantity_returned: (batch.quantity_returned || 0) + item.quantity,
              status: "available",
            });
          }
        }
        if (item.product_id) {
          const product = await db.entities.Product.get(item.product_id);
          if (product) {
            await db.entities.Product.update(product.id, {
              current_stock: (product.current_stock || 0) + item.quantity,
            });
          }
        }
      }
      toast({ title: "Return processed" });
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const totalRevenue = sales.reduce((s, sale) => s + (sale.grand_total || 0), 0);
  const avgOrder = sales.length > 0 ? Math.round(totalRevenue / sales.length) : 0;

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Sales" subtitle={`${sales.length} total transactions`} />

      <StatStrip items={[
        { label: "Total revenue", value: `KSh ${totalRevenue.toLocaleString()}`, icon: TrendingUp, chip: "bg-success/10 text-success" },
        { label: "Transactions", value: sales.length, icon: ShoppingCart, chip: "bg-primary/10 text-primary" },
        { label: "Avg order value", value: `KSh ${avgOrder.toLocaleString()}`, icon: Coins, chip: "bg-warning/10 text-warning" },
      ]} />

      <div className="flex flex-col sm:flex-row gap-3">
      </div>

      <DataTable
        search={
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search sales..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
        }
        rows={filtered}
        columns={[
          { key: "invoice", header: "Invoice", className: "font-mono text-xs font-medium", render: (s) => s.invoice_number },
          { key: "customer", grow: true, header: "Customer", render: (s) => s.customer_name || "Walk-in" },
          { key: "date", header: "Date", className: "text-muted-foreground", render: (s) => moment(s.created_date).format("DD MMM YYYY, h:mm A") },
          { key: "items", header: "Items", headClassName: "text-right", className: "text-right tabular-nums", render: (s) => s.items?.length || 0 },
          { key: "total", header: "Total", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (s) => "KSh " + (s.grand_total || 0).toLocaleString() },
          {
            key: "payment",
            header: "Payment",
            render: (s) => <span className="capitalize">{s.payment_method}</span>,
            filter: {
              label: "Payment",
              values: payFilter,
              onValuesChange: setPayFilter,
              options: facetOptions(sales, (s) => s.payment_method, (v) => String(v).charAt(0).toUpperCase() + String(v).slice(1)),
            },
          },
          {
            key: "status",
            header: "Status",
            render: (s) => <Pill tone={s.status === "completed" ? "success" : s.status === "returned" ? "danger" : "muted"}>{s.status}</Pill>,
            filter: {
              label: "Status",
              values: statusFilter,
              onValuesChange: setStatusFilter,
              options: facetOptions(sales, (s) => s.status),
            },
          },
          {
            key: "actions",
            header: "Actions",
            headClassName: "text-right",
            className: "text-right",
            render: (s) => (
              <div className="flex items-center justify-end gap-1">
                <button onClick={() => setSelectedSale(s)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors"><Eye className="w-3.5 h-3.5 text-muted-foreground" /></button>
                {s.status === "completed" && (
                  <button onClick={() => setInvoiceSale(s)} className="p-1.5 rounded-lg hover:bg-success/10 transition-colors" title="View invoice"><Receipt className="w-3.5 h-3.5 text-success" /></button>
                )}
                {s.status === "completed" && (
                  <button onClick={() => handleReturn(s)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-danger/10 hover:text-danger transition-colors"><RotateCcw className="w-3.5 h-3.5" /></button>
                )}
              </div>
            ),
          },
        ]}
        onRowClick={(s) => setSelectedSale(s)}
        renderCard={(s) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[12.5px] font-semibold truncate">{s.invoice_number}</p>
              <p className="text-[12.5px] truncate">{s.customer_name || "Walk-in"}</p>
              <p className="text-[11.5px] text-muted-foreground">{moment(s.created_date).format("DD MMM YYYY, h:mm A")}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-bold tabular-nums">KSh {(s.grand_total || 0).toLocaleString()}</p>
              <p className="text-[11.5px] capitalize text-muted-foreground">{s.payment_method}</p>
              <Pill tone={s.status === "completed" ? "success" : s.status === "returned" ? "danger" : "muted"}>{s.status}</Pill>
            </div>
          </div>
        )}
        empty={<div className="p-8 text-center text-muted-foreground">No sales found</div>}
      />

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