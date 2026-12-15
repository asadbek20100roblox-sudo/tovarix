const config = import.meta.env;
const host = typeof location === 'undefined' ? '' : location.hostname;
const loopback = host === '127.0.0.1' && config.VITE_TOVARIX_PREVIEW_SIGNUP === 'local'
  && config.VITE_SUPABASE_URL === 'http://127.0.0.1:54321';
const blockedProjects = new Set(['zocckgjhgzaxzqoggjfe','jkjexgcssglzweayztel','qujgsqbyhnsohibpwnmq']);
const previewRef = config.VITE_TOVARIX_PREVIEW_AUTH_REF ?? '';
const siteKey = config.VITE_TURNSTILE_SITE_KEY || '';
const trustedPreview = config.VITE_TOVARIX_PREVIEW_SIGNUP === '1'
  && host.endsWith('.vercel.app') && host === config.VITE_TOVARIX_PREVIEW_SIGNUP_HOST
  && /^[a-z]{20}$/.test(previewRef) && !blockedProjects.has(previewRef)
  && config.VITE_SUPABASE_URL === 'https://' + previewRef + '.supabase.co'
  && Boolean(siteKey);

export const previewSignup = Boolean(loopback || trustedPreview);
export const previewCaptchaKey = trustedPreview ? siteKey : '';
