import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/shared/PageHeader";
import DigitalRxScanner from "@/components/shared/DigitalRxScanner";
import AIDosageChecker from "@/components/shared/AIDosageChecker";
import RxHistoryInsights from "@/components/shared/RxHistoryInsights";
import { ScanLine, ShieldCheck, BarChart3, FileCheck, ChevronRight } from "lucide-react";

const TABS = [
  {
    id: "scanner",
    label: "Scan & Extract",
    description: "Capture a prescription with your camera — AI reads it instantly, extracts medications, and flags safety concerns.",
    icon: ScanLine,
  },
  {
    id: "dosage",
    label: "Validate Dosage",
    description: "Enter patient details and medications — AI verifies dosage, checks interactions, and flags unsafe amounts.",
    icon: ShieldCheck,
  },
  {
    id: "insights",
    label: "History Insights",
    description: "AI analysis of prescription patterns — trends, refill rates, compliance, and operational efficiency.",
    icon: BarChart3,
  },
];

export default function PrescriptionCheck() {
  const [activeTab, setActiveTab] = useState("scanner");
  const [products, setProducts] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [sales, setSales] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [p, rx, s] = await Promise.all([
          base44.entities.Product.list("-created_date", 200),
          base44.entities.Prescription.list("-created_date", 200),
          base44.entities.Sale.list("-created_date", 200),
        ]);
        setProducts(p);
        setPrescriptions(rx);
        setSales(s);
      } catch (e) { console.error(e); }
    };
    load();
  }, []);

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <PageHeader title="Prescription Check" subtitle="AI-powered prescription scanning, dosage verification, and history insights">
        <FileCheck className="w-5 h-5 text-primary" />
      </PageHeader>

      {/* Visual tab selector cards */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`text-left rounded-xl border p-4 transition-all ${
                isActive
                  ? "border-primary bg-primary/5 ring-1 ring-primary shadow-sm"
                  : "border-border bg-card hover:border-primary/40 hover:shadow-sm"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${isActive ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <h3 className="text-sm font-semibold">{tab.label}</h3>
                    {isActive && <ChevronRight className="w-3.5 h-3.5 text-primary" />}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{tab.description}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active panel */}
      <div className="mt-4 rounded-xl border p-5 bg-card">
        {activeTab === "scanner" && (
          <>
            <h3 className="text-sm font-semibold mb-1">Digital Prescription Scanner</h3>
            <p className="text-xs text-muted-foreground mb-4">Capture a prescription with your camera and AI will read it instantly — extracting medications, verifying authenticity, and flagging safety concerns.</p>
            <DigitalRxScanner />
          </>
        )}
        {activeTab === "dosage" && (
          <>
            <h3 className="text-sm font-semibold mb-1">AI Dosage & Safety Checker</h3>
            <p className="text-xs text-muted-foreground mb-4">Enter patient details and prescribed medications — AI verifies dosage appropriateness, checks for interactions, and flags unsafe amounts.</p>
            <AIDosageChecker products={products} />
          </>
        )}
        {activeTab === "insights" && (
          <>
            <h3 className="text-sm font-semibold mb-1">Prescription History Insights</h3>
            <p className="text-xs text-muted-foreground mb-4">AI analysis of your prescription patterns — trends, refill rates, compliance, and operational efficiency.</p>
            <RxHistoryInsights prescriptions={prescriptions} sales={sales} />
          </>
        )}
      </div>
    </div>
  );
}