export const controlIdleMs = 15 * 60_000;
export const controlStorageKey = 'tovarix-control-tab-auth';

export function watchControlIdle(storage: Storage, uid: string, expire: () => void) {
  const key = controlStorageKey + ':activity:' + uid;
  let last = Date.now();
  try {
    const stored = storage.getItem(key);
    if (stored !== null) last = Number(stored);
    else storage.setItem(key,String(last));
  } catch { /* The timer still applies when storage is unavailable. */ }
  let timer: ReturnType<typeof setTimeout>;
  let ended = false;
  function check() {
    clearTimeout(timer);
    if (ended) return;
    const now = Date.now();
    const remaining = controlIdleMs - (now - last);
    if (!Number.isFinite(remaining) || last > now || remaining <= 0) {
      ended = true;
      expire();
    } else timer = setTimeout(check, remaining);
  }
  function activity(event: Event) {
    if (ended || !event.isTrusted) return;
    check();
    if (ended) return;
    last = Date.now();
    try { storage.setItem(key, String(last)); } catch { /* Keep the in-memory deadline. */ }
    check();
  }
  window.addEventListener('pointerdown', activity);
  window.addEventListener('keydown', activity);
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', check);
  check();
  return () => {
    ended = true;
    clearTimeout(timer);
    window.removeEventListener('pointerdown', activity);
    window.removeEventListener('keydown', activity);
    window.removeEventListener('focus', check);
    document.removeEventListener('visibilitychange', check);
  };
}
