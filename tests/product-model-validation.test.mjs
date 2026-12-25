import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProductGlb,MAX_MODEL_BYTES} from '../supabase/functions/_shared/product-model.ts';
const make=(extra={})=>{
 const data=new Float32Array([0,0,0,1,0,0,0,1,0]);
 const j={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:data.byteLength}],bufferViews:[{buffer:0,byteOffset:0,byteLength:data.byteLength}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}],...extra};
 const raw=Buffer.from(JSON.stringify(j));const pad=(4-raw.length%4)%4;const json=Buffer.concat([raw,Buffer.alloc(pad,32)]);const bin=Buffer.from(data.buffer);const out=Buffer.alloc(12+8+json.length+8+bin.length);out.writeUInt32LE(0x46546c67,0);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(json.length,12);out.writeUInt32LE(0x4e4f534a,16);json.copy(out,20);out.writeUInt32LE(bin.length,20+json.length);out.writeUInt32LE(0x004e4942,24+json.length);bin.copy(out,28+json.length);return new Uint8Array(out);
};
test('self-contained bounded GLB triangle is accepted',()=>assert.equal(validateProductGlb(make()).ok,true));
test('external buffer/image URI and decoder extensions are rejected',()=>{for(const j of [{buffers:[{byteLength:36,uri:'https://example.invalid/x.bin'}]},{images:[{uri:'https://example.invalid/x.png'}]},{extensionsUsed:['KHR_draco_mesh_compression']}])assert.equal(validateProductGlb(make(j)).ok,false);});
test('invalid magic, wrong declared length, huge file and pathological accessor are rejected',()=>{const a=make();a[0]=0;assert.equal(validateProductGlb(a).ok,false);const b=make();b[8]^=1;assert.equal(validateProductGlb(b).ok,false);assert.equal(validateProductGlb(new Uint8Array(MAX_MODEL_BYTES+1)).ok,false);assert.equal(validateProductGlb(make({accessors:[{bufferView:0,componentType:5126,count:250001,type:'VEC3'}]})).ok,false);});
test('cyclic node hierarchy and accessor that exceeds buffer view are rejected',()=>{assert.equal(validateProductGlb(make({nodes:[{mesh:0,children:[0]}]})).ok,false);assert.equal(validateProductGlb(make({accessors:[{bufferView:0,componentType:5126,count:10,type:'VEC3'}]})).ok,false);});
