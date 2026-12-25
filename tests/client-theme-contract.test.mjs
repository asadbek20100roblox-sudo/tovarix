import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import postcss from 'postcss';

const source = new URL('../src/client-theme.css', import.meta.url);
const text = existsSync(source) ? readFileSync(source, 'utf8') : '';
const root = postcss.parse(text);
const palettes = ['green', 'blue', 'red', 'gray', 'black'];
const pairs = [['ink','canvas'], ['ink','card'], ['muted','card'], ['accent-ink','tint'], ['on-action','action'], ['drawer-ink','drawer'], ['drawer-muted','drawer']];
const luminance = color => color.slice(1).match(/../g).map(n => parseInt(n,16)/255)
  .map(n => n <= .04045 ? n / 12.92 : ((n + .055)/1.055)**2.4)
  .reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
function colors(p, mode) {
  const out = {};
  root.walkRules(rule => {
    if (!['html[data-tvx-palette]', 'html[data-tvx-palette="'+p+'"]',
      'html[data-tvx-palette][data-tvx-mode="'+mode+'"]', 'html[data-tvx-palette="'+p+'"][data-tvx-mode="'+mode+'"]'].includes(rule.selector)) return;
    rule.walkDecls(/^--tx-/, decl => { out[decl.prop.slice(5)] = decl.value; });
  });
  return out;
}
for (const palette of palettes) for (const mode of ['light','dark']) {
  test(palette+' '+mode+': readable controls, labels, drawer and selected states', () => {
    const t = colors(palette, mode);
    for (const [a,b] of pairs) {
      assert.match(t[a] || '', /^#[a-fA-F0-9]{6}$/, a+' missing');
      assert.match(t[b] || '', /^#[a-fA-F0-9]{6}$/, b+' missing');
      const l=[luminance(t[a]),luminance(t[b])].sort((x,y)=>y-x);
      assert.ok((l[0]+.05)/(l[1]+.05)>=4.5, a+'/'+b+' insufficient contrast in '+palette+'/'+mode);
    }
    if (palette==='black') for (const name of ['canvas','card','surface','drawer','action','tint']) {
      const rgb=t[name].slice(1).match(/../g).map(x=>parseInt(x,16));
      assert.ok(Math.max(...rgb)-Math.min(...rgb)<=4, name+' must be charcoal/neutral, not blue');
    }
  });
}
