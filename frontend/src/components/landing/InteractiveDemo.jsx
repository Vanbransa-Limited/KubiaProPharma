import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingCart,
  FileCheck,
  PackageSearch,
  LineChart,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Zap,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const modules = [
  {
    id: "pos",
    icon: ShoppingCart,
    title: "Point of Sale & Checkout",
    subtitle: "Blazing fast POS designed specifically for retail pharmacies",
    badgeColor: "bg-orange-100 text-orange-800 border-orange-300",
    features: [
      "Barcode & QR scanner instant lookup",
      "Split payments (Cash, M-Pesa, Card, Insurance)",
      "Automated e-receipt generation via WhatsApp/SMS",
      "Instant patient prescription linkage at register",
    ],
    mockData: {
      header: "Active Sale #POS-88412",
      metric1Label: "Cashier Shift",
      metric1Value: "Shift 02 (Main Counter)",
      metric2Label: "Avg Checkout Speed",
      metric2Value: "4.2 seconds",
      contentLines: [
        { name: "Augmentin 625mg Tab", price: "KSh 1,200", status: "In Stock (Batch BAT-88)" },
        { name: "Panadol Extra 10s", price: "KSh 150", status: "In Stock (Batch BAT-12)" },
        { name: "Salbutamol Inhaler 100mcg", price: "KSh 450", status: "FEFO Warning: Expiring Soon" },
      ],
    },
  },
  {
    id: "ocr",
    icon: FileCheck,
    title: "AI Prescription OCR",
    subtitle: "Extract prescription details and auto-check drug interactions",
    badgeColor: "bg-amber-100 text-amber-900 border-amber-300",
    features: [
      "Scan handwritten or digital prescriptions",
      "Automatic dosage limit validation",
      "Cross-checks patient allergy records in real-time",
      "Verifies doctor registration number against hospital database",
    ],
    mockData: {
      header: "AI OCR Validation Pipeline",
      metric1Label: "OCR Accuracy",
      metric1Value: "99.4% Verified",
      metric2Label: "Processing Time",
      metric2Value: "0.38 seconds",
      contentLines: [
        { name: "Detected: Amoxicillin 500mg TID", price: "Dosage Valid", status: "Match 100%" },
        { name: "Patient Record: No Known Drug Allergies", price: "Safe", status: "Allergy Verified" },
        { name: "Prescribing Physician: Dr. Omondi (KMPDC #4810)", price: "Valid License", status: "System Verified" },
      ],
    },
  },
  {
    id: "fefo",
    icon: PackageSearch,
    title: "FEFO Batch Inventory",
    subtitle: "Zero stock expiration losses with First-Expiring-First-Out logic",
    badgeColor: "bg-orange-100 text-orange-800 border-orange-300",
    features: [
      "Tracks expiry date down to individual batch numbers",
      "Automatic warnings when dispensing non-optimal batches",
      "Barcode shelf label printing with batch indicators",
      "Prevents dead stock buildup with 30/60/90 day expiry radar",
    ],
    mockData: {
      header: "Batch Inventory Radar",
      metric1Label: "Tracked Batches",
      metric1Value: "1,420 Active",
      metric2Label: "Prevented Expiry Loss",
      metric2Value: "KSh 340,000 / yr",
      contentLines: [
        { name: "Paracetamol 500mg (Batch BAT-990)", price: "Exp. 14 Days", status: "DISPENSE FIRST" },
        { name: "Ciprofloxacin 500mg (Batch BAT-881)", price: "Exp. 45 Days", status: "WARNING" },
        { name: "Metformin 500mg (Batch BAT-330)", price: "Exp. 320 Days", status: "SAFE" },
      ],
    },
  },
  {
    id: "forecasting",
    icon: LineChart,
    title: "Demand Forecasting & Auto-PO",
    subtitle: "Never run out of essential medicines with AI-driven inventory replenishment",
    badgeColor: "bg-amber-100 text-amber-900 border-amber-300",
    features: [
      "Calculates 60-day sales velocity and seasonal demand spikes",
      "Generates supplier Purchase Orders automatically",
      "Sends automated reorder emails directly to preferred suppliers",
      "Optimizes working capital by preventing overstocking",
    ],
    mockData: {
      header: "AI Stock Replenishment Engine",
      metric1Label: "Forecast Horizon",
      metric1Value: "60 Days Sales Velocity",
      metric2Label: "Auto PO Trigger",
      metric2Value: "Safety Buffer Reached",
      contentLines: [
        { name: "Syrup Cold & Flu 100ml", price: "Stock: 12 units", status: "PO Generated (50 Units)" },
        { name: "Amoxicillin 250mg Suspension", price: "Stock: 8 units", status: "Supplier Emailed" },
        { name: "Vitamin C 1000mg Effervescent", price: "Stock: 45 units", status: "Optimal Stock Level" },
      ],
    },
  },
  {
    id: "compliance",
    icon: ShieldCheck,
    title: "Controlled Drugs & Compliance",
    subtitle: "Ironclad digital register for Schedule II-V controlled substances",
    badgeColor: "bg-orange-100 text-orange-800 border-orange-300",
    features: [
      "Tamper-evident digital controlled drug register",
      "Pharmacist signature requirement for dispensing",
      "One-click audit export for Pharmacy & Pois Board compliance",
      "Shift cash variance tracking and float reconciliation",
    ],
    mockData: {
      header: "Controlled Drugs Register & Audit Trail",
      metric1Label: "Audit Rating",
      metric1Value: "100% Compliant",
      metric2Label: "Digital Signatures",
      metric2Value: "Verified Pharmacist",
      contentLines: [
        { name: "Morphine Injection 10mg/ml", price: "Dispensed: 2 Ampoules", status: "Doc License #9901 Verified" },
        { name: "Pethidine HCl 50mg/ml", price: "Stock Count: 14 Ampoules", status: "Balanced Register" },
        { name: "Diazepam 5mg Tablets", price: "Dispensed: 10 Tabs", status: "Signed by Pharm. John Doe" },
      ],
    },
  },
];

