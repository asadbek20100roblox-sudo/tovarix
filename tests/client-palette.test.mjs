import test from 'node:test';
import assert from 'node:assert/strict';
import {readPalette, selectPalette, palettes} from '../src/client-palette.ts';
function storage(entries={}) {const m=new Map(Object.entries(entries));return {getItem:key=>m.get(key)??null,setItem:(key,v)=>m.set(key,v),removeItem:key=>m.delete(key)};}
test('five themes persist individually and switch only appearance keys',()=>{
 const s=storage({'tovarix.system':'1','tovarix.cart':'keep'});
 for(const p of palettes){assert.equal(selectPalette(s,p),p==='black');assert.equal(readPalette(s,false),p);assert.equal(s.getItem('tovarix.system'),'0');assert.equal(s.getItem('tovarix.cart'),'keep');}
});
test('invalid palette and old appearance preference fall back safely',()=>{
 assert.equal(readPalette(storage({'tovarix.palette':'invalid'}),false),'green');
 assert.equal(readPalette(storage(),true),'black');
 assert.equal(readPalette({getItem(){throw Error('unavailable');}},false),'green');
 assert.equal(selectPalette({setItem(){throw Error('unavailable');}},'black'),true);
});
