// Device-only presentation preferences. No account, shop or search data is stored.
export const CONTROL_DENSITY_KEY = 'control.density';
export type ControlDensity = 'comfortable' | 'compact';

export function normalizeControlQuery(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').replace(/['’‘ʻʼ`´]/g, '')
    .toLowerCase().trim().replace(/\s+/g, ' ');
}
export function controlNavigationMatches(query: string, label: string, group: string): boolean {
  const normalized = normalizeControlQuery(query);
  const haystack = normalizeControlQuery(label + ' ' + group);
  return !normalized || normalized.split(' ').every(term => haystack.includes(term));
}
export function readControlDensity(storage?: Pick<Storage, 'getItem'>): ControlDensity {
  try { return storage?.getItem(CONTROL_DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable'; }
  catch { return 'comfortable'; }
}
export function saveControlDensity(storage: Pick<Storage, 'setItem'> | undefined, density: ControlDensity): boolean {
  try { if (!storage) return false; storage.setItem(CONTROL_DENSITY_KEY, density); return true; }
  catch { return false; }
}
