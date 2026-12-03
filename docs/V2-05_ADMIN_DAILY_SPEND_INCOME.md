# V2-05 Admin: daily spend and income page for the owner

Status: spec and tasks (3 Dec 2026). Owner ask: **one simple page with money in and out per day.** The page is already in main. This spec lists only what is still missing. Read-only money views plus one small refund record. No price, GST or Razorpay change.

## What the owner sees today (as built)

Admin > Money > **Spend and income** (`/admin/spend`, Super Admin only):

1. Six boxes for the last 7 to 90 days: received from customers, GST in it (to pay), money in before GST, spent, Razorpay fees (estimate), net profit after all spend.
2. **By day** table: In, Spent, Razorpay fee, Net per day (newest first).
3. Marketing budget bar (Rs 35,000 for 90 days): spent, left, per-day burn, run-out date, red at 80%.
4. Form to add spend (date, type, amount, note, source). A wrong entry is voided, never edited or deleted.
5. Money in = online Razorpay payments plus money paid by hand (drive plans and add-ons, sponsored jobs, college packs).

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| Day-by-day numbers, GST on its own, fee estimate, budget burn | `server/utils/spendSummary.js`, `spendSummary.test.js` | Done |
| Endpoint, add spend, void spend | `server/controllers/spendController.js`, `adminRoutes.js` (`/admin/spend`), `auth/spendEntries.test.js` | Done |
| Paid-by-hand money counted | `server/utils/manualIncome.js`, `manualIncome.test.js` | Done |
| The page, sidebar link, Super Admin route | `client/src/pages/admin/SpendIncome.jsx`, `Sidebar.jsx`, `AppRoutes.jsx` | Done |
| Daily summary email uses the budget numbers | `server/cron/adminFollowUp.js` | Done |

## Gaps (the work left)

1. **Refunds disappear from history.** Only payments with status `completed` count as money in. When a payment is refunded, it drops out of the day it was paid, so old days change and the day the money went back shows nothing. The Payment record has no refund date.
2. **No "why" for a day.** The server already adds up spend by type per day (`byLine`) but the page never shows it. Money in has no split (online, by hand, sponsored, packs), so the owner cannot tap a day and see what made it.
3. **No total by month and no download.** Only "last N days". The owner cannot see "November" in one number, or give the sheet to the accountant.
4. **The table is hard to read on a phone.** Five columns scroll sideways, today is not marked, and the Razorpay fee column is shown at the same weight as money.
5. **Tests cover the maths, not the endpoint.** Nothing tests `getSpend` (paid-by-hand rows joined in, 90-day cap, refunds).

## Decisions (defaults used if Kamar gives no other answer)

- **J1. Refunds show as money out on the day they were refunded**, and the original payment stays as money in on its own day, so no past day changes. Default: yes.
- **J2. Refund date** is a new `refundedAt` on the Payment record, set when the refund is approved. Older refunds use `updatedAt`. Default: yes.
- **J3. Months are calendar months in India time**, with a month picker next to the day picker. Default: yes.
- **J4. Download is CSV, one row per day**, Super Admin only. Default: yes.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Refund record: set `refundedAt` when an admin approves a refund (no other change to the refund flow). Money work: Sneha or Kamar reviews before deploy. | `server/models/Payment.js`, `server/controllers/paymentController.js` (refund approval only) | 1 h | New refunds have a date; existing flow unchanged |
| T2 | Summary logic: add a `refunded` number per day and in totals; net = money in, minus refunds, fee and spend; add `inBySource` (online, by hand, sponsored, packs) per day. Pure functions. | `server/utils/spendSummary.js`, `server/controllers/spendController.js` (query refunded payments) | 2 h | Refund day shows the refund; past days do not change |
| T3 | Tap a day to open a small panel: money in by source, spend by type, refunds. Add a Refunded box. Mark today. On a phone show Day, In, Out, Net first and keep Fee inside the panel. | `client/src/pages/admin/SpendIncome.jsx` | 2 h | Phone check at 360 px; tapping a day shows its parts |
| T4 | Month view and CSV: month picker (J3) and "Download CSV" (J4), built from the same summary. | `spendController.js`, `SpendIncome.jsx` | 2 h | November total matches the sum of its days; CSV opens in Excel |
| T5 | Run-the-code tests: refund on its own day, past days unchanged, by-hand and sponsored money counted, 90-day cap, month total, CSV row count. | `server/tests/` | 1.5 h | Tests pass |
| T6 | Live check (Sneha): add 2 spend entries, one refund test and one by-hand payment; compare the page to Razorpay and the sheet; phone check. Tick rows in `docs/FULL_TEST_SHEET.md`. | `docs/FULL_TEST_SHEET.md` | 45 min | Totals match; Kamar signs off |

Order: T1, T2, T5, T3, T4, T6. T1 and T2 touch money numbers, so a person reviews them before deploy.

## Not in this item

- Prices, GST rate, Razorpay settings, or changing the 35,000 budget.
- Editing or deleting spend entries (a wrong one is still voided).
- Accounting reports, GST filing, or bank matching.
- Other roles: the page stays Super Admin only.
- Deploying: Sneha merges and deploys after review (repo rule: no push to main without review).
