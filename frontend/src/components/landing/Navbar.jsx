import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Pill, Sparkles, Menu, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Navbar({ onOpenLiveDemo }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "Features", href: "#features" },
    { label: "Interactive Demo", onClick: onOpenLiveDemo },
    { label: "ROI Calculator", href: "#roi-calculator" },
    { label: "How It Works", href: "#workflow" },
    { label: "FAQ", href: "#faq" },
  ];

  return (
    <header
      className={`fixed top-[36px] inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-md shadow-slate-950/5 py-3"
          : "bg-white/60 backdrop-blur-md py-4 border-b border-slate-200/40"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-3 group">
          <div className="relative">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-500 via-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/30 group-hover:scale-105 transition-transform duration-300">
              <Pill className="w-5 h-5 text-white animate-pulse" />
            </div>
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-orange-500"></span>
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-black tracking-tight text-slate-900 flex items-center gap-1.5">
              Kubia<span className="text-orange-600">Pro</span>Pharma
            </span>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5 text-orange-600" /> AI Pharmacy OS
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-8 bg-white/80 backdrop-blur-md px-6 py-2.5 rounded-full border border-slate-200 shadow-sm">
          {navLinks.map((link) =>
            link.onClick ? (
              <button
                key={link.label}
                onClick={link.onClick}
                className="text-sm font-bold text-slate-700 hover:text-orange-600 transition-colors duration-200 flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5 text-orange-600" /> {link.label}
              </button>
            ) : (
              <a
                key={link.label}
                href={link.href}
                className="text-sm font-bold text-slate-700 hover:text-orange-600 transition-colors duration-200"
              >
                {link.label}
              </a>
            )
          )}
        </nav>

        {/* Actions */}
        <div className="hidden md:flex items-center gap-4">
          <Button variant="ghost" size="sm" className="font-bold text-slate-800 hover:text-orange-600 hover:bg-slate-100" asChild>
            <Link to="/login">Sign In</Link>
          </Button>
          <Button
            size="sm"
            className="font-extrabold rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white shadow-md shadow-orange-500/25 hover:shadow-lg hover:scale-105 transition-all duration-200"
            asChild
          >
            <Link to="/register" className="flex items-center gap-1.5">
              Start Free Trial <ArrowRight className="w-4 h-4" />
            </Link>
          </Button>
        </div>

        {/* Mobile menu button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm"
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white/95 backdrop-blur-2xl border-b border-slate-200 px-6 py-6 space-y-4 shadow-xl">
          <div className="flex flex-col space-y-3">
            {navLinks.map((link) =>
              link.onClick ? (
                <button
                  key={link.label}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    link.onClick();
                  }}
                  className="text-base font-bold text-orange-600 hover:text-orange-700 py-1.5 text-left flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4" /> {link.label}
                </button>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-base font-bold text-slate-800 hover:text-orange-600 py-1.5"
                >
                  {link.label}
                </a>
              )
            )}
          </div>
          <div className="pt-4 border-t border-slate-200 flex flex-col gap-3">
            <Button variant="outline" className="w-full font-bold justify-center border-slate-300 bg-white text-slate-900" asChild>
              <Link to="/login">Sign In</Link>
            </Button>
            <Button className="w-full font-extrabold justify-center bg-orange-600 hover:bg-orange-700 text-white" asChild>
              <Link to="/register">Start 7-Day Free Trial</Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
