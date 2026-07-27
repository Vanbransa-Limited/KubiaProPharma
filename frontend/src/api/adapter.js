// Base44-compatible adapter over Firebase. Exposes the same `base44` shape the
// app already uses (entities.X.list/filter/get/create/update/delete/bulk*, auth.*,
// integrations.Core.*, functions.invoke) so pages migrate without rewrites.
import {
  collection, doc, getDoc, getDocs, query, where, orderBy, limit as fbLimit,
  addDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp,
} from 'firebase/firestore';
import {
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail, confirmPasswordReset,
} from 'firebase/auth';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { auth, firestore, storage, functions, getOrgId } from './firebase';

// Base44 entity name -> Firestore collection.
const COLLECTIONS = {
  Product: 'products', Batch: 'batches', Customer: 'customers', Sale: 'sales',
  SaleReturn: 'saleReturns', Prescription: 'prescriptions', ControlledDrugLog: 'controlledDrugLogs',
  PurchaseOrder: 'purchaseOrders', Supplier: 'suppliers', SupplierPayment: 'supplierPayments',
  Discount: 'discounts', Expense: 'expenses', Shift: 'shifts', Alert: 'alerts',
  AuditLog: 'auditLogs', Subscription: 'subscriptions', User: 'users',
  Organization: 'organizations', FinanceEntry: 'financeEntries',
};

// Old Base44 function name -> new Cloud Function callable.
const FUNCTION_MAP = {
  checkLowStockAlerts: 'runLowStockScanNow',
  autoReorder: 'runAutoReorderNow',
  sendSupplierPOEmail: null, // now a Firestore trigger; not client-callable
  shareHospitalDocument: 'shareDocument',
};

const FIELD_ALIASES = { created_date: 'createdAt', updated_date: 'updatedAt' };

// ---- read normalization ----
const toISO = (v) => (v instanceof Timestamp ? v.toDate().toISOString() : v);

function convert(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(convert);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = convert(v);
    return out;
  }
  return value;
}

function normalize(snap) {
  const data = snap.data() || {};
  return {
    id: snap.id,
    ...convert(data),
    created_date: toISO(data.createdAt) ?? null,
    updated_date: toISO(data.updatedAt) ?? null,
  };
}

// ---- write stamping ----
const stamp = (data, orgId) => ({
  ...data,
  orgId,
  createdAt: serverTimestamp(),
  createdBy: auth.currentUser?.uid ?? null,
});

// ---- query building ----
function constraints(orgId, filterObj, sort, lim) {
  const cons = [where('orgId', '==', orgId)];
  for (const [key, val] of Object.entries(filterObj || {})) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      if ('$in' in val) cons.push(where(key, 'in', val.$in));
      else if ('$gt' in val) cons.push(where(key, '>', val.$gt));
      else if ('$gte' in val) cons.push(where(key, '>=', val.$gte));
      else if ('$lt' in val) cons.push(where(key, '<', val.$lt));
      else if ('$lte' in val) cons.push(where(key, '<=', val.$lte));
      else if ('$ne' in val) cons.push(where(key, '!=', val.$ne));
    } else {
      cons.push(where(key, '==', val));
    }
  }
  if (sort) {
    const desc = sort.startsWith('-');
    const raw = desc ? sort.slice(1) : sort;
    cons.push(orderBy(FIELD_ALIASES[raw] || raw, desc ? 'desc' : 'asc'));
  }
  if (lim) cons.push(fbLimit(lim));
  return cons;
}

