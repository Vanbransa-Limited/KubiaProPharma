import React from "react";
import { motion } from "framer-motion";
import { ScanLine, PackageSearch, FileBarChart, BellRing } from "lucide-react";

const steps = [
  {
    icon: ScanLine,
    title: "Scan & Sell",
    desc: "Ring up sales fast with barcode/QR scanning at the POS terminal. Process payments, link prescriptions, and generate e-receipts in seconds.",
    image: "https://images.unsplash.com/photo-1556742393-d75f468bfcb0?w=400&q=80",
  },
  {
    icon: PackageSearch,
    title: "Track & Reorder",
    desc: "Batch-level inventory tracks every unit with FEFO logic. Auto-reorder kicks in when stock hits safety levels — suppliers get emailed automatically.",
    image: "https://images.unsplash.com/photo-1607619056574-7b8d3ee536b2?w=400&q=80",
  },
  {
    icon: FileBarChart,
    title: "Analyze & Forecast",
    desc: "AI-driven insights surface sales trends, predict demand, and flag expiry risks before they become losses. Tax reports are one click away.",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&q=80",
  },
  {
    icon: BellRing,
    title: "Stay In Control",
    desc: "Get real-time alerts for low stock, expiring batches, and refill reminders. Manage shifts, cash, controlled drugs, and expenses — all auditable.",
    image: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=400&q=80",
  },
];

export default function HowItWorks() {
  return (
    <section className="py-24 bg-background">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-primary font-extrabold text-sm uppercase tracking-widest bg-primary/10 px-4 py-2 rounded-full">How It Works</span>
          <h2 className="text-4xl md:text-5xl font-extrabold mt-6 text-foreground leading-tight">
            From shelf to statement in four steps
          </h2>
        </div>

        <div className="relative">
          {/* Connecting line */}
          <div className="hidden lg:block absolute top-14 left-0 right-0 h-1 bg-gradient-to-r from-primary via-accent to-chart-3 rounded-full opacity-20" />

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((s, i) => (
              <motion.div
                key={s.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.12 }}
                className="relative group"
              >
                <div className="flex flex-col items-center text-center">
                  <div className="relative z-10 w-32 h-32 rounded-2xl overflow-hidden border-4 border-primary/20 shadow-xl group-hover:scale-110 group-hover:border-primary/50 transition-all duration-300 mb-6">
                    <img src={s.image} alt={s.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 to-transparent flex items-end justify-center pb-3">
                      <s.icon className="w-7 h-7 text-white drop-shadow-lg" />
                    </div>
                    <span className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-gradient-to-br from-primary to-accent text-primary-foreground text-base font-extrabold flex items-center justify-center shadow-lg border-2 border-card">
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-foreground">{s.title}</h3>
                  <p className="text-sm text-muted-foreground mt-3 leading-relaxed font-medium">{s.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}