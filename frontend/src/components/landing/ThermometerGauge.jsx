import React, { useState } from "react";
import { motion } from "framer-motion";
import { Activity } from "lucide-react";

export default function ThermometerGauge() {
  const [tempState, setTempState] = useState("normal"); // 'normal', 'peak', 'alert'

  const states = {
    normal: {
      temp: "36.6°C",
      height: "45%",
      status: "Optimal Health",
      desc: "Balanced inventory turnover & zero expiry waste",
      color: "from-orange-500 to-amber-500",
      badgeBg: "bg-orange-100 text-orange-800 border-orange-300",
    },
    peak: {
      temp: "38.2°C",
      height: "72%",
      status: "High POS Velocity",
      desc: "Peak counter sales & automated stock depletion",
      color: "from-amber-500 to-orange-600",
      badgeBg: "bg-amber-100 text-amber-900 border-amber-300",
    },
    alert: {
      temp: "40.1°C",
      height: "95%",
      status: "Expiry Safety Trigger",
      desc: "FEFO batch alert fired — auto PO sent to supplier",
      color: "from-orange-600 via-rose-500 to-amber-500",
      badgeBg: "bg-rose-100 text-rose-800 border-rose-300",
    },
  };

  const current = states[tempState];

  return (
    <div className="p-6 md:p-8 rounded-3xl bg-white/95 border border-slate-200/90 backdrop-blur-2xl shadow-2xl shadow-slate-300/50 relative space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-600 shadow-sm">
            <Activity className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Medical Grade Diagnostics</span>
            <h4 className="text-base font-extrabold text-slate-900">Pharmacy Vital Signs Gauge</h4>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${current.badgeBg}`}>
          {current.status}
        </span>
      </div>

      <div className="grid sm:grid-cols-12 gap-6 items-center">
        {/* Left: Interactive Glass Clinical Thermometer Stem */}
        <div className="sm:col-span-5 flex items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="relative flex items-center gap-4">
            {/* Temperature Markings Scale */}
            <div className="flex flex-col justify-between h-48 text-[11px] font-black font-mono text-slate-700 py-1 select-none">
              <span className={tempState === "alert" ? "text-rose-600 font-black" : ""}>40°C</span>
              <span>39°C</span>
              <span className={tempState === "peak" ? "text-amber-600 font-black" : ""}>38°C</span>
              <span className={tempState === "normal" ? "text-orange-600 font-black" : ""}>37°C</span>
              <span>36°C</span>
              <span>35°C</span>
            </div>

            {/* Glass Thermometer Body Tube */}
            <div className="relative w-7 h-52 rounded-full bg-slate-200 border-2 border-slate-300 p-1 flex flex-col justify-end shadow-inner overflow-hidden">
              {/* Glass Reflection Highlight */}
              <div className="absolute top-2 left-1.5 w-1 h-44 rounded-full bg-white/70 z-20 pointer-events-none" />

              {/* Animated Mercury Liquid Column */}
              <motion.div
                className={`w-full rounded-full bg-gradient-to-t ${current.color} shadow-lg shadow-orange-500/40`}
                animate={{ height: current.height }}
                transition={{ type: "spring", stiffness: 90, damping: 15 }}
              />
            </div>

            {/* Glass Bulb at Bottom */}
            <div className="absolute -bottom-3 left-[34px] w-9 h-9 rounded-full bg-gradient-to-tr from-orange-600 to-amber-500 border-2 border-slate-300 shadow-xl shadow-orange-500/40 z-10" />
          </div>
        </div>

        {/* Right: Metrics & Controls */}
        <div className="sm:col-span-7 space-y-5">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Current Thermal Index</p>
            <div className="text-4xl font-black text-slate-900 mt-1 flex items-baseline gap-2">
              <span className="bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 bg-clip-text text-transparent">
                {current.temp}
              </span>
              <span className="text-xs text-slate-500 font-bold uppercase">Operating Temp</span>
            </div>
            <p className="text-xs text-slate-700 font-semibold mt-2 leading-relaxed">
              {current.desc}
            </p>
          </div>

          {/* Preset Buttons */}
          <div className="pt-2 space-y-2">
            <p className="text-[11px] font-bold text-slate-500 uppercase">Simulate Health Scenarios:</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setTempState("normal")}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-all border ${
                  tempState === "normal"
                    ? "bg-orange-600 text-white border-orange-600 shadow-md shadow-orange-500/25"
                    : "bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-200"
                }`}
              >
                36.6° Normal
              </button>
              <button
                onClick={() => setTempState("peak")}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-all border ${
                  tempState === "peak"
                    ? "bg-amber-600 text-white border-amber-600 shadow-md shadow-amber-500/25"
                    : "bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-200"
                }`}
              >
                38.2° Peak
              </button>
              <button
                onClick={() => setTempState("alert")}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-all border ${
                  tempState === "alert"
                    ? "bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-500/25"
                    : "bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-200"
                }`}
              >
                40.1° Alert
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
