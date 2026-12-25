import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import postcss from 'postcss';

test('mobile demo warning gives the headline and message independent full-width rows',()=>{
 const root=postcss.parse(readFileSync(new URL('../src/client-night.css',import.meta.url),'utf8'));
 const rules={};
 root.walkAtRules('media',rule=>{
   if(!rule.params.includes('max-width:600px'))return;
   rule.walkRules(r=>{
     if(!r.selector.startsWith('main.workspace.demo-workspace[data-palette] > .demo-banner'))return;
     const declarations={};r.walkDecls(d=>declarations[d.prop]=d.value);rules[r.selector]=declarations;
   });
 });
 const selector='main.workspace.demo-workspace[data-palette] > .demo-banner';
 assert.equal(rules[selector]?.display,'grid');
 assert.equal(rules[selector]?.['grid-template-columns'],'auto minmax(0,1fr)');
 assert.equal(rules[selector+' > strong']?.['grid-row'],'1');
 assert.equal(rules[selector+' > strong']?.['overflow-wrap'],'normal');
 assert.equal(rules[selector+' > span']?.['grid-row'],'2');
 assert.equal(rules[selector+' > span']?.['margin-inline-start'],'0');
});
