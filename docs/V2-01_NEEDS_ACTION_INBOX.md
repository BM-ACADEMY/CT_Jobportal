# V2-01 Admin: needs-action inbox

Status: spec and tasks (30 Nov 2026). Owner decision 7 Nov 2026 (Version 2 admin autopilot): **one list of everything waiting on the admin**, oldest and most overdue first, each item with an owner. Release 7 Dec (set 28 Nov): spec and tasks by Tue 1 Dec, build and test Wed 2 to Fri 4 Dec.

## What we want

1. One page, Admin > Needs action, shows every item that is waiting for an admin, whatever its type.
2. Each item says what it is, how long it has waited (late after 24 h, overdue after 48 h), and who owns it. One tap opens the item itself.
3. Admins see how many items are waiting without opening the page.
4. Reminders, escalation and the 9:00 summary use the same list, so the numbers always match.

## Already in main (checked in the code, 30 Nov)

| Part | Where | Status |
|---|---|---|
| One list from 10 sources: college verifications, support tickets, contact messages, reviews, requests (incl. company proof and student packs), feedback, walk-in drives to approve, accepted advisor ideas, WhatsApp messages, flagged or reported jobs | `server/utils/needsAction.js`, `needsActionLoader.js` | Done |
| Late (24 h) and overdue (48 h) levels, sorted most overdue first; counts for waiting, overdue, late, no owner | `needsAction.js` | Done |
| Page with filter cards, assign an owner, "who gets what" rules | `client/src/pages/admin/NeedsAction.jsx`, `GET/PUT /api/admin/needs-action*` | Done |
| Auto-assign every 15 min, reminders at 24 h, escalation at 48 h, 9:00 daily summary, on/off switch `ADMIN_FOLLOWUP_ENABLED` | `server/cron/adminFollowUp.js` | Done |
| Tests | `server/tests/needsAction.test.js`, `tests/auth/needsActionAssign.test.js` | Done |
| Live check (`docs/AUTOPILOT_CHECK.md`) | Sneha | #1, #2, #6, #7 passed. #3, #4, #5, #8 not done yet |

## Gaps (the work left)

1. **Two kinds of waiting work are missing from the list:** job fairs sent in by companies (`JobFair` status `pending`) and new government notices waiting for Kamar (`GovtNotice` status `new`).
2. **Rows open a list, not the item.** For example, a college row opens all colleges, not that college (`/admin/colleges/:id` exists).
3. **No count outside the page.** The sidebar "Needs action" link has no number. The Dashboard's "Needs action" box counts 6 types with its own code (`adminController.js`), so its number can differ from the inbox's 10 (12 after T1).
4. **Live checks #3, #4, #5 and #8 are not done.**

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Add two sources: `fair` (pending job fairs, link `/admin/job-fairs`) and `govt` (new government notices, link `/admin/govt-jobs`). Add both kinds to the `AdminAssignment` kind list and to `RULE_LABELS` on the page. Extend the test. | `server/utils/needsAction.js`, `server/utils/needsActionLoader.js`, `server/models/AdminAssignment.js`, `client/src/pages/admin/NeedsAction.jsx`, `server/tests/needsAction.test.js` | 1.5 h | Test passes; a test fair and a new notice show in the inbox |
| T2 | Open the item, not the list: college rows go to `/admin/colleges/<id>`. Other types keep their list page until they have a detail page. Test. | `server/utils/needsAction.js`, `server/tests/needsAction.test.js` | 30 min | Tapping a college row opens that college |
| T3 | Sidebar count: small number next to "Needs action" (red when anything is overdue). Loaded when the admin layout opens and every 5 minutes. Admins only. | `client/src/components/common/Sidebar.jsx` (uses the existing `GET /api/admin/needs-action`) | 1 h | Number matches the page; goes down when an item is done |
| T4 | Dashboard box uses the inbox numbers (waiting, overdue, no owner) from `loadNeedsAction`, instead of its own 6 counts. | `server/controllers/adminController.js`, `client/src/pages/admin/Dashboard.jsx` | 1 h | Dashboard and inbox show the same total |
| T5 | Live check (Sneha, Thu 3 to Fri 4 Dec): finish `AUTOPILOT_CHECK.md` #3 reminders, #4 daily summary, #5 failed payment, #8 switch-off; plus a test fair and a govt notice appear (T1), a college row opens the college (T2), the sidebar and dashboard numbers match (T3, T4). Phone and laptop. | `docs/AUTOPILOT_CHECK.md` (tick results) | 2 h | All rows ticked; failures sent to Kamar before 7 Dec |

## Schedule to the 7 Dec release

- Tue 1 Dec: this spec agreed (Kamar).
- Wed 2 Dec: T1, T2.
- Thu 3 Dec: T3, T4; deploy to the server.
- Thu 3 to Fri 4 Dec: T5 live check; fixes the same day.
- Mon 7 Dec: release.

## Not in this item

- New sources beyond fairs and government notices, and detail pages for types that only have a list.
- Changing the 24 h and 48 h times, the 15-minute check or the 9:00 summary.
- Push or WhatsApp alerts for admins (bell and email stay as they are).
- The limited-admin delete problem (separate item in `ROADMAP.md`).
