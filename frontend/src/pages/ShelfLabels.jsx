import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Search, Printer, Tag, Check, Package, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import { useToast } from "@/components/ui/use-toast";

const cardClass = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

export default function ShelfLabels() {
  const [products, setProducts] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selected, setSelected] = useState(new Set());
  const { toast } = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const [p, b] = await Promise.all([
          base44.entities.Product.filter({ status: "active" }, "name", 500),
          base44.entities.Batch.filter({ status: "available" }, "expiry_date", 500),
        ]);
        setProducts(p);
        setBatches(b);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const categories = [...new Set(products.map(p => p.category).filter(Boolean))].sort();

  const filtered = products.filter(p => {
    const matchSearch = !search || p.name?.toLowerCase().includes(search.toLowerCase()) || p.sku?.toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === "all" || p.category === categoryFilter;
    return matchSearch && matchCat;
  });

  const getStock = (productId) => batches.filter(b => b.product_id === productId && b.quantity_available > 0).reduce((s, b) => s + b.quantity_available, 0);

  const toggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(p => p.id)));
    }
  };

  const selectedProducts = products.filter(p => selected.has(p.id));

  const buildQrData = (product) => JSON.stringify({ type: "product", sku: product.sku, id: product.id, name: product.name });
  const buildQrUrl = (product) => `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(buildQrData(product))}`;

  const handlePrint = () => {
    if (selectedProducts.length === 0) {
      toast({ title: "No products selected", description: "Select at least one product", variant: "destructive" });
      return;
    }

    const labelsHtml = selectedProducts.map(p => {
      const stock = getStock(p.id);
      return `
        <div class="label">
          <div class="label-left">
            <div class="brand">VitaKubia PharmTrack</div>
            <div class="product-name">${p.name}</div>
            <div class="details">
              <span><strong>SKU:</strong> ${p.sku || "—"}</span>
              <span><strong>Price:</strong> KSh ${(p.selling_price || 0).toLocaleString()}</span>
            </div>
            <div class="details">
              <span><strong>Loc:</strong> ${p.location || "—"}</span>
              <span><strong>Stock:</strong> ${stock}</span>
            </div>
            <div class="footer-text">Scan QR for full product details</div>
          </div>
          <div class="label-right">
            <img src="${buildQrUrl(p)}" alt="QR" />
          </div>
        </div>
      `;
    }).join("");

    const win = window.open("", "_blank", "width=800,height=600");
    win.document.write(`
      <html><head><title>Shelf Labels</title>
      <style>
        @page { size: A4; margin: 10mm; }
        body { font-family: Arial, sans-serif; margin: 0; padding: 0; }
        .labels-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
        .label {
          display: flex; border: 2px solid #F4711E; border-radius: 8px; padding: 8px;
          min-height: 55mm; page-break-inside: avoid; overflow: hidden;
        }
        .label-left { flex: 1; display: flex; flex-direction: column; justify-content: center; min-width: 0; }
        .label-right { display: flex; align-items: center; padding-left: 8px; }
        .label-right img { width: 40mm; height: 40mm; }
        .brand { font-size: 9px; font-weight: bold; color: #F4711E; margin-bottom: 2px; }
        .product-name { font-size: 12px; font-weight: bold; line-height: 1.2; margin-bottom: 4px; word-break: break-word; }
        .details { display: flex; gap: 12px; font-size: 9px; color: #444; margin-bottom: 2px; }
        .details span { white-space: nowrap; }
        .footer-text { font-size: 7px; color: #888; margin-top: 4px; }
        @media print {
          .labels-grid { grid-template-columns: 1fr 1fr; }
        }
      </style></head><body>
      <div class="labels-grid">${labelsHtml}</div>
      <script>window.onload = function() { setTimeout(function() { window.print(); }, 800); };</script>
      </body></html>
    `);
    win.document.close();
    toast({ title: "Labels sent to printer", description: `${selectedProducts.length} shelf labels` });
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const inStock = filtered.filter(p => getStock(p.id) > 0).length;
  const outOfStock = filtered.filter(p => getStock(p.id) <= 0).length;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px]">
      <PageHeader
        title="Shelf Labels"
        subtitle="Generate printable QR shelf labels for inventory checks"
      >
        <Button onClick={handlePrint} className="gap-2">
          <Printer className="w-4 h-4" /> Print {selected.size > 0 ? `(${selected.size})` : "Labels"}
        </Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Products", value: filtered.length, icon: Package, chip: "bg-primary/10 text-primary" },
        { label: "Selected", value: selected.size, icon: Tag, chip: "bg-primary/10 text-primary" },
        { label: "In stock", value: inStock, icon: CheckCircle2, chip: "bg-success/10 text-success" },
        { label: "Out of stock", value: outOfStock, icon: XCircle, chip: "bg-danger/10 text-danger" },
      ]} />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by name or SKU..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={selectAllVisible} className="gap-2">
          <Check className="w-4 h-4" />
          {selected.size === filtered.length && filtered.length > 0 ? "Deselect All" : "Select All"}
        </Button>
      </div>

      <div className={`${cardClass} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-secondary/60">
                <th className="w-10 p-3"></th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">Product</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">SKU</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">Category</th>
                <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase">Price</th>
                <th className="text-right p-3 font-semibold text-muted-foreground text-[11px] uppercase">Stock</th>
                <th className="text-left p-3 font-semibold text-muted-foreground text-[11px] uppercase">Location</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No products found</td></tr>
              ) : filtered.map(p => {
                const stock = getStock(p.id);
                const isSelected = selected.has(p.id);
                return (
                  <tr
                    key={p.id}
                    className={`border-b last:border-0 cursor-pointer transition-colors ${isSelected ? "bg-success/10" : "hover:bg-background"}`}
                    onClick={() => toggleSelect(p.id)}
                  >
                    <td className="p-3 text-center">
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center mx-auto ${isSelected ? "bg-success border-success" : "border-border"}`}>
                        {isSelected && <Check className="w-3 h-3 text-white" />}
                      </div>
                    </td>
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3 font-mono text-xs">{p.sku || "—"}</td>
                    <td className="p-3"><span className="px-2 py-0.5 rounded-full text-xs bg-secondary">{p.category || "—"}</span></td>
                    <td className="p-3 text-right font-semibold tabular-nums">KSh {(p.selling_price || 0).toLocaleString()}</td>
                    <td className="p-3 text-right">
                      <Pill dot={false} tone={stock > 10 ? "success" : stock > 0 ? "warning" : "danger"} className="tabular-nums">{stock}</Pill>
                    </td>
                    <td className="p-3 text-muted-foreground">{p.location || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preview of selected label count */}
      {selected.size > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Tag className="w-4 h-4 text-success" />
          {selected.size} product{selected.size !== 1 ? "s" : ""} selected for shelf labels
        </div>
      )}
    </div>
  );
}
