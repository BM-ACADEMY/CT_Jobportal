# V2-02 Admin: auto-assign requests and tasks to team members

Status: T1 to T5 built and tested 1 Dec 2026 (tests pass; not yet deployed). T6 live check left (Sneha). Version 2 admin autopilot. Release 7 Dec (set 28 Nov): build and test Wed 2 to Fri 4 Dec. Builds on V2-01 (the needs-action inbox, `docs/V2-01_NEEDS_ACTION_INBOX.md`).

## What we want

1. Every new item waiting in Needs action goes to the right team member by itself, without the admin picking each one.
2. It only goes to someone who can actually open and finish it (their staff permissions).
3. Different kinds of requests go to different people: counselling to the counsellor, company proof to the admin, and so on.
4. Team members see a short "My items" list when they log in, not only bell reminders.
5. When someone leaves the team, their open items go back to "No owner" and get reassigned.

## Already in main (checked in the code, 1 Dec)

| Part | Where | Status |
|---|---|---|
| Rules: "new items of this type go to this person", one person per type | `server/models/AdminRoutingRule.js`, `PUT /api/admin/needs-action/rules` | Done |
| Every 15 min, items with no owner are assigned by the rules; manual assign on the page | `server/cron/adminFollowUp.js`, `server/utils/adminFollowUp.js` (`planAutoAssign`) | Done |
| Owner reminded at 24 h; Super Admin at 48 h; switch `ADMIN_FOLLOWUP_ENABLED` | same | Done |
| A new request alerts its owner straight away | `server/utils/requestOwnerAlert.js` | Done |
| Staff roles and permissions: Support (tickets), Counsellor (requests), College verifier (colleges), Sales (WhatsApp) | `client/src/config/staffPermissions.js`, `server/config/staffPermissions.js` | Done |
| Live check #2 (counselling request auto-assigned) | `docs/AUTOPILOT_CHECK.md` | Passed |

## Gaps (the work left)

1. **Wrong person can be chosen.** The owner list offers every staff member for every type. A Sales person can be made owner of reviews, which they cannot open.
2. **All requests go to one person.** Counselling, help requests, company proof, student packs and college calls share the one "request" rule.
3. **The rules box covers 7 of 10 types.** Feedback, walk-in drives and advisor ideas cannot get a rule on the page (the server allows them).
4. **Staff cannot see their items.** Needs action is admin-only. Staff only get bell messages.
5. **Removed staff keep items.** Removing a staff member turns them back into a job seeker, but their rules and open items still point to them, so new items and reminders keep going to that person.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Right people only: a map of type to permission (`college` colleges_view, `ticket` tickets_view, `request` requests_view, `whatsapp` whatsapp_inbox; all other types admins only). The owners list is given per type, and assign and rule saves are refused (400) for someone without the permission. Test. | `server/controllers/needsActionController.js`, `server/config/staffPermissions.js`, new test | 1.5 h | Test passes; a Sales user cannot be made owner of a review |
| T2 | Rules per request kind: a rule can be `request:counselling`, `request:company_proof` and so on. Auto-assign and the new-request alert try the request kind first, then the general `request` rule. Each request item carries its kind. Test. | `server/utils/needsAction.js`, `server/utils/adminFollowUp.js`, `server/utils/requestOwnerAlert.js`, `server/models/AdminRoutingRule.js`, `needsActionController.js` (`KINDS` check), tests | 2 h | A counselling request goes to the counsellor and a company proof request to the admin |
| T3 | Rules box on the page: all types (add feedback, walk-in drives, advisor ideas), the request kinds from T2 as their own rows, and only the right people in each list (from T1). Works at phone width. | `client/src/pages/admin/NeedsAction.jsx` | 1 h | Every type can be given a person; lists show only people who can do it |
| T4 | Removed staff: when staff are removed, delete their rules and their open assignments (items go back to "No owner"; the next 15-minute run reassigns them). Auto-assign also skips a rule whose owner is no longer staff. Test. | `server/controllers/staffController.js` (`removeStaff`), `server/utils/adminFollowUp.js`, test | 1 h | After removing a test staff member their items show "No owner", then go to the rule's new person |
| T5 | "My items" for staff: `GET /api/admin/needs-action/mine` (admin or staff, placed before the admin-only gate) returns the needs-action items owned by the caller. The staff home `/subadmin` lists them (type, title, how long waiting, open link), oldest first. | `server/routes/adminRoutes.js`, `needsActionController.js`, `client/src/pages/subadmin/Dashboard.jsx` | 1.5 h | A counsellor logs in and sees their requests on a phone |
| T6 | Live check (Sneha, Fri 4 Dec): with one Counsellor and one Support test staff: a counselling request and a ticket each go to the right person within 15 min; Sales cannot be picked for a review; each person sees their items on the staff home; remove one and check their items move. Tick in `docs/AUTOPILOT_CHECK.md`. | `docs/AUTOPILOT_CHECK.md` | 1.5 h | All rows pass on the live site |

## Schedule to the 7 Dec release

- Tue 1 Dec: this spec agreed (Kamar).
- Wed 2 Dec: T1, T2 (after V2-01 T1, which adds job fairs and government notices as types).
- Thu 3 Dec: T3, T4, T5; deploy.
- Fri 4 Dec: T6 live check; fixes the same day.
- Mon 7 Dec: release.

## Not in this item

- Sharing one type between several people (taking turns, or by workload). One person per type, or per request kind, for now. Ask Kamar if this is needed later.
- Holidays or "away" status for staff.
- New staff permissions (for reviews, feedback, drives and so on); those stay with admins.
- The request "assignedTo" for counsellors and recruiters inside Admin > Requests (a separate, existing step after the admin owner).
