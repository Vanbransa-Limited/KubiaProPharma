import React from "react";
import { motion } from "framer-motion";

const stats = [
  { value: "99.4%", label: "OCR Scan Accuracy", sub: "Verified prescription data extraction" },
  { value: "4.5%", label: "Expiry Loss Reduction", sub: "Saved through FEFO batch tracking" },
  { value: "60-Day", label: "Demand Forecast", sub: "Predictive inventory replenishment" },
  { value: "24/7", label: "Automated Supplier POs", sub: "Instant stock safety triggers" },
];

export default function Stats() {
  return (
    <section className="py-24 bg-white text-slate-900 relative overflow-hidden border-y border-slate-200">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/3 w-[500px] h-[500px] bg-orange-400/10 rounded-full blur-[140px]" />
        <div className="absolute bottom-0 right-1/3 w-[500px] h-[500px] bg-amber-400/10 rounded-full blur-[140px]" />
      </div>

      <div className="relative max-w-7xl mx-auto px-6 z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.08 }}
              className="p-8 rounded-3xl bg-slate-50 border border-slate-200 backdrop-blur-xl text-center space-y-2 hover:border-orange-500/50 hover:shadow-xl transition-all duration-300 group"
            >
              <p className="text-4xl md:text-5xl lg:text-6xl font-black bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 bg-clip-text text-transparent group-hover:scale-105 transition-transform">
                {s.value}
              </p>
              <p className="text-sm font-extrabold text-slate-900">{s.label}</p>
              <p className="text-xs text-slate-600 font-semibold">{s.sub}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}