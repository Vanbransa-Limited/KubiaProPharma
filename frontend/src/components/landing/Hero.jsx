import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck, Sparkles, BarChart3, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-foreground via-foreground to-primary/30">
      {/* Background gradient blobs */}
      <div className="absolute inset-0 -z-0">
        <div className="absolute top-0 right-0 w-[700px] h-[700px] bg-primary/30 rounded-full blur-[120px] translate-x-1/4 -translate-y-1/4" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-accent/15 rounded-full blur-[100px] -translate-x-1/4 translate-y-1/4" />
        <div className="absolute top-1/3 left-1/2 w-[400px] h-[400px] bg-chart-3/10 rounded-full blur-[80px]" />
      </div>

      <div className="relative max-w-7xl mx-auto px-6 pt-24 pb-20 md:pt-32 md:pb-28">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left: copy */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/20 border border-primary/40 text-accent text-xs font-bold mb-6 backdrop-blur-sm"
            >
              <Zap className="w-4 h-4 text-primary" />
              AI-Enhanced Pharmacy Management
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.05 }}
              className="text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-card"
            >
              Run your pharmacy with{" "}
              <span className="bg-gradient-to-r from-primary via-accent to-chart-3 bg-clip-text text-transparent drop-shadow-[0_0_40px_rgba(249,115,22,0.5)]">
                confidence
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="mt-6 text-xl text-card/70 leading-relaxed max-w-xl font-medium"
            >
              KubiaProPharma unifies inventory, point-of-sale, prescriptions,
              and financial reporting into one powerful, real-time platform —
              with AI insights built in.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="mt-12 flex flex-col sm:flex-row gap-5"
            >
              <Button size="lg" className="text-lg font-extrabold px-12 h-16 rounded-2xl shadow-2xl shadow-primary/40 hover:shadow-primary/60 hover:scale-105 hover:brightness-110 transition-all duration-300 ring-4 ring-primary/20 border-2 border-primary/50" asChild>
                <Link to="/register" className="flex items-center gap-2">
                  Start 7-Day Free Trial <ArrowRight className="w-6 h-6" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="text-lg font-bold px-10 h-16 rounded-2xl border-2 border-card/40 text-card hover:bg-card/10 hover:text-card hover:border-card/70 backdrop-blur-sm transition-all duration-300" asChild>
                <Link to="/login">Sign In</Link>
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="mt-10 flex items-center gap-8 text-sm text-card/60 font-medium"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" /> Regulatory compliant
              </div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-primary" /> Real-time analytics
              </div>
            </motion.div>
          </div>

          {/* Right: pharmacy photo + floating dashboard card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative"
          >
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border-2 border-card/20 rotate-1 hover:rotate-0 transition-transform duration-500">
              <img
                src="https://images.unsplash.com/photo-1631549916768-4119b2e5f926?w=800&q=80"
                alt="Pharmacist managing inventory at a modern pharmacy"
                className="w-full h-[460px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/20 to-transparent" />
              {/* Stats overlay on photo */}
              <div className="absolute bottom-5 left-5 right-5 grid grid-cols-3 gap-3">
                {[
                  { label: "Revenue", value: "KSh 1.2M" },
                  { label: "Orders", value: "847" },
                  { label: "Stock", value: "1,240" },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-card/95 backdrop-blur p-3.5 text-center shadow-lg">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">{s.label}</p>
                    <p className="text-lg font-extrabold text-foreground mt-0.5">{s.value}</p>
                  </div>
                ))}
              </div>
            </div>
            {/* Floating AI badge */}
            <div className="absolute -bottom-6 -left-6 rounded-2xl bg-card shadow-2xl border-2 border-border px-5 py-4 hidden sm:block">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/30">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">AI Insight</p>
                  <p className="text-[11px] text-muted-foreground font-medium">Restock Paracetamol in 3 days</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}