function entity(collName) {
  const col = () => collection(firestore, collName);
  return {
    async list(sort, lim) {
      const orgId = await getOrgId();
      const snap = await getDocs(query(col(), ...constraints(orgId, null, sort, lim)));
      return snap.docs.map(normalize);
    },
    async filter(filterObj, sort, lim) {
      const orgId = await getOrgId();
      const snap = await getDocs(query(col(), ...constraints(orgId, filterObj, sort, lim)));
      return snap.docs.map(normalize);
    },
    async get(id) {
      const snap = await getDoc(doc(firestore, collName, id));
      return snap.exists() ? normalize(snap) : null;
    },
    async create(data) {
      const orgId = await getOrgId();
      const ref = await addDoc(col(), stamp(data, orgId));
      return { id: ref.id, ...data };
    },
    async update(id, data) {
      await updateDoc(doc(firestore, collName, id), { ...data, updatedAt: serverTimestamp() });
      return { id, ...data };
    },
    async delete(id) {
      await deleteDoc(doc(firestore, collName, id));
      return { id };
    },
    async bulkCreate(items) {
      const orgId = await getOrgId();
      const batch = writeBatch(firestore);
      const out = items.map((d) => {
        const ref = doc(col());
        batch.set(ref, stamp(d, orgId));
        return { id: ref.id, ...d };
      });
      await batch.commit();
      return out;
    },
    async bulkUpdate(items) {
      const batch = writeBatch(firestore);
      for (const { id, ...rest } of items) {
        batch.update(doc(firestore, collName, id), { ...rest, updatedAt: serverTimestamp() });
      }
      await batch.commit();
      return items;
    },
  };
}

const entities = Object.fromEntries(
  Object.entries(COLLECTIONS).map(([name, coll]) => [name, entity(coll)]),
);

// ---- auth ----
async function currentUserProfile() {
  const user = auth.currentUser;
  if (!user) { const e = new Error('Not authenticated'); e.status = 401; throw e; }
  const token = await user.getIdTokenResult();
  return {
    id: user.uid,
    email: user.email,
    full_name: user.displayName,
    role: token.claims.role ?? null,
    orgId: token.claims.orgId ?? null,
    platformRole: token.claims.platformRole ?? null,
  };
}

const authApi = {
  me: currentUserProfile,
  loginViaEmailPassword: (email, password) => signInWithEmailAndPassword(auth, email, password),
  async loginWithProvider(_provider, redirectPath = '/') {
    await signInWithPopup(auth, new GoogleAuthProvider());
    if (redirectPath) window.location.href = redirectPath;
  },
  register: ({ email, password }) => createUserWithEmailAndPassword(auth, email, password),
  sendPasswordReset: (email) => sendPasswordResetEmail(auth, email),
  resetPasswordRequest: (email) => sendPasswordResetEmail(auth, email),
  confirmReset: ({ oobCode, newPassword }) => confirmPasswordReset(auth, oobCode, newPassword),
  async logout(redirect) {
    await signOut(auth);
    if (redirect !== false) window.location.href = '/login';
  },
  redirectToLogin() { window.location.href = '/login'; },
};

// ---- integrations ----
const integrations = {
  Core: {
    async InvokeLLM({ prompt, system, response_json_schema, images, file_urls, feature }) {
      const fn = httpsCallable(functions, 'invokeLLM');
      // Accept images as [{url}|{base64,mediaType}] or file_urls as [url string].
      const imgs = images || (file_urls || []).map((url) => ({ url }));
      const { data } = await fn({
        prompt, system, expectJson: !!response_json_schema,
        feature: feature || 'legacy',
        images: imgs.length ? imgs : undefined,
      });
      return response_json_schema ? data.json : data.text;
    },
    async UploadFile({ file }) {
      const orgId = await getOrgId();
      const name = file?.name || 'file';
      const path = `orgs/${orgId}/uploads/${Date.now()}-${name}`;
      const ref = storageRef(storage, path);
      await uploadBytes(ref, file);
      const url = await getDownloadURL(ref);
      return { file_url: url, storage_path: path };
    },
  },
};

// ---- functions ----
const functionsApi = {
  async invoke(name, payload = {}) {
    const mapped = FUNCTION_MAP[name];
    if (mapped === null) throw new Error(`"${name}" is now a server trigger and cannot be invoked directly.`);
    const fn = httpsCallable(functions, mapped || name);
    const { data } = await fn(payload);
    return data;
  },
};

export const base44 = { entities, auth: authApi, integrations, functions: functionsApi };
