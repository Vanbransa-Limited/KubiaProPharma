import React, { useState, useEffect } from "react";
import { db } from "@/api/adapter";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

const ADJUSTMENT_REASONS = [
  { value: "damage", label: "Damaged stock" },
  { value: "loss", label: "Loss / Theft" },
  { value: "expiry", label: "Expired" },
  { value: "count_correction", label: "Stock count correction" },
  { value: "return_to_supplier", label: "Return to supplier" },
  { value: "transfer", label: "Internal transfer" },
  { value: "other", label: "Other" },
];

export default function AdjustStockDialog({ batch, products, open, onClose, onAdjusted }) {
  const [adjustType, setAdjustType] = useState("set");
  const [newValue, setNewValue] = useState("");
  const [reason, setReason] = useState("count_correction");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (batch) {
      setNewValue(batch.quantity_available ?? "");
      setAdjustType("set");
      setReason("count_correction");
      setNotes("");
    }
  }, [batch]);

  if (!batch) return null;

  const oldStock = batch.quantity_available || 0;
  const calculatedNew = adjustType === "set"
    ? Number(newValue) || 0
    : oldStock + (Number(newValue) || 0);
  const difference = calculatedNew - oldStock;

  const handleSave = async () => {
    if (!reason) {
      toast({ title: "Reason required", description: "Please select a reason for this adjustment", variant: "destructive" });
      return;
    }
    if (calculatedNew < 0) {
      toast({ title: "Invalid quantity", description: "Stock cannot be negative", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      await db.functions.invoke("adjustStock", {
        productId: batch.product_id,
        batchId: batch.id,
        delta: difference,
        type: reason === "return_to_supplier" || difference < 0 ? "adjusted" : "received",
        reason: `${ADJUSTMENT_REASONS.find(r => r.value === reason)?.label || reason}${notes ? `: ${notes}` : ""}`,
      });

      toast({ title: "Stock adjusted", description: `${batch.product_name}: ${oldStock} → ${calculatedNew}` });
      onAdjusted?.();
      onClose();
      return;

    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Adjust Stock</DialogTitle></DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="p-3 rounded-lg bg-muted/30 text-sm">
            <p className="font-medium">{batch.product_name}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Batch: {batch.batch_no}</p>
            <p className="text-xs text-muted-foreground">Current stock: <span className="font-semibold text-foreground">{oldStock} units</span></p>
          </div>

          <div>
            <Label>Adjustment Type</Label>
            <Select value={adjustType} onValueChange={v => { setAdjustType(v); setNewValue(""); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="set">Set exact quantity</SelectItem>
                <SelectItem value="add">Add / Remove units</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>{adjustType === "set" ? "New Quantity *" : "Units to Add/Remove (use - to remove) *"}</Label>
            <Input
              type="number"
              value={newValue}
              onChange={e => setNewValue(e.target.value)}
              placeholder={adjustType === "set" ? "Enter exact count" : "e.g. -5 or 10"}
            />
          </div>

          <div className="p-3 rounded-lg border text-sm flex justify-between items-center">
            <span className="text-muted-foreground">Result:</span>
            <div className="text-right">
              <span className="font-bold text-lg">{calculatedNew}</span>
              <span className={`ml-2 text-xs font-medium px-2 py-0.5 rounded-full ${difference > 0 ? "bg-emerald-50 text-emerald-700" : difference < 0 ? "bg-red-50 text-red-700" : "bg-gray-100 text-gray-600"}`}>
                {difference > 0 ? `+${difference}` : difference}
              </span>
            </div>
          </div>

          <div>
            <Label>Reason *</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ADJUSTMENT_REASONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Notes (optional)</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Additional details..." />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save Adjustment"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
