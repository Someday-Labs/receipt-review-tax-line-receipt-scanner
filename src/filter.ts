import type { Receipt } from './categories.ts';

export function filterReceipts(
  receipts: Receipt[],
  opts: { year?: string; category?: string },
): Receipt[] {
  return receipts.filter(
    (r) =>
      (!opts.year || r.date.startsWith(opts.year + '-')) &&
      (!opts.category || r.category === opts.category),
  );
}

export function yearsOf(receipts: Receipt[]): string[] {
  return [...new Set(receipts.map((r) => r.date.slice(0, 4)))].sort().reverse();
}
