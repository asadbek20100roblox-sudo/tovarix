// Encode only links returned by the configured server adapter. Never generate a verification URL from a sale ID.
import {BarcodeFormat,QRCodeWriter} from '@zxing/library';
export function qrSvg(link:string){
 const url=new URL(link);
 if(url.protocol!=='https:'||url.username||url.password||link.length>1024)throw Error('invalid link');
 const m=new QRCodeWriter().encode(link,BarcodeFormat.QR_CODE,0,0,new Map());
 let path='';
 for(let y=0;y<m.getHeight();y++)for(let x=0;x<m.getWidth();x++)if(m.get(x,y))path+='M'+x+' '+y+'h1v1h-1z';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+m.getWidth()+' '+m.getHeight()+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'+path+'"/></svg>';
}
