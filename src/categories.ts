export const SCHEDULE_C_LINES = [
  'Advertising',
  'Car and truck expenses',
  'Commissions and fees',
  'Contract labor',
  'Insurance',
  'Legal and professional services',
  'Office expense',
  'Rent or lease',
  'Repairs and maintenance',
  'Supplies',
  'Travel',
  'Meals',
  'Utilities',
  'Other',
] as const;

export type ScheduleCLine = (typeof SCHEDULE_C_LINES)[number];

export function isScheduleCLine(v: string): v is ScheduleCLine {
  return (SCHEDULE_C_LINES as readonly string[]).includes(v);
}

export interface Receipt {
  id: string;
  vendor: string;
  date: string; // YYYY-MM-DD
  total: number; // US dollars
  category: ScheduleCLine;
  businessReason: string;
  kind: 'business' | 'personal';
}

export interface User {
  username: string;
  passwordHash: string; // scrypt, "salt:hash" hex
  receipts: Receipt[];
}
