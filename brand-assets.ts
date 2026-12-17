import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// Use only complete, separately supplied sets. Never fall back to client icons for CONTROL.
export function brandAssets(control:boolean) {
  const dir=control?'control-public':'public';
  const icons=[['app-192',192,'any'],['app-512',512,'any'],['app-maskable-192',192,'maskable'],['app-maskable-512',512,'maskable'],
    ['apple-touch-icon',180,'apple'],['favicon',32,'favicon']] as const;
  const present=icons.filter(([file])=>existsSync(dir+'/'+file+'.png'));
  if(present.length!==icons.length) throw new Error('Incomplete brand assets in '+dir);
  const digest=createHash('sha256');
  for (const [file,size] of present) {
    const image=readFileSync(dir+'/'+file+'.png');
    digest.update(image);
    if(image.readUInt32BE(16)!==size||image.readUInt32BE(20)!==size) throw new Error('Wrong icon dimensions: '+file);
  }
  const revision=digest.digest('hex').slice(0,12);
  const urls=icons.map(([file])=>'/'+file+'.png?v='+revision);
  const plugin:Plugin = {
    name:'tovarix-brand-assets', apply:'build',
    transformIndexHtml(html) {
      return html.replace(/<link rel="icon"[^>]*>/,'').replace('</head>',
        `<link rel="icon" sizes="32x32" href="/favicon.png?v=${revision}"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=${revision}"></head>`);
    },
    writeBundle(options) {
      const path=options.dir+'/manifest.webmanifest';
      const manifest=JSON.parse(readFileSync(path,'utf8'));
      manifest.icons=icons.slice(0,4).map(([file,size,purpose])=>({src:'/'+file+'.png?v='+revision,sizes:size+'x'+size,purpose,type:'image/png'}));
      writeFileSync(path,JSON.stringify(manifest,null,2));
    },
  };
  return {plugin,revision,urls};
}
