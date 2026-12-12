import { defineConfig } from 'vite';
export default defineConfig({
  plugins:[{
    name:'control-robots',
    generateBundle() { this.emitFile({type:'asset',fileName:'robots.txt',source:'User-agent: *\nDisallow: /\n'}); },
  }],
  build: { outDir: 'dist-control', rollupOptions: { input: 'control.html' } },
});
