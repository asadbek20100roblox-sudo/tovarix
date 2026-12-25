import test from 'node:test';
import assert from 'node:assert/strict';
import * as model from '../src/product-model-ui.ts';

test('legacy policy response never implies PLUS availability and new policy cap comes from RPC',()=>{
 assert.deepEqual(model.readModelAccess({view:true,manage:true,present:false,reserved:false}),{view:true,manage:true,present:false,reserved:false,policy:1,cap:20});
 assert.deepEqual(model.readModelAccess({view:true,manage:false,present:true,reserved:false,limits_version:2,plan_cap:5}),{view:true,manage:false,present:true,reserved:false,policy:2,cap:5});
 assert.deepEqual(model.readModelAccess({view:false,manage:true,present:true,reserved:true,limits_version:2,plan_cap:0}),{view:false,manage:true,present:true,reserved:true,policy:2,cap:0});
 assert.equal(model.readModelAccess({view:'true',manage:true,present:true}),null);
 assert.equal(model.readModelAccess({view:true,manage:true,present:true,limits_version:2,plan_cap:99}),null);
 assert.equal(model.readModelAccess({view:true,manage:true,present:true,limits_version:2,plan_cap:0}),null);
 assert.equal(model.readModelAccess({view:false,manage:false,present:true,reserved:true}).present,false);
});
test('write success requires exact expected server code rather than mere HTTP success',()=>{
 assert.equal(model.modelWriteConfirmed({code:'saved'},false),true);
 assert.equal(model.modelWriteConfirmed({code:'removed'},true),true);
 for(const value of [undefined,{},{code:'unconfirmed'},{code:'removed'},{code:'ok'}])assert.equal(model.modelWriteConfirmed(value,false),false);
 assert.equal(model.modelWriteConfirmed({code:'saved'},true),false);
});
test('unconfirmed writes are distinguished from known rejections and read errors',()=>{
 assert.equal(model.modelFailure('capacity',true),'capacity');
 assert.equal(model.modelFailure('access',true),'access');
 assert.equal(model.modelFailure('unsupported',true),'unsupported');
 assert.equal(model.modelFailure('unavailable',true),'unconfirmed');
 assert.equal(model.modelFailure('',true),'unconfirmed');
 assert.equal(model.modelFailure('missing',false),'read');
 assert.equal(model.modelFailure('format',false),'read');
});
test('file preflight rejects wrong extension, empty and oversized before byte read',()=>{
 const max=5242880;
 assert.equal(model.modelFilePreflight('fixture.GLB',max,max),null);
 assert.equal(model.modelFilePreflight('fixture.glb',max+1,max),'size');
 assert.equal(model.modelFilePreflight('fixture.obj',500,max),'format');
 assert.equal(model.modelFilePreflight('fixture.glb',0,max),'format');
});
