export function controlRecoveryRedirect(pageUrl: string): string | null {
  const url = new URL(pageUrl);
  const loopback = url.protocol === 'http:' && url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !loopback) return null;
  return new URL(url.pathname === '/control.html' ? '/control.html' : '/', url.origin).href;
}

export function recoveryTokenFromLink(rawLink: string, authOrigin: string): string | null {
  if (rawLink.length > 4096) return null;
  let url: URL;
  try { url = new URL(rawLink.trim()); } catch { return null; }
  if (url.origin !== authOrigin || url.username || url.password || url.hash ||
      url.pathname !== '/auth/v1/verify') return null;
  const types = url.searchParams.getAll('type');
  const tokens = url.searchParams.getAll('token');
  if (types.length !== 1 || types[0] !== 'recovery' || tokens.length !== 1) return null;
  return /^[a-zA-Z0-9_-]{32,256}$/.test(tokens[0]) ? tokens[0] : null;
}
