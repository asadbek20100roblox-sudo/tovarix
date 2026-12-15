export function stockFloor(value?: string) {
  return value && /^\d{1,9}(\.\d{1,3})?$/.test(value) ? Number(value) : 5;
}

// Split whole UZS without rounding the remaining balance up.
export function instalments(balance: number, count: number, start: string, due: string) {
  const first = Date.parse(start + 'T00:00:00Z');
  const days = (Date.parse(due + 'T00:00:00Z') - first) / 86400000;
  if (!Number.isSafeInteger(balance) || !Number.isInteger(count) || count < 2 ||
      count > 12 || balance < count || !Number.isInteger(days) || days < count - 1) return [];
  return Array.from({length: count}, (_, i) => ({
    amount: Math.floor(balance / count) + Number(i < balance % count),
    date: new Date(first + Math.floor(days * i / (count - 1)) * 86400000).toISOString().slice(0,10),
  }));
}

export function outstandingSchedule(plan:{balance:number;count:number;start:string;due:string}, remaining:number) {
  let covered=plan.balance-remaining;
  return instalments(plan.balance,plan.count,plan.start,plan.due).map(row=>{
    const applied=Math.min(row.amount,Math.max(0,covered));
    covered-=applied;
    return {...row,outstanding:row.amount-applied};
  });
}
