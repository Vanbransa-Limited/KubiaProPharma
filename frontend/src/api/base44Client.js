// Base44 has been fully replaced by Firebase. This module now re-exports the
// Firebase-backed adapter under the same `base44` name so existing imports across
// the app keep working unchanged during the page-by-page migration.
export { base44 } from './adapter';
