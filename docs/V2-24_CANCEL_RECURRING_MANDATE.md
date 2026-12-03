# V2-24 Fix: cancelling a recurring-plan mandate must work before college and company plans open

Status: spec and tasks (3 Dec 2026). **Money work: a person (Kamar or Sneha) reviews the code and tests before deploy, and `RECURRING_PLANS_ENABLED` stays off until the live check passes.**

## Why this blocks opening recurring plans

College and company plans renew automatically through a Razorpay subscription (a payment mandate). One-time job seeker and recruiter plans do not use mandates and are unaffected. Until every path that stops or replaces a plan also stops its Razorpay mandate cleanly, opening `RECURRING_PLANS_ENABLED=true` risks charging organizations after they cancel, turn off auto-renew, switch plans, or get a refund.

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| Stop Razorpay mandate first (`razorpay.subscriptions.cancel(id, false)`); ignore already-cancelled/completed errors; clear `razorpaySubscriptionId`, `autoRenewEnabled`, `nextRenewalDate` | `server/utils/cancelRecurring.js` (`cancelRecurringMandates`, `isAlreadyStopped`) | Done (partial — see gaps 1, 3) |
| `POST /api/payments/cancel-plan` calls `cancelRecurringMandates` before moving `User` to Free | `server/controllers/paymentController.js` (`cancelSubscription`) | Done (partial — see gap 3) |
| Unit tests for `cancelSubscription` + `cancelRecurringMandates` | `server/tests/payments/cancelRecurring.test.js` | Done |
| Recurring plans closed gate (`RECURRING_PLANS_ENABLED=true` required) | `server/controllers/paymentController.js` (`recurringPlansOpen`), `recurringGate.test.js`, `recurringSwitch.test.js` | Done |

## Gaps (the work left)

