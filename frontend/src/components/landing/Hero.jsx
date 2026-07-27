import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Scan,
  ShoppingCart,
  FileCheck2,
  Package,
  AlertTriangle,
  Receipt,
  Plus,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import confetti from "canvas-confetti";
import FloatingPillsBackground from "./FloatingPillsBackground";
import ThermometerGauge from "./ThermometerGauge";

export default function Hero({ onOpenLiveDemo }) {
  const [activeTab, setActiveTab] = useState("pos");

  // POS State Simulation
  const [cart, setCart] = useState([
    { id: 1, name: "Amoxicillin 500mg", price: 450, qty: 1, batch: "BAT-9021" },
    { id: 2, name: "Paracetamol 500mg", price: 120, qty: 2, batch: "BAT-4410" },
  ]);
  const [isScanning, setIsScanning] = useState(false);
  const [saleCompleted, setSaleCompleted] = useState(false);

  const availableItems = [
    { name: "Ciprofloxacin 500mg", price: 650, batch: "BAT-8820" },
    { name: "Cetirizine 10mg", price: 180, batch: "BAT-3091" },
    { name: "Omeprazole 20mg", price: 520, batch: "BAT-1102" },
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
    }, 400);
  };

  const handleCompleteSale = () => {
    setSaleCompleted(true);
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.6 },
    });
    setTimeout(() => {
      setSaleCompleted(false);
      setCart([
        { id: 1, name: "Amoxicillin 500mg", price: 450, qty: 1, batch: "BAT-9021" },
      ]);
    }, 3000);
  };

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <section className="relative pt-32 pb-24 md:pt-40 md:pb-32 overflow-hidden bg-slate-50 text-slate-900 border-b border-slate-200">
      {/* Animated Floating Pills Particle Layer */}
      <FloatingPillsBackground />

      {/* Background grid & warm orange mesh glow */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-70 pointer-events-none" />

      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-tr from-orange-400/20 via-amber-300/20 to-orange-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[400px] h-[400px] bg-orange-500/15 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-6 z-10">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Copy */}
          <div className="lg:col-span-6 space-y-8">
            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="text-5xl md:text-6xl lg:text-7xl font-black tracking-tight leading-[1.08] text-slate-900"
            >
              Run Your Pharmacy With{" "}
              <span className="bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 bg-clip-text text-transparent drop-shadow-sm">
                AI Precision
              </span>
            </motion.h1>

            {/* Subheadline */}
            <motion.p
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="text-lg md:text-xl text-slate-700 font-semibold leading-relaxed max-w-xl"
            >
              Unify point-of-sale, FEFO batch tracking, automated supplier reordering,
              and AI prescription auditing into one seamless, cloud-native platform.
            </motion.p>

            {/* Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="flex flex-col sm:flex-row gap-4 pt-2"
            >
              <Button
                size="lg"
                className="text-base font-extrabold px-8 h-14 rounded-2xl bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 hover:from-orange-600 hover:to-orange-700 text-white shadow-xl shadow-orange-500/25 hover:shadow-orange-500/40 hover:scale-[1.02] transition-all duration-300"
                asChild
              >
                <Link to="/register" className="flex items-center gap-2">
                  Start 7-Day Free Trial <ArrowRight className="w-5 h-5" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={onOpenLiveDemo}
                className="text-base font-extrabold px-7 h-14 rounded-2xl border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:text-orange-600 shadow-sm backdrop-blur-md transition-all duration-300 flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-orange-600" /> See Live Demo
              </Button>
            </motion.div>

            {/* Trust Badges */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="pt-4 grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-slate-300/80 text-xs font-bold text-slate-600"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0" />
                <span>Regulatory Compliant</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                <span>99.9% Uptime SLA</span>
              </div>
              <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                <TrendingUp className="w-4 h-4 text-orange-600 shrink-0" />
                <span>60-Day Forecasts</span>
              </div>
            </motion.div>
          </div>

          {/* Right Column: Interactive Software Simulator */}
          <div className="lg:col-span-6 space-y-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="relative rounded-3xl border border-slate-200 bg-white/95 backdrop-blur-2xl shadow-2xl shadow-slate-300/50 overflow-hidden"
            >
              {/* Window Header Bar */}
              <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-rose-500" />
                  <div className="w-3 h-3 rounded-full bg-amber-500" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span className="ml-2 text-xs font-black text-slate-700 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-orange-600" /> Kubia Live Simulator
                  </span>
                </div>
                <div className="flex items-center gap-1 bg-slate-200/80 p-1 rounded-xl text-[11px] font-bold">
                  <button
                    onClick={() => setActiveTab("pos")}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      activeTab === "pos"
                        ? "bg-orange-600 text-white shadow-sm"
                        : "text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    POS
                  </button>
                  <button
                    onClick={() => setActiveTab("ocr")}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      activeTab === "ocr"
                        ? "bg-orange-600 text-white shadow-sm"
                        : "text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    AI Prescription
                  </button>
                  <button
                    onClick={() => setActiveTab("fefo")}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      activeTab === "fefo"
                        ? "bg-orange-600 text-white shadow-sm"
                        : "text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    FEFO Stock
                  </button>
                </div>
              </div>

              {/* Window Body Container */}
              <div className="p-6 min-h-[380px] flex flex-col justify-between">
                <AnimatePresence mode="wait">
                  {/* TAB 1: POS Terminal */}
                  {activeTab === "pos" && (
                    <motion.div
                      key="pos"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <div>
                          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Active Register</p>
                          <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                            <ShoppingCart className="w-4 h-4 text-orange-600" /> Express POS Counter 01
                          </h4>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500">Total Due</p>
                          <p className="text-xl font-black text-orange-600">KSh {total.toLocaleString()}</p>
                        </div>
                      </div>

                      {/* Barcode Laser Indicator */}
                      {isScanning && (
                        <div className="relative h-1 bg-gradient-to-r from-transparent via-orange-500 to-transparent animate-pulse rounded-full" />
                      )}

                      {/* Cart List */}
                      <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                        {cart.map((item) => (
                          <div
                            key={item.id}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                          >
                            <div>
                              <p className="font-extrabold text-slate-900">{item.name}</p>
                              <p className="text-[10px] text-slate-500 font-medium">Batch: {item.batch} • Qty: {item.qty}</p>
                            </div>
                            <span className="font-black text-orange-600">KSh {item.price * item.qty}</span>
                          </div>
                        ))}
                      </div>

                      {/* Add Item Simulation Bar */}
                      <div className="pt-2 border-t border-slate-200">
                        <p className="text-[11px] font-bold text-slate-500 mb-2">Simulate Barcode Scan:</p>
                        <div className="flex flex-wrap gap-2">
                          {availableItems.map((item) => (
                            <button
                              key={item.name}
                              onClick={() => handleAddItem(item)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold flex items-center gap-1 border border-slate-200 transition-colors"
                            >
                              <Plus className="w-3 h-3 text-orange-600" /> {item.name}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Checkout Action */}
                      <Button
                        onClick={handleCompleteSale}
                        disabled={saleCompleted}
                        className="w-full mt-3 h-11 font-extrabold bg-orange-600 hover:bg-orange-700 text-white rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-orange-600/20"
                      >
                        {saleCompleted ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-white" /> Receipt Generated!
                          </>
                        ) : (
                          <>
                            <Receipt className="w-4 h-4" /> Complete & Print E-Receipt
                          </>
                        )}
                      </Button>
                    </motion.div>
                  )}

                  {/* TAB 2: AI Prescription OCR */}
                  {activeTab === "ocr" && (
                    <motion.div
                      key="ocr"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <div>
                          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">AI Vision Engine</p>
                          <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                            <FileCheck2 className="w-4 h-4 text-orange-600" /> Prescription OCR Scanner
                          </h4>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-700 text-[10px] font-extrabold">
                          Confidence 99.4%
                        </span>
                      </div>

                      {/* Scanner Mockup */}
                      <div className="relative p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                          <span>Patient: <strong className="text-slate-900">Sarah Jenkins</strong></span>
                          <span>Dr. R. Mwangi (MD)</span>
                        </div>

                        <div className="p-3 rounded-xl bg-white border border-orange-500/30 text-xs space-y-1.5 shadow-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-orange-700 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-orange-600" /> Amoxicillin Trihydrate 500mg
                            </span>
                            <span className="text-[10px] text-slate-500 font-bold">TID x 7 Days</span>
                          </div>
                          <p className="text-[11px] text-slate-600">Auto-matched to Inventory Batch <code className="text-orange-600 font-mono font-bold">BAT-9021</code></p>
                        </div>

                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-amber-900">AI Safety Alert: Drug Interaction Check</p>
                            <p className="text-[11px] text-amber-800">No dangerous cross-interactions detected with Sarahs active allergy records.</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-600 font-semibold pt-1">
                        <span className="flex items-center gap-1">
                          <Scan className="w-3.5 h-3.5 text-orange-600" /> Scanned in 0.4 seconds
                        </span>
                        <span className="text-orange-600 font-extrabold">Ready for Dispensing</span>
                      </div>
                    </motion.div>
                  )}

                  {/* TAB 3: FEFO Stock Monitor */}
                  {activeTab === "fefo" && (
                    <motion.div
                      key="fefo"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <div>
                          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Smart Inventory</p>
                          <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                            <Package className="w-4 h-4 text-orange-600" /> First-Expiring-First-Out (FEFO)
                          </h4>
                        </div>
                        <span className="text-xs font-extrabold text-slate-600">Batch Guard</span>
                      </div>

                      {/* Batch Expiry Timeline items */}
                      <div className="space-y-2.5">
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-extrabold text-rose-900">Insulin Glargine (100U/ml)</p>
                            <p className="text-[10px] text-rose-700 font-semibold">Batch: BAT-0091 • Expiring in 12 days</p>
                          </div>
                          <span className="px-2 py-1 rounded bg-rose-200 text-rose-900 font-black text-[10px] uppercase">
                            Prioritize Dispense
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-extrabold text-amber-900">Metformin 500mg</p>
                            <p className="text-[10px] text-amber-700 font-semibold">Batch: BAT-4410 • Expiring in 45 days</p>
                          </div>
                          <span className="px-2 py-1 rounded bg-amber-200 text-amber-900 font-black text-[10px] uppercase">
                            Warning Level
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-extrabold text-orange-950">Paracetamol Syrup 100ml</p>
                            <p className="text-[10px] text-orange-700 font-semibold">Batch: BAT-8890 • Expiring in 340 days</p>
                          </div>
                          <span className="px-2 py-1 rounded bg-orange-200 text-orange-900 font-black text-[10px] uppercase">
                            Optimal Batch
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-600">Auto PO Trigger Status:</span>
                        <span className="text-orange-600 font-black flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Supplier Email Scheduled
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Footer status bar of simulator */}
                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-bold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" /> Real-time Cloud Sync Active
                  </span>
                  <span>KubiaPro OS v2.4</span>
                </div>
              </div>
            </motion.div>

            {/* Clinical Thermometer Medical Gauge Component */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <ThermometerGauge />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}