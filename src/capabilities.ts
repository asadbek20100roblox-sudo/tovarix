// Hosted builds must opt in after migration verification. Loopback integration tests
// bootstrap the complete schema, including the corresponding RLS policies.
const local = import.meta.env.VITE_SUPABASE_URL === 'http://127.0.0.1:54321' ||
  (location.hostname === '127.0.0.1' && !import.meta.env.VITE_SUPABASE_URL);
export const extendedRetail = local || import.meta.env.VITE_RETAIL_SCHEMA_67 === '1';
export const openingImport = local || import.meta.env.VITE_CATALOG_OPENING_68 === '1';
export const savedInstalments = local || import.meta.env.VITE_INSTALMENTS_69 === '1';
export const barcodeRegistry = local || import.meta.env.VITE_BARCODE_REGISTRY_70 === '1';
export const catalogTools = local || import.meta.env.VITE_CATALOG_TOOLS_71 === '1';
// Requires the planning RPC and a separately approved database rollout.
export const smartPlanning = import.meta.env.VITE_SMART_PLANNING_72 === '1';
export const fractionalUnits = import.meta.env.VITE_FRACTIONAL_UNITS_73 === '1';
// Enable only on a database upgraded through 20261222090000.
export const smart103 = local || import.meta.env.VITE_SMART_103 === '1';
export const retail105=import.meta.env.VITE_RETAIL_105==='1';

// Enable after the staff-login migration and staff-account Edge Function are installed.
export const staffAccounts=local || import.meta.env.VITE_STAFF_ACCOUNTS==='1';

// Enable only after the private product-model storage and function rollout.
export const productModels=local || import.meta.env.VITE_PRODUCT_MODELS_84==='1';
