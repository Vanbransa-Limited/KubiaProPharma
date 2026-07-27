// Seeds the local emulator with one org admin plus a platform super admin,
// products, batches, a customer, and an open shift. Run against the emulator only.
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";

import admin from "firebase-admin";
admin.initializeApp({ projectId: "demo-kubia" });
const db = admin.firestore();
const auth = admin.auth();

const ORG = "org1";
const UID = "admin-uid";
const SUPER_ORG = "platform";
const SUPER_UID = "super-admin-uid";

async function main() {
  await auth.createUser({ uid: UID, email: "admin@test.dev", password: "password123" }).catch(async (e) => {
    if (e.code === "auth/uid-already-exists") return;
    throw e;
  });
  await auth.setCustomUserClaims(UID, { orgId: ORG, role: "admin" });

  // Staff accounts in the same org, for testing the role-based UI. One per
  // tenant role below admin (see frontend/src/lib/roles.js).
  const STAFF = [
    { uid: "cashier-uid", email: "cashier@test.dev", role: "cashier", full_name: "Casey Cashier" },
    { uid: "pharmacist-uid", email: "pharmacist@test.dev", role: "pharmacist", full_name: "Pat Pharmacist" },
    { uid: "manager-uid", email: "manager@test.dev", role: "manager", full_name: "Morgan Manager" },
  ];
  for (const s of STAFF) {
    await auth.createUser({ uid: s.uid, email: s.email, password: "password123" }).catch((e) => {
      if (e.code === "auth/uid-already-exists") return;
      throw e;
    });
    await auth.setCustomUserClaims(s.uid, { orgId: ORG, role: s.role });
    await db.doc(`users/${s.uid}`).set({ orgId: ORG, role: s.role, email: s.email, full_name: s.full_name });
    await db.doc(`organizations/${ORG}/memberships/${s.uid}`).set({
      orgId: ORG, uid: s.uid, role: s.role, role_key: s.role, status: "active",
      email: s.email, full_name: s.full_name, permissions: [],
    });
  }

  await auth.createUser({ uid: SUPER_UID, email: "superadmin@test.dev", password: "password123" }).catch(async (e) => {
    if (e.code === "auth/uid-already-exists") return;
    throw e;
  });
  await auth.setCustomUserClaims(SUPER_UID, {
    orgId: SUPER_ORG,
    role: "admin",
    platformRole: "super_admin",
  });

  await db.doc(`organizations/${ORG}`).set({ name: "Test Pharmacy", reportEmail: "owner@test.dev", owner_uid: UID });
  await db.doc(`users/${UID}`).set({ orgId: ORG, role: "admin", email: "admin@test.dev", full_name: "Alex Admin", status: "active" });
  // Owner membership — mirrors what bootstrapOrganization writes for a real signup,
  // so the admin shows up in their own org's staff list.
  await db.doc(`organizations/${ORG}/memberships/${UID}`).set({
    orgId: ORG, uid: UID, role: "admin", role_key: "org_admin", is_owner: true,
    permissions: ["*"], status: "active", email: "admin@test.dev", full_name: "Alex Admin",
  });
  await db.doc(`organizations/${SUPER_ORG}`).set({
    name: "Kubia Platform",
    slug: "kubia-platform",
    status: "active",
    subscription_status: "internal",
    reportEmail: "platform@test.dev",
  });
  await db.doc(`users/${SUPER_UID}`).set({
    orgId: SUPER_ORG,
    role: "admin",
    platformRole: "super_admin",
    email: "superadmin@test.dev",
  });
  await db.doc(`organizations/${SUPER_ORG}/memberships/${SUPER_UID}`).set({
    orgId: SUPER_ORG,
    uid: SUPER_UID,
    role: "admin",
    role_key: "platform_super_admin",
    permissions: ["platform:*"],
    status: "active",
    email: "superadmin@test.dev",
    full_name: "Platform Super Admin",
  });

  // prices/stock in integer cents where money.
  await db.doc("products/prodA").set({
    orgId: ORG, name: "Paracetamol 500mg", sku: "PARA500", status: "active",
    selling_price: 50000, purchase_price: 30000, tax_rate: 16,
    current_stock: 100, reorder_level: 10, reorder_quantity: 50, is_controlled: false,
  });
  await db.doc("products/prodB").set({
    orgId: ORG, name: "Morphine 10mg", sku: "MORPH10", status: "active",
    selling_price: 80000, purchase_price: 60000, tax_rate: 16,
    current_stock: 20, reorder_level: 5, reorder_quantity: 20,
    is_controlled: true, uk_cd_schedule: "cd2",
  });
  await db.doc("batches/B1").set({
    orgId: ORG, product_id: "prodA", product_name: "Paracetamol 500mg", batch_no: "BN-A1",
    expiry_date: "2027-01-01", quantity_available: 100, quantity_sold: 0, status: "available",
  });
  await db.doc("batches/B2").set({
    orgId: ORG, product_id: "prodB", product_name: "Morphine 10mg", batch_no: "BN-B1",
    expiry_date: "2027-01-01", quantity_available: 20, quantity_sold: 0, status: "available",
  });
  await db.doc("customers/C1").set({ orgId: ORG, name: "Jane Doe", email: "jane@test.dev", loyalty_points: 0, total_purchases: 0, visit_count: 0, status: "active" });
  await db.doc("shifts/S1").set({ orgId: ORG, cashier_name: "Admin", status: "open", opening_float: 100000, total_sales: 0, transaction_count: 0 });

  console.log("SEED_OK uid=" + UID);
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
