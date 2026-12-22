# Receipt Review: Tax-Line Receipt Scanner

A small web app where a US freelancer uploads a receipt, reviews fake "AI-extracted" vendor, date, total and Schedule C line, saves it explicitly, and exports a CSV with totals per tax line. Built to judge the review-first flow.

## Run it

Requires Node 22.18+ (developed on 24). No dependencies and no install step: Node runs the TypeScript directly.

```sh
npm start        # http://localhost:3000
npm test         # runs the test suite
```

Optional env vars (see `.env.example`): `PORT`, `SESSION_SECRET`, `DATA_FILE`. Defaults work for a local demo.

Demo logins: `alice` / `alice-demo`, `bob` / `bob-demo`. Data is seeded into `data/db.json` on first start (delete the file to reset).

## What works

- Login with username/password; session in a signed cookie. Each user only ever sees and exports their own receipts (covered by a test).
- **Upload** (`/upload`): file picker for image/PDF plus a camera-capture input for phones. The file is sent to the server, the extractor returns suggested fields, and a review form appears with every field editable (vendor, date, total, Schedule C line, business reason, business/personal). Nothing is stored until you click **Save**.
- **Receipt list** (`/`) with year and category filters, per-line business totals, and delete.
- **CSV export**: columns `date, vendor, amount, Schedule C line, business reason`, then a totals-per-line section and an all-business total. Personal receipts are excluded. The export respects the current list filters.
- "Not tax advice" disclaimer on every page.
- Tests (`node:test`): fake extractor, CSV totals/exclusion/escaping, year/category filtering, and an HTTP test for login, per-user isolation and save-only-on-POST.

### Extractor seam

`src/extractor.ts` defines `ReceiptExtractor { extract({name, content}) }`. `FakeExtractor` is the only implementation: it hashes file name + bytes (SHA-256) and picks a vendor, date (2022–2025), amount and category from a small sample table, so the same file always gives the same result. To use a real vision model, implement the interface and pass it to `createApp` in `src/server.ts`.

## What's faked

- **Extraction**: entirely fake and unrelated to the image content (the file is never read as an image).
- **Image storage**: the uploaded file is discarded after extraction; only the fields are saved.
- **Auth**: demo users are seeded with known passwords; no signup, no password reset, no CSRF tokens (SameSite=Lax cookie only), no rate limiting. Not production-grade.
- **Storage**: a single local JSON file, written synchronously; fine for a demo, not for concurrent use.
- Schedule C line list is a simplified, hand-picked subset of the real form's expense lines.

## Next steps

1. Implement a real `ReceiptExtractor` (vision model) and keep the review-first screen; show confidence per field.
2. Store the receipt image/PDF and show it beside the review form.
3. Edit saved receipts (currently only add/delete) and flag likely-duplicate receipts.
4. Meals 50% deduction handling and category rules by vendor memory ("always put Staples under Office expense").
5. Replace the JSON file and demo auth with a database and real accounts.

## License

PolyForm Strict 1.0.0 (see `LICENSE`): noncommercial use only, and no changes or redistribution. The code is public so its checks can run, not for reuse.
