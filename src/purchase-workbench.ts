export type PurchaseLine = { product: string; name: string; ordered: number; received: number; total: number };
export type PurchaseOrder = { id: string; reference: string; supplier: string; items: PurchaseLine[] };
export type PurchaseStatus = 'open' | 'partial' | 'complete';
export type PurchaseFilter = 'all' | PurchaseStatus;

const units = (quantity: number) => Math.round(quantity * 1000);
export function purchaseRemaining(line: PurchaseLine): number {
  return Math.max(0, units(line.ordered) - units(line.received)) / 1000;
}
export function purchaseProgress(order: PurchaseOrder) {
  const completed = order.items.filter(line => purchaseRemaining(line) === 0).length;
  const status: PurchaseStatus = completed === order.items.length ? 'complete'
    : order.items.some(line => units(line.received) > 0) ? 'partial' : 'open';
  return { status, completed, lines: order.items.length };
}
export function purchaseCounts(orders: readonly PurchaseOrder[]) {
  const counts = {all:orders.length,open:0,partial:0,complete:0};
  for (const order of orders) counts[purchaseProgress(order).status]++;
  return counts;
}
export function filterPurchaseOrders(orders: readonly PurchaseOrder[], query: string, status: PurchaseFilter) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return orders.filter(order => {
    if(status !== 'all' && purchaseProgress(order).status !== status) return false;
    const haystack = [order.reference,order.supplier,...order.items.map(item=>item.name)].join(' ').toLocaleLowerCase();
    return terms.every(term=>haystack.includes(term));
  });
}
// Only consume the authorized RPC shape. An unexpected payload is unavailable, not empty.
export function parsePurchaseOrders(value: unknown): PurchaseOrder[] {
  const object = (v: unknown): v is Record<string,unknown> => Boolean(v && typeof v==='object');
  const nonempty = (v: unknown): v is string => typeof v==='string' && v.trim().length>0;
  const finite = (v: unknown): v is number => typeof v==='number' && Number.isFinite(v);
  if(!Array.isArray(value)) throw new Error('Invalid order view');
  const orderIds = new Set<string>();
  return value.map(order=>{
    if(!object(order) || !nonempty(order.id) || !nonempty(order.reference) || !nonempty(order.supplier) || !Array.isArray(order.items) || !order.items.length || orderIds.has(order.id)) throw new Error('Invalid order');
    orderIds.add(order.id);
    const products = new Set<string>();
    const items = order.items.map(line=>{
      if(!object(line) || !nonempty(line.product) || !nonempty(line.name) || !finite(line.ordered) || !finite(line.received) || !finite(line.total) || line.ordered<0.001 || line.received<0 || units(line.received)>units(line.ordered) || line.total<1 || products.has(line.product)) throw new Error('Invalid order line');
      products.add(line.product);
      return { product:line.product,name:line.name,ordered:line.ordered,received:line.received,total:line.total };
    });
    return {id:order.id,reference:order.reference,supplier:order.supplier,items};
  });
}
