import React, { useState, useRef, useEffect } from "react";
import { X, AlertCircle } from "lucide-react";
import { toUserMessage } from "@/lib/errors";

export default function QRScanner({ open, onScan, onClose }) {
  const videoRef = useRef(null);
  const [error, setError] = useState("");
  const activeRef = useRef(false);
  const detectorRef = useRef(null);
  const rafRef = useRef(null);
  const onScanRef = useRef(onScan);

  useEffect(() => { onScanRef.current = onScan; }, [onScan]);

  useEffect(() => {
    if (!open) return;

    let stream;
    activeRef.current = true;
    setError("");

    const start = async () => {
      try {
        if (!("BarcodeDetector" in window)) {
          setError("QR scanning isn't supported in this browser. Please use Chrome or Edge.");
          return;
        }
        detectorRef.current = new window.BarcodeDetector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          scanLoop();
        }
      } catch (e) {
        setError(toUserMessage(e, "Could not access camera"));
      }
    };

    const scanLoop = async () => {
      if (!activeRef.current || !videoRef.current) return;
      try {
        const codes = await detectorRef.current.detect(videoRef.current);
        if (codes.length > 0) {
          activeRef.current = false;
          onScanRef.current(codes[0].rawValue);
          return;
        }
      } catch (e) { /* continue scanning */ }
      rafRef.current = requestAnimationFrame(scanLoop);
    };

    start();

    return () => {
      activeRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80" onClick={onClose}>
      <div className="relative w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
        <div className="relative rounded-2xl overflow-hidden bg-black aspect-square">
          {error ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center gap-3">
              <AlertCircle className="w-12 h-12 text-red-400" />
              <p className="text-sm">{error}</p>
            </div>
          ) : (
            <>
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-48 h-48 border-2 border-white/70 rounded-xl relative">
                  <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-primary rounded-tl-lg" />
                  <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-primary rounded-tr-lg" />
                  <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-primary rounded-bl-lg" />
                  <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-primary rounded-br-lg" />
                </div>
              </div>
              <p className="absolute bottom-4 left-0 right-0 text-center text-white text-sm">Point camera at QR code</p>
            </>
          )}
        </div>
        <button onClick={onClose} className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-lg">
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}