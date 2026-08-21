import React, { useState } from "react";
import { db } from "@/api/adapter";
import { ScanLine, Loader2, Plus, CheckCircle2, AlertTriangle, Package, Pill } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

export default function PrescriptionExtractor({ imageUrl, products = [], onAddToCart }) {
  const [medicines, setMedicines] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [addedIds, setAddedIds] = useState(new Set());
  const { toast } = useToast();

  const extract = async () => {
    if (!imageUrl) return;
    setLoading(true);
    setError(null);
    setAddedIds(new Set());
    try {
      const inventoryList = products.slice(0, 150).map(p => ({
        id: p.id, name: p.name, generic_name: p.generic_name,
        strength: p.strength, form: p.form, sku: p.sku, category: p.category,
      }));

      const prompt = `You are a pharmacy OCR assistant. Read the prescription image and extract every medication listed.

AVAILABLE INVENTORY (for matching):
${JSON.stringify(inventoryList)}

For each medication on the prescription, return:
- name: the drug name as written (brand or generic)
- strength: the strength/dosage if visible (e.g. "500mg", "5mg/5ml"), or null
- quantity: the prescribed quantity if visible, or null
- instructions: dosing instructions if visible, or null
- matched_product_id: the inventory item ID that best matches (by name, generic name, or strength). null if no match.
- match_confidence: "high" | "medium" | "low"

Only include medications actually readable from the prescription. Do not invent items.`;

      const response = await db.integrations.Core.InvokeLLM({
        prompt,
        file_urls: [imageUrl],
        response_json_schema: {
          type: "object",
          properties: {
            medicines: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  strength: { type: "string" },
                  quantity: { type: "number" },
                  instructions: { type: "string" },
                  matched_product_id: { type: "string" },
                  match_confidence: { type: "string", enum: ["high", "medium", "low"] },
                },
              },
            },
          },
        },
      });

      const result = typeof response === "string" ? JSON.parse(response) : response;
      setMedicines(result?.medicines || []);
    } catch (e) {
      setError(toUserMessage(e, "Failed to read prescription"));
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = (med) => {
    if (!med.matched_product_id) {
      toast({ title: "No match", description: "No matching product found in inventory for " + med.name, variant: "destructive" });
      return;
    }
    const product = products.find(p => p.id === med.matched_product_id);
    if (!product) return;
    onAddToCart(product, med.quantity || 1);
    setAddedIds(prev => new Set([...prev, med.matched_product_id]));
  };

  const handleAddAll = () => {
    const matched = medicines.filter(m => m.matched_product_id);
    matched.forEach(med => {
      if (!addedIds.has(med.matched_product_id)) {
        const product = products.find(p => p.id === med.matched_product_id);
        if (product) onAddToCart(product, med.quantity || 1);
      }
    });
    setAddedIds(new Set(matched.map(m => m.matched_product_id)));
    toast({ title: "Added to cart", description: `${matched.length} items added from prescription` });
  };

  if (!imageUrl) return null;

  return (
    <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
            <ScanLine className="w-4 h-4 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold">Auto-Extract Medicines</p>
            <p className="text-xs text-muted-foreground">AI reads the Rx & pre-fills the cart</p>
          </div>
        </div>
        <div className="flex gap-2">
          {medicines && medicines.length > 0 && (
            <Button size="sm" onClick={handleAddAll} disabled={loading} className="gap-1.5 text-xs">
              <Plus className="w-3 h-3" /> Add All
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={extract} disabled={loading} className="gap-1.5 text-xs">
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanLine className="w-3.5 h-3.5" />}
            {loading ? "Reading..." : medicines ? "Re-scan" : "Extract"}
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" /> {error}
        </div>
      )}

      {loading && (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <div className="w-7 h-7 bg-muted rounded animate-pulse" />
              <div className="flex-1 space-y-1">
                <div className="h-3 bg-muted rounded animate-pulse w-1/2" />
                <div className="h-2.5 bg-muted/50 rounded animate-pulse w-1/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {medicines && !loading && medicines.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-2">No medications detected in the prescription image.</p>
      )}

      {medicines && !loading && medicines.length > 0 && (
        <div className="space-y-2">
          {medicines.map((med, i) => {
            const product = med.matched_product_id ? products.find(p => p.id === med.matched_product_id) : null;
            const isAdded = med.matched_product_id && addedIds.has(med.matched_product_id);
            return (
              <div key={i} className={`flex items-center justify-between p-2.5 rounded-lg border text-sm ${
                isAdded ? "border-emerald-200 bg-emerald-50" : "border-border bg-card"
              }`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  {product ? <Package className="w-4 h-4 text-primary flex-shrink-0" /> : <Pill className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                  <div className="min-w-0">
                    <p className="font-medium truncate">{med.name}{med.strength ? ` ${med.strength}` : ""}</p>
                    <p className="text-xs text-muted-foreground">
                      {med.quantity ? `Qty: ${med.quantity}` : ""}
                      {med.matched_product_id ? ` · ${product?.name}` : " · No inventory match"}
                      {med.match_confidence === "low" ? " · low confidence" : ""}
                    </p>
                  </div>
                </div>
                {isAdded ? (
                  <span className="text-xs text-emerald-600 font-medium flex items-center gap-1 flex-shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Added
                  </span>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => handleAdd(med)} disabled={!med.matched_product_id}
                    className="gap-1 text-xs flex-shrink-0 h-7">
                    <Plus className="w-3 h-3" /> Add
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}