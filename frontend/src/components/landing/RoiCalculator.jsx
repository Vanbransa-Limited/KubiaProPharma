import React, { useState } from "react";
import { motion } from "framer-motion";
import { Calculator, TrendingUp, ShieldAlert, Clock, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export default function RoiCalculator() {
  const [inventoryValue, setInventoryValue] = useState(2500000); // Default 2.5M
  const [monthlySales, setMonthlySales] = useState(4000000); // Default 4M

  // Calculations
  const annualExpirySavings = Math.round(inventoryValue * 12 * 0.045); // 4.5% saved on stock turn
  const annualStockoutRecovery = Math.round(monthlySales * 12 * 0.055); // 5.5% recovered sales
  const annualTotalGain = annualExpirySavings + annualStockoutRecovery;
  const hoursSavedPerYear = 15 * 52; // 15 hrs / week * 52 weeks

  return (
    <section id="roi-calculator" className="py-28 bg-white text-slate-900 relative overflow-hidden border-t border-slate-200">
      {/* Background glow */}
      <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-orange-400/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-[500px] h-[500px] bg-amber-400/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Sliders & Controls */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-700 text-xs font-black uppercase tracking-wider">
                <Calculator className="w-3.5 h-3.5 text-orange-600" /> Interactive ROI Simulator
              </div>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight leading-tight text-slate-900">
                Calculate Your Pharmacy’s Estimated Annual Savings
              </h2>
              <p className="text-slate-600 text-base font-semibold">
                Adjust your pharmacy’s monthly metrics below to see how FEFO inventory logic and AI demand forecasting protect your bottom line.
              </p>
            </div>

            {/* Slider 1: Monthly Inventory Value */}
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4 shadow-sm">
              <div className="flex justify-between items-center text-sm font-extrabold">
                <span className="text-slate-800">Average Stock Inventory Value</span>
                <span className="text-orange-600 text-lg">KSh {inventoryValue.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min={500000}
                max={20000000}
                step={250000}
                value={inventoryValue}
                onChange={(e) => setInventoryValue(Number(e.target.value))}
                className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-orange-600"
              />
              <div className="flex justify-between text-[11px] font-bold text-slate-500">
                <span>KSh 500,000</span>
                <span>KSh 20,000,000</span>
              </div>
            </div>

            {/* Slider 2: Monthly Sales Revenue */}
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4 shadow-sm">
              <div className="flex justify-between items-center text-sm font-extrabold">
                <span className="text-slate-800">Average Monthly Gross Sales</span>
                <span className="text-amber-700 text-lg">KSh {monthlySales.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min={1000000}
                max={50000000}
                step={500000}
                value={monthlySales}
                onChange={(e) => setMonthlySales(Number(e.target.value))}
                className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
              />
              <div className="flex justify-between text-[11px] font-bold text-slate-500">
                <span>KSh 1,000,000</span>
                <span>KSh 50,000,000</span>
              </div>
            </div>
          </div>

          {/* Right Column: Calculated ROI Results Box */}
          <div className="lg:col-span-6">
            <motion.div
              layout
              className="rounded-3xl bg-slate-900 text-white border border-slate-800 p-8 md:p-10 shadow-2xl space-y-8 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
                <Sparkles className="w-48 h-48 text-orange-400" />
              </div>

              <div>
                <p className="text-xs font-black text-orange-400 uppercase tracking-widest">
                  Estimated Net Value Unlocked
                </p>
                <div className="mt-2 text-4xl md:text-5xl font-black text-white flex items-baseline gap-2">
                  <span className="text-orange-400">KSh {annualTotalGain.toLocaleString()}</span>
                  <span className="text-xs font-bold text-slate-400 uppercase">/ year</span>
                </div>
              </div>

              {/* Breakdown Cards */}
              <div className="space-y-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-200">Avoided Stock Expiry Loss</p>
                      <p className="text-[11px] text-slate-400">FEFO batch tracking & 30-day alerts</p>
                    </div>
                  </div>
                  <span className="text-base font-extrabold text-orange-400">+KSh {annualExpirySavings.toLocaleString()}</span>
                </div>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-200">Recovered Stockout Sales</p>
                      <p className="text-[11px] text-slate-400">AI-driven automated stock replenishment</p>
                    </div>
                  </div>
                  <span className="text-base font-extrabold text-amber-300">+KSh {annualStockoutRecovery.toLocaleString()}</span>
                </div>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-200">Staff Time Reclaimed</p>
                      <p className="text-[11px] text-slate-400">Automated POs & stock audits</p>
                    </div>
                  </div>
                  <span className="text-base font-extrabold text-orange-300">{hoursSavedPerYear} hrs / yr</span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-xs text-slate-400 font-medium">
                  Based on benchmark pharmacy productivity datasets.
                </p>
                <Button
                  className="w-full sm:w-auto font-extrabold rounded-xl bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-500/20"
                  asChild
                >
                  <Link to="/register" className="flex items-center justify-center gap-2">
                    Unlock Savings Now <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
