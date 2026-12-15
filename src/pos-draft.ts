type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Cart = Record<string, number>;

function parseDraft(value: unknown): Cart {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([id, quantity]) =>
    /^[0-9a-f-]{36}$/i.test(id) && typeof quantity === 'number' && Number.isFinite(quantity) && quantity > 0 &&
    Number.isSafeInteger(Math.round(quantity * 1000)) && Math.abs(quantity * 1000 - Math.round(quantity * 1000)) < 0.000001));
}

export function readHeldCart(storage: DraftStorage, key: string): Cart {
  try { return parseDraft(JSON.parse(storage.getItem(key) ?? '{}')); }
  catch { return {}; }
}

export function holdCart(storage: DraftStorage, key: string, cart: Cart): Cart {
  const draft = parseDraft(cart);
  if (!Object.keys(draft).length || Object.keys(readHeldCart(storage, key)).length) throw new Error('hold');
  storage.setItem(key, JSON.stringify(draft));
  return draft;
}

export function takeHeldCart(storage: DraftStorage, key: string, canRestore: (id: string, quantity: number) => boolean): Cart | null {
  const draft = readHeldCart(storage, key);
  const entries = Object.entries(draft);
  if (!entries.length || entries.some(([id, quantity]) => !canRestore(id, quantity))) return null;
  storage.removeItem(key);
  return draft;
}
