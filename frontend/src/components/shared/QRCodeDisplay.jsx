import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function QRCodeDisplay({ open, onClose, value, title }) {
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(value || "")}`;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-xs">
        <DialogHeader><DialogTitle>{title || "QR Code"}</DialogTitle></DialogHeader>
        <div className="flex flex-col items-center gap-4 mt-2">
          {value && (
            <img src={qrUrl} alt="QR Code" className="w-48 h-48 rounded-lg border" />
          )}
          <p className="text-sm text-muted-foreground text-center break-all font-mono">{value}</p>
          <Button variant="outline" className="w-full" onClick={() => window.open(qrUrl, "_blank")}>Download QR</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}