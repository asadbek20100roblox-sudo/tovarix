export function demoCount(input:string) {
  const s=input.trim().toLowerCase();
  if(!/(?:kerak|нужн|yarat|qo[‘’'ʻ]?sh|создай|создать|добавь|сгенерир|generate|create|add)/u.test(s)
    || !/(demo|test|демо|тест)/u.test(s)||!/(mahsulot|товар|продукт|product|item)/u.test(s))return null;
  return Number(s.match(/\d+/)?.[0]??50);
}
export function demoProducts(n:number,categories:string) {
  const groups=[...new Set(categories.split(',').map(s=>s.trim()).filter(Boolean))];
  if(!Number.isInteger(n)||n<1||n>100||!groups.length||groups.length>10||groups.some(s=>s.length>40))return [];
  return Array.from({length:n},(_,i)=>{
    const category=groups[i%groups.length];
    return {name:'DEMO · '+category+' '+String(i+1).padStart(3,'0'),category,price:2500+(i*17%100)*500};
  });
}
