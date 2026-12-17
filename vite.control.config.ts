import { readFileSync } from 'node:fs';
import { brandAssets } from './brand-assets';
import { defineConfig } from 'vite';
import { controlHost, validControlTarget } from './src/control-origin';

if (process.env.VERCEL_ENV === 'production' &&
    !validControlTarget(controlHost, process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error('CONTROL production requires the Tvx URL and publishable key');
}

const brand = brandAssets(true);
export default defineConfig({
  publicDir:'control-public',
  plugins:[brand.plugin,{
    name:'control-robots',
    generateBundle(_options,bundle) {
      // Force the worker update check to notice a new hashed entry point.
      const source=readFileSync('control-public/control-sw.js','utf8')+'\n// '+brand.revision+' '+Object.keys(bundle).join(',');
      this.emitFile({type:'asset',fileName:'control-sw.js',source});
       this.emitFile({type:'asset',fileName:'robots.txt',source:'User-agent: *\nDisallow: /\n'}); },
  }],
  build: { outDir: 'dist-control', rollupOptions: { input: 'control.html' } },
});
