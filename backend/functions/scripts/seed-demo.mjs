// Layers a realistic demo dataset on top of scripts/seed.mjs — a full catalogue,
// customers, suppliers, expenses, and ~30 days of sales history so the dashboard,
// reports and finance pages have something to show.
//
// Run AFTER seed.mjs:  node scripts/seed.mjs && node scripts/seed-demo.mjs
//
// Deliberately leaves seed.mjs's fixture docs (prodA, prodB, B1, B2, C1, S1) and
// the org's invoice counter alone up to the point smoke.mjs asserts on them — demo
// sales use their own products and their own shift (S2). Run smoke.mjs against a
// plain seed.mjs, not this.
//
// MONEY UNITS (matching the backend, see triggers/financeLedger.ts):
//   products / batches / sales -> integer CENTS
//   expenses / supplierPayments -> whole KES
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";

import admin from "firebase-admin";
admin.initializeApp({ projectId: "demo-kubia" });
const db = admin.firestore();
const { Timestamp } = admin.firestore;

const ORG = "org1";
const UID = "admin-uid";
const SHIFT = "S2";
const PROJECT = "demo-kubia";
const REGION = "africa-south1";
const FN_BASE = `http://127.0.0.1:5001/${PROJECT}/${REGION}`;

const KES = (shillings) => Math.round(shillings * 100); // -> cents
const daysAgo = (n) => Timestamp.fromMillis(Date.now() - n * 86400000);
const dateStr = (offsetDays) =>
  new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
const pick = (arr, i) => arr[i % arr.length];

