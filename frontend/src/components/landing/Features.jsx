import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingCart,
  ClipboardList,
  FileCheck,
  Truck,
  Wallet,
  ShieldCheck,
  BarChart3,
  Sparkles,
  Tag,
  RotateCcw,
  Clock3,
  Calculator,
  Layers,
  ArrowUpRight,
} from "lucide-react";

const allFeatures = [
  {
    icon: ShoppingCart,
    title: "Express POS Terminal",
    category: "POS & Counter",
    desc: "Lightning fast checkout with barcode/QR scanning, split payments, and instant WhatsApp/SMS e-receipts.",
    badge: "POS & Sales",
  },
  {
    icon: ClipboardList,
    title: "FEFO Batch Tracking",
    category: "Stock & AI",
    desc: "Track every drug down to its batch number and expiration date to prevent stock loss and enforce FEFO.",
    badge: "Inventory",
  },
  {
    icon: FileCheck,
    title: "AI Prescription OCR",
    category: "Stock & AI",
    desc: "Instantly scan prescriptions, extract dosages, and check drug interaction risks in milliseconds.",
    badge: "AI Powered",
  },
  {
    icon: Truck,
    title: "Automated Reordering",
    category: "Stock & AI",
    desc: "AI triggers purchase orders when safety levels are hit and automatically emails preferred suppliers.",
    badge: "Automation",
  },
  {
    icon: Wallet,
    title: "Financial Ledger",
    category: "Finance & Tax",
    desc: "Track daily sales, overhead expenses, supplier debt payments, and real-time gross profit margins.",
    badge: "Financials",
  },
  {
    icon: ShieldCheck,
    title: "Controlled Drug Log",
    category: "Compliance",
    desc: "Keep tamper-proof digital records for Schedule II-V controlled substances for stress-free audits.",
    badge: "Regulatory",
  },
  {
    icon: BarChart3,
    title: "Demand Forecasting",
    category: "Stock & AI",
    desc: "Predict stock-out dates and upcoming demand spikes based on 60-day moving sales velocity.",
    badge: "Analytics",
  },
  {
    icon: RotateCcw,
    title: "Returns & Refunds",
    category: "POS & Counter",
    desc: "Streamlined return workflow with inventory auto-restock, reason logging, and store credit notes.",
    badge: "Operations",
  },
  {
    icon: Clock3,
    title: "Shift & Cash Drawer",
    category: "Finance & Tax",
    desc: "Reconcile opening cash floats, shift sales, expected vs actual cash, and variance reporting.",
    badge: "Cash Control",
  },
  {
    icon: Calculator,
    title: "Tax & Audit Reports",
    category: "Finance & Tax",
    desc: "Generate tax summary reports ready for official filing and regulatory financial audits.",
    badge: "Compliance",
  },
  {
    icon: Tag,
    title: "QR Shelf Labels",
    category: "Stock & AI",
    desc: "Print scannable QR shelf tags for fast stocktaking, price audits, and instant product verification.",
    badge: "Hardware",
  },
  {
    icon: Sparkles,
    title: "AI Business Copilot",
    category: "Stock & AI",
    desc: "Receive actionable daily prompts on slow-moving inventory, margin leakage, and top revenue drivers.",
    badge: "AI Insights",
  },
];

const categories = ["All", "POS & Counter", "Stock & AI", "Finance & Tax", "Compliance"];

export default function Features() {
  const [selectedCategory, setSelectedCategory] = useState("All");

  const filteredFeatures =
    selectedCategory === "All"
      ? allFeatures
      : allFeatures.filter((f) => f.category === selectedCategory);

  return (
    <section id="features" className="py-28 bg-slate-50 text-slate-900 relative overflow-hidden border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-6 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-700 text-xs font-black uppercase tracking-widest">
            <Layers className="w-3.5 h-3.5 text-orange-600" /> Comprehensive Platform
          </div>
          <h2 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900 leading-tight">
            Built for Modern Pharmacies, Powered by Intelligence
          </h2>
          <p className="text-slate-600 text-lg font-semibold">
            Every feature is purpose-built to eliminate manual errors, maximize margins, and streamline patient care.
          </p>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap justify-center gap-2 pt-6">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all duration-200 ${
                  selectedCategory === cat
                    ? "bg-orange-600 text-white shadow-md shadow-orange-500/25 scale-105"
                    : "bg-white border border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Feature Grid */}
        <motion.div layout className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence>
            {filteredFeatures.map((f) => (
              <motion.div
                key={f.title}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className="group relative rounded-3xl bg-white border border-slate-200/90 p-8 hover:border-orange-500/60 hover:shadow-xl hover:shadow-orange-500/10 transition-all duration-300 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-600 group-hover:scale-110 group-hover:bg-orange-600 group-hover:text-white transition-all duration-300 shadow-sm">
                      <f.icon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {f.badge}
                    </span>
                  </div>

                  <h3 className="text-xl font-extrabold text-slate-900 group-hover:text-orange-600 transition-colors flex items-center justify-between">
                    {f.title}
                    <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-orange-600" />
                  </h3>

                  <p className="text-sm text-slate-600 leading-relaxed font-semibold">
                    {f.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-orange-600 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>Explore Workflow</span>
                  <span>→</span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}