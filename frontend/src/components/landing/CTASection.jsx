import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Pill } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CTASection() {
  return (
    <section className="py-24 bg-background">
      <div className="max-w-6xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-3xl p-12 md:p-20 text-center shadow-2xl"
        >
          {/* Background photo */}
          <img
            src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1200&q=80"
            alt="Modern pharmacy"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-primary/95 via-primary/90 to-accent/85" />
          {/* Decorative shapes */}
          <div className="absolute top-0 right-0 w-72 h-72 bg-white/15 rounded-full blur-3xl translate-x-1/3 -translate-y-1/3" />
          <div className="absolute bottom-0 left-0 w-72 h-72 bg-white/15 rounded-full blur-3xl -translate-x-1/3 translate-y-1/3" />

          <div className="relative">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/20 backdrop-blur border border-white/30 mb-7 shadow-xl">
              <Pill className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-4xl md:text-5xl font-extrabold text-white leading-tight">
              Ready to modernize<br />your pharmacy?
            </h2>
            <p className="text-white/90 mt-6 text-xl max-w-2xl mx-auto font-medium">
              Join KubiaProPharma today and turn inventory chaos into clarity —
              with AI working behind the scenes 24/7.
            </p>
            <div className="mt-12 flex flex-col sm:flex-row gap-5 justify-center">
              <Button size="lg" className="text-lg font-extrabold px-12 h-16 rounded-2xl bg-foreground text-primary shadow-2xl hover:scale-105 hover:brightness-150 transition-all duration-300 ring-4 ring-white/30 border-2 border-foreground/80" asChild>
                <Link to="/register" className="flex items-center gap-2">
                  Start 7-Day Free Trial <ArrowRight className="w-6 h-6" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="text-lg font-bold px-10 h-16 rounded-2xl border-2 border-white/50 text-white hover:bg-white/15 hover:text-white hover:border-white/80 backdrop-blur-sm transition-all duration-300" asChild>
                <Link to="/login">Sign In</Link>
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}