// Deterministic PRNG so reruns produce the same demo (no flaky screenshots).
let _s = 42;
const rnd = () => ((_s = (_s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const rint = (min, max) => min + Math.floor(rnd() * (max - min + 1));

// ---- catalogue -------------------------------------------------------------
// stock: healthy unless noted. low/out/expiring states exist on purpose so the
// alert scan and auto-reorder have something real to find.
const PRODUCTS = [
  ["p01", "Amoxicillin 250mg", "Amoxicillin", "Betapharm", "Capsules", "Capsule", "250mg", 250, 160, 0, 120, "POM", "A1-01"],
  ["p02", "Ibuprofen 400mg", "Ibuprofen", "Cosmos", "Tablets", "Tablet", "400mg", 120, 70, 0, 200, "P", "A1-02"],
  ["p03", "Cetirizine 10mg", "Cetirizine", "Dawa Ltd", "Tablets", "Tablet", "10mg", 90, 50, 0, 8, "P", "A1-03"], // low
  ["p04", "Amoxil Syrup 125mg/5ml", "Amoxicillin", "GSK", "Syrups", "Syrup", "125mg/5ml", 450, 300, 0, 60, "POM", "B2-01"],
  ["p05", "Zinc + ORS Sachets", "Oral Rehydration Salts", "Unicef", "OTC", "Sachet", "20mg", 60, 35, 16, 300, "GSL", "C1-01"],
  ["p06", "Ciprofloxacin 500mg", "Ciprofloxacin", "Cosmos", "Tablets", "Tablet", "500mg", 300, 190, 0, 90, "POM", "A2-01"],
  ["p07", "Metformin 500mg", "Metformin", "Universal", "Tablets", "Tablet", "500mg", 180, 110, 0, 6, "POM", "A2-02"], // low
  ["p08", "Amlodipine 5mg", "Amlodipine", "Elys", "Tablets", "Tablet", "5mg", 220, 140, 0, 110, "POM", "A2-03"],
  ["p09", "Omeprazole 20mg", "Omeprazole", "Regal", "Capsules", "Capsule", "20mg", 260, 160, 0, 95, "POM", "A3-01"],
  ["p10", "Diclofenac Gel 30g", "Diclofenac", "Novartis", "Ointments", "Gel", "1%", 350, 220, 16, 70, "P", "D1-01"],
  ["p11", "Chloramphenicol Eye Drops", "Chloramphenicol", "Oasis", "Drops", "Drops", "0.5%", 280, 180, 0, 45, "POM", "D2-01"],
  ["p12", "Ceftriaxone 1g Injection", "Ceftriaxone", "Biodeal", "Injections", "Vial", "1g", 450, 300, 0, 0, "POM", "E1-01"], // out
  ["p13", "Surgical Gloves (box of 100)", "Latex Gloves", "Medisel", "Surgical", "Box", "Medium", 900, 650, 16, 40, "GSL", "F1-01"],
  ["p14", "Vitamin C 500mg", "Ascorbic Acid", "Nutrilite", "Supplements", "Tablet", "500mg", 150, 90, 16, 180, "GSL", "C2-01"],
  ["p15", "Multivitamin Syrup 200ml", "Multivitamin", "Abbott", "Supplements", "Syrup", "200ml", 400, 260, 16, 75, "GSL", "C2-02"],
  ["p16", "Panadol Advance 500mg", "Paracetamol", "GSK", "OTC", "Tablet", "500mg", 110, 65, 16, 260, "GSL", "C1-02"],
  ["p17", "Hand Sanitizer 500ml", "Ethanol Gel", "Dettol", "Personal Care", "Gel", "500ml", 320, 200, 16, 90, "GSL", "G1-01"],
  ["p18", "Baby Diapers Medium (30)", "Diapers", "Pampers", "Baby Care", "Pack", "Medium", 850, 620, 16, 55, "GSL", "H1-01"],
  ["p19", "Benylin Cough Syrup 100ml", "Diphenhydramine", "J&J", "Syrups", "Syrup", "100ml", 480, 320, 16, 65, "P", "B2-02"],
  ["p20", "Salbutamol Inhaler 100mcg", "Salbutamol", "Cipla", "Other", "Inhaler", "100mcg", 700, 480, 0, 50, "POM", "E2-01"],
];

// Controlled drugs (CD register demo) — kept separate for clarity.
const CONTROLLED = [
  ["p21", "Diazepam 5mg", "Diazepam", "Roche", "Tablets", "Tablet", "5mg", 200, 120, 0, 40, "POM", "S1-01", "cd4"],
  ["p22", "Codeine Phosphate 30mg", "Codeine", "Cosmos", "Tablets", "Tablet", "30mg", 340, 210, 0, 30, "POM", "S1-02", "cd5"],
];

const productDoc = ([id, name, generic, brand, category, form, strength, sell, cost, tax, stock, legal, loc], cd) => ({
  id,
  data: {
    orgId: ORG, sku: id.toUpperCase().replace("P", "SKU-"), name, generic_name: generic, brand,
    category, form, strength, pack_size: 1,
    mrp: KES(sell), selling_price: KES(sell), purchase_price: KES(cost),
    tax_rate: tax, uk_vat_rate: tax === 0 ? "zero" : "standard",
    manufacturer: brand, current_stock: stock, reorder_level: 10, reorder_quantity: 50,
    is_controlled: !!cd, uk_cd_schedule: cd ?? "none", uk_legal_classification: legal,
    is_prescription_required: legal === "POM", location: loc, status: "active", image_url: "",
    // Required: pages list with "-created_date", and Firestore omits documents
    // that lack the field being ordered on.
    createdAt: daysAgo(rint(60, 400)),
  },
});

const SUPPLIERS = [
  ["sup1", "Dawa Life Sciences", "Grace Wanjiru", "+254722000101", "orders@dawalife.co.ke", "Industrial Area, Nairobi", "Net 30"],
  ["sup2", "Cosmos Pharmaceuticals", "Peter Otieno", "+254722000102", "sales@cosmos.co.ke", "Baba Dogo Rd, Nairobi", "Net 45"],
  ["sup3", "Medisel Kenya", "Amina Hassan", "+254722000103", "info@medisel.co.ke", "Mombasa Rd, Nairobi", "Net 15"],
  ["sup4", "Elys Chemical Industries", "John Kamau", "+254722000104", "supply@elys.co.ke", "Ruaraka, Nairobi", "Net 30"],
  ["sup5", "Surgipharm Ltd", "Faith Chebet", "+254722000105", "orders@surgipharm.co.ke", "Westlands, Nairobi", "Prepaid"],
];

const CUSTOMERS = [
  ["cu01", "Mary Njeri", "+254712000001"], ["cu02", "James Mwangi", "+254712000002"],
  ["cu03", "Aisha Mohamed", "+254712000003"], ["cu04", "Daniel Kiprop", "+254712000004"],
  ["cu05", "Lucy Achieng", "+254712000005"], ["cu06", "Samuel Mutua", "+254712000006"],
  ["cu07", "Esther Wambui", "+254712000007"], ["cu08", "Brian Omondi", "+254712000008"],
  ["cu09", "Nancy Chelimo", "+254712000009"], ["cu10", "Victor Barasa", "+254712000010"],
  ["cu11", "Sarah Atieno", "+254712000011"], ["cu12", "Joseph Kariuki", "+254712000012"],
];

// Expenses are WHOLE KES (financeLedger multiplies by 100).
const EXPENSES = [
  ["rent", "Shop rent — monthly", 45000, 28, "Westgate Properties", "bank_transfer"],
  ["rent", "Shop rent — monthly", 45000, 58, "Westgate Properties", "bank_transfer"],
  ["salaries", "Staff salaries", 96000, 29, "Payroll", "bank_transfer"],
  ["salaries", "Staff salaries", 96000, 59, "Payroll", "bank_transfer"],
  ["utilities", "KPLC electricity", 7800, 12, "Kenya Power", "mpesa"],
  ["utilities", "Water bill", 2100, 12, "Nairobi Water", "mpesa"],
  ["utilities", "Internet — Safaricom", 4500, 20, "Safaricom", "mpesa"],
  ["supplies", "Dispensing bags & labels", 6200, 17, "Printwell", "cash"],
  ["supplies", "Cleaning supplies", 1800, 33, "Naivas", "cash"],
  ["marketing", "Signage & posters", 12000, 41, "AdWorks", "mpesa"],
  ["maintenance", "Fridge servicing (cold chain)", 8500, 24, "CoolTech", "mpesa"],
  ["maintenance", "POS printer repair", 3200, 9, "TechFix", "cash"],
  ["insurance", "Premises insurance", 22000, 47, "Jubilee Insurance", "bank_transfer"],
  ["fees", "PPB annual licence", 15000, 52, "Pharmacy & Poisons Board", "bank_transfer"],
  ["fees", "Bank charges", 950, 5, "Equity Bank", "bank_transfer"],
  ["other", "Courier — supplier returns", 1500, 15, "G4S", "cash"],
];

// ---- callable helpers (reuses the pattern in smoke.mjs) ---------------------
async function idToken() {
  const custom = await admin.auth().createCustomToken(UID);
  const res = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: custom, returnSecureToken: true }) },
  );
  const json = await res.json();
  if (!json.idToken) throw new Error("no idToken: " + JSON.stringify(json));
  return json.idToken;
}

