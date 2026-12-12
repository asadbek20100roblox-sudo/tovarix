import type { Session } from '@supabase/supabase-js';
import { controlStorageKey } from './control-idle';

const preference = 'tovarix-control-trusted-device';
const headers = { 'X-Tovarix-Control':'1' };
const endpoint = '/api/control-device';

export function trustedDeviceStorage(tab: Storage, preferences: Storage) {
  const active = () => {
    try { return preferences.getItem(preference) === 'enabled'; }
    catch { return false; }
  };
  async function persist(source: Session, enable: boolean) {
    const {access_token,refresh_token,expires_at}=source;
    const session={access_token,refresh_token,expires_at};
    const response = await fetch(endpoint, {
      method:'POST', headers:{...headers,'Content-Type':'application/json'},
      body:JSON.stringify({session,enable}),signal:AbortSignal.timeout(12000),
    });
    if (response.status !== 204) throw new Error('trusted session unavailable');
  }
  return {
    active,
    async enable(session: Session) {
      preferences.setItem(preference,'pending');
      try {
        await persist(session,true);
        preferences.setItem(preference,'enabled');
        tab.removeItem(controlStorageKey);
      } catch (error) {
        preferences.removeItem(preference);
        throw error;
      }
    },
    async getItem(key: string) {
      if (key !== controlStorageKey || !active()) return tab.getItem(key);
      const response = await fetch(endpoint,{headers,signal:AbortSignal.timeout(12000)});
      if (response.status === 200) {
        // The broker returns the sealed session with only the signed user ID.
        return JSON.stringify(await response.json());
      }
      if (response.status === 204) {
        preferences.removeItem(preference);
        return null;
      }
      throw new Error('trusted session unavailable');
    },
    async setItem(key: string, value: string) {
      if (key === controlStorageKey && active()) await persist(JSON.parse(value),false);
      else tab.setItem(key,value);
    },
    async removeItem(key: string) {
      tab.removeItem(key);
      if (key !== controlStorageKey || !active()) return;
      preferences.removeItem(preference);
      const response = await fetch(endpoint,{method:'DELETE',headers,signal:AbortSignal.timeout(12000)});
      if (response.status !== 204) throw new Error('trusted sign out unavailable');
    },
  };
}
