# V2-11 Sponsored jobs: Rs 199 / 399 / 699 for 7 / 15 / 30 days

Status: spec and tasks (2 Dec 2026). Release 7 Dec (set 28 Nov): build and test Wed 2 to Fri 4 Dec. **Money work: a person (Kamar or Sneha) reviews the code and the prices before deploy.**

## Owner rules

- A per-job add-on: **Rs 199 for 7 days, Rs 399 for 15 days, Rs 699 for 30 days.**
- **At most 5 sponsored jobs at once.**
- The Priority plan pins **at most 3** jobs on top of page one.
- **No free sponsored days in any plan.**
- **CoreTalents gets no free slots**: it pays like every other company.

## Already in main (checked in the code, 2 Dec)

| Part | Where | Status |
|---|---|---|
| Three add-on keys `sponsoredJob7`, `sponsoredJob15`, `sponsoredJob30` (7, 15, 30 days); bought through the normal add-on payment (Razorpay) | `server/utils/sponsorAddon.js`, Admin > Pay-per | Done; **prices are whatever the admin types in** |
| Company picks a live job: "Sponsor this job" in My Jobs uses one pack; no pack opens the add-ons page | `client/src/pages/company/MyJobs.jsx`, `POST /api/jobs/:id/sponsor-addon` | Done |
| Only live jobs of verified companies; jobs with unchecked scam flags cannot be sponsored | `server/utils/jobPromotion.js` (`checkSponsor`), `sponsorAddon.js` | Done |
| Max 5 at once: a 6th is refused (the pack is not used up) and the list shows only 5 | `MAX_SPONSORED = 5` in `jobPromotion.js` | Done, tested |
| Priority plan: at most 3 pinned on top | `MAX_PRIORITY_TOP = 3`, `pinPriority` in `jobController.js` | Done, tested |
| Ends by itself on the end date; "Sponsored until" tag in My Jobs | `sponsoredUntil` | Done |
| Plans have no sponsored-days field | `server/models/Subscription.js`, `config/seedSubscriptions.js` | Done (nothing to remove) |
| Admin can sponsor by hand after a UPI or bank payment, recorded in revenue | `POST /api/admin/jobs/:id/sponsor`, `SponsorPayment` | Done, **but see gap 2** |

## Gaps (the work left)

1. **Prices are not set.** The three add-ons must exist in Admin > Pay-per at 199, 399 and 699. Nothing in the code checks this. Kamar to confirm whether the prices include GST (18%).
2. **Free sponsoring is possible by hand.** The admin "Sponsor" accepts any 1 to 30 days and the amount is optional, so a job (CoreTalents or any other) can be sponsored for free or for odd days.
3. **A company can pay when all 5 slots are full.** It finds out only after buying; the pack waits unused.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Set the prices (Sneha, after Kamar confirms GST): in Admin > Pay-per create or fix the three add-ons with keys `sponsoredJob7`, `sponsoredJob15`, `sponsoredJob30`, prices 199, 399, 699, names "Sponsored job: 7 days" and so on. No code change; no plan prices touched. | Admin panel only | 30 min | The add-ons page shows exactly these three prices |
| T2 | No free sponsoring: the admin "Sponsor" allows only 7, 15 or 30 days and needs the amount received, at least the price for those days (199 / 399 / 699). Applies to every company, CoreTalents included. Prices kept in one place (`SPONSOR_PRICES` in `sponsorAddon.js`). Test. | `server/utils/sponsorAddon.js`, `server/utils/jobPromotion.js`, `server/tests/jobPromotion.test.js` | 1 h | Test passes; 10 days or no amount is refused |
| T3 | Slots before paying: `GET /api/jobs/sponsor-slots` returns `{ used, max: 5, nextFree }`. The add-ons page and "Sponsor this job" show "2 of 5 sponsored slots free"; when none are free, the buy button for sponsored add-ons is off with "All 5 slots are taken. The next one frees on <date>." Test. | `server/controllers/jobPromotionController.js`, `server/routes/job.js`, `client/src/pages/shared/PayPerFeatures.jsx`, `client/src/pages/company/MyJobs.jsx`, test | 1.5 h | Test passes; with 5 test sponsorships the buy button is off |
| T4 | Lock the owner rules in tests: plans never carry sponsored days (fails if a plan or seed gains a sponsor field), max 5, Priority pins 3, prices 199 / 399 / 699. | `server/tests/sponsoredAddon.test.js` | 30 min | Tests pass and name each owner rule |
| T5 | Money review (Kamar or Sneha): read the T2 to T4 changes and check the three prices before deploy. Repo rule: no push to main without review. | Pull request | 30 min | Reviewer approves |
| T6 | Live check (Sneha, Razorpay **test** mode): buy the 7-day add-on, sponsor a job (top of Jobs with the Sponsored label), try a 6th sponsorship (refused, pack kept), admin "Sponsor" with no amount (refused), CoreTalents job gets no free slot. Add rows to `docs/FULL_TEST_SHEET.md`. | test sheet | 1 h | All rows pass |

## Schedule to the 7 Dec release

- Wed 2 Dec: Kamar confirms GST on the prices; T2, T4.
- Thu 3 Dec: T3; T5 review; T1 prices set.
- Fri 4 Dec: deploy; T6 live check.
- Mon 7 Dec: release.

## Not in this item

- Changing plan prices, GST rate or the Razorpay setup (repo rule).
- Sponsored internships or job fairs (the home page spot is a separate add-on).
- Refunds when a sponsored job is closed early (the days run on).
- Choosing the position among the 5 (newest sponsorship first, as today).
