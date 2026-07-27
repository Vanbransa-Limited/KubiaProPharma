import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Pill, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import confetti from "canvas-confetti";

export default function CTASection() {
  const triggerConfetti = () => {
    confetti({
      particleCount: 50,
      spread: 70,
      origin: { y: 0.8 },
    });
  };

  return (
    <section className="py-24 bg-white text-slate-900 relative overflow-hidden border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-3xl bg-slate-900 border border-slate-800 p-10 md:p-20 text-center shadow-2xl text-white"
        >
          {/* Ambient Lighting Background */}
          <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-orange-500/20 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] bg-amber-500/20 rounded-full blur-[120px] pointer-events-none" />

          <div className="relative max-w-3xl mx-auto space-y-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-orange-400 mb-2 shadow-xl">
              <Pill className="w-8 h-8 animate-pulse" />
            </div>

            <h2 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
              Ready to Upgrade Your Pharmacy Operations?
            </h2>

            <p className="text-slate-300 text-lg md:text-xl font-medium leading-relaxed">
              Join leading retail pharmacies and healthcare providers running on KubiaProPharma.
              Get started with our full-featured 7-day free trial in under 2 minutes.
            </p>

            <div className="pt-6 flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Button
                size="lg"
                onMouseEnter={triggerConfetti}
                className="w-full sm:w-auto text-base font-extrabold px-10 h-16 rounded-2xl bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-2xl shadow-orange-500/30 hover:scale-105 transition-all duration-300"
                asChild
              >
                <Link to="/register" className="flex items-center justify-center gap-2">
                  Start 7-Day Free Trial <ArrowRight className="w-5 h-5" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto text-base font-bold px-8 h-16 rounded-2xl border-slate-700 bg-slate-900/80 text-slate-200 hover:bg-slate-800 hover:text-white backdrop-blur-md transition-all duration-300"
                asChild
              >
                <Link to="/login">Sign In to Account</Link>
              </Button>
            </div>

            <div className="pt-8 flex items-center justify-center gap-8 text-xs font-semibold text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-orange-400" /> No credit card required
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-orange-400" /> Instant setup
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}