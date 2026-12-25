import type {plans} from './plans';
import type {Language} from './labels';

type Plan=typeof plans[number];
type PlanId=Plan['id'];
type Story={audience:string;benefit:string};

// Display technical ceilings from the existing SQL guards, never use these
// helpers as authorization or billing logic.
export function planLimits(plan:Plan){
 return {products:plan.products??250000,employees:plan.employees??500,branches:plan.branches??1000};
}

const smartSeeds:Record<PlanId,number>={FREE:1,START:3,STANDARD:5,PLUS:5,PRO:20,PREMIUM:50};
export function aiDefault(plan:Plan,smart:boolean):{requests:number;period:'day'|'week';mode:'legacy'|'smart'}{
 return smart?{requests:smartSeeds[plan.id],period:plan.id==='FREE'||plan.id==='START'?'week':'day',mode:'smart'}:
  {requests:plan.aiPerDay,period:'day',mode:'legacy'};
}

export type Gate='staff'|'forecast'|'advisor'|'product'|'invoice'|'retailImport'|'retailScale'|'retailPrices'|'retailPayments'|'unbranded'|'model3d';
// Potential eligibility (SQL defaults/ceilings), not evidence a hosted feature
// is enabled. The actual screen and server must independently check access.
export function planGates(id:PlanId):Gate[]{
 const result:Gate[]=[];
 if(id!=='FREE')result.push('retailImport','retailScale');
 if(id!=='FREE'&&id!=='START')result.push('staff','forecast','advisor','retailPrices','retailPayments','unbranded');
 if(id==='PRO'||id==='PREMIUM')result.push('product','invoice');
 if(model3dPlanCap(id)>0)result.push('model3d');
 return result;
}

// Candidate model policy 85; presentation only, actual access determined by the server.
export function model3dPlanCap(id:PlanId):0|5|20{return id==='PLUS'?5:id==='PRO'||id==='PREMIUM'?20:0}

const stories:Record<PlanId,Record<Language,Story>>={
 FREE:{
  uz:{audience:'Yakka sotuvchilar va kichik savdo',benefit:'Kassada savdo qiling, qoldiq va qarzlarni nazorat qiling — abonent to‘lovisiz.'},
  ru:{audience:'Самостоятельный продавец или небольшая точка',benefit:'Ведите продажи, остатки и долги без абонентской платы.'},
  en:{audience:'Solo merchants and small shops',benefit:'Record sales, track stock and debts without a subscription fee.'},
 },
 START:{
  uz:{audience:'Ombor hisobini yo‘lga qo‘yayotgan do‘kon',benefit:'Xaridlar, yetkazib beruvchilar, ombor qoldig‘i va xarajatlarni bir joyda boshqaring.'},
  ru:{audience:'Магазин, которому нужен складской учёт',benefit:'Организуйте склад, закупки, поставщиков и расходы в одном месте.'},
  en:{audience:'Shops organizing inventory',benefit:'Manage inventory, purchases, suppliers and expenses in one place.'},
 },
 STANDARD:{
  uz:{audience:'Xodimlari bor rivojlanayotgan do‘kon',benefit:'Uchtagacha xodimga alohida ruxsatlar bering, savdo va mijozlar qarzini tahlil qiling.'},
  ru:{audience:'Растущий магазин с сотрудниками',benefit:'Назначайте права до трёх сотрудников, анализируйте продажи и долги клиентов.'},
  en:{audience:'Growing shops with employees',benefit:'Assign permissions to up to three employees and analyze sales and customer debts.'},
 },
 PLUS:{
  uz:{audience:'Bir nechta savdo nuqtasi va kichik tarmoq',benefit:'Uchtagacha filial va o‘ntagacha xodim orqali savdo, zaxira va xarajatlarni muvofiqlashtiring.'},
  ru:{audience:'Несколько торговых точек или небольшая сеть',benefit:'Координируйте продажи, запасы и расходы до трёх филиалов с командой до десяти сотрудников.'},
  en:{audience:'Multi-location shops and small chains',benefit:'Coordinate sales, inventory and costs across up to three branches and ten employees.'},
 },
 PRO:{
  uz:{audience:'Yirik do‘kon va rivojlangan savdo tizimi',benefit:'Ko‘p kassirli do‘konlarda kassa, ombor, xodimlar, xaridlar va tahlilni yagona tizimda boshqaring.'},
  ru:{audience:'Большой магазин или полноценная торговая система',benefit:'Объедините кассы, склад, сотрудников, закупки и аналитику крупного магазина в одной системе.'},
  en:{audience:'Larger shops with full retail workflows',benefit:'Run checkout, inventory, staff, procurement and analytics for a larger shop in one system.'},
 },
 PREMIUM:{
  uz:{audience:'Katta tarmoq va katta savdo jamoasi',benefit:'Ko‘proq filial, mahsulot va xodimlarni bitta savdo tizimida boshqaring; eng yuqori texnik limitlardan foydalaning.'},
  ru:{audience:'Крупная сеть и большая команда',benefit:'Управляйте большим числом филиалов, товаров и сотрудников с максимальными техническими лимитами платформы.'},
  en:{audience:'Large chains and retail teams',benefit:'Operate more branches, products and employees with the platform’s highest technical limits.'},
 },
};

export function planStory(id:PlanId,lang:Language):Story{return stories[id][lang]}
