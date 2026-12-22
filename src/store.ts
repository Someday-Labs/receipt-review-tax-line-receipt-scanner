import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Receipt, User } from './categories.ts';

export function hashPassword(pw: string): string {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`;
}

export function verifyPassword(pw: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  const a = Buffer.from(hash, 'hex');
  const b = scryptSync(pw, salt, 32);
  return a.length === b.length && timingSafeEqual(a, b);
}

const r = (
  id: string,
  vendor: string,
  date: string,
  total: number,
  category: Receipt['category'],
  businessReason: string,
  kind: Receipt['kind'] = 'business',
): Receipt => ({ id, vendor, date, total, category, businessReason, kind });

export function seedUsers(): User[] {
  return [
    {
      username: 'alice',
      passwordHash: hashPassword('alice-demo'),
      receipts: [
        r('a1', 'Google Ads', '2023-03-14', 220.5, 'Advertising', 'Spring campaign for client site'),
        r('a2', 'Staples', '2023-09-02', 64.19, 'Office expense', 'Printer paper and toner'),
        r('a3', 'Delta Air Lines', '2024-05-20', 412.0, 'Travel', 'Flight to client workshop'),
        r('a4', 'Blue Bottle Coffee', '2024-05-21', 18.75, 'Meals', 'Coffee with prospective client'),
        r('a5', 'Whole Foods', '2024-06-11', 93.4, 'Meals', '', 'personal'),
        r('a6', 'Comcast Business', '2025-01-09', 109.99, 'Utilities', 'Office internet'),
      ],
    },
    {
      username: 'bob',
      passwordHash: hashPassword('bob-demo'),
      receipts: [
        r('b1', 'Home Depot', '2022-11-05', 148.32, 'Supplies', 'Lumber for photo backdrop'),
        r('b2', 'Adobe', '2023-02-01', 54.99, 'Office expense', 'Creative Cloud subscription'),
        r('b3', 'Uber', '2024-08-17', 36.4, 'Travel', 'Ride to client shoot'),
        r('b4', 'Facebook Ads', '2024-10-03', 300.0, 'Advertising', 'Portfolio promotion'),
        r('b5', 'Verizon', '2025-02-12', 85.0, 'Utilities', 'Business phone line'),
      ],
    },
  ];
}

export class Store {
  users: User[];
  private file: string;
  constructor(file: string) {
    this.file = file;
    if (existsSync(file)) {
      this.users = JSON.parse(readFileSync(file, 'utf8')).users;
    } else {
      this.users = seedUsers();
      this.save();
    }
  }
  private save() {
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    writeFileSync(tmp, JSON.stringify({ users: this.users }, null, 2));
    renameSync(tmp, this.file);
  }
  user(name: string): User | undefined {
    return this.users.find((u) => u.username === name);
  }
  addReceipt(username: string, rec: Omit<Receipt, 'id'>): Receipt {
    const u = this.user(username);
    if (!u) throw new Error('no such user');
    const full = { ...rec, id: randomBytes(6).toString('hex') };
    u.receipts.push(full);
    this.save();
    return full;
  }
  deleteReceipt(username: string, id: string) {
    const u = this.user(username);
    if (!u) return;
    u.receipts = u.receipts.filter((x) => x.id !== id);
    this.save();
  }
}
