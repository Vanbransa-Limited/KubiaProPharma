// End-to-end smoke test against the emulator: signs in as the seeded admin,
// calls the callables over HTTP, and asserts stock/money outcomes in Firestore.
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";

import admin from "firebase-admin";
admin.initializeApp({ projectId: "demo-kubia" });
const db = admin.firestore();

const PROJECT = "demo-kubia";
const REGION = "africa-south1";
const UID = "admin-uid";
const FN_BASE = `http://127.0.0.1:5001/${PROJECT}/${REGION}`;

let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
  if (!cond) failures++;
}

async function idToken() {
  const custom = await admin.auth().createCustomToken(UID);
  const res = await fetch(
    `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake`,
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
  if (json.error) throw new Error(`${fn} error: ${JSON.stringify(json.error)}`);
  return json.result;
}

const num = (v) => Number(v || 0);
const stock = async (id) => num((await db.doc(`products/${id}`).get()).data().current_stock);
const avail = async (id) => num((await db.doc(`batches/${id}`).get()).data().quantity_available);

async function main() {
  const token = await idToken();

  // 1. processSale
  const r1 = await call(token, "processSale", {
    saleId: "sale-0000000001", shiftId: "S1", customerId: "C1", paymentMethod: "cash",
    items: [
      { productId: "prodA", batchId: "B1", quantity: 2, unitPrice: 50000, taxRate: 16 },
      { productId: "prodB", batchId: "B2", quantity: 1, unitPrice: 80000, taxRate: 16 },
    ],
  });
  check("processSale grand_total = 208800 cents", r1.grandTotal === 208800, `got ${r1.grandTotal}`);
  check("processSale invoice INV-000001", r1.invoiceNumber === "INV-000001", r1.invoiceNumber);
  check("prodA stock 100 -> 98", (await stock("prodA")) === 98);
  check("prodB stock 20 -> 19", (await stock("prodB")) === 19);
  check("batch B1 available 98", (await avail("B1")) === 98);

  const cdLogs = await db.collection("controlledDrugLogs").where("orgId", "==", "org1").get();
  check("controlled-drug log created for morphine", cdLogs.size === 1, `size=${cdLogs.size}`);

  const shift = (await db.doc("shifts/S1").get()).data();
  check("shift total_sales = 208800", num(shift.total_sales) === 208800, `got ${shift.total_sales}`);
  check("shift transaction_count = 1", num(shift.transaction_count) === 1);

  // 2. idempotent replay
  const r2 = await call(token, "processSale", {
    saleId: "sale-0000000001", shiftId: "S1", customerId: "C1", paymentMethod: "cash",
    items: [{ productId: "prodA", batchId: "B1", quantity: 2, unitPrice: 50000, taxRate: 16 }],
  });
  check("replay flagged duplicate", r2.duplicate === true);
  check("replay did NOT double-decrement (stock still 98)", (await stock("prodA")) === 98);

  // 3. adjustStock +10
  await call(token, "adjustStock", { productId: "prodA", batchId: "B1", delta: 10, type: "received", reason: "restock" });
  check("adjustStock prodA 98 -> 108", (await stock("prodA")) === 108);
  check("adjustStock batch B1 98 -> 108", (await avail("B1")) === 108);

  // 4. processSaleReturn 1x prodA
  const r4 = await call(token, "processSaleReturn", {
    returnId: "ret-0000000001", saleId: "sale-0000000001", reason: "damaged",
    items: [{ productId: "prodA", batchId: "B1", quantityReturned: 1, unitPrice: 50000 }],
  });
  check("return total_refund = 50000", r4.totalRefund === 50000, `got ${r4.totalRefund}`);
  check("return restocked prodA 108 -> 109", (await stock("prodA")) === 109);

  // 5. insufficient stock rejected
  let rejected = false;
  try {
    await call(token, "processSale", {
      saleId: "sale-0000000002", shiftId: "S1", paymentMethod: "cash",
      items: [{ productId: "prodB", batchId: "B2", quantity: 9999, unitPrice: 80000, taxRate: 16 }],
    });
  } catch { rejected = true; }
  check("oversell rejected", rejected);

  console.log(`\n${failures === 0 ? "ALL PASSED" : failures + " FAILURE(S)"}`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
