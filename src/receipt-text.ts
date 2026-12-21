import {signature,thanks} from './retail105';
import { saleTotal } from './commerce';

type Receipt = {
  id: string;
  created_at: string;
  total: number;
  cash?: number;
  card?: number;
  credit?: boolean;
  sale_returns?: unknown;
  items: { unit?:string;name: string; quantity: number; price: number }[];
};

const labels = {
  uz: ['Fiskal chek emas', 'Jami', 'Chegirma', 'Naqd', 'Karta', 'Qarz', 'Qaytarilgan'],
  ru: ['Нефискальный чек', 'Итого', 'Скидка', 'Наличные', 'Карта', 'В долг', 'Возвращён'],
  en: ['Non-fiscal receipt', 'Total', 'Discount', 'Cash', 'Card', 'Credit', 'Returned'],
} as const;

export function receiptText(receipt: Receipt, shop: string, branch: string, lang: keyof typeof labels,meta?:{address:string;phone:string;cashier:string;change?:number;brand:boolean}) {
  const [notice, total, discount, cash, card, credit, returned] = labels[lang];
  const money = (amount: number) => new Intl.NumberFormat(lang).format(amount) + ' UZS';
  const date = new Intl.DateTimeFormat(lang, {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Tashkent',
  }).format(new Date(receipt.created_at));
  const singleLine = (value: string) => value.replace(/[\r\n\u2028\u2029]/g, ' ');
  const text = [notice, singleLine(shop) + ' · ' + singleLine(branch), receipt.id, date];
  if(meta)text.push(...[meta.address,meta.phone,meta.cashier].filter(Boolean).map(singleLine));
  if (receipt.sale_returns) text.push(returned);
  for (const item of receipt.items) text.push(singleLine(item.name) + ' · ' + item.quantity + (item.unit?' '+item.unit:'') + ' × ' + money(item.price) + ' = ' + money(saleTotal([item], 0)));
  const reduction = saleTotal(receipt.items, 0) - receipt.total;
  if (reduction > 0) text.push(discount + ': ' + money(reduction));
  text.push(total + ': ' + money(receipt.total));
  if (receipt.cash !== undefined) {
    text.push(cash + ': ' + money(receipt.cash));
    text.push(card + ': ' + money(receipt.card ?? 0));
    if (receipt.credit) text.push(credit + ': ' + money(receipt.total - receipt.cash - (receipt.card ?? 0)));
  }
  if(meta?.change!==undefined)text.push(({uz:'Qaytim',ru:'Сдача',en:'Change'})[lang]+' · '+money(meta.change));
  text.push(thanks[lang]);
  if(meta?.brand!==false)text.push(signature);
  return text.join('\n');
}
