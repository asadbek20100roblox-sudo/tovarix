/** Preserve the exact operation identity until an authoritative server outcome is known. */
export function operationIntent(key: string, payload: unknown): string {
  const encoded = JSON.stringify(payload);
  const prior = localStorage.getItem(key);
  if (prior) {
    const parsed = JSON.parse(prior) as { id: string; payload: string };
    if (parsed.payload !== encoded) throw new Error('pending operation mismatch');
    return parsed.id;
  }
  const id = crypto.randomUUID();
  localStorage.setItem(key, JSON.stringify({ id, payload: encoded }));
  return id;
}
export function resolveIntent(key: string, error: unknown): void {
  // Only known transaction rejections are definitive. Connection/unknown-completion errors are ambiguous.
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  const rejected = /^(22|23|28|42|P0)[0-9A-Z]{3}$/.test(code) || ['40001','40P01'].includes(code);
  if (!error || rejected) localStorage.removeItem(key);
}
export function operationDraft<T>(key: string): T | null {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(JSON.parse(value).payload) as T : null;
  } catch { return null; }
}
