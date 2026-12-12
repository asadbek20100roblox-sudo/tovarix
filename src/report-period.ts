const day = 86_400_000;

function offset(date: string, days: number) {
  return new Date(Date.parse(date + 'T00:00:00Z') + days * day).toISOString().slice(0, 10);
}

export function tashkentDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent',
    year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function reportPeriod(preset: 'today' | 'yesterday' | 'week' | 'month' | 'custom',
  from: string, through: string, now = new Date()) {
  const today = tashkentDate(now);
  if (preset === 'yesterday') return { from: offset(today, -1), until: today };
  if (preset !== 'custom') {
    return { from: offset(today, preset === 'week' ? -6 : preset === 'month' ? -29 : 0), until: offset(today, 1) };
  }
  const valid = (value: string) => /^20\d{2}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && offset(value, 0) === value;
  if (!valid(from) || !valid(through)) return null;
  const days = (Date.parse(through) - Date.parse(from)) / day + 1;
  return days >= 1 && days <= 93 ? { from, until: offset(through, 1) } : null;
}

export function previousReportPeriod(period: {from:string;until:string}) {
  const days = (Date.parse(period.until)-Date.parse(period.from))/day;
  return {from:offset(period.from,-days),until:period.from};
}
