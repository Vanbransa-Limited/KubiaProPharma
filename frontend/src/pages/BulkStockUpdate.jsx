import React, { useState, useRef } from "react";
import DataTable from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Download, ListChecks, Rows3, PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import { useToast } from "@/components/ui/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import moment from "moment";

const cardClass = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

const CSV_TEMPLATE = `sku,batch_no,quantity_received,expiry_date,manufacture_date,purchase_price,mrp,location,supplier_name
PARA500,BATCH001,100,2027-06-30,2025-06-30,12.50,25.00,A1,MediSupply Ltd
AMOX250,BATCH002,50,2027-03-15,2025-03-15,8.00,15.00,B2,PharmaDist`;

export default function BulkStockUpdate() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const fileInputRef = useRef(null);
  const { toast } = useToast();

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".csv")) {
      toast({ title: "Please upload a CSV file", variant: "destructive" });
      return;
    }
    setFile(f);
    parseCSV(f);
  };

  const parseCSV = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const lines = text.split("\n").filter(l => l.trim());
      if (lines.length < 2) {
        toast({ title: "CSV appears empty", description: "Include headers and at least one row", variant: "destructive" });
        return;
      }
      const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
      const rows = lines.slice(1).map(line => {
        const values = line.split(",").map(v => v.trim());
        const row = {};
        headers.forEach((h, i) => { row[h] = values[i] || ""; });
        return row;
      });
      setPreview(rows);
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bulk_stock_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const processBulkUpdate = async () => {
    if (preview.length === 0) {
      toast({ title: "No data to process", variant: "destructive" });
      return;
    }
    setProcessing(true);
    const products = await db.entities.Product.list("-created_date", 500);
    const batches = await db.entities.Batch.list("-created_date", 500);

    const summary = { total: preview.length, success: 0, errors: [], updated: [], created: [] };

    for (let i = 0; i < preview.length; i++) {
      const row = preview[i];
      const rowNum = i + 2;
      try {
        const sku = row.sku?.trim();
        const batchNo = row.batch_no?.trim();
        if (!sku || !batchNo) {
          summary.errors.push({ row: rowNum, error: "Missing SKU or batch number" });
          continue;
        }

        const product = products.find(p => p.sku?.toLowerCase() === sku.toLowerCase());
        if (!product) {
          summary.errors.push({ row: rowNum, error: `Product with SKU "${sku}" not found` });
          continue;
        }

        const existingBatch = batches.find(b => b.product_id === product.id && b.batch_no?.toLowerCase() === batchNo.toLowerCase());
        const qtyReceived = parseInt(row.quantity_received) || 0;
        const qtyDiff = existingBatch ? qtyReceived - (existingBatch.quantity_received || 0) : qtyReceived;

        const batchData = {
          product_id: product.id,
          product_name: product.name,
          batch_no: batchNo,
          quantity_received: qtyReceived,
          expiry_date: row.expiry_date || null,
          manufacture_date: row.manufacture_date || null,
          purchase_price: parseFloat(row.purchase_price) || product.purchase_price || 0,
          mrp: parseFloat(row.mrp) || product.mrp || 0,
          location: row.location || "",
          supplier_name: row.supplier_name || "",
        };

        if (existingBatch) {
          // Update existing batch — adjust available quantity by the difference
          const newAvailable = Math.max(0, (existingBatch.quantity_available || 0) + qtyDiff);
          await db.entities.Batch.update(existingBatch.id, {
            ...batchData,
            quantity_available: newAvailable,
          });
          // Adjust product stock by the difference
          await db.entities.Product.update(product.id, {
            current_stock: Math.max(0, (product.current_stock || 0) + qtyDiff),
          });
          summary.updated.push({ row: rowNum, sku, batch_no: batchNo });
        } else {
          // Create new batch
          batchData.quantity_available = qtyReceived;
          batchData.quantity_sold = 0;
          batchData.quantity_returned = 0;
          batchData.quantity_adjusted = 0;
          batchData.status = "available";
          await db.entities.Batch.create(batchData);
          await db.entities.Product.update(product.id, {
            current_stock: (product.current_stock || 0) + qtyReceived,
          });
          summary.created.push({ row: rowNum, sku, batch_no: batchNo });
        }
        summary.success++;
      } catch (e) {
        summary.errors.push({ row: rowNum, error: e.message });
      }
    }

    setResult(summary);
    setShowResult(true);
    setProcessing(false);
    setPreview([]);
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    toast({
      title: `Bulk update complete`,
      description: `${summary.success} processed, ${summary.errors.length} errors`,
    });
  };

  const readyRows = preview.filter(r => r.sku?.trim() && r.batch_no?.trim()).length;
  const withSku = preview.filter(r => r.sku?.trim()).length;
  const withBatch = preview.filter(r => r.batch_no?.trim()).length;

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Bulk Stock Update" subtitle="Upload a CSV to update stock levels and batches for multiple products" />

      {preview.length > 0 && (
        <StatStrip items={[
          { label: "Rows loaded", value: preview.length, icon: Rows3, chip: "bg-primary/10 text-primary" },
          { label: "With SKU", value: withSku, icon: ListChecks, chip: "bg-secondary text-muted-foreground" },
          { label: "With batch no", value: withBatch, icon: PackagePlus, chip: "bg-secondary text-muted-foreground" },
          { label: "Ready to process", value: readyRows, icon: CheckCircle2, chip: "bg-success/10 text-success" },
        ]} />
      )}

      {/* Template download */}
      <div className={`${cardClass} p-5`}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold">CSV Format</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Download the template, fill in your stock data, and upload it below.</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {["sku", "batch_no", "quantity_received", "expiry_date", "manufacture_date", "purchase_price", "mrp", "location", "supplier_name"].map(f => (
                <span key={f} className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">{f}</span>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              <strong>sku</strong> and <strong>batch_no</strong> are required to match existing products and batches.
              If a batch exists, it will be updated; otherwise a new batch is created.
            </p>
            <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={downloadTemplate}>
              <Download className="w-3.5 h-3.5" /> Download Template
            </Button>
          </div>
        </div>
      </div>

      {/* Upload area */}
      <div
        className="bg-card rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files?.[0]) handleFile({ target: { files: [e.dataTransfer.files[0]] } }); }}
      >
        <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
        <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
          <Upload className="w-5 h-5 text-primary" />
        </div>
        <p className="text-sm font-medium">{file ? file.name : "Click to upload or drag a CSV file"}</p>
        <p className="text-xs text-muted-foreground mt-1">CSV format only · Max 500 rows</p>
      </div>

      {/* Preview */}
      {preview.length > 0 && (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="p-4 border-b flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Preview ({preview.length} rows)</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Review the data before processing</p>
            </div>
            <Button onClick={processBulkUpdate} disabled={processing} className="gap-2">
              {processing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Process {preview.length} Rows
                </>
              )}
            </Button>
          </div>
        <DataTable
          className="rounded-none border-0"
          rows={preview}
          rowKey={(row) => `${row.sku}-${row.batch_no}`}
          columns={[
            { key: "sku", grow: true, header: "SKU", className: "font-mono text-xs", render: (row) => row.sku },
            { key: "batch", header: "Batch", className: "font-mono text-xs", render: (row) => row.batch_no },
            { key: "qty", header: "Qty", headClassName: "text-right", className: "text-right font-medium tabular-nums", render: (row) => row.quantity_received },
            { key: "expiry", header: "Expiry", className: "text-xs text-muted-foreground", render: (row) => (row.expiry_date ? moment(row.expiry_date).format("MMM YYYY") : "—") },
            { key: "price", header: "Cost", headClassName: "text-right", className: "text-right tabular-nums", render: (row) => (row.purchase_price ? "KSh " + row.purchase_price : "—") },
            { key: "location", header: "Location", className: "text-xs text-muted-foreground", render: (row) => row.location || "—" },
          ]}
          renderCard={(row) => (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[12.5px] font-semibold truncate">{row.sku}</p>
                <p className="text-[11.5px] font-mono text-muted-foreground truncate">{row.batch_no}</p>
                <p className="text-[11.5px] text-muted-foreground">{row.expiry_date ? moment(row.expiry_date).format("MMM YYYY") : "—"} · {row.location || "—"}</p>
              </div>
              <p className="font-bold tabular-nums shrink-0">{row.quantity_received}</p>
            </div>
          )}
          empty={<div className="p-8 text-center text-muted-foreground">Nothing to import</div>}
          />
        </div>
      )}

      {/* Result dialog */}
      <Dialog open={showResult} onOpenChange={setShowResult}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Bulk Update Result</DialogTitle></DialogHeader>
          {result && (
            <div className="space-y-4 mt-2">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-success/10 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-success tabular-nums">{result.success}</p>
                  <p className="text-xs text-success">Processed</p>
                </div>
                <div className="bg-primary/10 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-primary tabular-nums">{result.created.length}</p>
                  <p className="text-xs text-primary">New Batches</p>
                </div>
                <div className="bg-warning/10 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-warning tabular-nums">{result.updated.length}</p>
                  <p className="text-xs text-warning">Updated</p>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <AlertCircle className="w-4 h-4 text-danger" />
                    <p className="text-sm font-medium text-danger">{result.errors.length} Errors</p>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto space-y-1">
                    {result.errors.map((err, i) => (
                      <div key={i} className="text-xs bg-danger/10 border border-danger/20 rounded p-2">
                        <span className="font-medium">Row {err.row}:</span> {err.error}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setShowResult(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
