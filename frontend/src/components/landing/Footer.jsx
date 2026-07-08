import React from "react";
import { Link } from "react-router-dom";
import { Pill, Mail, Phone, MapPin } from "lucide-react";

const footerNav = [
  { label: "Dashboard", path: "/" },
  { label: "Point of Sale", path: "/pos" },
  { label: "Inventory", path: "/inventory" },
  { label: "Reports", path: "/reports" },
  { label: "Sign In", path: "/login" },
  { label: "Register", path: "/register" },
];

export default function Footer() {
  return (
    <footer className="bg-foreground text-muted-foreground">
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid md:grid-cols-3 gap-10">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary to-accent shadow-lg shadow-primary/20">
                <Pill className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-extrabold text-white">KubiaProPharma</span>
            </div>
            <p className="text-sm leading-relaxed max-w-xs font-medium">
              The all-in-one pharmacy management platform with AI-driven insights,
              batch tracking, and real-time analytics.
            </p>
          </div>

          {/* Quick links */}
          <div>
            <h4 className="text-white font-extrabold text-sm uppercase tracking-widest mb-5">Quick Links</h4>
            <ul className="space-y-3">
              {footerNav.map((item) => (
                <li key={item.label}>
                  <Link to={item.path} className="text-sm font-medium hover:text-primary transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-extrabold text-sm uppercase tracking-widest mb-5">Contact</h4>
            <ul className="space-y-3.5 text-sm font-medium">
              <li className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-primary" /> support@kubiapro.pharma
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-primary" /> +254 700 000 000
              </li>
              <li className="flex items-center gap-3">
                <MapPin className="w-5 h-5 text-primary" /> Nairobi, Kenya
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs font-medium">© {new Date().getFullYear()} KubiaProPharma. All rights reserved.</p>
          <p className="text-xs font-medium">Built with AI-powered pharmacy intelligence.</p>
        </div>
      </div>
    </footer>
  );
}