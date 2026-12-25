import test from 'node:test';
import assert from 'node:assert/strict';
import * as units from '../src/units.ts';

test('localized units retain canonical ids and Uzbek display',()=>{
  assert.equal(typeof units.unitLabel,'function');
  for(const u of units.units) assert.equal(units.unitLabel(u.id,'uz'),u.id);
  assert.equal(units.unitLabel('dona','ru'),'шт.');
  assert.equal(units.unitLabel('litr','ru'),'л');
  assert.equal(units.unitLabel('kg','ru'),'кг');
  assert.equal(units.unitLabel('quti','ru'),'кор.');
  assert.equal(units.unitLabel('dona','en'),'pcs');
  assert.equal(units.unitLabel('litr','en'),'L');
  assert.equal(units.unitLabel('quti','en'),'box');
  assert.equal(units.unitLabel(undefined,'ru'),'шт.');
  assert.equal(units.unitLabel('piece','ru'),'шт.');
  assert.equal(units.unitLabel('l','ru'),'л');
  assert.equal(units.unitLabel('custom-unit','ru'),'custom-unit');
  assert.equal(units.unitLabel('constructor','ru'),'constructor');
  assert.equal(units.unitName('l'),'litr');
  assert.equal(units.unitName('piece'),'dona');
});

test('product-count labels use one grammatical label for zero, singular, and plural counts',()=>{
  assert.equal(typeof units.productCountLabel,'function');
  assert.equal(units.productCountLabel(0,'ru'),'Товаров: 0');
  assert.equal(units.productCountLabel(1,'ru'),'Товаров: 1');
  assert.equal(units.productCountLabel(7,'ru'),'Товаров: 7');
  assert.equal(units.productCountLabel(7,'uz'),'7 ta mahsulot');
  assert.equal(units.productCountLabel(7,'en'),'Products: 7');
});
