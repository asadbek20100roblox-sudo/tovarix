export const productFields = ['name','barcode','price','cost'] as const;
export type ProductField = typeof productFields[number];
export type ProductRow = { name: string; barcode: string; price: number; cost: number; category?: string; unit?:string; stock?:number };

export function parseCatalogCsv(text: string): string[][] {
  const records: string[][] = [];
  let row: string[] = [], field = '', quoted = false, closed = false;
  const pushField = () => { row.push(field); field = ''; closed = false; };
  const pushRow = () => {
    pushField();
    if (row.some(Boolean)) records.push(row);
    if (records.length > 501 || row.length > 60) throw new Error('Invalid CSV dimensions');
    row = [];
  };
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i+1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === ',') pushField();
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i+1] === '\n') i++;
      pushRow();
    } else if (c === '"' && !field && !closed) quoted = true;
    else if (closed || c === '"') throw new Error('Invalid CSV quoting');
    else field += c;
  }
  if (quoted) throw new Error('Unclosed CSV field');
  pushRow();
  return records;
}

export function validateCatalogRows(rows: unknown[][], mapping: Record<ProductField, number>, extra?: {category:number;stock:number;unit?:number}) {
  const errors: number[] = [], products: ProductRow[] = [];
  const seen = new Set<string>();
  const money = (value: unknown) => {
    const parsed = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value;
    return typeof parsed === 'number' && Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1e12 ? parsed : null;
  };
  for (const [index,row] of rows.entries()) {
    const name = typeof row[mapping.name] === 'string' ? String(row[mapping.name]).trim() : '';
    const barcode = typeof row[mapping.barcode] === 'string' ? String(row[mapping.barcode]).trim() : '';
    const price = money(row[mapping.price]), cost = money(row[mapping.cost]);
    if (!name || name.length>200 || !barcode || barcode.length>128 || price===null || cost===null || seen.has(barcode)) {
      errors.push(index+2); continue;
    }
    const category=extra && extra.category>=0 ? row[extra.category] : undefined;
    const raw=extra && extra.stock>=0 ? row[extra.stock] : undefined;
    const stock=raw===''?undefined:raw;
    const unit=extra?.unit!==undefined&&extra.unit>=0?String(row[extra.unit]??'').trim().toLowerCase():undefined;
    if ((extra?.unit===-1&&stock!=null&&!Number.isInteger(Number(stock)))||unit!==undefined&&(!['kg','litr','dona'].includes(unit)||(unit==='dona'&&stock!=null&&!Number.isInteger(Number(stock))))){
      errors.push(index+2);continue;
    }
    if ((category!=null && (typeof category!=='string'||category.length>120)) ||
      (stock!=null && (!['string','number'].includes(typeof stock)||!/^\d{1,9}(\.\d{1,3})?$/.test(String(stock))))) {
      errors.push(index+2); continue;
    }
    seen.add(barcode);
    products.push({ name, barcode, price, cost,...(unit?{unit}:{}),
      ...(typeof category==='string'?{category:category.trim()}:{}),
      ...(stock!=null?{stock:Number(stock)}:{}),
    });
  }
  return { products, errors };
}
