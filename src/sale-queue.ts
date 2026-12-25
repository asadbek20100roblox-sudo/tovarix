export type Checkout = {
  p_business: string; p_store: string; p_request: string;
  p_lines: { product_id: string; quantity: number; expected_price?: number; operator_id?: string; packs?: number; expected_pricing?: unknown }[];
  p_cash: number; p_card: number; p_discount: number; p_expected: number;
  p_customer?: string;
  p_due?: string;
  p_loyalty_customer?: string;
  p_points?: number;
};

export type QueueEntry = {
  scope: string;
  request: Checkout;
  change?:number;
  created: number;
  status: 'pending' | 'confirmed' | 'conflict';
  reason?: string;
  replacementId?: string;
  receiptId?: string; // confirmed server sale ID, for read-only receipt recovery
};

function openQueue(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('tovarix-sales', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('sales', { keyPath: ['scope', 'request.p_request'] }).createIndex('scope', 'scope');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openQueue();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('sales', mode);
      const request = run(tx.objectStore('sales'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? request.error);
    });
  } finally { db.close(); }
}

export async function listSales(scope: string): Promise<QueueEntry[]> {
  const entries = await transaction('readonly', store => store.index('scope').getAll(scope)) as QueueEntry[];
  return entries.sort((a, b) => a.created - b.created || a.request.p_request.localeCompare(b.request.p_request));
}

export function saveSale(entry: QueueEntry) {
  return transaction('readwrite', store => store.put(entry));
}

export function removeSale(entry: QueueEntry) {
  return transaction('readwrite', store => store.delete([entry.scope, entry.request.p_request]));
}

export async function importLegacySale(scope: string, raw: string) {
  const sale = JSON.parse(raw) as Checkout;
  const [, business, store] = scope.split('.');
  if (sale.p_business !== business || sale.p_store !== store || !sale.p_request) throw new Error('Invalid saved sale');
  try {
    await transaction('readwrite', records => records.add({ scope, request: sale, created: 0, status: 'pending' }));
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'ConstraintError')) throw error;
  }
}

export function checkoutConflict(error: { code?: string; message?: string }) {
  if (!['P0001', '42501', '22P02', '22003'].includes(error.code ?? '')) return null;
  const message = error.message ?? '';
  if (error.code === 'P0001') {
    if (message === 'insufficient stock' || message === 'insufficient unexpired stock') return 'stock';
    if (message === 'product price changed') return 'price';
    if (message === 'no open shift') return 'shift';
    if (message === 'customer credit limit exceeded') return 'credit';
  }
  return 'review';
}

export function canCorrectSale(entry: QueueEntry) {
  return entry.status === 'conflict' && !entry.replacementId
    && ['stock', 'price', 'shift', 'credit'].includes(entry.reason ?? '');
}

// Record the replacement and link the rejected intent in one IndexedDB commit.
export async function replaceRejectedSale(original: QueueEntry, replacement: QueueEntry) {
  if (original.scope !== replacement.scope || original.request.p_request === replacement.request.p_request) {
    throw new Error('Invalid sale replacement');
  }
  const db = await openQueue();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('sales', 'readwrite');
      const records = tx.objectStore('sales');
      const get = records.get([original.scope, original.request.p_request]);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Sale correction no longer available'));
      get.onsuccess = () => {
        const current = get.result as QueueEntry | undefined;
        if (!current || !canCorrectSale(current)) { tx.abort(); return; }
        records.add(replacement);
        records.put({ ...current, replacementId: replacement.request.p_request });
      };
    });
  } finally { db.close(); }
}
