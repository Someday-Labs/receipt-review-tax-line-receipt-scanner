import { createHash } from 'node:crypto';
import type { ScheduleCLine } from './categories.ts';

export interface ExtractedFields {
  vendor: string;
  date: string; // YYYY-MM-DD
  total: number;
  category: ScheduleCLine;
}

/** Seam: swap in a real vision-model implementation here. */
export interface ReceiptExtractor {
  extract(file: { name: string; content: Uint8Array }): Promise<ExtractedFields>;
}

const SAMPLES: { vendor: string; category: ScheduleCLine; min: number; max: number }[] = [
  { vendor: 'Staples', category: 'Office expense', min: 12, max: 180 },
  { vendor: 'Google Ads', category: 'Advertising', min: 40, max: 600 },
  { vendor: 'Delta Air Lines', category: 'Travel', min: 150, max: 700 },
  { vendor: 'Blue Bottle Coffee', category: 'Meals', min: 8, max: 60 },
  { vendor: 'Comcast Business', category: 'Utilities', min: 60, max: 140 },
  { vendor: 'Home Depot', category: 'Supplies', min: 15, max: 250 },
  { vendor: 'Local Print Shop', category: 'Other', min: 10, max: 90 },
];

/** Deterministic: same name + content always yields the same fields. No AI involved. */
export class FakeExtractor implements ReceiptExtractor {
  async extract(file: { name: string; content: Uint8Array }): Promise<ExtractedFields> {
    const h = createHash('sha256').update(file.name).update(file.content).digest();
    const s = SAMPLES[h[0] % SAMPLES.length];
    const year = 2022 + (h[1] % 4);
    const month = 1 + (h[2] % 12);
    const day = 1 + (h[3] % 28);
    const cents = (h.readUInt16BE(4) % ((s.max - s.min) * 100)) + s.min * 100;
    return {
      vendor: s.vendor,
      date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      total: cents / 100,
      category: s.category,
    };
  }
}