async function call(token, fn, data) {
  const res = await fetch(`${FN_BASE}/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ data }),
  });
  const json = await res.json();
  if (json.error) throw new Error(`${fn}: ${JSON.stringify(json.error)}`);
  return json.result;
}

async function main() {
  const all = [...PRODUCTS.map((p) => productDoc(p)), ...CONTROLLED.map((p) => productDoc(p, p[13]))];

  // Products + one batch each. A few batches are near expiry / expired on purpose.
  const batch = db.batch();
  for (const { id, data } of all) batch.set(db.doc(`products/${id}`), data);

  for (const { id, data } of all) {
    const expiryOffset =
      id === "p11" ? 20 : // expiring soon -> warning alert
      id === "p13" ? -5 : // already expired -> critical alert
      rint(120, 900);
    batch.set(db.doc(`batches/${id}-B1`), {
      orgId: ORG, product_id: id, product_name: data.name,
      batch_no: `BN-${id.toUpperCase()}-01`,
      expiry_date: dateStr(expiryOffset),
      quantity_available: data.current_stock, quantity_sold: 0,
      purchase_price: data.purchase_price, location: data.location,
      status: data.current_stock > 0 ? "available" : "depleted",
      createdAt: daysAgo(rint(30, 200)),
    });
  }

  for (const [id, name, contact, phone, email, address, terms] of SUPPLIERS) {
    batch.set(db.doc(`suppliers/${id}`), {
      orgId: ORG, name, contact_person: contact, phone, email, address,
      payment_terms: terms, gst_number: "", status: "active",
      createdAt: daysAgo(rint(60, 400)),
    });
  }

  for (const [id, name, phone] of CUSTOMERS) {
    batch.set(db.doc(`customers/${id}`), {
      orgId: ORG, name, phone,
      email: `${name.split(" ")[0].toLowerCase()}@example.co.ke`,
      address: "Nairobi", loyalty_points: rint(0, 400),
      total_purchases: 0, visit_count: 0, status: "active",
      createdAt: daysAgo(rint(30, 200)),
    });
  }

  for (const [i, [category, description, amount, ago, vendor, method]] of EXPENSES.entries()) {
    batch.set(db.doc(`expenses/exp${String(i + 1).padStart(2, "0")}`), {
      orgId: ORG, category, description, amount, // whole KES
      date: dateStr(-ago), vendor, payment_method: method,
      reference: `EXP-${1000 + i}`, notes: "", createdAt: daysAgo(ago), createdBy: UID,
    });
  }

  // Dedicated demo shift so seed.mjs's S1 stays untouched for smoke.mjs.
  batch.set(db.doc(`shifts/${SHIFT}`), {
    orgId: ORG, cashier_name: "Alex Admin", status: "open",
    opening_float: KES(5000), total_sales: 0, transaction_count: 0,
    createdAt: daysAgo(30),
  });

  await batch.commit();
  console.log(`catalogue: ${all.length} products, ${SUPPLIERS.length} suppliers, ${CUSTOMERS.length} customers, ${EXPENSES.length} expenses`);

  // ---- sales history via the REAL processSale ------------------------------
  // Generating through the callable (rather than hand-writing sale docs) keeps
  // totals, tax, invoice numbers, batch depletion and shift rollups consistent
  // with production. createdAt is backdated afterwards to spread the history.
  const token = await idToken();
  const sellable = all.filter((p) => p.data.current_stock > 20);
  const METHODS = ["mpesa", "mpesa", "mpesa", "cash", "cash", "card", "visa", "credit"];

  let made = 0;
  for (let d = 29; d >= 0; d--) {
    // Busier towards the present and mid-week; Sunday is quiet.
    const dow = new Date(Date.now() - d * 86400000).getDay();
    const n = dow === 0 ? rint(0, 2) : rint(1, 3) + (d < 7 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const items = [];
      for (let j = 0; j < rint(1, 3); j++) {
        const p = pick(sellable, rint(0, sellable.length - 1));
        if (items.some((it) => it.productId === p.id)) continue;
        items.push({
          productId: p.id, batchId: `${p.id}-B1`,
          quantity: rint(1, 3), unitPrice: p.data.selling_price, taxRate: p.data.tax_rate,
        });
      }
      if (!items.length) continue;

      const withCustomer = rnd() < 0.55;
      const saleId = `demo-sale-${String(++made).padStart(6, "0")}`;
      const method = pick(METHODS, rint(0, METHODS.length - 1));
      try {
        await call(token, "processSale", {
          saleId, shiftId: SHIFT, paymentMethod: method,
          paymentStatus: method === "credit" ? "credit" : "paid",
          ...(withCustomer ? { customerId: pick(CUSTOMERS, rint(0, CUSTOMERS.length - 1))[0] } : {}),
          saleChannel: rnd() < 0.15 ? "online" : "walk_in",
          items,
        });
        // Backdate onto day `d`, at a plausible trading hour.
        const when = new Date(Date.now() - d * 86400000);
        when.setHours(rint(8, 18), rint(0, 59), 0, 0);
        await db.doc(`sales/${saleId}`).update({ createdAt: Timestamp.fromDate(when) });
      } catch (e) {
        made--; // out of stock etc. — skip and carry on
        if (!String(e.message).includes("Insufficient")) console.warn("  sale skipped:", e.message);
      }
    }
  }
  console.log(`sales: ${made} over the last 30 days (via processSale)`);

  // A couple of returns so the Returns page isn't empty.
  let returns = 0;
  for (const n of [3, 11]) {
    const saleId = `demo-sale-${String(n).padStart(6, "0")}`;
    const snap = await db.doc(`sales/${saleId}`).get();
    if (!snap.exists) continue;
    const it = snap.data().items[0];
    try {
      await call(token, "processSaleReturn", {
        returnId: `demo-ret-${String(n).padStart(6, "0")}`,
        saleId, reason: "customer_request",
        items: [{ productId: it.product_id, batchId: it.batch_id, quantityReturned: 1, unitPrice: it.unit_price }],
      });
      returns++;
    } catch (e) { console.warn("  return skipped:", e.message); }
  }
  console.log(`returns: ${returns}`);

  // Alerts + purchase orders from the real jobs, so they match production shape.
  try {
    const scan = await call(token, "runLowStockScanNow", {});
    console.log(`alerts: generated via runLowStockScanNow ${JSON.stringify(scan ?? {})}`);
  } catch (e) { console.warn("alert scan skipped:", e.message); }

  try {
    const po = await call(token, "runAutoReorderNow", {});
    console.log(`purchase order: ${po?.po_number ?? "none"} (${po?.low_stock_count ?? 0} lines)`);
  } catch (e) { console.warn("auto-reorder skipped (needs RESEND_API_KEY):", e.message); }

  console.log("DEMO_SEED_OK");
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
