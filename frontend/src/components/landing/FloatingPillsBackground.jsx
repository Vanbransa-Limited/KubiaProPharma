import React from "react";
import { motion } from "framer-motion";

const pillData = [
  // Capsules (Dual Color)
  { id: 1, type: "capsule", size: 52, x: "6%", y: "12%", duration: 7, delay: 0, rot: 25, color1: "#F97316", color2: "#FFFFFF" },
  { id: 2, type: "capsule", size: 40, x: "86%", y: "18%", duration: 9, delay: 1, rot: -40, color1: "#059669", color2: "#FFFFFF" },
  { id: 3, type: "capsule", size: 56, x: "78%", y: "68%", duration: 8, delay: 0.5, rot: 110, color1: "#D97706", color2: "#10B981" },
  { id: 4, type: "capsule", size: 44, x: "10%", y: "76%", duration: 10, delay: 2, rot: -75, color1: "#EA580C", color2: "#2563EB" },

  // Round Tablets
  { id: 5, type: "tablet", size: 46, x: "20%", y: "42%", duration: 6, delay: 0.2, rot: 0, color: "#FB923C", scored: true },
  { id: 6, type: "tablet", size: 36, x: "66%", y: "10%", duration: 8.5, delay: 1.5, rot: 0, color: "#F3F4F6", scored: true },
  { id: 7, type: "tablet", size: 52, x: "92%", y: "46%", duration: 7.5, delay: 0.8, rot: 0, color: "#F59E0B", scored: false },
  { id: 8, type: "tablet", size: 32, x: "3%", y: "50%", duration: 9, delay: 1.2, rot: 0, color: "#FFFFFF", scored: true },

  // Gel Pearls (Golden Translucent)
  { id: 9, type: "pearl", size: 28, x: "30%", y: "80%", duration: 5, delay: 0.4, color: "#D97706" },
  { id: 10, type: "pearl", size: 34, x: "58%", y: "84%", duration: 7, delay: 1.8, color: "#F97316" },
  { id: 11, type: "pearl", size: 24, x: "72%", y: "32%", duration: 6, delay: 0.9, color: "#F59E0B" },
];

export default function FloatingPillsBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0 opacity-90">
      {pillData.map((p) => (
        <motion.div
          key={p.id}
          className="absolute"
          style={{ left: p.x, top: p.y }}
          animate={{
            y: ["0px", "-26px", "0px"],
            x: ["0px", "14px", "0px"],
            rotate: [p.rot, p.rot + 25, p.rot],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            repeatType: "mirror",
            ease: "easeInOut",
            delay: p.delay,
          }}
        >
          {/* CAPSULE */}
          {p.type === "capsule" && (
            <div
              className="rounded-full shadow-xl flex overflow-hidden border border-slate-300/80 backdrop-blur-md"
              style={{
                width: p.size * 1.8,
                height: p.size * 0.8,
                transform: `rotate(${p.rot}deg)`,
                boxShadow: `0 12px 30px -4px ${p.color1}50`,
              }}
            >
              <div className="w-1/2 h-full" style={{ backgroundColor: p.color1 }} />
              <div className="w-1/2 h-full" style={{ backgroundColor: p.color2 }} />
            </div>
          )}

          {/* TABLET */}
          {p.type === "tablet" && (
            <div
              className="rounded-full shadow-xl relative flex items-center justify-center border border-slate-300/80 backdrop-blur-md"
              style={{
                width: p.size,
                height: p.size,
                backgroundColor: p.color,
                boxShadow: `0 10px 25px -4px ${p.color}50`,
              }}
            >
              {p.scored && (
                <div className="w-full h-[2px] bg-slate-400/60 transform rotate-45" />
              )}
            </div>
          )}

          {/* GEL PEARL */}
          {p.type === "pearl" && (
            <div
              className="rounded-full backdrop-blur-md border border-amber-400/60 shadow-lg"
              style={{
                width: p.size,
                height: p.size,
                background: `radial-gradient(circle at 35% 35%, #FEF08A, ${p.color})`,
                boxShadow: `0 8px 20px ${p.color}60`,
              }}
            />
          )}
        </motion.div>
      ))}
    </div>
  );
}
