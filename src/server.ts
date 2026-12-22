import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { SCHEDULE_C_LINES, isScheduleCLine, type Receipt } from './categories.ts';
import { FakeExtractor, type ReceiptExtractor } from './extractor.ts';
import { Store, verifyPassword } from './store.ts';
import { filterReceipts, yearsOf } from './filter.ts';
import { toCsv, totalsByLine, money } from './csv.ts';

const MAX_UPLOAD = 10 * 1024 * 1024;

const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function page(title: string, body: string, user?: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>
body{font:16px system-ui,sans-serif;max-width:760px;margin:0 auto;padding:1rem}
nav{display:flex;gap:1rem;align-items:center;margin-bottom:1rem}nav form{margin-left:auto}
.disclaimer{background:#fff6d6;border:1px solid #e0c060;padding:.5rem .75rem;border-radius:6px;font-size:.9rem}
label{display:block;margin:.6rem 0 .2rem;font-weight:600}input,select,textarea{width:100%;padding:.5rem;box-sizing:border-box;font:inherit}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:.35rem;text-align:left}td.n,th.n{text-align:right}
.row{display:flex;gap:1rem}.row>*{flex:1}button,.btn{padding:.5rem 1rem;font:inherit;cursor:pointer}
.personal{color:#777}.kind label{display:inline;font-weight:400;margin-right:1rem}.kind input{width:auto}
</style></head><body>
<nav><strong>Receipt Review</strong>${user ? `<a href="/">Receipts</a><a href="/upload">Upload</a>
<form method="post" action="/logout">${esc(user)} <button>Log out</button></form>` : ''}</nav>
${body}
<p class="disclaimer" role="note"><strong>Not tax advice.</strong> Categories and fields are automated suggestions only. Review everything and consult a tax professional.</p>
</body></html>`;
}

function categoryOptions(selected?: string): string {
  return SCHEDULE_C_LINES.map((l) => `<option${l === selected ? ' selected' : ''}>${esc(l)}</option>`).join('');
}

function loginPage(error = ''): string {
  return page(
    'Log in',
    `<h1>Log in</h1>${error ? `<p style="color:#b00">${esc(error)}</p>` : ''}
<form method="post" action="/login">
<label>Username<input name="username" autocomplete="username" required></label>
<label>Password<input name="password" type="password" autocomplete="current-password" required></label>
<p><button>Log in</button></p></form>
<p>Demo users: <code>alice</code> / <code>alice-demo</code>, <code>bob</code> / <code>bob-demo</code></p>`,
  );
}

function listPage(user: string, all: Receipt[], q: { year?: string; category?: string }): string {
  const shown = filterReceipts(all, q).sort((a, b) => b.date.localeCompare(a.date));
  const years = yearsOf(all);
  const totals = [...totalsByLine(shown)];
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString();
  return page(
    'Receipts',
    `<h1>Saved receipts</h1>
<form method="get" class="row" style="align-items:end">
<div><label>Year<select name="year"><option value="">All</option>${years.map((y) => `<option${y === q.year ? ' selected' : ''}>${y}</option>`).join('')}</select></label></div>
<div><label>Category<select name="category"><option value="">All</option>${categoryOptions(q.category)}</select></label></div>
<div><button>Filter</button> <a class="btn" href="/export.csv${qs ? '?' + esc(qs) : ''}">Export CSV</a></div></form>
<table><tr><th>Date</th><th>Vendor</th><th>Line</th><th>Type</th><th class="n">Amount</th><th></th></tr>
${shown
  .map(
    (r) => `<tr class="${r.kind}"><td>${esc(r.date)}</td><td>${esc(r.vendor)}<br><small>${esc(r.businessReason)}</small></td>
<td>${esc(r.category)}</td><td>${r.kind}</td><td class="n">$${money(Math.round(r.total * 100))}</td>
<td><form method="post" action="/receipts/${esc(r.id)}/delete" onsubmit="return confirm('Delete this receipt?')"><button>Delete</button></form></td></tr>`,
  )
  .join('') || '<tr><td colspan="6">No receipts match.</td></tr>'}</table>
<h2>Business totals by Schedule C line${q.year || q.category ? ' (filtered)' : ''}</h2>
<table>${totals.map(([l, c]) => `<tr><td>${esc(l)}</td><td class="n">$${money(c)}</td></tr>`).join('') || '<tr><td>None</td></tr>'}</table>
<p><small>Personal receipts are excluded from totals and from the CSV. The CSV export respects the current filters.</small></p>`,
    user,
  );
}

function uploadPage(user: string): string {
  return page(
    'Upload receipt',
    `<h1>Upload a receipt</h1>
<div id="step1"><label>Choose an image or PDF (on a phone this can open the camera)
<input id="file" type="file" accept="image/*,application/pdf"></label>
<label>Or take a photo<input id="cam" type="file" accept="image/*" capture="environment"></label>
<p id="status"></p></div>
<form id="review" method="post" action="/receipts" hidden>
<h2>Review extracted fields</h2>
<p>These values are fake, auto-generated suggestions. Nothing is saved until you click Save.</p>
<label>Vendor<input name="vendor" required></label>
<div class="row"><div><label>Date<input name="date" type="date" required></label></div>
<div><label>Total (USD)<input name="total" type="number" step="0.01" min="0" required></label></div></div>
<label>Schedule C line<select name="category">${categoryOptions()}</select></label>
<label>Business reason<textarea name="businessReason" rows="2" placeholder="Why was this a business expense?"></textarea></label>
<div class="kind"><label><input type="radio" name="kind" value="business" checked> Business</label>
<label><input type="radio" name="kind" value="personal"> Personal</label></div>
<p><button type="submit">Save</button> <a href="/upload">Discard</a></p></form>
<script>
const f=document.getElementById('review'),st=document.getElementById('status');
async function go(e){const file=e.target.files[0];if(!file)return;st.textContent='Extracting…';
 const r=await fetch('/extract?name='+encodeURIComponent(file.name),{method:'POST',body:file});
 if(!r.ok){st.textContent='Upload failed: '+(await r.text());return}
 const d=await r.json();for(const k of ['vendor','date','total','category'])f.elements[k].value=d[k];
 st.textContent='';f.hidden=false;document.getElementById('step1').hidden=true}
document.getElementById('file').onchange=go;document.getElementById('cam').onchange=go;
</script>`,
    user,
  );
}

function sign(v: string, secret: string) {
  return createHmac('sha256', secret).update(v).digest('hex');
}

export function createApp(opts: { store: Store; extractor: ReceiptExtractor; secret: string }) {
  const { store, extractor, secret } = opts;

  const sessionUser = (req: IncomingMessage): string | undefined => {
    const m = /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie ?? '');
    if (!m) return;
    const [name, sig] = decodeURIComponent(m[1]).split('.');
    if (!name || !sig) return;
    const want = Buffer.from(sign(name, secret));
    const got = Buffer.from(sig);
    if (want.length !== got.length || !timingSafeEqual(want, got)) return;
    return store.user(name)?.username;
  };

  const send = (res: ServerResponse, status: number, body: string, type = 'text/html; charset=utf-8', headers: Record<string, string> = {}) => {
    res.writeHead(status, { 'content-type': type, ...headers });
    res.end(body);
  };
  const redirect = (res: ServerResponse, to: string, headers: Record<string, string> = {}) => {
    res.writeHead(303, { location: to, ...headers });
    res.end();
  };
  const readBody = (req: IncomingMessage, limit: number) =>
    new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let n = 0;
      req.on('data', (c: Buffer) => {
        n += c.length;
        if (n > limit) {
          reject(new Error('too large'));
          req.destroy();
        } else chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  const readForm = async (req: IncomingMessage) =>
    new URLSearchParams((await readBody(req, 100_000)).toString('utf8'));

  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const url = new URL(req.url ?? '/', 'http://x');
      const path = url.pathname;
      const method = req.method ?? 'GET';

      if (path === '/login' && method === 'GET') return send(res, 200, loginPage());
      if (path === '/login' && method === 'POST') {
        const f = await readForm(req);
        const u = store.user(f.get('username') ?? '');
        if (!u || !verifyPassword(f.get('password') ?? '', u.passwordHash))
          return send(res, 401, loginPage('Invalid username or password'));
        const cookie = encodeURIComponent(`${u.username}.${sign(u.username, secret)}`);
        return redirect(res, '/', { 'set-cookie': `session=${cookie}; HttpOnly; SameSite=Lax; Path=/` });
      }
      if (path === '/logout' && method === 'POST')
        return redirect(res, '/login', { 'set-cookie': 'session=; Max-Age=0; Path=/' });

      const user = sessionUser(req);
      if (!user) return redirect(res, '/login');
      const mine = store.user(user)!;

      if (path === '/' && method === 'GET') {
        const q = { year: url.searchParams.get('year') ?? '', category: url.searchParams.get('category') ?? '' };
        return send(res, 200, listPage(user, mine.receipts, q));
      }
      if (path === '/export.csv' && method === 'GET') {
        const rows = filterReceipts(mine.receipts, {
          year: url.searchParams.get('year') ?? '',
          category: url.searchParams.get('category') ?? '',
        });
        return send(res, 200, toCsv(rows), 'text/csv; charset=utf-8', {
          'content-disposition': 'attachment; filename="receipts.csv"',
        });
      }
      if (path === '/upload' && method === 'GET') return send(res, 200, uploadPage(user));
      if (path === '/extract' && method === 'POST') {
        let content: Buffer;
        try {
          content = await readBody(req, MAX_UPLOAD);
        } catch {
          return send(res, 413, 'File too large (max 10 MB)', 'text/plain');
        }
        if (content.length === 0) return send(res, 400, 'Empty file', 'text/plain');
        const fields = await extractor.extract({ name: url.searchParams.get('name') ?? 'receipt', content });
        return send(res, 200, JSON.stringify(fields), 'application/json');
      }
      if (path === '/receipts' && method === 'POST') {
        const f = await readForm(req);
        const total = Number(f.get('total'));
        const date = f.get('date') ?? '';
        const category = f.get('category') ?? '';
        const vendor = (f.get('vendor') ?? '').trim();
        const kind = f.get('kind') === 'personal' ? 'personal' : 'business';
        if (!vendor || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(total) || total < 0 || !isScheduleCLine(category))
          return send(res, 400, page('Invalid', '<p>Invalid receipt fields. Go back and fix them.</p>', user));
        store.addReceipt(user, {
          vendor,
          date,
          total: Math.round(total * 100) / 100,
          category,
          businessReason: (f.get('businessReason') ?? '').trim(),
          kind,
        });
        return redirect(res, '/');
      }
      const del = /^\/receipts\/([\w-]+)\/delete$/.exec(path);
      if (del && method === 'POST') {
        store.deleteReceipt(user, del[1]);
        return redirect(res, '/');
      }
      send(res, 404, page('Not found', '<p>Not found.</p>', user));
    } catch (e) {
      console.error(e);
      if (!res.headersSent) send(res, 500, 'Server error', 'text/plain');
    }
  };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const port = Number(process.env.PORT ?? 3000);
  const secret = process.env.SESSION_SECRET ?? 'dev-only-secret';
  const store = new Store(process.env.DATA_FILE ?? 'data/db.json');
  createServer(createApp({ store, extractor: new FakeExtractor(), secret })).listen(port, () =>
    console.log(`Receipt Review running at http://localhost:${port}`),
  );
}
