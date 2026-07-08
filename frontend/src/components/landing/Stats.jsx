import React from "react";
import { motion } from "framer-motion";

const stats = [
  { value: "12+", label: "Integrated Modules" },
  { value: "99.9%", label: "Uptime Guarantee" },
  { value: "60-day", label: "Forecast Window" },
  { value: "24/7", label: "Automated Alerts" },
];

export default function Stats() {
  return (
    <section className="py-20 bg-foreground relative overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-primary/20 rounded-full blur-[100px]" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[100px]" />
      </div>
      <div className="relative max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.08 }}
              className="text-center"
            >
              <p className="text-5xl md:text-6xl font-extrabold bg-gradient-to-r from-primary via-accent to-chart-3 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(249,115,22,0.2)]">
                {s.value}
              </p>
              <p className="text-sm text-card/60 mt-3 font-bold uppercase tracking-wider">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}