import { SCHEDULE_C_LINES, type Receipt } from './categories.ts';

const cents = (n: number) => Math.round(n * 100);
export const money = (c: number) => (c / 100).toFixed(2);

function esc(v: string): string {
  // Prefix formula-like cells so spreadsheets don't execute them.
  if (/^[=+\-@]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v;
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Totals in cents per Schedule C line; business receipts only; lines with none are omitted. */
export function totalsByLine(receipts: Receipt[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of receipts) {
    if (r.kind !== 'business') continue;
    out.set(r.category, (out.get(r.category) ?? 0) + cents(r.total));
  }
  const ordered = new Map<string, number>();
  for (const line of SCHEDULE_C_LINES) if (out.has(line)) ordered.set(line, out.get(line)!);
  return ordered;
}

export function toCsv(receipts: Receipt[]): string {
  const biz = receipts
    .filter((r) => r.kind === 'business')
    .sort((a, b) => a.date.localeCompare(b.date));
  const rows: string[][] = [['date', 'vendor', 'amount', 'Schedule C line', 'business reason']];
  for (const r of biz) rows.push([r.date, r.vendor, money(cents(r.total)), r.category, r.businessReason]);
  rows.push([]);
  rows.push(['Totals by Schedule C line']);
  rows.push(['Schedule C line', 'total']);
  let all = 0;
  for (const [line, c] of totalsByLine(biz)) {
    rows.push([line, money(c)]);
    all += c;
  }
  rows.push(['All business', money(all)]);
  return rows.map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n';
}
