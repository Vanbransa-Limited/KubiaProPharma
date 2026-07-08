import React from "react";
import Hero from "@/components/landing/Hero";
import Features from "@/components/landing/Features";
import Stats from "@/components/landing/Stats";
import HowItWorks from "@/components/landing/HowItWorks";
import CTASection from "@/components/landing/CTASection";
import Footer from "@/components/landing/Footer";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Top nav */}
      <header className="sticky top-0 inset-x-0 z-50 bg-card/80 backdrop-blur-xl border-b border-border shadow-lg">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary via-primary to-chart-2 shadow-lg shadow-primary/30">
              <span className="text-white font-extrabold text-xl">K</span>
            </div>
            <span className="text-xl font-extrabold tracking-tight text-foreground">KubiaProPharma</span>
          </div>
        </div>
      </header>

      <Hero />
      <Features />
      <Stats />
      <HowItWorks />
      <CTASection />
      <Footer />
    </div>
  );
}