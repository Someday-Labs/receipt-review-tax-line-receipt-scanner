import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import type { Receipt } from '../src/categories.ts';
import { SCHEDULE_C_LINES } from '../src/categories.ts';
import { FakeExtractor } from '../src/extractor.ts';
import { toCsv, totalsByLine } from '../src/csv.ts';
import { filterReceipts, yearsOf } from '../src/filter.ts';
import { Store } from '../src/store.ts';
import { createApp } from '../src/server.ts';

const rec = (o: Partial<Receipt>): Receipt => ({
  id: 'x', vendor: 'V', date: '2024-01-01', total: 10, category: 'Supplies', businessReason: 'r', kind: 'business', ...o,
});

test('FakeExtractor is deterministic and valid', async () => {
  const ex = new FakeExtractor();
  const f = { name: 'a.jpg', content: new Uint8Array([1, 2, 3]) };
  const a = await ex.extract(f);
  assert.deepEqual(a, await ex.extract(f));
  assert.match(a.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(a.total > 0);
  assert.ok((SCHEDULE_C_LINES as readonly string[]).includes(a.category));
  const names = new Set<string>();
  for (let i = 0; i < 30; i++) names.add((await ex.extract({ name: `f${i}.png`, content: new Uint8Array([i]) })).vendor);
  assert.ok(names.size > 1);
});

test('CSV totals per line exclude personal receipts', () => {
  const rs = [
    rec({ total: 10.1, category: 'Supplies' }),
    rec({ total: 0.2, category: 'Supplies' }),
    rec({ total: 50, category: 'Meals', vendor: 'Cafe, "Best"' }),
    rec({ total: 999, category: 'Travel', kind: 'personal' }),
  ];
  const t = totalsByLine(rs);
  assert.equal(t.get('Supplies'), 1030);
  assert.equal(t.get('Meals'), 5000);
  assert.equal(t.has('Travel'), false);
  const csv = toCsv(rs);
  assert.ok(csv.startsWith('date,vendor,amount,Schedule C line,business reason'));
  assert.ok(csv.includes('"Cafe, ""Best"""'));
  assert.ok(csv.includes('Supplies,10.30'));
  assert.ok(csv.includes('All business,60.30'));
  assert.ok(!csv.includes('999'));
});

test('filter by year and category', () => {
  const rs = [
    rec({ id: '1', date: '2023-05-01', category: 'Meals' }),
    rec({ id: '2', date: '2024-05-01', category: 'Meals' }),
    rec({ id: '3', date: '2024-06-01', category: 'Travel' }),
  ];
  assert.deepEqual(filterReceipts(rs, { year: '2024' }).map((r) => r.id), ['2', '3']);
  assert.deepEqual(filterReceipts(rs, { category: 'Meals' }).map((r) => r.id), ['1', '2']);
  assert.deepEqual(filterReceipts(rs, { year: '2024', category: 'Meals' }).map((r) => r.id), ['2']);
  assert.equal(filterReceipts(rs, {}).length, 3);
  assert.deepEqual(yearsOf(rs), ['2024', '2023']);
});

test('HTTP: login, per-user isolation, save only on POST', async () => {
  const store = new Store(join(mkdtempSync(join(tmpdir(), 'rr-')), 'db.json'));
  const server = createServer(createApp({ store, extractor: new FakeExtractor(), secret: 's' }));
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://localhost:${(server.address() as { port: number }).port}`;
  const login = async (u: string, p: string) => {
    const r = await fetch(base + '/login', {
      method: 'POST', redirect: 'manual',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ username: u, password: p }),
    });
    return r.headers.get('set-cookie')?.split(';')[0] ?? '';
  };
  try {
    assert.equal(await login('alice', 'wrong'), '');
    const a = await login('alice', 'alice-demo');
    const b = await login('bob', 'bob-demo');
    const get = async (p: string, c: string) => (await fetch(base + p, { headers: { cookie: c }, redirect: 'manual' })).text();
    assert.ok((await get('/', a)).includes('Delta Air Lines'));
    assert.ok(!(await get('/', b)).includes('Delta Air Lines'));
    assert.ok(!(await get('/export.csv', b)).includes('Delta'));

    const before = alice(store).receipts.length;
    const ex = await fetch(base + '/extract?name=r.jpg', { method: 'POST', body: 'abc', headers: { cookie: a } });
    assert.equal((await ex.json()).vendor.length > 0, true);
    assert.equal(alice(store).receipts.length, before); // extraction saves nothing
    await fetch(base + '/receipts', {
      method: 'POST', redirect: 'manual',
      headers: { cookie: a, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ vendor: 'Zed', date: '2025-03-03', total: '5', category: 'Other', kind: 'business', businessReason: 'x' }),
    });
    assert.equal(alice(store).receipts.length, before + 1);
    assert.ok(!(await get('/', b)).includes('Zed'));
    assert.equal((await fetch(base + '/', { redirect: 'manual' })).status, 303); // unauthenticated
  } finally {
    server.close();
  }
});

const alice = (s: Store) => s.user('alice')!;
