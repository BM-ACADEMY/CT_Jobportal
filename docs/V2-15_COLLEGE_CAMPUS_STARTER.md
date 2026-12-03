# V2-15 College plan: Campus Starter ₹4,999 and +250 student add-on (max 2 packs); custom requests go to the team

Status: spec and tasks (3 Dec 2026). Owner decisions 10 Nov 2026: colleges are the main revenue segment; a **Campus Starter** plan at ₹4,999 (+18% GST); a **+250 student add-on pack** at ₹4,999 (+18% GST), **max 2 packs** per college; a college that wants something customised contacts us and the team calls back. **Money work: a person (Kamar or Sneha) reviews the code and tests before deploy. No price, GST or Razorpay setting changes in this item.**

## How the numbers add up (as built)

| College has | Student capacity | Cost (before GST) |
|---|---|---|
| Campus Free | 100 | 0 |
| Campus Starter (1 year) | 350 | 4,999 |
| Starter + 1 pack | 600 | 9,998 |
| Starter + 2 packs (the most) | 850 | 14,997 |
| Campus Lite (for comparison) | 1,000 plus reports, drive invites, co-branding | 14,999 |

Each pack lasts 365 days from the day the team records it, separately from the plan's renewal date. Beyond 2 packs the college is told a bigger plan is better value.

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| Campus Starter plan: ₹4,999, yearly, capacity 350, none of the paid-only perks, left out of the tier map so limits still treat it as Free | `server/scripts/seedCampusPlans.js`, `server/utils/paymentFulfillment.js`, `server/tests/campusStarter.test.js` | Done |
| A bigger-tier college that buys Starter keeps its bigger capacity (`Math.max`) | `paymentFulfillment.js` | Done (see gap 2) |
| Pack rules: 250 students, ₹4,999, max 2, 365 days, expired packs stop counting | `server/config/collegePack.js`, `server/utils/collegePack.js`, `collegePack.test.js` | Done |
| College asks for a pack from the dashboard (one open request at a time, 24 h call-back alert); Super Admin records the payment by hand, amount worked out on the server with GST, double-tap blocked | `server/controllers/collegePackController.js`, `college/Dashboard.jsx`, `admin/CollegeKycDetails.jsx`, `packSafety.test.js` | Done |
| One-page quotes with GST for any paid plan and for 1 or 2 packs | `PlanQuotes.jsx`, `collegePackController.js`, `collegeQuote.test.js` | Done |
| "Customised plan" request: `POST /api/college/me/upgrade-call` with interest `custom`, alert to Super Admins and the request owner, shown in Needs-action | `collegePackController.js`, `PlanQuotes.jsx`, `Dashboard.jsx`, `NeedsAction.jsx` | Done (see gap 3) |

## Gaps (the work left)

1. **Starter cannot be bought online yet.** All college and company plans stay closed until `RECURRING_PLANS_ENABLED=true` (`paymentController.js`), and that waits for V2-24 (cancel mandate). Packs and custom requests work today because the team records packs by hand.
2. **A college on a bigger plan can buy Starter by mistake.** Nothing blocks a Lite, Pro or Elite college from buying the cheaper Starter. It keeps its bigger tier and capacity, but the plan record, the renewal price and the Razorpay mandate id are replaced by Starter's (the old mandate may keep charging: V2-24 gap 4).
3. **The custom request tells the team almost nothing.** Both buttons (`PlanQuotes.jsx`, `Dashboard.jsx`) send only `interest: custom`, with no note and no student count. Admin lists label every `college_upgrade` request "College Near Limit", also for a custom request from a college that is not near its limit.
4. **Not sure Starter is in the live plan list.** Starter is created only by running the seed script, which also rewrites Free, Lite, Pro and Elite. Running the whole script on the live site could overwrite prices an admin edited. We do not look at the live database from here; Sneha checks the Plans page in the admin panel.
5. **Tests read source text only.** `campusStarter.test.js` never runs a purchase, so capacity 350, the tier staying Free and GST ₹5,898.82 are not proved by running code.

## Decisions (defaults used if Kamar gives no other answer)

- **E1. Packs stay recorded by hand** after the team confirms UPI or bank payment (as built and reviewed by a person). Default: yes. Paying for packs by Razorpay is a bigger money change and is not in this item.
- **E2. Starter is only for Free or Starter colleges.** A college on Lite, Pro or Elite is told "You are already on a bigger plan" (T1). Default: yes.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Block Starter for colleges on a paid tier (E2): refuse in order creation and again in payment fulfilment, with a plain message. Test. Money work. | `server/controllers/paymentController.js`, `server/utils/paymentFulfillment.js`, `server/tests/payments/` | 1.5 h | A Lite college cannot start a Starter payment; a Free or Starter college can |
| T2 | Safe Starter seed: a separate script that creates or updates only Campus Starter and never touches the other plans. Test that it names only Starter. | new `server/scripts/seedCampusStarter.js`, `campusStarter.test.js` | 1 h | Running it leaves Free, Lite, Pro and Elite unchanged |
| T3 | Better custom request: optional "How many students, and what do you need?" box (300 characters) on both buttons; the note is saved with the request; admin lists show "Customised plan" for `custom` instead of "Near Limit". Check on a phone. | `client/src/components/college/PlanQuotes.jsx`, `client/src/pages/college/Dashboard.jsx`, `server/controllers/collegePackController.js`, `client/src/pages/admin/ManageRequests.jsx` | 2 h | The team sees the college's need and number; label is right |
| T4 | Run-the-code tests: Free college buying Starter gets capacity 350 and tier stays `campus_free`; Lite college keeps 1,000; GST total ₹5,898.82; Starter plus 2 packs gives 850 and a 3rd pack is refused. | `server/tests/payments/` or `server/tests/collegePack.test.js` | 1.5 h | Tests pass |
| T5 | Money review (Kamar or Sneha): T1, T2, T4 code and the wording of the messages. Repo rule: no push to main without review. | Pull request | 30 min | Reviewer approves |
| T6 | Live check (Sneha), **after V2-24 is done and only in Razorpay test mode**: Starter purchase (capacity 350, GST total), Starter shown on the Plans page, pack request then recorded then 600, 3rd pack refused, custom request reaches Needs-action with the note, quotes download. Tick rows in `docs/FULL_TEST_SHEET.md`. | `docs/FULL_TEST_SHEET.md` | 1.5 h | All rows pass; Kamar signs off |

Order: T1, T2, T4, T3, T5. T6 waits for V2-24 T7. Until `RECURRING_PLANS_ENABLED=true`, Starter stays closed, and packs and custom requests keep working by hand.

## Not in this item

- Prices, GST (18%), Razorpay account settings, `RECURRING_PLANS_ENABLED` (owner and V2-24 decide).
- Paying for packs online, more than 2 packs, or changing Lite, Pro and Elite.
- Running the full seed script on the live site.
- Deploying: Sneha merges and deploys after review.
