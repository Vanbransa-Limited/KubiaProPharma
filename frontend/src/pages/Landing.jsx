import React, { useState } from "react";
import Navbar from "@/components/landing/Navbar";
import Hero from "@/components/landing/Hero";
import InteractiveDemo from "@/components/landing/InteractiveDemo";
import Features from "@/components/landing/Features";
import RoiCalculator from "@/components/landing/RoiCalculator";
import HowItWorks from "@/components/landing/HowItWorks";
import Stats from "@/components/landing/Stats";
import FAQ from "@/components/landing/FAQ";
import CTASection from "@/components/landing/CTASection";
import Footer from "@/components/landing/Footer";
import LiveDemoModal from "@/components/landing/LiveDemoModal";

export default function Landing() {
  const [liveDemoOpen, setLiveDemoOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-orange-500 selection:text-white">
      <Navbar onOpenLiveDemo={() => setLiveDemoOpen(true)} />
      <Hero onOpenLiveDemo={() => setLiveDemoOpen(true)} />
      <InteractiveDemo />
      <Features />
      <RoiCalculator />
      <HowItWorks />
      <Stats />
      <FAQ />
      <CTASection />
      <Footer />
      <LiveDemoModal isOpen={liveDemoOpen} onClose={() => setLiveDemoOpen(false)} />
    </div>
  );
}