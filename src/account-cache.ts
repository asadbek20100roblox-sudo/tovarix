// Cached catalog snapshots are disposable. Financial outbox intents are deliberately
// excluded: deleting an unconfirmed request would prevent reconciliation after retry.
export function clearAccountCache(storage: Pick<Storage, 'length' | 'key' | 'removeItem'>, user: string) {
  const prefixes = [`tovarix.cache.${user}.`, `tovarix.checkout-access.${user}.`];
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key && prefixes.some(prefix => key.startsWith(prefix))) keys.push(key);
  }
  keys.forEach(key => storage.removeItem(key));
}
