import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ShoppingCart,
  FileCheck2,
  Package,
  Plus,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Scan,
  Sparkles,
  Zap,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import confetti from "canvas-confetti";

export default function LiveDemoModal({ isOpen, onClose }) {
  const [activeTab, setActiveTab] = useState("pos");

  // POS State
  const [cart, setCart] = useState([
    { id: 1, name: "Amoxicillin 500mg Caps", price: 450, qty: 2, batch: "BAT-9021", exp: "14 Days" },
    { id: 2, name: "Paracetamol 500mg Tabs", price: 120, qty: 1, batch: "BAT-4410", exp: "180 Days" },
  ]);
  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");
  const [isScanning, setIsScanning] = useState(false);
  const [saleCompleted, setSaleCompleted] = useState(false);

  // AI OCR State
  const [ocrStatus, setOcrStatus] = useState("idle"); // 'idle', 'scanning', 'complete'

  const catalog = [
    { name: "Ciprofloxacin 500mg", price: 650, batch: "BAT-8820", exp: "45 Days" },
    { name: "Cetirizine 10mg", price: 180, batch: "BAT-3091", exp: "220 Days" },
    { name: "Omeprazole 20mg", price: 520, batch: "BAT-1102", exp: "90 Days" },
    { name: "Metformin 500mg", price: 290, batch: "BAT-7701", exp: "15 Days" },
  ];

  const handleAddItem = (item) => {
    setIsScanning(true);
    setTimeout(() => {
      setCart((prev) => {
        const existing = prev.find((i) => i.name === item.name);
        if (existing) {
          return prev.map((i) =>
            i.name === item.name ? { ...i, qty: i.qty + 1 } : i
          );
        }
        return [...prev, { ...item, id: Date.now(), qty: 1 }];
      });
      setIsScanning(false);
    }, 300);
  };

  const handleCompleteSale = () => {
    setSaleCompleted(true);
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.6 },
    });
    setTimeout(() => {
      setSaleCompleted(false);
    }, 3500);
  };

  const handleRunOcr = () => {
    setOcrStatus("scanning");
    setTimeout(() => {
      setOcrStatus("complete");
    }, 1200);
  };

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-slate-950/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-5xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Modal Header */}
          <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black text-white">KubiaPro OS Live Interactive Sandbox</h3>
                  <span className="px-2 py-0.5 rounded bg-orange-500/20 text-orange-400 font-extrabold text-[10px] uppercase">
                    Live Demo Mode
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-medium">Test real pharmacy transactions, AI OCR scans, and FEFO inventory</p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="px-6 py-3 bg-slate-100 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
            <button
              onClick={() => setActiveTab("pos")}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                activeTab === "pos"
                  ? "bg-orange-600 text-white shadow-md shadow-orange-600/25"
                  : "bg-white border border-slate-200 text-slate-700 hover:text-slate-900"
              }`}
            >
              <ShoppingCart className="w-4 h-4" /> Express POS Register
            </button>
            <button
              onClick={() => setActiveTab("ocr")}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                activeTab === "ocr"
                  ? "bg-orange-600 text-white shadow-md shadow-orange-600/25"
                  : "bg-white border border-slate-200 text-slate-700 hover:text-slate-900"
              }`}
            >
              <FileCheck2 className="w-4 h-4" /> AI Prescription Scanner
            </button>
            <button
              onClick={() => setActiveTab("fefo")}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                activeTab === "fefo"
                  ? "bg-orange-600 text-white shadow-md shadow-orange-600/25"
                  : "bg-white border border-slate-200 text-slate-700 hover:text-slate-900"
              }`}
            >
              <Package className="w-4 h-4" /> FEFO Expiry Radar
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {/* TAB 1: POS REGISTER */}
            {activeTab === "pos" && (
              <div className="grid lg:grid-cols-12 gap-6">
                {/* Left: Product Catalog */}
                <div className="lg:col-span-6 space-y-4">
                  <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    Scan or Select Inventory Items
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    {catalog.map((prod) => (
                      <button
                        key={prod.name}
                        onClick={() => handleAddItem(prod)}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 hover:border-orange-500 hover:bg-orange-50/50 text-left transition-all group flex flex-col justify-between"
                      >
                        <div>
                          <p className="font-extrabold text-xs text-slate-900 group-hover:text-orange-600">
                            {prod.name}
                          </p>
                          <p className="text-[10px] text-slate-500 font-semibold mt-1">
                            Batch: {prod.batch} • Exp: {prod.exp}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <span className="font-black text-xs text-orange-600">KSh {prod.price}</span>
                          <span className="w-6 h-6 rounded-lg bg-orange-500/10 text-orange-600 group-hover:bg-orange-600 group-hover:text-white flex items-center justify-center transition-colors">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right: Active Cart & Checkout */}
                <div className="lg:col-span-6 p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Cart items: {cart.length}</span>
                        <h4 className="text-sm font-black text-slate-900">Active Bill #KUB-49102</h4>
                      </div>
                      <span className="text-xl font-black text-orange-600">KSh {total.toLocaleString()}</span>
                    </div>

                    {isScanning && (
                      <div className="h-1 bg-gradient-to-r from-transparent via-orange-500 to-transparent animate-pulse rounded-full" />
                    )}

                    {/* Cart Items */}
                    <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                      {cart.map((item) => (
                        <div key={item.id} className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-extrabold text-slate-900">{item.name}</p>
                            <p className="text-[10px] text-slate-500">Batch: {item.batch} • Exp: {item.exp}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-black text-orange-600">KSh {item.price * item.qty}</p>
                            <p className="text-[10px] text-slate-400 font-semibold">Qty: {item.qty}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Payment Method Selector */}
                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <p className="text-[11px] font-bold text-slate-500 uppercase">Payment Method:</p>
                      <div className="grid grid-cols-3 gap-2">
                        {["M-Pesa", "Cash", "Card / Ins."].map((method) => (
                          <button
                            key={method}
                            onClick={() => setPaymentMethod(method)}
                            className={`py-1.5 px-2 rounded-xl text-xs font-black border transition-all ${
                              paymentMethod === method
                                ? "bg-orange-600 text-white border-orange-600 shadow-sm"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {method}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <Button
                    onClick={handleCompleteSale}
                    disabled={saleCompleted}
                    className="w-full h-12 font-black bg-orange-600 hover:bg-orange-700 text-white rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-orange-600/20"
                  >
                    {saleCompleted ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-white" /> Receipt Generated & Stock Updated!
                      </>
                    ) : (
                      <>
                        <Receipt className="w-4 h-4" /> Checkout ({paymentMethod}) & Print E-Receipt
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* TAB 2: AI OCR */}
            {activeTab === "ocr" && (
              <div className="space-y-6">
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                        <Scan className="w-4 h-4 text-orange-600" /> Prescriptive AI Vision Diagnostics
                      </h4>
                      <p className="text-xs text-slate-500 font-semibold">Simulate scanning a digital prescription image</p>
                    </div>
                    <Button
                      onClick={handleRunOcr}
                      disabled={ocrStatus === "scanning"}
                      className="font-extrabold bg-orange-600 hover:bg-orange-700 text-white rounded-xl"
                    >
                      {ocrStatus === "scanning" ? "Scanning..." : "Simulate OCR Scan"}
                    </Button>
                  </div>

                  {ocrStatus === "scanning" && (
                    <div className="p-6 bg-white border border-slate-200 rounded-xl text-center space-y-3">
                      <div className="w-full h-1.5 bg-gradient-to-r from-transparent via-orange-500 to-transparent animate-pulse rounded-full" />
                      <p className="text-xs font-bold text-orange-600">Extracting patient info, drug dosage, and doctor KMPDC license...</p>
                    </div>
                  )}

                  {ocrStatus === "complete" && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                      <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
                        <div className="flex justify-between text-xs font-black text-slate-900">
                          <span>Patient: <strong>James K. Kariuki</strong></span>
                          <span>Reg. Dr. A. Patel (#KMPDC-8841)</span>
                        </div>
                        <div className="p-3 rounded-lg bg-orange-50 border border-orange-200 text-xs font-bold text-orange-900">
                          Matched Item: Augmentin 625mg Tablets (TID x 5 Days) → Batch BAT-8820
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Dosage Safety Passed: No cross-interaction alerts for patient history.
                      </div>
                    </motion.div>
                  )}

                  {ocrStatus === "idle" && (
                    <div className="p-8 border-2 border-dashed border-slate-300 rounded-2xl text-center space-y-2">
                      <FileCheck2 className="w-10 h-10 text-orange-600 mx-auto" />
                      <p className="text-sm font-extrabold text-slate-900">Click "Simulate OCR Scan" above</p>
                      <p className="text-xs text-slate-500 font-semibold">Processes JPG, PNG, and PDF medical scripts in milliseconds.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: FEFO RADAR */}
            {activeTab === "fefo" && (
              <div className="space-y-4">
                <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                  Live Expiration Radar & Auto-PO Dispatch
                </h4>
                <div className="space-y-2.5">
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between text-xs font-extrabold">
                    <div>
                      <p className="text-rose-900 text-sm">Amoxicillin 500mg Caps (Batch BAT-9021)</p>
                      <p className="text-rose-700 font-semibold">14 Days to Expiry • Safety Level Triggered</p>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-rose-200 text-rose-900 font-black uppercase text-[10px]">
                      Auto PO Sent to Supplier
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs font-extrabold">
                    <div>
                      <p className="text-amber-900 text-sm">Metformin 500mg (Batch BAT-7701)</p>
                      <p className="text-amber-700 font-semibold">15 Days to Expiry • Priority Dispense</p>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-amber-200 text-amber-900 font-black uppercase text-[10px]">
                      Warning Level
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-between text-xs font-extrabold">
                    <div>
                      <p className="text-orange-950 text-sm">Paracetamol 500mg Tabs (Batch BAT-4410)</p>
                      <p className="text-orange-700 font-semibold">180 Days to Expiry • Optimal Batch</p>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-orange-200 text-orange-900 font-black uppercase text-[10px]">
                      Optimal Batch
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs text-slate-600 font-bold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-orange-600" /> Test completed? Experience full features in your account.
            </span>
            <Button
              className="w-full sm:w-auto font-black bg-orange-600 hover:bg-orange-700 text-white rounded-xl shadow-lg shadow-orange-600/25"
              onClick={onClose}
            >
              Close Sandbox Demo
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
