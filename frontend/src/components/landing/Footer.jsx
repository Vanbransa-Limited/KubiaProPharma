import React from "react";
import { Link } from "react-router-dom";
import { Pill, Mail, Phone, MapPin, ArrowUp } from "lucide-react";

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="bg-slate-900 text-slate-400 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid md:grid-cols-4 gap-10">
          {/* Brand Column */}
          <div className="space-y-4 md:col-span-1">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
                <Pill className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-black text-white">KubiaProPharma</span>
            </Link>
            <p className="text-xs leading-relaxed font-semibold text-slate-400">
              The next-generation pharmacy Operating System combining POS, FEFO batch tracking, AI prescription OCR, and real-time financial reporting.
            </p>
            <div className="flex items-center gap-2 text-xs font-bold text-orange-400">
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" /> All Systems Operational
            </div>
          </div>

          {/* Core Modules */}
          <div>
            <h4 className="text-white font-extrabold text-xs uppercase tracking-widest mb-4">
              Platform Modules
            </h4>
            <ul className="space-y-2.5 text-xs font-semibold">
              <li><Link to="/pos" className="hover:text-orange-400 transition-colors">Point of Sale (POS)</Link></li>
              <li><Link to="/inventory" className="hover:text-orange-400 transition-colors">FEFO Inventory</Link></li>
              <li><Link to="/prescriptions" className="hover:text-orange-400 transition-colors">AI Prescription Check</Link></li>
              <li><Link to="/demand-forecasting" className="hover:text-orange-400 transition-colors">Demand Forecasting</Link></li>
              <li><Link to="/controlled-drugs" className="hover:text-orange-400 transition-colors">Controlled Drug Ledger</Link></li>
            </ul>
          </div>

          {/* Quick Nav */}
          <div>
            <h4 className="text-white font-extrabold text-xs uppercase tracking-widest mb-4">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-xs font-semibold">
              <li><a href="#features" className="hover:text-orange-400 transition-colors">Key Features</a></li>
              <li><a href="#interactive-demo" className="hover:text-orange-400 transition-colors">Interactive Demo</a></li>
              <li><a href="#roi-calculator" className="hover:text-orange-400 transition-colors">ROI Calculator</a></li>
              <li><a href="#faq" className="hover:text-orange-400 transition-colors">FAQ</a></li>
              <li><Link to="/login" className="hover:text-orange-400 transition-colors">Sign In</Link></li>
              <li><Link to="/register" className="hover:text-orange-400 transition-colors">Create Account</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-extrabold text-xs uppercase tracking-widest mb-4">
              Get in Touch
            </h4>
            <ul className="space-y-3 text-xs font-semibold">
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-orange-400 shrink-0" /> support@kubiapro.pharma
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-orange-400 shrink-0" /> +254 700 000 000
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-orange-400 shrink-0" /> Nairobi, Kenya
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-14 pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-slate-400">
          <p>© {new Date().getFullYear()} KubiaProPharma. All rights reserved.</p>
          <button
            onClick={scrollToTop}
            className="flex items-center gap-1.5 hover:text-white transition-colors"
          >
            <span>Back to Top</span>
            <ArrowUp className="w-3.5 h-3.5 text-orange-400" />
          </button>
        </div>
      </div>
    </footer>
  );
}