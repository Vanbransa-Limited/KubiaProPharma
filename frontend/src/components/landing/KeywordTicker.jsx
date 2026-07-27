import React from "react";
import { motion } from "framer-motion";
import { Sparkles, Package, ShoppingCart, Truck, ShieldCheck, TrendingUp, Pill } from "lucide-react";

const keywords = [
  { text: "AI PRESCRIPTION OCR", icon: Sparkles },
  { text: "FEFO BATCH TRACKING", icon: Package },
  { text: "REAL-TIME POS REGISTER", icon: ShoppingCart },
  { text: "AUTO SUPPLIER REORDER", icon: Truck },
  { text: "CONTROLLED DRUGS LEDGER", icon: ShieldCheck },
  { text: "DEMAND FORECASTING", icon: TrendingUp },
  { text: "99.9% UPTIME SLA", icon: Pill },
];

export default function KeywordTicker() {
  // Duplicate list to ensure seamless looping without gaps
  const doubledKeywords = [...keywords, ...keywords, ...keywords];

  return (
    <div className="w-full bg-slate-900 text-white py-2 overflow-hidden border-b border-orange-500/20 relative z-50 flex items-center select-none">
      {/* Decorative Gradient Shadows on sides for premium depth */}
      <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-slate-900 to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-slate-900 to-transparent z-10 pointer-events-none" />

      <motion.div
        className="flex items-center gap-12 whitespace-nowrap"
        animate={{ x: [0, "-33.33%"] }}
        transition={{
          ease: "linear",
          duration: 20,
          repeat: Infinity,
        }}
      >
        {doubledKeywords.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div key={idx} className="flex items-center gap-2.5">
              <Icon className="w-3.5 h-3.5 text-orange-500 shrink-0" />
              <span className="text-[10px] md:text-xs font-black tracking-widest text-slate-200">
                {item.text}
              </span>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}
