import React, { useState } from "react";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import { Input } from "@/components/ui/input";
import { ExternalLink, Search, Building2, Stethoscope, HeartPulse, Globe, Phone, Share2, MapPin } from "lucide-react";
import ShareDocumentDialog from "@/components/shared/ShareDocumentDialog";

const HOSPITALS = [
  {
    category: "Major National & Referral Hospitals",
    icon: Building2,
    items: [
      { name: "Kenyatta National Hospital", url: "https://knh.or.ke", desc: "Kenya's largest referral hospital", phone: "+254 20 272 6300", lat: -1.3009, lng: 36.8073, area: "Nairobi" },
      { name: "Moi Teaching & Referral Hospital", url: "https://mtrh.go.ke", desc: "Western Kenya regional referral", phone: "+254 741 082 000", lat: 0.5140, lng: 35.2698, area: "Eldoret" },
      { name: "Kenya Medical Research Institute", url: "https://kemri.go.ke", desc: "Medical research & diagnostics", phone: "+254 20 272 2541", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "National Spinal Injury Referral Hospital", url: "https://nsrh.health.go.ke", desc: "Specialized spinal injury care", phone: "+254 20 789 3000", lat: -1.3076, lng: 36.8219, area: "Nairobi" },
      { name: "Coast General Teaching & Referral Hospital", url: "https://cgh.health.go.ke", desc: "Coast region referral hospital", phone: "+254 41 222 5001", lat: -4.0435, lng: 39.6682, area: "Mombasa" },
      { name: "Kakamega County Referral Hospital", url: "https://kakamega.go.ke", desc: "Western Kenya county referral", phone: "+254 722 204 010", lat: 0.2823, lng: 34.7519, area: "Kakamega" },
      { name: "Nyeri County Referral Hospital", url: "https://nyeri.go.ke", desc: "Central region referral hospital", phone: "+254 61 203 2300", lat: -0.4167, lng: 36.9500, area: "Nyeri" },
      { name: "Nakuru County Referral Hospital", url: "https://nakuru.go.ke", desc: "Rift Valley regional hospital", phone: "+254 51 221 0022", lat: -0.2833, lng: 36.0667, area: "Nakuru" },
      { name: "Kisumu County Referral Hospital", url: "https://kisumu.go.ke", desc: "Lake region referral hospital", phone: "+254 57 202 0300", lat: -0.0917, lng: 34.7680, area: "Kisumu" },
      { name: "Meru Level 5 Hospital", url: "https://meru.go.ke", desc: "Eastern region referral hospital", phone: "+254 64 302 0000", lat: 0.0469, lng: 37.6453, area: "Meru" },
      { name: "Garissa County Referral Hospital", url: "https://garissa.go.ke", desc: "North Eastern region hospital", phone: "+254 46 210 2300", lat: -0.4564, lng: 39.6460, area: "Garissa" },
      { name: "Machakos Level 5 Hospital", url: "https://machakos.go.ke", desc: "Eastern Kenya referral hospital", phone: "+254 44 222 0200", lat: -1.5167, lng: 37.2667, area: "Machakos" },
    ],
  },
  {
    category: "Private Hospital Groups",
    icon: Stethoscope,
    items: [
      { name: "Aga Khan Hospital, Nairobi", url: "https://the.akdn/hospitals", desc: "Flagship private hospital", phone: "+254 20 366 2000", lat: -1.2586, lng: 36.8219, area: "Nairobi" },
      { name: "Aga Khan Hospital, Mombasa", url: "https://the.akdn/hospitals", desc: "Coast private hospital branch", phone: "+254 41 222 8555", lat: -4.0589, lng: 39.6670, area: "Mombasa" },
      { name: "Aga Khan Hospital, Kisumu", url: "https://the.akdn/hospitals", desc: "Lake region private hospital", phone: "+254 57 202 3000", lat: -0.0917, lng: 34.7680, area: "Kisumu" },
      { name: "Nairobi Hospital", url: "https://nairobihospital.or.ke", desc: "Leading private hospital", phone: "+254 20 284 5000", lat: -1.2676, lng: 36.8219, area: "Nairobi" },
      { name: "MP Shah Hospital", url: "https://mpshahhosp.org", desc: "Multi-specialty private care", phone: "+254 20 374 0000", lat: -1.2566, lng: 36.8267, area: "Nairobi" },
      { name: "Avenue Healthcare (Parklands)", url: "https://avenuehealthcare.com", desc: "Hospital group branch", phone: "+254 20 421 0000", lat: -1.2556, lng: 36.8167, area: "Nairobi" },
      { name: "Avenue Healthcare (Karen)", url: "https://avenuehealthcare.com", desc: "Karen branch outpatient", phone: "+254 20 421 0100", lat: -1.3197, lng: 36.7072, area: "Karen, Nairobi" },
      { name: "Medanta Africare", url: "https://medantaafricare.com", desc: "Multi-specialty hospital", phone: "+254 20 807 7000", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Coptic Hospital", url: "https://coptichospital.org", desc: "Faith-based private hospital", phone: "+254 20 434 5000", lat: -1.2676, lng: 36.8100, area: "Nairobi" },
      { name: "Karen Hospital", url: "https://thekarenhospital.org", desc: "Cardiac & specialty care", phone: "+254 20 366 6000", lat: -1.3197, lng: 36.7072, area: "Karen, Nairobi" },
      { name: "Gertrude's Children's Hospital", url: "https://gertrudes.org", desc: "Pediatric specialty hospital", phone: "+254 20 720 6000", lat: -1.2676, lng: 36.8219, area: "Nairobi" },
      { name: "Nairobi West Hospital", url: "https://nairobiwesthospital.com", desc: "General private hospital", phone: "+254 20 600 3000", lat: -1.3167, lng: 36.8333, area: "Nairobi" },
      { name: "Texas Cancer Centre", url: "https://texascancercentre.com", desc: "Cancer treatment center", phone: "+254 20 271 6262", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Pcea Kikuyu Hospital", url: "https://kikuyuhospital.org", desc: "Faith-based hospital & eye center", phone: "+254 20 201 0410", lat: -1.2506, lng: 36.6740, area: "Kikuyu" },
      { name: "Mater Hospital", url: "https://materhospital.or.ke", desc: "Catholic faith-based private hospital", phone: "+254 20 428 0000", lat: -1.3076, lng: 36.8333, area: "Nairobi" },
      { name: "Tophill Hospital", url: "https://tophillhospital.co.ke", desc: "Private multi-specialty care", phone: "+254 20 789 0100", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "St. Francis Community Hospital", url: "https://stfrancishospital.or.ke", desc: "Community private hospital", phone: "+254 20 212 0600", lat: -1.2186, lng: 36.8889, area: "Kasarani, Nairobi" },
      { name: "Lifecare Hospital, Bungoma", url: "https://lifecarehospitals.co.ke", desc: "Western Kenya private hospital", phone: "+254 725 200 300", lat: 0.5635, lng: 34.5600, area: "Bungoma" },
      { name: "Rural Health Care Centre, Kericho", url: "https://ruralhealthcare.co.ke", desc: "Rift Valley private care", phone: "+254 722 200 100", lat: -0.3667, lng: 35.2833, area: "Kericho" },
      { name: "Plainsview Hospital, Nakuru", url: "https://plainsviewhospital.co.ke", desc: "Nakuru private hospital", phone: "+254 51 221 7700", lat: -0.2833, lng: 36.0667, area: "Nakuru" },
    ],
  },
  {
    category: "Clinic Networks & Diagnostics",
    icon: HeartPulse,
    items: [
      { name: "Nairobi Women's Hospital", url: "https://nairobivhosp.org", desc: "Women & family health network", phone: "+254 20 709 0300", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Lancet Laboratories", url: "https://lancet.co.ke", desc: "Laboratory & diagnostic services", phone: "+254 20 271 4000", lat: -1.2566, lng: 36.8219, area: "Nairobi" },
      { name: "Pathologists Lancet Kenya", url: "https://lancet.co.ke", desc: "Lab diagnostics & testing", phone: "+254 20 271 4000", lat: -1.2566, lng: 36.8219, area: "Nairobi" },
      { name: "Meditest Ltd", url: "https://meditest.co.ke", desc: "Diagnostic & imaging clinics", phone: "+254 20 261 4000", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Premier Diagnostics", url: "https://premierdiag.co.ke", desc: "Imaging & lab diagnostics", phone: "+254 20 234 5000", lat: -1.2676, lng: 36.8219, area: "Nairobi" },
      { name: "Bliss Healthcare", url: "https://blisshealthcare.co.ke", desc: "Outpatient clinic network", phone: "+254 20 768 5000", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Egermann Health Centre", url: "https://egermann.co.ke", desc: "General clinic & pharmacy", phone: "+254 20 230 0100", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Archimed Health Services", url: "https://archimed.co.ke", desc: "Outpatient & specialist clinic", phone: "+254 20 600 4200", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Sisterhood Medical Centre", url: "https://sisterhoodmedicalcentre.co.ke", desc: "Women's health clinic", phone: "+254 20 807 3100", lat: -1.3076, lng: 36.8219, area: "Nairobi" },
      { name: "Epicentres Hospital (Thika Road)", url: "https://epicentres.co.ke", desc: "Outpatient & emergency clinic", phone: "+254 20 807 4000", lat: -1.2186, lng: 36.8889, area: "Nairobi" },
      { name: "Bahati Rainbow Medical Centre", url: "https://rainbowmedical.co.ke", desc: "Family clinic & maternity", phone: "+254 20 800 2300", lat: -1.2833, lng: 36.8333, area: "Nairobi" },
      { name: "Upper Hill Medical Centre", url: "https://upperhillmedical.co.ke", desc: "Specialist outpatient clinic", phone: "+254 20 272 3400", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "First Avenue Hospital", url: "https://firstavenuehospital.co.ke", desc: "Outpatient & maternity clinic", phone: "+254 20 434 5500", lat: -1.2556, lng: 36.8167, area: "Nairobi" },
      { name: "Huria Maternity & Nursing Home", url: "https://huriamaternity.co.ke", desc: "Maternity & women's clinic", phone: "+254 20 710 0400", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Rophyn Clinic", url: "https://rophynclinic.co.ke", desc: "Outpatient & dental clinic", phone: "+254 722 810 200", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Inland Hospital, Eldoret", url: "https://inlandhospital.co.ke", desc: "Western Kenya private clinic", phone: "+254 53 206 3000", lat: 0.5140, lng: 35.2698, area: "Eldoret" },
      { name: "Village Healthcare & Nursing Home", url: "https://villagehealthcare.co.ke", desc: "Community clinic & maternity", phone: "+254 20 807 5000", lat: -1.2921, lng: 36.8219, area: "Nairobi" },
      { name: "Sedan Hospital", url: "https://sedanhospital.co.ke", desc: "General clinic & emergency", phone: "+254 20 600 7000", lat: -1.3076, lng: 36.8219, area: "Nairobi" },
    ],
  },
  {
    category: "International Health Resources",
    icon: Globe,
    items: [
      { name: "World Health Organization", url: "https://www.who.int", desc: "Global health authority", phone: "+41 22 791 2111", lat: 46.2304, lng: 6.0790, area: "Geneva, Switzerland" },
      { name: "Mayo Clinic", url: "https://www.mayoclinic.org", desc: "Medical reference & research", phone: "+1 507 284 2511", lat: 44.0230, lng: -92.4660, area: "Rochester, USA" },
      { name: "WebMD", url: "https://www.webmd.com", desc: "Drug info & health resources", phone: "", lat: 33.7490, lng: -84.3880, area: "Atlanta, USA" },
      { name: "Drugs.com", url: "https://www.drugs.com", desc: "Medication database & interactions", phone: "", lat: 37.7749, lng: -122.4194, area: "San Francisco, USA" },
      { name: "MedlinePlus", url: "https://medlineplus.gov", desc: "NIH health information", phone: "+1 888 346 3656", lat: 39.0000, lng: -77.0000, area: "Bethesda, USA" },
      { name: "CDC", url: "https://www.cdc.gov", desc: "Disease control & prevention", phone: "+1 800 232 4636", lat: 33.7990, lng: -84.3370, area: "Atlanta, USA" },
      { name: "Johns Hopkins Medicine", url: "https://www.hopkinsmedicine.org", desc: "Research & medical reference", phone: "+1 410 955 5000", lat: 39.2993, lng: -76.5910, area: "Baltimore, USA" },
      { name: "Cleveland Clinic", url: "https://my.clevelandclinic.org", desc: "Specialty hospital & research", phone: "+1 216 444 2200", lat: 41.5037, lng: -81.6209, area: "Cleveland, USA" },
    ],
  },
];

export default function Hospitals() {
  const [search, setSearch] = useState("");
  const [shareTarget, setShareTarget] = useState(null);

  const filtered = HOSPITALS.map(group => ({
    ...group,
    items: group.items.filter(h =>
      !search ||
      h.name.toLowerCase().includes(search.toLowerCase()) ||
      h.desc.toLowerCase().includes(search.toLowerCase())
    ),
  })).filter(group => group.items.length > 0);

  const totalFacilities = HOSPITALS.reduce((s, g) => s + g.items.length, 0);
  const chips = ["bg-primary/10 text-primary", "bg-success/10 text-success", "bg-warning/10 text-warning", "bg-primary/10 text-primary"];

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px]">
      <PageHeader title="Hospitals & Clinics Directory" subtitle={`${totalFacilities} hospitals, clinics and health resources`} />

      <StatStrip items={HOSPITALS.map((g, i) => ({
        label: g.category,
        value: g.items.length,
        icon: g.icon,
        chip: chips[i % chips.length],
      }))} />

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search hospitals, clinics, diagnostics..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9 sm:w-96"
        />
      </div>

      {filtered.map(group => {
        const Icon = group.icon;
        return (
          <div key={group.category}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <h2 className="text-sm font-semibold">{group.category}</h2>
              <span className="text-xs text-muted-foreground">({group.items.length})</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {group.items.map(h => (
                <div
                  key={h.name}
                  className="bg-card rounded-2xl border p-4 shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)] hover:border-primary/40 transition-all group"
                >
                  <a href={h.url} target="_blank" rel="noopener noreferrer" className="block">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold leading-snug group-hover:text-primary">{h.name}</h3>
                      <ExternalLink className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0 mt-0.5 group-hover:text-primary" />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{h.desc}</p>
                    {h.phone && (
                      <div className="flex items-center gap-1 mt-2 text-[11px] text-muted-foreground">
                        <Phone className="w-3 h-3" /> {h.phone}
                      </div>
                    )}
                    {h.area && (
                      <div className="flex items-center gap-1 mt-1 text-[11px] text-muted-foreground">
                        <MapPin className="w-3 h-3" /> {h.area}
                      </div>
                    )}
                    <p className="text-[11px] text-primary mt-1.5 truncate">{h.url.replace("https://", "")}</p>
                  </a>
                  {h.lat != null && h.lng != null && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 flex items-center gap-1 text-[11px] text-primary hover:text-primary/80 hover:underline"
                    >
                      <MapPin className="w-3 h-3" /> View on Map
                    </a>
                  )}
                  <button
                    onClick={() => setShareTarget(h)}
                    className="mt-3 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share Document
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {filtered.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Search className="w-8 h-8 mx-auto mb-2 text-muted-foreground/40" />
          <p className="text-sm">No hospitals found matching "{search}"</p>
        </div>
      )}

      <ShareDocumentDialog
        open={!!shareTarget}
        onOpenChange={(o) => !o && setShareTarget(null)}
        hospital={shareTarget}
      />
    </div>
  );
}