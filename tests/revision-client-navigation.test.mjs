import test from 'node:test';import assert from 'node:assert/strict';import * as navigation from '../src/navigation.ts';
test('Branch creation route requires stores permission (owner retains access)',()=>{
 assert.equal(navigation.toolAccess(4,false,[],false,true),'hidden');
 assert.equal(navigation.toolAccess(4,false,['stores'],false,true),'open');
 assert.equal(navigation.toolAccess(4,true,[],false,true),'open');
});
test('FREE supplier card remains available for historical list but reports its plan gate',()=>{
 assert.equal(navigation.toolAccess(7,true,[],false,false,false),'plan');
 assert.equal(navigation.toolAccess(7,false,['supplier'],false,false,false),'plan');
 assert.equal(navigation.toolAccess(7,false,[],false,true,true),'hidden');
});
