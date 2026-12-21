import ExcelJS from 'exceljs';

type ProductRow = { name: string; barcode: string; price: number; cost: number };
const columns = [
  { header: 'name', key: 'name', width: 32 }, { header: 'barcode', key: 'barcode', width: 36 },
  { header: 'price', key: 'price', width: 16 }, { header: 'cost', key: 'cost', width: 16 },
];

export async function exportCatalog(products: (Omit<ProductRow, 'cost'> & { cost: number | null; attributes?:Record<string,string>; stock?:number })[],template=false) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Catalog');
  sheet.columns = [...columns,{header:'category',key:'category',width:24}];
  const inventory=template||products.some(p=>p.stock!==undefined||p.attributes?.unit);
  if(inventory){
    sheet.getColumn(6).header='unit';sheet.getColumn(6).key='unit';sheet.getColumn(6).width=12;
    sheet.getColumn(7).header='stock';sheet.getColumn(7).key='stock';sheet.getColumn(7).width=16;
  }
  sheet.getColumn(2).numFmt='@';
  sheet.views=[{state:'frozen',ySplit:1}];
  sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
  sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1848A8'}};
  sheet.addRows(products.map(({name,barcode,price,cost,attributes,stock})=>({name,barcode,price,cost,category:attributes?.category,unit:attributes?.unit??'dona',stock})));
  const bytes = await book.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = template?'tovarix-template.xlsx':'tovarix-catalog.xlsx';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readSpreadsheetRows(file: File): Promise<unknown[][]> {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const sheet = book.worksheets[0];
  if (!sheet || sheet.rowCount > 501 || sheet.columnCount > 60) throw new Error('Invalid workbook dimensions');
  return Array.from({length:sheet.rowCount},(_,row)=>Array.from({length:sheet.columnCount},(_,column)=>
    sheet.getCell(row+1,column+1).value));
}

export async function exportReport(rows: (string|number|null)[][], format: 'csv'|'xlsx') {
  let blob: Blob;
  if (format==='csv') {
    const field=(value:string|number|null)=>{
      const leading=typeof value==='string' ? [...value].find(char=>char.charCodeAt(0)>32&&!/\s/.test(char)) : undefined;
      const literal=leading&&'=+@-'.includes(leading) ? "'"+value : String(value??'');
      return '"' + literal.replace(/"/g,'""') + '"';
    };
    blob=new Blob(['\uFEFF',rows.map(row=>row.map(field).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  } else {
    const book=new ExcelJS.Workbook();
    book.addWorksheet('Report').addRows(rows);
    blob=new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;anchor.download='tovarix-report.'+format;anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
