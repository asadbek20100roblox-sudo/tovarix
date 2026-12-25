// Strict, self-contained product GLBs. Fail closed on unsupported features.
export const MAX_MODEL_BYTES = 5 * 1024 * 1024;
export const MODEL_BUCKET = 'tovarix-product-models';
const MAGIC = 0x46546c67, JSON_CHUNK = 0x4e4f534a, BIN_CHUNK = 0x004e4942;
const supportedExtensions = new Set(['KHR_materials_unlit','KHR_materials_clearcoat','KHR_materials_transmission','KHR_materials_ior','KHR_materials_specular','KHR_materials_sheen','KHR_materials_emissive_strength','KHR_texture_transform','KHR_mesh_quantization']);
type Obj = Record<string, unknown>;
const object = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= lo && v <= hi;
const list = (value: unknown, max: number): Obj[] => {
  if(value === undefined) return [];
  if(!Array.isArray(value) || value.length > max || value.some(x=>!object(x))) throw new Error('structure');
  return value;
};
function imageSize(bytes:Uint8Array,mime:string):[number,number]|null {
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(mime==='image/png') {
    if(bytes.length<33 || d.getUint32(0)!==0x89504e47 || d.getUint32(4)!==0x0d0a1a0a || d.getUint32(12)!==0x49484452) return null;
    return [d.getUint32(16),d.getUint32(20)];
  }
  if(mime!=='image/jpeg' || bytes.length<4 || bytes[0]!==255 || bytes[1]!==216) return null;
  let i=2;
  while(i+3<bytes.length){if(bytes[i++]!==255)return null;while(i<bytes.length&&bytes[i]===255)i++;const marker=bytes[i++];if(marker===0xd9||marker===0xda)return null;if(marker===1||marker>=0xd0&&marker<=0xd7)continue;
    if(i+2>bytes.length)return null;const length=d.getUint16(i);if(length<2||i+length>bytes.length)return null;
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){if(length<7)return null;return [d.getUint16(i+5),d.getUint16(i+3)];}i+=length;
  }return null;
}
export type ModelValidation = {ok:true;size:number}|{ok:false;reason:'size'|'format'|'unsupported'};
export function validateProductGlb(bytes:Uint8Array):ModelValidation {
  const fail=(reason:'size'|'format'|'unsupported'):ModelValidation=>({ok:false,reason});
  if(bytes.length>MAX_MODEL_BYTES)return fail('size');if(bytes.length<28)return fail('format');
  try {
    const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if(d.getUint32(0,true)!==MAGIC||d.getUint32(4,true)!==2||d.getUint32(8,true)!==bytes.length||d.getUint32(16,true)!==JSON_CHUNK)return fail('format');
    const jlen=d.getUint32(12,true);if(!integer(jlen,4,Math.min(1024*1024,bytes.length-28))||jlen%4)return fail('format');
    const next=20+jlen;const blen=d.getUint32(next,true);if(d.getUint32(next+4,true)!==BIN_CHUNK||blen%4||next+8+blen!==bytes.length)return fail('format');
    const g:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,next)));
    if(!object(g)||!object(g.asset)||g.asset.version!=='2.0')return fail('format');
    // Prevent remote resources, unknown extensions and deeply complex metadata.
    const stack:unknown[]=[g];let fields=0;
    while(stack.length){const x=stack.pop();if(++fields>100000)return fail('unsupported');if(Array.isArray(x)){if(x.length>30000)return fail('unsupported');stack.push(...x);}else if(object(x)){for(const [key,value] of Object.entries(x)){
      if(key==='uri'||key==='extensions'&&(!object(value)||Object.keys(value).some(k=>!supportedExtensions.has(k))))return fail('unsupported');stack.push(value);
    }}}
    for(const k of ['extensionsUsed','extensionsRequired'])if(g[k]!==undefined&&(!Array.isArray(g[k])||(g[k] as unknown[]).some(x=>typeof x!=='string'||!supportedExtensions.has(x))))return fail('unsupported');
    if(list(g.animations,0).length||list(g.skins,0).length)return fail('unsupported');
    const buffers=list(g.buffers,1);if(buffers.length!==1||!integer(buffers[0].byteLength,1,blen)||blen-buffers[0].byteLength>3)return fail('format');
    const views=list(g.bufferViews,1024);for(const v of views){if(v.buffer!==0||!integer(v.byteOffset??0,0,blen)||!integer(v.byteLength,1,blen)||(v.byteOffset as number|undefined??0)+v.byteLength>buffers[0].byteLength)return fail('format');}
    const accessors=list(g.accessors,1024);let elements=0;
    const sizes:Record<string,number>={'5120':1,'5121':1,'5122':2,'5123':2,'5125':4,'5126':4};const dimensions:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
    for(const a of accessors){if(!integer(a.bufferView,0,views.length-1)||!integer(a.count,1,250000)||a.sparse!==undefined||typeof a.type!=='string'||!dimensions[a.type]||!sizes[String(a.componentType)])return fail('unsupported');
      const width=dimensions[a.type]*sizes[String(a.componentType)],v=views[a.bufferView],offset=a.byteOffset??0,stride=v.byteStride??width;
      if(!integer(offset,0,blen)||!integer(stride,width,252)||offset+(a.count-1)*stride+width>(v.byteLength as number))return fail('format');
      elements+=a.count;if(elements>1500000)return fail('unsupported');}
    const meshes=list(g.meshes,128);if(!meshes.length)return fail('format');let primitives=0,vertices=0;
    for(const mesh of meshes){for(const p of list(mesh.primitives,128)){if(++primitives>256||!object(p.attributes)||!integer(p.attributes.POSITION,0,accessors.length-1)||[...Object.values(p.attributes)].some(idx=>!integer(idx,0,accessors.length-1)))return fail('unsupported');vertices+=accessors[p.attributes.POSITION].count as number;if(vertices>250000||p.targets!==undefined||p.mode!==undefined&&p.mode!==4)return fail('unsupported');if(p.indices!==undefined&&!integer(p.indices,0,accessors.length-1))return fail('format');}}
    const nodes=list(g.nodes,512),scenes=list(g.scenes,16);const indegree=Array<number>(nodes.length).fill(0);const edges:number[][]=nodes.map(n=>{
      if(n.mesh!==undefined&&!integer(n.mesh,0,meshes.length-1))throw new Error('mesh');if(n.children===undefined)return [];
      if(!Array.isArray(n.children)||n.children.length>nodes.length||n.children.some(k=>!integer(k,0,nodes.length-1)))throw new Error('nodes');
      for(const k of n.children as number[])if(++indegree[k]>1)throw new Error('nodes');return n.children as number[];
    });const queue=indegree.map((n,i)=>n===0?i:-1).filter(i=>i>=0);let visited=0;while(queue.length){const i=queue.pop()!;visited++;for(const child of edges[i])if(--indegree[child]===0)queue.push(child);}if(visited!==nodes.length)return fail('format');
    if(!scenes.length||g.scene!==undefined&&!integer(g.scene,0,scenes.length-1)||scenes.some(s=>s.nodes!==undefined&&(!Array.isArray(s.nodes)||s.nodes.length>nodes.length||s.nodes.some(i=>!integer(i,0,nodes.length-1)))))return fail('format');
    list(g.materials,128);list(g.textures,8);list(g.samplers,8);
    let pixels=0;for(const img of list(g.images,4)){if(!integer(img.bufferView,0,views.length-1)||typeof img.mimeType!=='string')return fail('unsupported');const v=views[img.bufferView],start=next+8+(v.byteOffset as number|undefined??0);const size=imageSize(bytes.subarray(start,start+(v.byteLength as number)),img.mimeType);
      if(!size||size[0]<1||size[1]<1||Math.max(...size)>2048)return fail('unsupported');pixels+=size[0]*size[1];if(pixels>8*1024*1024)return fail('unsupported');}
    return {ok:true,size:bytes.length};
  } catch {return fail('unsupported');}
}
export async function readModelBody(req:Request):Promise<Uint8Array|null>{
  const len=req.headers.get('content-length');if(len!==null&&Number(len)>MAX_MODEL_BYTES)return null;
  const reader=req.body?.getReader();if(!reader)return null;const chunks:Uint8Array[]=[];let n=0;
  try { for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX_MODEL_BYTES){await reader.cancel();return null;}chunks.push(value);} } finally {reader.releaseLock();}
  const result=new Uint8Array(n);let offset=0;for(const c of chunks){result.set(c,offset);offset+=c.byteLength;}return result;
}
