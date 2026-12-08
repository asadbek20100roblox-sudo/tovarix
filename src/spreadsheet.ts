import { Workbook } from 'exceljs';

type ProductRow = { name: string; barcode: string; price: number; cost: number };
const columns = [
  { header: 'name', key: 'name', width: 32 }, { header: 'barcode', key: 'barcode', width: 36 },
  { header: 'price', key: 'price', width: 16 }, { header: 'cost', key: 'cost', width: 16 },
];

export async function exportCatalog(products: (Omit<ProductRow, 'cost'> & { cost: number | null })[]) {
  const book = new Workbook();
  const sheet = book.addWorksheet('Catalog');
  sheet.columns = columns;
  sheet.addRows(products.map(({ name, barcode, price, cost }) => ({ name, barcode, price, cost })));
  const bytes = await book.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'tovarix-catalog.xlsx';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readSpreadsheetRows(file: File): Promise<unknown[][]> {
  const book = new Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const sheet = book.worksheets[0];
  if (!sheet || sheet.rowCount > 501 || sheet.columnCount > 60) throw new Error('Invalid workbook dimensions');
  return Array.from({length:sheet.rowCount},(_,row)=>Array.from({length:sheet.columnCount},(_,column)=>
    sheet.getCell(row+1,column+1).value));
}
