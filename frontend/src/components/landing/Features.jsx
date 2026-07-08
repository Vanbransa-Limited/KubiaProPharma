import React from "react";
import { motion } from "framer-motion";
import {
  ShoppingCart, ClipboardList, FileCheck, Truck, Wallet,
  ShieldCheck, BarChart3, Sparkles, Tag, RotateCcw, Clock3, Calculator,
} from "lucide-react";

const features = [
  {
    icon: ShoppingCart,
    title: "Point of Sale",
    desc: "Fast, scanner-ready POS with QR/barcode support, e-receipts, and split payments.",
    color: "bg-primary/10 text-primary",
    borderColor: "group-hover:border-primary/40",
  },
  {
    icon: ClipboardList,
    title: "Batch-Level Inventory",
    desc: "Track every batch with FEFO logic, expiry alerts, and real-time stock counts.",
    color: "bg-chart-2/10 text-chart-2",
    borderColor: "group-hover:border-chart-2/40",
  },
  {
    icon: FileCheck,
    title: "AI Prescription Check",
    desc: "Scan prescriptions, auto-extract data, validate dosages, and check interactions.",
    color: "bg-chart-3/10 text-chart-3",
    borderColor: "group-hover:border-chart-3/40",
  },
  {
    icon: Truck,
    title: "Auto-Reorder & Suppliers",
    desc: "Automatic POs and supplier emails when stock hits safety levels — no manual work.",
    color: "bg-primary/10 text-primary",
    borderColor: "group-hover:border-primary/40",
  },
  {
    icon: Wallet,
    title: "Financial Tracking",
    desc: "Expenses, supplier payments, and profitability reports — all in one place.",
    color: "bg-chart-2/10 text-chart-2",
    borderColor: "group-hover:border-chart-2/40",
  },
  {
    icon: ShieldCheck,
    title: "Controlled Drug Log",
    desc: "Maintain compliant, auditable records for every controlled substance transaction.",
    color: "bg-chart-3/10 text-chart-3",
    borderColor: "group-hover:border-chart-3/40",
  },
  {
    icon: BarChart3,
    title: "AI Inventory Forecasting",
    desc: "Predictive stock-out dates and demand planning using 60-day sales velocity.",
    color: "bg-primary/10 text-primary",
    borderColor: "group-hover:border-primary/40",
  },
  {
    icon: RotateCcw,
    title: "Returns & Refunds",
    desc: "Process returns with reason tracking, restock management, and refund handling.",
    color: "bg-chart-2/10 text-chart-2",
    borderColor: "group-hover:border-chart-2/40",
  },
  {
    icon: Clock3,
    title: "Shift & Cash Management",
    desc: "Track cashier shifts, opening floats, expected vs actual cash, and variances.",
    color: "bg-chart-3/10 text-chart-3",
    borderColor: "group-hover:border-chart-3/40",
  },
  {
    icon: Calculator,
    title: "Tax & Compliance Reports",
    desc: "Generate tax reports with visual breakdowns for painless filing and audits.",
    color: "bg-primary/10 text-primary",
    borderColor: "group-hover:border-primary/40",
  },
  {
    icon: Tag,
    title: "QR Shelf Labels",
    desc: "Print scannable shelf labels for instant product lookup and stocktaking.",
    color: "bg-chart-2/10 text-chart-2",
    borderColor: "group-hover:border-chart-2/40",
  },
  {
    icon: Sparkles,
    title: "AI-Powered Insights",
    desc: "Sales trend analysis, demand forecasting, and actionable recommendations.",
    color: "bg-chart-3/10 text-chart-3",
    borderColor: "group-hover:border-chart-3/40",
  },
];

export default function Features() {
  return (
    <section className="py-24 bg-gradient-to-b from-secondary/50 to-background">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-primary font-extrabold text-sm uppercase tracking-widest bg-primary/10 px-4 py-2 rounded-full">Features</span>
          <h2 className="text-4xl md:text-5xl font-extrabold mt-6 text-foreground leading-tight">
            Everything your pharmacy needs
          </h2>
          <p className="text-muted-foreground mt-5 text-lg font-medium">
            From the counter to the back office — one unified platform that grows with your business.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: (i % 3) * 0.1 }}
              className={`group rounded-2xl bg-card border-2 border-border p-7 hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 ${f.borderColor}`}
            >
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-5 ${f.color} group-hover:scale-110 transition-transform shadow-sm`}>
                <f.icon className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-foreground">{f.title}</h3>
              <p className="text-sm text-muted-foreground mt-2.5 leading-relaxed font-medium">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}