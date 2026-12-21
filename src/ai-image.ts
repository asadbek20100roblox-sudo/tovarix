// Re-encode photos locally without EXIF. Keep PDFs on the existing chat path.
export async function attachment(file:File){
 if(file.type==='application/pdf'){
  if(file.size>1400000)throw Error('size');
  const raw=await file.arrayBuffer();
  let content='';
  for(let i=0;i<raw.byteLength;i+=8192)content+=String.fromCharCode(...new Uint8Array(raw.slice(i,i+8192)));
  return {mimeType:file.type,data:btoa(content)};
 }
 if(file.size>12000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('image');
 const bitmap=await createImageBitmap(file);
 try{
  const ratio=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('canvas');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  for(const quality of [.88,.7,.52]){
   const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];
   if(data&&data.length<=1866668)return {mimeType:'image/jpeg',data};
  }
  throw Error('size');
 }finally{bitmap.close()}
}
