import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as navigation from '../src/navigation.ts';

test('recent history is bounded, most-recent-first and excludes overview, invalid and duplicate IDs',()=>{
 const {recordRecentTool,readRecentToolIds}=navigation;
 assert.equal(typeof recordRecentTool,'function');
 assert.deepEqual(readRecentToolIds('[1,1,2,3,4,5,null,"6",0,-1,16]'),[1,2,3,4]);
 assert.deepEqual(readRecentToolIds('malformed'),[]);
 assert.deepEqual(recordRecentTool([1,2,3,4],2),[2,1,3,4]);
 assert.deepEqual(recordRecentTool([1,2,3,4],5),[5,1,2,3]);
 assert.deepEqual(recordRecentTool([1,2,3,4],0),[1,2,3,4]);
 assert.deepEqual(recordRecentTool([1,2,3,4],16),[1,2,3,4]);
});

test('scope key does not mix another branch, account or demo and stores only navigation IDs',()=>{
 const {readRecentTools,writeRecentTools}=navigation;
 assert.equal(typeof readRecentTools,'function');
 const items=new Map();
 const storage={getItem:key=>items.get(key)??null,setItem:(key,value)=>items.set(key,value),removeItem:key=>items.delete(key)};
 writeRecentTools(storage,'account.shop-a.branch',[3,2,3,-2,0]);
 assert.deepEqual(readRecentTools(storage,'account.shop-a.branch'),[3,2]);
 assert.deepEqual(readRecentTools(storage,'account.shop-a.other-branch'),[]);
 assert.deepEqual(readRecentTools(storage,'demo'),[]);
 assert.deepEqual([...items.values()],['[3,2]']);
 writeRecentTools(storage,'account.shop-a.branch',[]);
 assert.equal(items.size,0);
 const denied={getItem(){throw new Error('denied')},setItem(){throw new Error('denied')},removeItem(){throw new Error('denied')}};
 assert.deepEqual(readRecentTools(denied,'a'),[]);
 assert.doesNotThrow(()=>writeRecentTools(denied,'a',[1]));
});

test('plan filter never reveals hidden entries and preserves the existing plan lock policy',()=>{
 const {hubToolVisible}=navigation;
 assert.equal(typeof hubToolVisible,'function');
 for(const mine of [true,false]){
  assert.equal(hubToolVisible('Customers','hidden',mine),false);
  assert.equal(hubToolVisible(undefined,'open',mine),false);
  assert.equal(hubToolVisible('Overview','open',mine),true);
 }
 assert.equal(hubToolVisible('Purchases','plan',false),true);
 assert.equal(hubToolVisible('Purchases','plan',true),false);
});

test('footer names include the complete visible label in every language',()=>{
 const labels=navigation.footerToolLabels;
 assert.equal(typeof labels,'function');
 for(const [lang,group,title,visible,name] of [
  ['en','home','Overview','Home','Home (Overview)'],
  ['en','sales','Checkout','Sales','Sales (Checkout)'],
  ['uz','products','Mahsulotlar','Tovarlar','Tovarlar (Mahsulotlar)'],
  ['ru','home','Главная','Главная',undefined],
  ['en','products','Products','Products',undefined],
 ]){
  const result=labels(lang,group,title);
  assert.deepEqual(result,{shortTitle:visible,accessibleTitle:name});
  assert.ok((result.accessibleTitle??result.shortTitle).startsWith(result.shortTitle));
 }
});

test('phone warehouse preference is opt-in, device-local per operator and storage-optional',()=>{
 const {readMobileWorkspace,writeMobileWorkspace}=navigation;
 assert.equal(typeof readMobileWorkspace,'function');
 const entries=new Map();
 const storage={getItem:key=>entries.get(key)??null,setItem:(key,value)=>entries.set(key,value),removeItem:key=>entries.delete(key)};
 assert.equal(readMobileWorkspace(storage,'operator-a'),'all');
 writeMobileWorkspace(storage,'operator-a','warehouse');
 assert.equal(readMobileWorkspace(storage,'operator-a'),'warehouse');
 assert.equal(readMobileWorkspace(storage,'operator-b'),'all');
 assert.deepEqual([...entries.values()],['warehouse']);
 writeMobileWorkspace(storage,'operator-a','all');
 assert.equal(entries.size,0);
 assert.equal(readMobileWorkspace({getItem:()=> 'unknown'},'operator-a'),'all');
 const denied={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}};
 assert.equal(readMobileWorkspace(denied,'operator-a'),'all');
 assert.doesNotThrow(()=>writeMobileWorkspace(denied,'operator-a','warehouse'));
});

test('warehouse shortcuts never reveal hidden or plan-locked tools and inventory direct route is optional',()=>{
 const {warehouseShortcutIds,mobileProductTarget,footerToolLabels}=navigation;
 assert.equal(typeof warehouseShortcutIds,'function');
 const pages=Array.from({length:16},(_,id)=>'page '+id);
 const access=id=>id===10?'plan':id===7?'hidden':'open';
 assert.deepEqual(warehouseShortcutIds(pages,access),[3,2]);
 assert.equal(mobileProductTarget('all',pages,access),2);
 assert.equal(mobileProductTarget('warehouse',pages,access),3);
 assert.equal(mobileProductTarget('warehouse',pages,id=>id===3?'hidden':'open'),2);
 assert.equal(mobileProductTarget('warehouse',pages,id=>id===3?'plan':'open'),2);
 assert.deepEqual(warehouseShortcutIds([],access),[]);
 assert.deepEqual(footerToolLabels('en','products','Inventory',true),{shortTitle:'Stock',accessibleTitle:'Stock (Inventory)'});
 assert.deepEqual(footerToolLabels('uz','products','Ombor',true),{shortTitle:'Ombor',accessibleTitle:undefined});
 assert.deepEqual(footerToolLabels('ru','products','Склад',true),{shortTitle:'Склад',accessibleTitle:undefined});
});
