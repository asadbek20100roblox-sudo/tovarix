import { PDFDocument } from 'pdf-lib';

type Layout={width:number;height:number;padding:number;scale:number;a4:boolean;copies:number};

// Render each distinct tag once. Using the device's text renderer keeps Cyrillic
// and Uzbek lettering local and avoids downloading external fonts.
async function tagImage(tag:HTMLElement,layout:Layout) {
  const {width,height,padding,scale}=layout;
  const image=tag.querySelector('img');
  if(!image) throw new Error('Missing symbol');
  await image.decode();
  const canvas=document.createElement('canvas');
  const dots=24;
  canvas.width=width*dots;
  canvas.height=height*dots;
  const ctx=canvas.getContext('2d');
  if(!ctx) throw new Error('No canvas');
  ctx.fillStyle='white';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.scale(dots,dots);
  ctx.fillStyle='black';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  const inner=width-2*padding;
  const unit=(height-2*padding)/10;
  function line(selector:string,y:number,size:number,bold=false) {
    const text=tag.querySelector(selector)?.textContent??'';
    ctx!.font=(bold?'bold ':'')+size+'px Arial, sans-serif';
    ctx!.fillText(text,width/2,padding+y*unit,inner);
  }
  line('small',.55,unit*.85);
  line('b',1.65,unit,true);
  line('strong',2.95,unit*1.25,true);
  const bars=inner*scale/100;
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(image,(width-bars)/2,padding+3.75*unit,bars,5.05*unit);
  line('span',9.45,unit*.94);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG'))));
  return blob.arrayBuffer();
}

export async function labelPDF(tags:HTMLElement[],layout:Layout) {
  const pdf=await PDFDocument.create();
  const {width,height,copies,a4}=layout;
  const mm=72/25.4;
  const columns=a4?4:1;
  const perPage=a4?36:1;
  const pageHeight=a4?297:height;
  if(!tags.length||tags.length>100||tags.length%copies) throw new Error('Invalid quantity');
  for(let i=0;i<tags.length;i+=copies) {
    const image=await pdf.embedPng(await tagImage(tags[i],layout));
    for(let j=i;j<i+copies;j++) {
      const cell=j%perPage;
      if(cell===0) pdf.addPage([(a4?210:width)*mm,pageHeight*mm]);
      const page=pdf.getPage(Math.floor(j/perPage));
      page.drawImage(image,{
        x:((a4?5:0)+(cell%columns)*width)*mm,
        y:(pageHeight-(a4?13.5:0)-(Math.floor(cell/columns)+1)*height)*mm,
        width:width*mm,height:height*mm,
      });
    }
  }
  const data=await pdf.save();
  const url=URL.createObjectURL(new Blob([new Uint8Array(data)],{type:'application/pdf'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='TOVARIX-labels.pdf';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
