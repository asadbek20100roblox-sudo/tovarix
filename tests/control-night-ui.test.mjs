import test from 'node:test';
import assert from 'node:assert/strict';
import {controlNavigationMatches, normalizeControlQuery, readControlDensity, saveControlDensity, CONTROL_DENSITY_KEY} from '../src/control-appearance.ts';

test('section search normalizes case, apostrophes and diacritics',()=>{
  assert.equal(normalizeControlQuery('  BO‘LIMLAR  '),'bolimlar');
  assert.equal(normalizeControlQuery("To'lov arizalari"),'tolov arizalari');
  assert.equal(normalizeControlQuery('Платёж'),'платеж');
  assert.equal(controlNavigationMatches('tolov arizalari', 'To‘lov arizalari','Moliya'),true);
  assert.equal(controlNavigationMatches('платеж', 'Платёжные заявки','Финансы'),true);
});
test('section search supports group query and independent multi-word terms',()=>{
  assert.equal(controlNavigationMatches('финансы', 'Заявки на оплату', 'Финансы'),true);
  assert.equal(controlNavigationMatches('оплат фин', 'Заявки на оплату', 'Финансы'),true);
  assert.equal(controlNavigationMatches('несуществующий', 'Заявки на оплату', 'Финансы'),false);
  assert.equal(controlNavigationMatches('  ', 'Заявки на оплату', 'Финансы'),true);
});
test('density defaults comfortable and accepts only known values from device',()=>{
  const memory = new Map();
  const storage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)};
  assert.equal(readControlDensity(storage),'comfortable');
  assert.equal(saveControlDensity(storage,'compact'),true);
  assert.equal(memory.get(CONTROL_DENSITY_KEY),'compact');
  assert.equal(readControlDensity(storage),'compact');
  memory.set(CONTROL_DENSITY_KEY,'invalid');
  assert.equal(readControlDensity(storage),'comfortable');
  assert.equal(saveControlDensity(storage,'comfortable'),true);
  assert.equal(readControlDensity(storage),'comfortable');
});
test('unavailable device storage does not disable controls or throw',()=>{
  const blocked={getItem(){throw new Error('Unavailable');},setItem(){throw new Error('Unavailable');}};
  assert.equal(readControlDensity(blocked),'comfortable');
  assert.equal(saveControlDensity(blocked,'compact'),false);
  assert.equal(readControlDensity(undefined),'comfortable');
});