export default function InteractiveDemo() {
  const [selectedModule, setSelectedModule] = useState(modules[0]);

  return (
    <section id="interactive-demo" className="py-28 bg-white text-slate-900 relative overflow-hidden border-t border-slate-200">
      {/* Background ambient lighting */}
      <div className="absolute top-1/2 left-0 w-[500px] h-[500px] bg-orange-400/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-amber-400/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-700 text-xs font-black uppercase tracking-wider">
            <Zap className="w-3.5 h-3.5 text-orange-600" /> Interactive Experience
          </div>
          <h2 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900 leading-tight">
            See How KubiaPro OS Powers Every Corner of Your Pharmacy
          </h2>
          <p className="text-slate-600 text-lg font-semibold">
            Click through our key modules below to explore how intelligence streamlines your daily operations.
          </p>
        </div>

        {/* Tab Selector Navigation */}
        <div className="flex flex-wrap justify-center gap-3 mb-12">
          {modules.map((m) => {
            const isSelected = selectedModule.id === m.id;
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                onClick={() => setSelectedModule(m)}
                className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-sm font-extrabold transition-all duration-300 border ${
                  isSelected
                    ? "bg-orange-600 border-orange-600 text-white shadow-xl shadow-orange-500/25 scale-105"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? "text-white" : "text-slate-600"}`} />
                {m.title}
              </button>
            );
          })}
        </div>

        {/* Dynamic Interactive Module Showcase Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={selectedModule.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4 }}
            className="grid lg:grid-cols-12 gap-8 items-center bg-slate-50 border border-slate-200/90 rounded-3xl p-8 md:p-12 backdrop-blur-2xl shadow-xl"
          >
            {/* Left Info Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${selectedModule.badgeColor}`}>
                <Sparkles className="w-3.5 h-3.5" /> Module Spotlight
              </div>

              <h3 className="text-3xl md:text-4xl font-black text-slate-900 leading-tight">
                {selectedModule.title}
              </h3>

              <p className="text-slate-700 text-base font-semibold leading-relaxed">
                {selectedModule.subtitle}
              </p>

              {/* Feature Bullet Points */}
              <div className="space-y-3 pt-2">
                {selectedModule.features.map((f, idx) => (
                  <div key={idx} className="flex items-start gap-3 text-sm text-slate-800 font-bold">
                    <CheckCircle2 className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>

              <div className="pt-4 flex items-center gap-4">
                <Button
                  className="font-extrabold rounded-xl bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 hover:from-orange-600 hover:to-orange-700 text-white shadow-lg shadow-orange-500/20 hover:scale-105 transition-transform"
                  asChild
                >
                  <Link to="/register" className="flex items-center gap-2">
                    Try {selectedModule.title.split(" ")[0]} Now <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* Right Interactive Mockup Screen */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
                {/* Mock Header */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Live Software Interface</span>
                    <h4 className="text-base font-extrabold text-slate-900">{selectedModule.mockData.header}</h4>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-600 animate-ping" />
                </div>

                {/* Mock Metrics Bar */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">{selectedModule.mockData.metric1Label}</p>
                    <p className="text-sm font-black text-orange-600 mt-0.5">{selectedModule.mockData.metric1Value}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">{selectedModule.mockData.metric2Label}</p>
                    <p className="text-sm font-black text-amber-700 mt-0.5">{selectedModule.mockData.metric2Value}</p>
                  </div>
                </div>

                {/* Mock Data Lines */}
                <div className="space-y-2.5">
                  {selectedModule.mockData.contentLines.map((line, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs font-semibold"
                    >
                      <div>
                        <p className="font-extrabold text-slate-900">{line.name}</p>
                        <p className="text-[10px] text-slate-500">{line.price}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded bg-orange-100 text-orange-800 border border-orange-300 font-black text-[10px]">
                        {line.status}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex items-center justify-between text-[11px] text-slate-500 font-bold">
                  <span>Encrypted & Regulatory Compliant</span>
                  <span className="text-orange-600 font-black">Ready to test</span>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
