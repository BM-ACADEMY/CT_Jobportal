# V2-07 Admin user view: plan, days left and feature use, plus who to contact for BM Academy courses or premium

Status: spec and tasks (3 Dec 2026). Owner decision 12 Nov 2026: **the admin should see each user's plan, days left and feature usage, with hints on who to contact to sell BM Academy courses or premium.** Read-only views and call lists. No plan, price or payment change here.

## What the admin sees today (as built)

1. **One person:** Admin > Users > open a person shows the **Plan and usage** card (`client/src/components/admin/UserUsageCard.jsx`, data from `GET /api/admin/users/:id/usage`): plan name, Paid, Free, Expired or No plan, end date and days left, auto-renew, "given by our team" when there is no payment, usage from the plan, features bought separately, free AI tools in the last 30 days, skill tests, applications, jobs posted and received, recent payments, and a **"Worth a call"** line.
2. **"Worth a call" rules** (`server/utils/userUsage.js`, `suggestFor`): plan ended, ask to renew; free recruiter posting jobs, offer a paid plan; job seeker who did not pass a skill test, offer a BM Academy course; scored 70% or more, offer premium; used the free AI tools 5 or more times in 30 days, offer premium.
3. **BM Academy and CoreTalents lead lists** (`Admin > Brand leads`, Super Admin only): only people who **agreed at sign-up to be contacted**, best leads first, one-tap WhatsApp and call, status and follow-up date, CSV (`server/controllers/brandLeadController.js`, `server/utils/brandLeads.js`).

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| Plan summary, days left, feature rows, suggestion rules | `server/utils/userUsage.js`, `userUsage.test.js`, `usageSuggestions.test.js` | Done |
| Usage endpoint and card on the user page | `server/controllers/adminUserUsageController.js`, `UserUsageCard.jsx`, `UserProfile.jsx` | Done |
| Lead lists with consent, reasons, scores, status, follow-up, CSV | `brandLeadController.js`, `brandLeads.js`, `admin/BrandLeads.jsx`, `brandLeads.test.js` | Done |

## Gaps (the work left)

1. **The user list shows no plan or days left.** `ManageUsers.jsx` has no plan column and no filter. To find who is ending soon or expired, the admin must open people one by one. (The list endpoint already returns the plan fields, so no extra database work is needed. It also sends them to staff who only have "users view", even though the card hides them from staff, so T1 removes them for staff.)
2. **There is no "who to call for premium" list.** The premium hints exist only one person at a time on the card. Brand leads cover BM Academy and CoreTalents, not premium or renewals.
3. **The card's BM Academy hint ignores consent.** "Offer a BM Academy course" shows even for a person who did **not** agree to be contacted by BM Academy, which the lead list correctly respects (owner decision 9 Nov). The card does not say whether they agreed.
4. **Tests cover the rules, not the screens.** There is no test for a list filter or a premium call list.

## Decisions (defaults used if Kamar gives no other answer)

- **I1. Premium call list skips people who opted out of marketing** (`emailPrefs.marketingOptOut`). BM Academy contact stays consent-only. Default: yes.
- **I2. Same numbers as today:** passed 70% or more, 5 or more free AI uses in 30 days, plan ending in 7 days. Default: keep.
- **I3. Super Admin only,** same as the Plan and usage card. Staff with only "users view" do not see plan, days left or call lists. Default: yes.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Plan in the user list: for Super Admin, add a plan chip (Paid, Free, Expired) and "N days left" to each row, and a filter "Ending in 7 days / Expired / Paid" (server filter on `subscriptionExpiry`, so pages stay correct). Use the existing `planSummary`. Plan fields are removed from the list response for staff. Phone layout check. | `server/controllers/adminController.js` (`getUsers`), `client/src/pages/admin/ManageUsers.jsx` | 2 h | Admin finds everyone ending in 7 days in one click; staff see no plan data |
| T2 | Premium call list: new tab "Premium" in Admin > Brand leads (or a small page) listing job seekers and recruiters with the reason from `suggestFor` (renew, passed 70%+, heavy free AI use, free recruiter posting jobs), skipping marketing opt-outs, newest 200, with name, phone and a link to the user page. Super Admin only. | `server/controllers/brandLeadController.js` or new controller, `server/utils/userUsage.js` (reuse), `admin/BrandLeads.jsx` | 2 h | The list shows reason and contact for each person; opted-out people are missing |
| T3 | Consent label on the card: show "Agreed to hear from BM Academy: Yes / No" next to the hint; when No, the BM Academy hint says "has not agreed, do not contact for BM Academy". | `adminUserUsageController.js`, `UserUsageCard.jsx` | 45 min | The card never suggests a BM Academy call for a person who has not agreed |
| T4 | Run-the-code tests: list filter (ending 7 days, expired, paid, free), staff get no plan data, premium list skips opt-outs, consent label. | `server/tests/` | 1.5 h | Tests pass |
| T5 | Live check (Sneha), with 4 test accounts (free, paid, expired, given by admin): list and card agree on plan and days left; filters work on a phone; premium list; consent label. Tick rows in `docs/FULL_TEST_SHEET.md`. | `docs/FULL_TEST_SHEET.md` | 45 min | All rows pass; Kamar signs off |

Order: T1, T3, T2, T4, T5. No database change and no money code.

## Not in this item

- Sending messages automatically: the lists only show who to contact; nothing is sent to anyone.
- Changing who agreed to be contacted, or the consent wording at sign-up.
- Plans, prices, GST, Razorpay.
- Per-feature usage columns in the list (the card already shows them for one person).
- Deploying: Sneha merges and deploys after review (repo rule: no push to main without review).
