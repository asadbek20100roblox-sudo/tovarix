export const controlHost = 'tovarix-cloud-control.vercel.app';
export const tvxOrigin = 'https://zocckgjhgzaxzqoggjfe.supabase.co';

export function validControlTarget(host: string, url?: string, key?: string) {
  if (host !== controlHost) return true;
  return (url === tvxOrigin || url === tvxOrigin + '/') && /^sb_publishable_[\w-]+$/.test(key ?? '');
}
