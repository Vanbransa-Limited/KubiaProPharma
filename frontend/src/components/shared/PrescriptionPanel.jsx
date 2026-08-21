import React, { useState, useRef } from "react";
import { db } from "@/api/adapter";
import { Upload, Camera, FileText, X, Trash2, Loader2, CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import QRScanner from "@/components/shared/QRScanner";
import AIPrescriptionAssistant from "@/components/shared/AIPrescriptionAssistant";
import PrescriptionExtractor from "@/components/shared/PrescriptionExtractor";
import { toUserMessage } from "@/lib/errors";

export default function PrescriptionPanel({ customer, prescriptions, onPrescriptionAdded, onPrescriptionRemoved, linkedPrescriptionIds = [], products = [], onAddToCart }) {
  const [showUpload, setShowUpload] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [form, setForm] = useState({ prescribed_by: "", prescription_date: "", notes: "" });
  const fileRef = useRef(null);
  const { toast } = useToast();

  if (!customer) {
    return (
      <div className="p-3 rounded-lg border border-dashed text-center text-xs text-muted-foreground">
        Select a customer to attach prescriptions
      </div>
    );
  }

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await db.integrations.Core.UploadFile({ file });
      setPreviewImage(file_url);
    } catch (e) {
      toast({ title: "Upload failed", description: toUserMessage(e), variant: "destructive" });
    } finally { setUploading(false); }
  };

  const handleCameraCapture = async (file) => {
    setUploading(true);
    try {
      const { file_url } = await db.integrations.Core.UploadFile({ file });
      setPreviewImage(file_url);
      setShowUpload(true);
    } catch (e) {
      toast({ title: "Capture failed", description: toUserMessage(e), variant: "destructive" });
    } finally { setUploading(false); }
  };

  const handleSave = async () => {
    if (!previewImage) {
      toast({ title: "No image", description: "Upload or capture a prescription image first.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const prescription = await db.entities.Prescription.create({
        customer_id: customer.id,
        customer_name: customer.name,
        image_url: previewImage,
        prescribed_by: form.prescribed_by,
        prescription_date: form.prescription_date,
        notes: form.notes,
        status: "pending",
      });
      onPrescriptionAdded(prescription);
      toast({ title: "Prescription saved", description: `Linked to ${customer.name}` });
      setShowUpload(false);
      setPreviewImage(null);
      setForm({ prescribed_by: "", prescription_date: "", notes: "" });
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setUploading(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this prescription?")) return;
    try {
      await db.entities.Prescription.delete(id);
      onPrescriptionRemoved(id);
      toast({ title: "Prescription deleted" });
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    }
  };

  const customerPrescriptions = prescriptions.filter(p => p.customer_id === customer.id);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5" /> Prescriptions ({customerPrescriptions.length})
        </p>
        <div className="flex gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => e.target.files[0] && handleFileUpload(e.target.files[0])}
          />
          <button onClick={() => fileRef.current?.click()} className="p-1.5 rounded-lg border hover:bg-muted" title="Upload prescription">
            <Upload className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <button onClick={() => setScannerOpen(true)} className="p-1.5 rounded-lg border hover:bg-muted" title="Scan with camera">
            <Camera className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Prescription thumbnails */}
      {customerPrescriptions.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {customerPrescriptions.map(p => (
            <div key={p.id} className={`relative flex-shrink-0 w-16 h-16 rounded-lg border overflow-hidden group ${
              linkedPrescriptionIds.includes(p.id) ? "border-primary ring-1 ring-primary" : "border-border"
            }`}>
              <img src={p.image_url} alt="Rx" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                <a href={p.image_url} target="_blank" className="text-white text-[9px] underline">View</a>
                <button onClick={() => handleDelete(p.id)} className="text-white">
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              {linkedPrescriptionIds.includes(p.id) && (
                <div className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-primary flex items-center justify-center">
                  <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {uploading && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading...
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={showUpload} onOpenChange={setShowUpload}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Save Prescription</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            {previewImage && (
              <div className="relative">
                <img src={previewImage} alt="Prescription preview" className="w-full h-48 object-cover rounded-lg border" />
                <button onClick={() => setPreviewImage(null)} className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 flex items-center justify-center">
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>
            )}

            {/* Auto-extract medicines to cart */}
            {previewImage && onAddToCart && (
              <PrescriptionExtractor imageUrl={previewImage} products={products} onAddToCart={onAddToCart} />
            )}

            {/* AI Prescription Assistant */}
            {previewImage && <AIPrescriptionAssistant imageUrl={previewImage} products={products} />}

            <div>
              <Label>Prescribed By</Label>
              <Input value={form.prescribed_by} onChange={e => setForm(prev => ({ ...prev, prescribed_by: e.target.value }))} placeholder="Doctor name" />
            </div>
            <div>
              <Label>Prescription Date</Label>
              <Input type="date" value={form.prescription_date} onChange={e => setForm(prev => ({ ...prev, prescription_date: e.target.value }))} />
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))} placeholder="Dosage instructions, refills, etc." rows={2} />
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 p-2.5 rounded-lg">
              <Clock className="w-3.5 h-3.5" />
              Will be linked to <span className="font-medium text-foreground">{customer.name}</span>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => { setShowUpload(false); setPreviewImage(null); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={uploading || !previewImage}>{uploading ? "Saving..." : "Save Prescription"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Camera Scanner */}
      <QRScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={() => {
          setScannerOpen(false);
          fileRef.current?.click();
        }}
      />
    </div>
  );
}