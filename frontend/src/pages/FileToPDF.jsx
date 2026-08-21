import React, { useState, useRef } from "react";
import PageHeader from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Upload, FileText, Download, Trash2, GripVertical, FileImage, ArrowUp, ArrowDown, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { jsPDF } from "jspdf";
import { toUserMessage } from "@/lib/errors";

export default function FileToPDF() {
  const [files, setFiles] = useState([]);
  const [converting, setConverting] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const fileInputRef = useRef(null);
  const { toast } = useToast();

  const handleFileSelect = (e) => {
    const selected = Array.from(e.target.files);
    const images = selected.filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) {
      toast({ title: "No images", description: "Please select image files (JPG, PNG, etc.)", variant: "destructive" });
      return;
    }
    const newFiles = images.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      url: URL.createObjectURL(file),
      name: file.name,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
    setPdfUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const dropped = Array.from(e.dataTransfer.files);
    const images = dropped.filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return;
    const newFiles = images.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      url: URL.createObjectURL(file),
      name: file.name,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
    setPdfUrl(null);
  };

  const removeFile = (id) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((f) => f.id !== id);
    });
    setPdfUrl(null);
  };

  const moveFile = (index, direction) => {
    setFiles((prev) => {
      const next = [...prev];
      const swapIndex = index + direction;
      if (swapIndex < 0 || swapIndex >= next.length) return prev;
      [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
      return next;
    });
  };

  const convertToPDF = async () => {
    if (files.length === 0) {
      toast({ title: "No files", description: "Add at least one image to convert", variant: "destructive" });
      return;
    }
    setConverting(true);
    setPdfUrl(null);
    try {
      const pdf = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 20;
      const maxWidth = pageWidth - margin * 2;
      const maxHeight = pageHeight - margin * 2;

      for (let i = 0; i < files.length; i++) {
        const img = await loadImage(files[i].url);
        const ratio = Math.min(maxWidth / img.width, maxHeight / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        const x = (pageWidth - w) / 2;
        const y = (pageHeight - h) / 2;

        if (i > 0) pdf.addPage();
        pdf.addImage(img.data, img.format, x, y, w, h);
      }

      const blob = pdf.output("blob");
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      toast({ title: "PDF created", description: `${files.length} page(s) converted successfully` });
    } catch (e) {
      toast({ title: "Conversion failed", description: toUserMessage(e), variant: "destructive" });
    } finally {
      setConverting(false);
    }
  };

  const loadImage = (url) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
        resolve({ data: dataUrl, format: "JPEG", width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = url;
    });
  };

  const downloadPDF = () => {
    if (!pdfUrl) return;
    const a = document.createElement("a");
    a.href = pdfUrl;
    a.download = `converted_${new Date().toISOString().slice(0, 10)}.pdf`;
    a.click();
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 mx-auto">
      <PageHeader title="File to PDF Converter" subtitle="Upload photos or scans of physical documents and combine them into a single PDF" />

      <div className="grid lg:grid-cols-3 gap-5">
        {/* Upload + file list */}
        <div className="lg:col-span-2 space-y-4">
          {/* Drop zone */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-2xl border-2 border-dashed border-border bg-card hover:border-primary/50 hover:bg-accent/30 transition-colors p-10 text-center cursor-pointer"
          >
            <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Upload className="w-7 h-7 text-primary" />
            </div>
            <p className="text-sm font-semibold text-foreground">Drop images here or click to browse</p>
            <p className="text-xs text-muted-foreground mt-1">JPG, PNG, WebP, GIF — multiple files supported</p>
            <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileSelect} className="hidden" />
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="bg-card rounded-2xl border border-border p-4 space-y-2">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <FileImage className="w-4 h-4 text-primary" /> {files.length} file(s) — drag to reorder
                </h3>
                <Button variant="ghost" size="sm" className="text-xs text-destructive" onClick={() => { files.forEach((f) => URL.revokeObjectURL(f.url)); setFiles([]); setPdfUrl(null); }}>
                  Clear all
                </Button>
              </div>
              {files.map((file, index) => (
                <div key={file.id} className="flex items-center gap-3 p-2 rounded-xl bg-secondary/40 hover:bg-secondary/70 transition-colors group">
                  <GripVertical className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <img src={file.url} alt={file.name} className="w-12 h-12 rounded-lg object-cover border border-border flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground">Page {index + 1} · {(file.file.size / 1024).toFixed(0)} KB</p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => moveFile(index, -1)} disabled={index === 0} className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground disabled:opacity-30">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => moveFile(index, 1)} disabled={index === files.length - 1} className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground disabled:opacity-30">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => removeFile(file.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Convert button */}
          {files.length > 0 && (
            <Button onClick={convertToPDF} disabled={converting} className="w-full h-12 gap-2 text-base">
              {converting ? <><Loader2 className="w-5 h-5 animate-spin" /> Converting...</> : <><FileText className="w-5 h-5" /> Convert to PDF</>}
            </Button>
          )}
        </div>

        {/* Preview panel */}
        <div className="lg:col-span-1">
          <div className="bg-card rounded-2xl border border-border p-5 sticky top-6">
            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> PDF Preview
            </h3>
            {pdfUrl ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-border overflow-hidden bg-secondary/20">
                  <iframe src={pdfUrl} className="w-full h-[400px]" title="PDF Preview" />
                </div>
                <Button onClick={downloadPDF} className="w-full gap-2">
                  <Download className="w-4 h-4" /> Download PDF
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <FileText className="w-10 h-10 text-muted-foreground/40 mb-3" />
                <p className="text-xs text-muted-foreground">Your converted PDF will appear here</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}