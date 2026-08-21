import React, { useState } from "react";
import { db } from "@/api/adapter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tag, X, Check } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

export default function DiscountInput({ subtotal, onApply, onRemove, appliedDiscount }) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleApply = async () => {
    if (!code.trim()) return;
    setLoading(true);
    try {
      const discounts = await db.entities.Discount.filter({ status: "active" });
      const discount = discounts.find(
        (d) => d.code?.toLowerCase() === code.trim().toLowerCase()
      );

      if (!discount) {
        toast({ title: "Invalid code", description: "No active discount found for this code.", variant: "destructive" });
        return;
      }

      const today = new Date().toISOString().split("T")[0];
      if (discount.start_date && today < discount.start_date) {
        toast({ title: "Not yet active", description: "This promotion hasn't started yet.", variant: "destructive" });
        return;
      }
      if (discount.end_date && today > discount.end_date) {
        toast({ title: "Expired", description: "This promotion has ended.", variant: "destructive" });
        return;
      }
      if (discount.usage_limit && (discount.usage_count || 0) >= discount.usage_limit) {
        toast({ title: "Usage limit reached", description: "This discount has been fully redeemed.", variant: "destructive" });
        return;
      }
      if (discount.min_purchase && subtotal < discount.min_purchase) {
        toast({ title: "Minimum not met", description: `Requires a minimum subtotal of KSh ${discount.min_purchase.toLocaleString()}.`, variant: "destructive" });
        return;
      }

      // Calculate discount amount
      let discountAmount = 0;
      if (discount.discount_type === "percentage") {
        discountAmount = (subtotal * discount.value) / 100;
        if (discount.max_discount_amount && discountAmount > discount.max_discount_amount) {
          discountAmount = discount.max_discount_amount;
        }
      } else {
        discountAmount = discount.value;
      }

      onApply({ ...discount, calculated_amount: discountAmount });
      toast({ title: "Discount applied", description: `${discount.name} — KSh ${discountAmount.toLocaleString()} off` });
      setCode("");
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (appliedDiscount) {
    return (
      <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <Tag className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-700 truncate">{appliedDiscount.name}</p>
            <p className="text-[11px] text-emerald-600">
              {appliedDiscount.discount_type === "percentage" ? `${appliedDiscount.value}% off` : `KSh ${appliedDiscount.value} off`}
              {appliedDiscount.max_discount_amount ? ` (max KSh ${appliedDiscount.max_discount_amount})` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs font-bold text-emerald-700">-KSh {appliedDiscount.calculated_amount.toLocaleString()}</span>
          <button onClick={onRemove} className="p-0.5 hover:bg-emerald-100 rounded">
            <X className="w-3.5 h-3.5 text-emerald-600" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Tag className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
        <Input
          placeholder="Promo code..."
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleApply(); }}
          className="pl-8 h-9 text-sm"
        />
      </div>
      <Button variant="outline" size="sm" onClick={handleApply} disabled={loading || !code.trim()} className="h-9">
        {loading ? <div className="w-4 h-4 border-2 border-primary/20 border-t-primary rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
        Apply
      </Button>
    </div>
  );
}