1. **No Cancel button on the College / Company Subscription page.** `PricingCard.jsx` renders "Cancel subscription" only when `onCancel` is passed. `jobseeker/Subscription.jsx` passes it, but `client/src/pages/company/Subscription.jsx` (used by both companies and colleges) does not, so organizations cannot trigger `/api/payments/cancel-plan` from the UI.
2. **Turning Auto-Renewal OFF does not stop the Razorpay mandate.** Toggling Auto-Renewal on `client/src/pages/company/Subscription.jsx` calls `PUT /api/college/me/subscription/auto-renew` (`collegeController.js`) or `PUT /api/company/subscription/auto-renew` (`recruiterController.js`). Both only flip `autoRenewEnabled` in MongoDB and never call Razorpay, so Razorpay keeps charging. Also, once a Razorpay mandate is stopped, toggling the switch back on cannot restart it — the user must subscribe again.
3. **`cancelSubscription` leaves `College` / `Company` tier fields stale and misses `collegeProfile.college`.** `cancelRecurring.js` checks `College.findOne({ tpoUser: user._id })` only (unlike `fulfillRecurringPayment`, which also checks `user.collegeProfile?.college`), and `cancelSubscription` updates `User.subscription` without resetting `College` (`subscriptionTier`, `subscription`, `studentLimit`, `subscriptionExpiry`) or `Company` (`subscription`, `subscriptionExpiry`).
4. **Refunds, plan switches, and Free downgrades leave old mandates running.** `approveRefund` (`paymentController.js`) downgrades `User` to Free without calling `cancelRecurringMandates` or resetting the org doc. Upgrading to a new recurring plan (`fulfillRecurringPayment`) overwrites `razorpaySubscriptionId` without cancelling the old one, and switching to Free (`plan.price === 0` via `verifyPayment` → `fulfillPlanPayment`) never stops the existing mandate.
5. **External cancellations are ignored by the webhook.** `handleRenewalWebhook` (`paymentController.js`) handles `subscription.charged`, `.halted`, and `.pending`, but ignores `subscription.cancelled` and `subscription.completed` (e.g. cancelled in Razorpay Dashboard or a UPI/bank app).

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Fix `cancelRecurringMandates` and `cancelSubscription` org cleanup: check `user.collegeProfile?.college` in `findMandateHolders`; reset `College` / `Company` plan fields to Free when `cancelSubscription` succeeds (matching `downgradeToFreePlan`). Extend test. | `server/utils/cancelRecurring.js`, `server/controllers/paymentController.js`, `server/tests/payments/cancelRecurring.test.js` | 1.5 h | Tests pass; cancelling resets both `User` and `College`/`Company` and finds colleges linked via `collegeProfile` |
| T2 | Make Auto-Renewal OFF stop the Razorpay mandate at cycle end: in `toggleAutoRenew` and `toggleCompanyAutoRenew`, when `autoRenewEnabled === false` and `razorpaySubscriptionId` exists, call `razorpay.subscriptions.cancel(id, true)` FIRST (return 502 and change nothing if Razorpay refuses), then clear `razorpaySubscriptionId`, `autoRenewEnabled: false`, `nextRenewalDate: null`. Reject turning `autoRenewEnabled` back to `true` when there is no active mandate. Test. | `server/controllers/collegeController.js`, `server/controllers/recruiterController.js`, `server/utils/cancelRecurring.js`, `server/tests/payments/cancelRecurring.test.js` | 1.5 h | Tests pass; toggling off calls `subscriptions.cancel(id, true)` and keeps the paid period active until expiry |
| T3 | College / Company Subscription UI: pass `onCancel` + `ConfirmDialog` in `company/Subscription.jsx` calling `POST /api/payments/cancel-plan`; confirm before turning Auto-Renewal off ("Your plan stays active until expiry and will not renew again"); when `autoRenew` is false and mandate is stopped, hide or lock re-enabling with a plain note to pick a plan to renew; show server error toasts. Check phone layout. | `client/src/pages/company/Subscription.jsx` | 1.5 h | Company and college users can turn off auto-renew or cancel immediately on mobile and desktop with clear confirmation |
| T4 | Stop old mandates on refund, plan switch, and Free downgrade: call `cancelRecurringMandates` + org downgrade in `approveRefund` for plan payments; cancel any prior `razorpaySubscriptionId` (different from the new one) in `fulfillRecurringPayment` and `fulfillPlanPayment` (when switching to Free). Test. | `server/controllers/paymentController.js`, `server/utils/paymentFulfillment.js`, `server/tests/payments/` | 1.5 h | Tests pass; refund, upgrade, and Free switch leave at most one active mandate at Razorpay |
| T5 | Handle `subscription.cancelled` and `subscription.completed` in `handleRenewalWebhook`: clear `razorpaySubscriptionId`, `autoRenewEnabled: false`, `nextRenewalDate: null` on the `College` or `Company` (and `user.autoRenew = false`), log an idempotent `RenewalLog`, and email the contact. Extend webhook tests. | `server/controllers/paymentController.js`, `server/tests/payments/webhook.test.js` | 1 h | Webhook test passes; redelivered events are ignored safely |
| T6 | Money review (Kamar or Sneha): review T1–T5 code and confirm `cancel_at_cycle_end` (`true` for auto-renew off, `false` for immediate cancel) and UI wording before deploy. Repo rule: no push to main without review. | Pull request | 30 min | Reviewer approves |
| T7 | Live check in Razorpay **test** mode (Sneha, before setting `RECURRING_PLANS_ENABLED=true`): for both College and Company, test subscribe → turn off auto-renew → immediate cancel → upgrade/switch → refund → Razorpay Dashboard cancel webhook. Tick rows in `docs/FULL_TEST_SHEET.md`. | `docs/FULL_TEST_SHEET.md` | 1.5 h | All rows pass; Kamar signs off on opening `RECURRING_PLANS_ENABLED=true` |

## Not in this item

- Changing plan prices, GST (18%), or Razorpay account settings (repo rule).
- Turning `RECURRING_PLANS_ENABLED=true` on in production `.env` (only done after T6 + T7 pass and Kamar approves; at that point also update `server/utils/paymentCheck.js` and the stale comment in `server/controllers/paymentController.js`).
- One-time job seeker and recruiter plans (no Razorpay mandate).
