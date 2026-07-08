import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Sparkles, Loader2, Pill, AlertTriangle, CheckCircle2, FileSearch, Stethoscope, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import ReactMarkdown from "react-markdown";

export default function AIPrescriptionAssistant({ imageUrl, products = [] }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const analyze = async () => {
    if (!imageUrl) return;
    setLoading(true);
    setError(null);
    try {
      const inventoryList = products.length > 0
        ? products.map(p => ({ name: p.name, generic_name: p.generic_name, strength: p.strength, is_prescription_required: p.is_prescription_required, stock: p.current_stock })).slice(0, 100)
        : [];

      const prompt = `You are an expert pharmacist AI assistant. Analyze this prescription image and provide structured guidance.

AVAILABLE INVENTORY (first 100 items):
${JSON.stringify(inventoryList)}

Analyze the prescription image and provide:

## 📋 Identified Medications
List each medication you can read from the prescription with:
- Drug name (brand and generic if visible)
- Strength/dosage
- Quantity prescribed
- Dispensing instructions

## ⚠️ Safety Checks
- Drug-to-drug interactions (if multiple medications prescribed)
- Common contraindications and precautions
- Allergy warnings to ask the patient about
- Controlled substance flags

## 💊 Dispensing Guidance
- Correct dosage instructions for the patient
- Storage requirements
- Important side effects to mention
- Refill information if visible

## 🏪 Inventory Match
Match prescribed medications to available inventory items. For each:
- Whether the exact product is in stock
- Closest alternatives if not available
- Suggested OTC companions (e.g., pain relief, supplements)

## ✅ Verification Checklist
A checklist the pharmacist should confirm before dispensing:
- Patient identity verified
- Prescription authenticity
- Dosage appropriateness
- No known allergies

If any part of the prescription is illegible or unclear, flag it explicitly. Always recommend the pharmacist use clinical judgment — this AI assistance does not replace professional verification.`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt,
        file_urls: [imageUrl],
        response_json_schema: null,
      });

      setAnalysis(typeof response === "string" ? response : response?.output || JSON.stringify(response));
    } catch (e) {
      setError(e.message || "Failed to analyze prescription");
    } finally {
      setLoading(false);
    }
  };

  if (!imageUrl) {
    return (
      <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
        Upload or capture a prescription image to enable AI assistance
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold">AI Prescription Assistant</p>
            <p className="text-xs text-muted-foreground">Verify, check interactions & get dispensing guidance</p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={analyze} disabled={loading} className="gap-2">
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : analysis ? <RefreshCw className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
          {loading ? "Analyzing..." : analysis ? "Re-analyze" : "Analyze Rx"}
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" /> {error}
        </div>
      )}

      {loading && (
        <div className="rounded-lg border p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
            <Loader2 className="w-4 h-4 animate-spin text-primary" /> Reading prescription & checking safety...
          </div>
          <div className="space-y-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-6 h-6 bg-muted rounded animate-pulse" />
                <div className="flex-1 space-y-1">
                  <div className="h-3 bg-muted rounded animate-pulse w-2/3" />
                  <div className="h-2.5 bg-muted/50 rounded animate-pulse w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {analysis && !loading && (
        <div className="rounded-lg border p-4 max-h-[400px] overflow-y-auto">
          <div className="prose prose-sm max-w-none text-foreground [&_h2]:text-primary [&_h2]:font-semibold [&_h2]:text-xs [&_h2]:mt-3 [&_h2]:mb-1.5 [&_li]:text-xs [&_p]:text-xs [&_li]:my-0.5">
            <ReactMarkdown>{analysis}</ReactMarkdown>
          </div>
          <div className="mt-3 pt-3 border-t flex items-start gap-2 text-[10px] text-muted-foreground">
            <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
            AI assistance only — always use professional clinical judgment before dispensing.
          </div>
        </div>
      )}
    </div>
  );
}