import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { DemoWorkspace } from './DemoWorkspace';
import { LegacyApp } from './LegacyApp';
import { Workspace } from './Workspace';
import { connectSupabase } from './supabase';
import { PWAUpdate } from './PWAUpdate';
import './style.css';

const root = createRoot(document.getElementById('root')!);
const mode = new URLSearchParams(location.search).get('mode');
void (mode === 'demo' || mode === 'local' ? Promise.resolve(null) : connectSupabase()).then(supabase => {
  let hasLegacyData = false;
  try { hasLegacyData = localStorage.getItem('tovarix-v1') !== null; } catch { /* Storage is optional for the demo. */ }
  const app = supabase ? <Workspace client={supabase} />
    : mode === 'demo' ? <DemoWorkspace />
    : mode === 'local' || (Capacitor.isNativePlatform() && hasLegacyData) ? <LegacyApp />
    : <main className="workspace light"><h1>TOVARIX</h1>
        <p role="alert">Bulutga ulanish mavjud emas / Подключение к облаку недоступно / Cloud connection unavailable</p>
        <a href="?mode=demo">Demo</a>
      </main>;
  root.render(<>{app}<PWAUpdate /></>);

}).catch(error => {
  console.error('TOVARIX configuration error', error);
  root.render(<main><h1>TOVARIX</h1><p role="alert">Sozlashda xatolik / Configuration error</p></main>);
});
