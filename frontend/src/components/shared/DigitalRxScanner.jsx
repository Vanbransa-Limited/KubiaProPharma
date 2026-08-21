import React, { useState, useRef, useEffect } from "react";
import { db } from "@/api/adapter";
import { Camera, Loader2, ScanLine, X, AlertCircle, CheckCircle2, Pill } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

export default function DigitalRxScanner({ onResult }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [streaming, setStreaming] = useState(false);
  const [captured, setCaptured] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const streamRef = useRef(null);
  const { toast } = useToast();

  const startCamera = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStreaming(true);
    } catch (e) {
      setError(toUserMessage(e, "Could not access camera"));
      toast({ title: "Camera error", description: toUserMessage(e), variant: "destructive" });
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setStreaming(false);
  };

  useEffect(() => () => stopCamera(), []);

  const capture = () => {
    if (!videoRef.current) return;
    const canvas = canvasRef.current || document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext("2d").drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setCaptured(dataUrl);
    stopCamera();
  };

  const analyze = async () => {
    if (!captured) return;
    setAnalyzing(true);
    setError("");
    try {
      const { file_url } = await db.integrations.Core.UploadFile({ file: dataURLtoFile(captured, "prescription.jpg") });
      const prompt = `You are an expert pharmacist AI. Read this prescription image and extract ALL information.

Return structured data with:
- patient_name: patient name if visible, or null
- prescribed_by: doctor name if visible, or null
- date: prescription date if visible, or null
- medications: array of { name, strength, quantity, dosage_instructions, is_controlled }
- warnings: array of any safety concerns (illegible parts, missing info, suspicious patterns)
- authenticity_flags: array of any authenticity concerns (signatures, letterhead, format issues)
- is_complete: boolean — whether the prescription appears complete and valid

Be thorough. Flag anything suspicious or illegible.`;

      const response = await db.integrations.Core.InvokeLLM({
        prompt,
        file_urls: [file_url],
        response_json_schema: {
          type: "object",
          properties: {
            patient_name: { type: "string" },
            prescribed_by: { type: "string" },
            date: { type: "string" },
            medications: { type: "array", items: { type: "object", properties: {
              name: { type: "string" }, strength: { type: "string" },
              quantity: { type: "string" }, dosage_instructions: { type: "string" }, is_controlled: { type: "boolean" }
            }}},
            warnings: { type: "array", items: { type: "string" } },
            authenticity_flags: { type: "array", items: { type: "string" } },
            is_complete: { type: "boolean" },
          },
        },
      });

      const data = typeof response === "string" ? JSON.parse(response) : response;
      setResult({ ...data, image_url: file_url });
      if (onResult) onResult({ ...data, image_url: file_url });
    } catch (e) {
      setError(toUserMessage(e, "Analysis failed"));
    } finally {
      setAnalyzing(false);
    }
  };

  const dataURLtoFile = (dataurl, filename) => {
    const arr = dataurl.split(",");
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    const u8 = new Uint8Array(bstr.length);
    for (let i = 0; i < bstr.length; i++) u8[i] = bstr.charCodeAt(i);
    return new File([u8], filename, { type: mime });
  };

  const reset = () => {
    setCaptured(null);
    setResult(null);
    setError("");
  };

  return (
    <div className="space-y-4">
      <div className="relative rounded-xl overflow-hidden border bg-black aspect-video max-w-md">
        {captured ? (
          <img src={captured} alt="Captured Rx" className="w-full h-full object-contain" />
        ) : (
          <>
            <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
            {!streaming && !error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
                <Camera className="w-10 h-10 opacity-50" />
                <p className="text-sm opacity-70">Camera is off</p>
              </div>
            )}
            {error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center gap-2">
                <AlertCircle className="w-8 h-8 text-red-400" />
                <p className="text-xs">{error}</p>
              </div>
            )}
            {streaming && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-56 h-40 border-2 border-white/60 rounded-lg" />
              </div>
            )}
          </>
        )}
      </div>
      <canvas ref={canvasRef} className="hidden" />

      <div className="flex flex-wrap gap-2">
        {!captured && !streaming && (
          <Button onClick={startCamera} className="gap-2"><Camera className="w-4 h-4" /> Start Camera</Button>
        )}
        {streaming && (
          <>
            <Button onClick={capture} className="gap-2"><ScanLine className="w-4 h-4" /> Capture</Button>
            <Button variant="outline" onClick={stopCamera}>Cancel</Button>
          </>
        )}
        {captured && !result && (
          <>
            <Button onClick={analyze} disabled={analyzing} className="gap-2">
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
              {analyzing ? "Analyzing..." : "Analyze Prescription"}
            </Button>
            <Button variant="outline" onClick={() => { setCaptured(null); startCamera(); }} className="gap-2">Retake</Button>
          </>
        )}
        {result && <Button variant="outline" onClick={reset} className="gap-2"><X className="w-4 h-4" /> New Scan</Button>}
      </div>

      {result && (
        <div className="space-y-3">
          {/* Status badge */}
          <div className={`flex items-center gap-2 p-3 rounded-lg border ${
            result.is_complete ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"
          }`}>
            {result.is_complete ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <AlertCircle className="w-5 h-5 text-amber-600" />}
            <span className="text-sm font-medium">
              {result.is_complete ? "Prescription appears complete and valid" : "Prescription has issues — review flags below"}
            </span>
          </div>

          {/* Details */}
          {(result.patient_name || result.prescribed_by || result.date) && (
            <div className="rounded-lg border p-3 grid grid-cols-3 gap-3 text-sm">
              {result.patient_name && <div><p className="text-xs text-muted-foreground">Patient</p><p className="font-medium">{result.patient_name}</p></div>}
              {result.prescribed_by && <div><p className="text-xs text-muted-foreground">Doctor</p><p className="font-medium">{result.prescribed_by}</p></div>}
              {result.date && <div><p className="text-xs text-muted-foreground">Date</p><p className="font-medium">{result.date}</p></div>}
            </div>
          )}

          {/* Medications */}
          {result.medications?.length > 0 && (
            <div className="rounded-lg border p-3">
              <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5"><Pill className="w-3.5 h-3.5" /> Detected Medications</p>
              <div className="space-y-1.5">
                {result.medications.map((med, i) => (
                  <div key={i} className="flex items-center justify-between text-sm py-1.5 border-b last:border-0">
                    <div>
                      <span className="font-medium">{med.name}</span>
                      {med.strength && <span className="text-muted-foreground"> {med.strength}</span>}
                      {med.dosage_instructions && <p className="text-xs text-muted-foreground">{med.dosage_instructions}</p>}
                    </div>
                    {med.is_controlled && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">Controlled</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Warnings */}
          {result.warnings?.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-semibold text-amber-700 mb-1.5 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" /> Safety Warnings</p>
              <ul className="space-y-1">{result.warnings.map((w, i) => <li key={i} className="text-xs text-amber-800">• {w}</li>)}</ul>
            </div>
          )}

          {/* Authenticity */}
          {result.authenticity_flags?.length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="text-xs font-semibold text-red-700 mb-1.5 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" /> Authenticity Concerns</p>
              <ul className="space-y-1">{result.authenticity_flags.map((f, i) => <li key={i} className="text-xs text-red-800">• {f}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}