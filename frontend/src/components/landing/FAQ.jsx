import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HelpCircle, ChevronDown } from "lucide-react";

const faqs = [
  {
    q: "How fast can we migrate our existing pharmacy inventory to KubiaProPharma?",
    a: "You can import your entire product catalog and existing stock via Excel/CSV templates in under 15 minutes. Our team also provides direct migration support to map your existing batch numbers and expiry dates.",
  },
  {
    q: "Do I need special hardware or POS terminals to use KubiaProPharma?",
    a: "No special hardware is required! Kubia runs on any standard desktop PC, laptop, tablet, or smartphone browser. It supports standard USB/Bluetooth barcode scanners, receipt printers, and cash drawers out of the box.",
  },
  {
    q: "How does the FEFO (First-Expiring-First-Out) batch system work?",
    a: "When cashiers scan or select a drug at the POS, Kubia automatically prompts them to dispense the specific batch with the earliest expiration date. If stock is within 30 or 60 days of expiry, visual warning badges appear on screen.",
  },
  {
    q: "Is Kubia compliant with regulatory bodies like the Pharmacy and Pois Board?",
    a: "Yes. Kubia maintains tamper-evident digital registers for Schedule II-V controlled substances, tracks prescribing physician license numbers, and generates one-click audit reports ready for regulatory inspections.",
  },
  {
    q: "Can Kubia handle multi-branch pharmacy chains and central warehouse stock transfers?",
    a: "Absolutely. Platform administrators can manage multiple pharmacy outlets, transfer stock between locations, set localized pricing, and aggregate sales and financial reports across all branches in real-time.",
  },
  {
    q: "What happens after the 7-day free trial ends?",
    a: "During the 7-day trial, you get unrestricted access to all features. You can choose a subscription plan that fits your pharmacy size at any point, with zero lock-in contracts and easy cancellation.",
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggle = (idx) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section id="faq" className="py-28 bg-slate-50 text-slate-900 relative overflow-hidden border-t border-slate-200">
      <div className="max-w-4xl mx-auto px-6 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-700 text-xs font-black uppercase tracking-widest">
            <HelpCircle className="w-3.5 h-3.5 text-orange-600" /> Frequently Asked Questions
          </div>
          <h2 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900 leading-tight">
            Everything You Need to Know
          </h2>
          <p className="text-slate-600 text-lg font-semibold">
            Have questions about setup, hardware compatibility, or compliance? We’ve got answers.
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className={`rounded-2xl border transition-all duration-300 ${
                  isOpen
                    ? "bg-white border-orange-500/60 shadow-lg shadow-orange-500/5"
                    : "bg-white/80 border-slate-200 hover:border-slate-300"
                }`}
              >
                <button
                  onClick={() => toggle(idx)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4"
                >
                  <span className="text-base md:text-lg font-extrabold text-slate-900">
                    {faq.q}
                  </span>
                  <div
                    className={`w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 transition-transform duration-300 ${
                      isOpen ? "rotate-180 bg-orange-500/10 text-orange-600 border-orange-500/30" : "text-slate-500"
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </button>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 pb-6 text-sm text-slate-700 font-semibold leading-relaxed border-t border-slate-100 pt-4">
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
