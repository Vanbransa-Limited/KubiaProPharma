import React, { useState } from "react";
import { db } from "@/api/adapter";
import { ShieldCheck, Loader2, Plus, Trash2, AlertTriangle, User, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import ReactMarkdown from "react-markdown";
import { toUserMessage } from "@/lib/errors";

export default function AIDosageChecker({ products = [] }) {
  const [patient, setPatient] = useState({ age: "", weight: "", gender: "male", conditions: "", allergies: "", pregnancy: false });
  const [meds, setMeds] = useState([{ name: "", strength: "", frequency: "", route: "oral" }]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const addMed = () => setMeds([...meds, { name: "", strength: "", frequency: "", route: "oral" }]);
  const removeMed = (i) => setMeds(meds.filter((_, idx) => idx !== i));
  const updateMed = (i, field, val) => setMeds(meds.map((m, idx) => idx === i ? { ...m, [field]: val } : m));

  const check = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const prompt = `You are a clinical pharmacist AI. Verify the safety of the prescribed medications for this patient.

PATIENT PROFILE:
- Age: ${patient.age} years
- Weight: ${patient.weight} kg
- Gender: ${patient.gender}
- Pregnancy: ${patient.pregnancy ? "Yes" : "No"}
- Known conditions: ${patient.conditions || "None"}
- Known allergies: ${patient.allergies || "None"}

PRESCRIBED MEDICATIONS:
${meds.map((m, i) => `${i + 1}. ${m.name} ${m.strength}, ${m.frequency}, ${m.route}`).join("\n")}

Provide your clinical assessment in markdown:

## 📊 Dosage Verification
For each medication, assess:
- Is the dosage appropriate for the patient's age and weight?
- Is the frequency correct?
- Are there pediatric/geriatric considerations?

## ⚠️ Safety Concerns
- Drug-drug interactions
- Contraindications with patient conditions
- Allergy risks
- Pregnancy/lactation warnings if applicable

## 🔴 Critical Alerts
Any life-threatening issues that require immediate pharmacist intervention.

## ✅ Recommendations
Suggested adjustments, monitoring needs, or patient counseling points.

Be specific and clinical. If a dosage seems unsafe, state the recommended range.`;

      const response = await db.integrations.Core.InvokeLLM({ prompt });
      setResult(typeof response === "string" ? response : response?.output || JSON.stringify(response));
    } catch (e) {
      setError(toUserMessage(e, "Check failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Patient profile */}
      <div className="rounded-xl border p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold"><User className="w-4 h-4 text-primary" /> Patient Profile</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div><Label className="text-xs">Age</Label><Input type="number" value={patient.age} onChange={e => setPatient({...patient, age: e.target.value})} placeholder="e.g. 45" /></div>
          <div><Label className="text-xs">Weight (kg)</Label><Input type="number" value={patient.weight} onChange={e => setPatient({...patient, weight: e.target.value})} placeholder="e.g. 70" /></div>
          <div><Label className="text-xs">Gender</Label>
            <Select value={patient.gender} onValueChange={v => setPatient({...patient, gender: v})}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="male">Male</SelectItem><SelectItem value="female">Female</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="flex items-end"><label className="flex items-center gap-2 text-xs cursor-pointer pb-2">
            <input type="checkbox" checked={patient.pregnancy} onChange={e => setPatient({...patient, pregnancy: e.target.checked})} className="rounded" /> Pregnant
          </label></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><Label className="text-xs">Known Conditions</Label><Input value={patient.conditions} onChange={e => setPatient({...patient, conditions: e.target.value})} placeholder="diabetes, hypertension..." /></div>
          <div><Label className="text-xs">Known Allergies</Label><Input value={patient.allergies} onChange={e => setPatient({...patient, allergies: e.target.value})} placeholder="penicillin, sulfa..." /></div>
        </div>
      </div>

      {/* Medications */}
      <div className="rounded-xl border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold"><Activity className="w-4 h-4 text-primary" /> Prescribed Medications</div>
          <Button size="sm" variant="outline" onClick={addMed} className="gap-1 text-xs"><Plus className="w-3 h-3" /> Add</Button>
        </div>
        {meds.map((med, i) => (
          <div key={i} className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-4"><Label className="text-xs">Drug Name</Label>
              <Input value={med.name} onChange={e => updateMed(i, "name", e.target.value)} placeholder="e.g. Amoxicillin" list={`prod-list-${i}`} />
              <datalist id={`prod-list-${i}`}>{products.slice(0, 50).map(p => <option key={p.id} value={p.name} />)}</datalist>
            </div>
            <div className="col-span-3"><Label className="text-xs">Strength</Label><Input value={med.strength} onChange={e => updateMed(i, "strength", e.target.value)} placeholder="500mg" /></div>
            <div className="col-span-3"><Label className="text-xs">Frequency</Label><Input value={med.frequency} onChange={e => updateMed(i, "frequency", e.target.value)} placeholder="3x daily" /></div>
            <div className="col-span-1"><Label className="text-xs">Route</Label>
              <Select value={med.route} onValueChange={v => updateMed(i, "route", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="oral">Oral</SelectItem><SelectItem value="topical">Topical</SelectItem>
                  <SelectItem value="iv">IV</SelectItem><SelectItem value="im">IM</SelectItem><SelectItem value="inhaled">Inhaled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-1 flex justify-center">{meds.length > 1 && (
              <button onClick={() => removeMed(i)} className="p-2 rounded-lg hover:bg-red-50 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
            )}</div>
          </div>
        ))}
      </div>

      <Button onClick={check} disabled={loading || !meds[0].name || !patient.age} className="w-full gap-2">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
        {loading ? "Checking safety..." : "Run Safety Check"}
      </Button>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" /> {error}
        </div>
      )}

      {result && (
        <div className="rounded-xl border p-4 max-h-[500px] overflow-y-auto">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold">Clinical Safety Assessment</span>
          </div>
          <div className="prose prose-sm max-w-none [&_h2]:text-xs [&_h2]:font-semibold [&_h2]:mt-3 [&_h2]:mb-1.5 [&_li]:text-xs [&_p]:text-xs">
            <ReactMarkdown>{result}</ReactMarkdown>
          </div>
          <div className="mt-3 pt-3 border-t flex items-start gap-2 text-[10px] text-muted-foreground">
            <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
            AI clinical assistance — does not replace professional pharmacist verification.
          </div>
        </div>
      )}
    </div>
  );
}