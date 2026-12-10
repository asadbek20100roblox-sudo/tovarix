import { createClient } from '@supabase/supabase-js';

export async function connectSupabaseWithOrigin(storageKey?: string, storage?: Storage) {
  const options = storageKey ? { auth: { storageKey, storage } } : undefined;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const connect = (url: string, key: string) => ({ client: createClient(url, key, options), origin: new URL(url).origin });
  if (url && key) return connect(url, key);

  try {
    const response = await fetch('/tovarix-config.json', { signal: AbortSignal.timeout(3000) });
    if (!response.ok) return null;
    const config = await response.json();
    if (typeof config.url === 'string' && config.url && typeof config.publishableKey === 'string' && config.publishableKey) {
      return connect(config.url, config.publishableKey);
    }
  } catch (error) {
    console.warn('TOVARIX configuration unavailable', error);
  }
  return null;
}

export async function connectSupabase(storageKey?: string, storage?: Storage) {
  return (await connectSupabaseWithOrigin(storageKey, storage))?.client ?? null;
}
