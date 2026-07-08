import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Search, Package } from "lucide-react";
import AdjustStockDialog from "@/components/shared/AdjustStockDialog";

export default function QuickAdjustStock({ open, onClose }) {
  const [batches, setBatches] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [adjustBatch, setAdjustBatch] = useState(null);

  useEffect(() => {
    if (open) {
      Promise.all([
        base44.entities.Batch.filter({ status: "available" }, "-created_date", 200),
        base44.entities.Product.list("-created_date", 200),
      ]).then(([b, p]) => {
        setBatches(b);
        setProducts(p);
      }).catch(console.error);
    }
  }, [open]);

  const filtered = batches.filter(b =>
    !search ||
    b.product_name?.toLowerCase().includes(search.toLowerCase()) ||
    b.batch_no?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <Dialog open={open && !adjustBatch} onOpenChange={() => onClose()}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Select Batch to Adjust</DialogTitle></DialogHeader>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search product or batch number..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
              autoFocus
            />
          </div>
          <div className="mt-3 max-h-[400px] overflow-y-auto space-y-1.5">
            {filtered.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-6">No batches found</p>
            ) : filtered.map(b => (
              <button
                key={b.id}
                onClick={() => setAdjustBatch(b)}
                className="w-full flex items-center justify-between p-3 rounded-lg border hover:border-primary hover:bg-primary/5 transition-colors text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Package className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{b.product_name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{b.batch_no}</p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold">{b.quantity_available || 0}</p>
                  <p className="text-xs text-muted-foreground">units</p>
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <AdjustStockDialog
        batch={adjustBatch}
        products={products}
        open={!!adjustBatch}
        onClose={() => { setAdjustBatch(null); onClose(); }}
        onAdjusted={() => {
          // Refresh batches list so quantities are current if reopened
          base44.entities.Batch.filter({ status: "available" }, "-created_date", 200).then(setBatches).catch(() => {});
        }}
      />
    </>
  );
}