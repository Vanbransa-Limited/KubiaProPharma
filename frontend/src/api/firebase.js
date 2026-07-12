import { initializeApp } from 'firebase/app';
import { getAuth, onIdTokenChanged, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const firestore = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, env.VITE_FIREBASE_FUNCTIONS_REGION || 'europe-west1');

if (env.VITE_USE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}

// Cache the signed-in user's custom claims (orgId, role) so the adapter can scope
// every Firestore query without an async token read on the hot path.
let cachedClaims = {};
onIdTokenChanged(auth, async (user) => {
  cachedClaims = user ? (await user.getIdTokenResult()).claims : {};
});

export const getClaims = () => cachedClaims;

export async function refreshClaims() {
  const user = auth.currentUser;
  if (!user) return {};
  await user.getIdToken(true);
  cachedClaims = (await user.getIdTokenResult()).claims;
  return cachedClaims;
}

/**
 * Return the caller's orgId, forcing a token refresh if the cache is cold (e.g.
 * immediately after sign-in, before onIdTokenChanged has fired). Throws if the
 * user is not signed in or has no org (which the UI surfaces as "not registered").
 */
export async function getOrgId() {
  if (cachedClaims.orgId) return cachedClaims.orgId;
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  cachedClaims = (await user.getIdTokenResult()).claims;
  if (!cachedClaims.orgId) throw new Error('Account is not linked to an organization');
  return cachedClaims.orgId;
}
