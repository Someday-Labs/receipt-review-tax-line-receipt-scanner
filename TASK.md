# Task: Receipt Review: Tax-Line Receipt Scanner

A small web app where a US freelancer uploads a receipt image, reviews fake AI-extracted vendor, date, total and Schedule C category, saves it, and exports a CSV with totals per tax line. Extraction is faked behind a seam so the review-first flow can be judged.

## Build
1. Set up a TypeScript Node web app with a simple server, minimal dependencies, and one start command
2. Define a Schedule C category list and a receipt data model (vendor, date, total, category, business reason, business or personal)
3. Add an extractor interface with a fake implementation that returns deterministic sample fields based on the uploaded file name or content hash
4. Build the upload page accepting an image or PDF, with a camera-capture input for phone browsers
5. Build the review screen with every field editable, a business reason field, a business/personal toggle, and an explicit Save button (no auto-save)
6. Add simple username and password login with per-user receipts stored in a local JSON file
7. Build the receipt list with filters by year and category
8. Add CSV export of saved business receipts plus totals per Schedule C line
9. Show a visible disclaimer that suggestions are not tax advice
10. Write tests for the fake extractor, CSV totals, and year/category filtering

## Include
- Extractor seam named ReceiptExtractor with FakeExtractor as the only implementation, documented in the README
- Seed sample two demo users each with a few saved receipts across several years and categories
- Schedule C lines such as Advertising, Office expense, Meals, Travel, Supplies, Utilities, Other
- CSV columns: date, vendor, amount, Schedule C line, business reason, plus a totals section per line
- Personal receipts are excluded from CSV totals
- Receipts saved by one user are never visible to another user
- One command to run the app and one command to run tests, both in the README
- An .env.example listing any environment variables, such as the session secret and port

## Out of scope
- Calling any real vision AI model or external service
- Bill and payment tracking
- QuickBooks, Xero or Gmail integration
- Line-item extraction and foreign currency
- Countries other than the US
- Mileage, warranty reminders and native mobile apps
- Real image storage, password reset, OAuth or production-grade auth
- Deployment and payments

## Acceptance checks
- The test suite passes with the documented test command
- The app starts with the one documented command and a demo user can log in
- Uploading a file shows a review screen with prefilled fake fields that are all editable, and nothing is saved until Save is clicked
- The saved receipt list can be filtered by year and by category
- Exporting the CSV downloads a file with rows and correct totals per Schedule C line, excluding personal receipts
- A second user cannot see the first user's receipts

_Written by the Build Planner (plan.task/1) from the proposal for 2026-12-14-smart-receipt-scanner-where._
