import React, { useState, useEffect, useRef } from "react";
import { db } from "@/api/adapter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { Upload, Loader2, Send, Paperclip, X } from "lucide-react";
import { toUserMessage } from "@/lib/errors";

export default function ShareDocumentDialog({ open, onOpenChange, hospital }) {
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [fileUrl, setFileUrl] = useState(null);
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const fileRef = useRef(null);
  const { toast } = useToast();

  // Reset when dialog opens for a different hospital
  useEffect(() => {
    if (open && hospital) {
      setSubject(`Document from KubiaProPharma — ${hospital.name}`);
      setMessage(`Dear ${hospital.name},\n\nPlease find the attached document.\n\nRegards,\nKubiaProPharma`);
    }
  }, [open, hospital]);

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await db.integrations.Core.UploadFile({ file });
      setFileUrl(file_url);
      setFileName(file.name);
    } catch (e) {
      toast({ title: "Upload failed", description: toUserMessage(e), variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async () => {
    if (!toEmail) {
      toast({ title: "Email required", description: "Enter the recipient email address.", variant: "destructive" });
      return;
    }
    if (!fileUrl) {
      toast({ title: "No document", description: "Upload a document to share.", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      const res = await db.functions.invoke("shareHospitalDocument", {
        to_email: toEmail,
        subject,
        message,
        file_url: fileUrl,
        file_name: fileName,
      });
      if (res.data?.success) {
        toast({ title: "Document sent!", description: `Email delivered to ${toEmail}` });
        handleClose();
      } else {
        throw new Error(res.data?.error || "Failed to send");
      }
    } catch (e) {
      toast({ title: "Send failed", description: e.response?.data?.error || e.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const handleClose = () => {
    setToEmail("");
    setSubject("");
    setMessage("");
    setFileUrl(null);
    setFileName("");
    onOpenChange(false);
  };

  if (!hospital) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o ? handleClose() : onOpenChange(o)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="w-4 h-4 text-primary" />
            Share Document with {hospital.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div>
            <Label>Recipient Email *</Label>
            <Input
              type="email"
              value={toEmail}
              onChange={e => setToEmail(e.target.value)}
              placeholder="hospital@example.com"
            />
            <p className="text-[11px] text-muted-foreground mt-1">Enter the hospital/clinic email address</p>
          </div>

          <div>
            <Label>Subject</Label>
            <Input value={subject} onChange={e => setSubject(e.target.value)} />
          </div>

          <div>
            <Label>Message</Label>
            <Textarea value={message} onChange={e => setMessage(e.target.value)} rows={4} />
          </div>

          <div>
            <Label>Document *</Label>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={e => e.target.files[0] && handleFileUpload(e.target.files[0])}
            />
            {!fileUrl ? (
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="w-full flex flex-col items-center gap-2 py-6 border-2 border-dashed border-border rounded-xl hover:border-primary/50 hover:bg-accent/30 transition-colors"
              >
                {uploading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                ) : (
                  <Upload className="w-5 h-5 text-muted-foreground" />
                )}
                <span className="text-xs font-medium">{uploading ? "Uploading..." : "Click to upload document"}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 p-2.5 rounded-lg border border-border bg-accent/30">
                <Paperclip className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-xs font-medium truncate flex-1">{fileName}</span>
                <button onClick={() => { setFileUrl(null); setFileName(""); }} className="text-muted-foreground hover:text-destructive">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-2">
          <Button variant="outline" onClick={handleClose} disabled={sending}>Cancel</Button>
          <Button onClick={handleSend} disabled={sending || uploading || !fileUrl} className="gap-2">
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {sending ? "Sending..." : "Send Document"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}