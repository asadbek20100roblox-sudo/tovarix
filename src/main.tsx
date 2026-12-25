import { Capacitor } from '@capacitor/core';
import { lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { PWAUpdate } from './PWAUpdate';
import {ScreenRecovery} from './ScreenRecovery';
import './style.css';
import './client.css';
import './barcodes.css';

const root = createRoot(document.getElementById('root')!);
const params = new URLSearchParams(location.search);
const mode = location.hostname === 'tovarix-retail-demo.vercel.app' || import.meta.env.VITE_DEMO_ONLY === '1' ? 'demo' : params.get('mode');
const invitation = params.get('shop-invite');
const showPublicPresentation = location.pathname === '/' && !location.hash && !location.search;
root.render(<main className="workspace light" aria-busy="true"><h1>TOVARIX</h1><div className="loading-skeleton" /></main>);
void (async () => {
  if (mode !== 'demo' && location.pathname.replace(/\/$/, '') === '/settings/privacy') {
    const [{ PrivacySettings }, { connectSupabase }] = await Promise.all([
      import('./PrivacySettings'), import('./supabase'),
    ]);
    const client = await connectSupabase();
    root.render(<ScreenRecovery><PrivacySettings client={client}/></ScreenRecovery>);
    return;
  }
  let hasLegacyData = false;
  try { hasLegacyData = localStorage.getItem('tovarix-v1') !== null; } catch { /* Storage is optional for the demo. */ }
  const supabase = mode === 'demo' || mode === 'local' ? null : await (await import('./supabase')).connectSupabase(invitation ? 'tovarix-shop-invite-auth' : undefined);
  let app;
  if (supabase && invitation) {
    const { ShopInvitation }=await import('./ShopInvitation');
    app=<ShopInvitation client={supabase} id={invitation}/>;
  } else if (supabase) {
    const { Workspace } = await import('./Workspace');
    app = <Workspace client={supabase} showPublicPresentation={showPublicPresentation}/>;
  } else if (mode === 'demo') {
    const { DemoWorkspace } = await import('./DemoWorkspace');
    app = <DemoWorkspace Studio={lazy(()=>import('./LabelStudio'))} />;
  } else if (mode === 'local' || (Capacitor.isNativePlatform() && hasLegacyData)) {
    const { LegacyApp } = await import('./LegacyApp');
    app = <LegacyApp />;
  } else {
    app = <main className="workspace light"><h1>TOVARIX</h1>
      <p role="alert">Bulutga ulanish mavjud emas / Подключение к облаку недоступно / Cloud connection unavailable</p>
      <button type="button" onClick={()=>location.reload()}>Qayta urinish / Повторить / Retry</button>
      <a href="?mode=demo">Demo</a>
    </main>;
  }
  root.render(<ScreenRecovery>{app}<PWAUpdate /></ScreenRecovery>);
})().catch(error => {
  console.error('TOVARIX configuration error', error);
  root.render(<main><h1>TOVARIX</h1><p role="alert">Sozlashda xatolik / Ошибка запуска / Configuration error</p><button type="button" onClick={()=>location.reload()}>Qayta urinish / Повторить / Retry</button></main>);
});
