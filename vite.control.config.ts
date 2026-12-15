import { defineConfig } from 'vite';
import { controlHost, validControlTarget } from './src/control-origin';

if (process.env.VERCEL_ENV === 'production' &&
    !validControlTarget(controlHost, process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error('CONTROL production requires the Tvx URL and publishable key');
}

export default defineConfig({
  plugins:[{
    name:'control-robots',
    generateBundle() { this.emitFile({type:'asset',fileName:'robots.txt',source:'User-agent: *\nDisallow: /\n'}); },
  }],
  build: { outDir: 'dist-control', rollupOptions: { input: 'control.html' } },
});
