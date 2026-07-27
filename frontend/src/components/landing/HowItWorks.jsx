import React from "react";
import { motion } from "framer-motion";
import { ScanLine, PackageSearch, LineChart, BellRing, Sparkles, CheckCircle2 } from "lucide-react";

const steps = [
  {
    step: "01",
    icon: ScanLine,
    title: "Instant Counter Checkout",
    desc: "Scan barcodes/QR codes at the POS terminal, process split payments, auto-apply discounts, and send digital receipts to customers instantly.",
    highlight: "Sub-5 second transactions",
  },
  {
    step: "02",
    icon: PackageSearch,
    title: "FEFO Inventory & Reorder",
    desc: "System tracks stock batch-by-batch. When safety levels are reached, Kubia generates and emails purchase orders directly to suppliers.",
    highlight: "Zero expired stock loss",
  },
  {
    step: "03",
    icon: LineChart,
    title: "AI Demand & Margin Insights",
    desc: "AI engines continuously analyze 60-day sales velocity to surface high-margin opportunities, seasonal trends, and profit leakage.",
    highlight: "Automated replenishment",
  },
  {
    step: "04",
    icon: BellRing,
    title: "Audit-Ready Compliance",
    desc: "Generate tax summaries, controlled substance registers, cashier shift reconciliation, and financial reports with one click.",
    highlight: "100% Audit Protection",
  },
];

export default function HowItWorks() {
  return (
    <section id="workflow" className="py-28 bg-slate-50 text-slate-900 relative overflow-hidden border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-6 relative z-10">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-20 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-700 text-xs font-black uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 text-orange-600" /> Streamlined Operational Flow
          </div>
          <h2 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900 leading-tight">
            From Prescription to Profit in 4 Simple Steps
          </h2>
          <p className="text-slate-600 text-lg font-semibold">
            How KubiaProPharma automates your counter, warehouse, and back-office seamlessly.
          </p>
        </div>

        {/* Step Cards Grid */}
        <div className="relative">
          {/* Connecting Line (Desktop) */}
          <div className="hidden lg:block absolute top-1/2 left-10 right-10 h-0.5 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 opacity-30 -translate-y-1/2" />

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((s, i) => (
              <motion.div
                key={s.step}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.12 }}
                className="group relative rounded-3xl bg-white border border-slate-200/90 p-8 shadow-md hover:shadow-xl hover:border-orange-500/50 transition-all duration-300 flex flex-col justify-between"
              >
                <div className="space-y-5">
                  {/* Step Header Badge & Icon */}
                  <div className="flex items-center justify-between">
                    <span className="text-3xl font-black text-orange-600/30 group-hover:text-orange-600 transition-colors">
                      {s.step}
                    </span>
                    <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-600 group-hover:scale-110 group-hover:bg-orange-600 group-hover:text-white transition-all duration-300 shadow-sm">
                      <s.icon className="w-6 h-6" />
                    </div>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-xl font-extrabold text-slate-900 group-hover:text-orange-600 transition-colors">
                    {s.title}
                  </h3>

                  <p className="text-sm text-slate-600 leading-relaxed font-semibold">
                    {s.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-black text-orange-700">
                  <CheckCircle2 className="w-3.5 h-3.5 text-orange-600" />
                  <span>{s.highlight}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}