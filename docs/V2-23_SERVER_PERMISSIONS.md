# V2-23 Fix: staff (subadmin) and team permissions enforced on the server

Status: spec and tasks (7 Dec 2026); owner decision on existing access recorded 7 Dec. From the known gaps in the handover notes. **Security work: a person reviews the code before it is merged.**

## Finding: both handover gaps are already fixed in main

Checked in the code on 7 Dec:

| Handover gap | What main has now | Where |
|---|---|---|
| "Subadmin is only a stub" | Staff accounts (role `subadmin`) with roles Support, Counsellor, College verifier, Sales and per-person permissions, set by the Super Admin in Admin > Staff. The server checks each permission (`requireAdminOr`) on tickets, users (read-only), requests (counselling kinds only), colleges and the WhatsApp inbox; everything else stays admin-only. Staff home lists their areas and "My items". | `server/config/staffPermissions.js`, `server/middlewares/staffPermission.js`, 19 gates in `routes/adminRoutes.js`, `collegeRoutes.js`, `requests.js`, `ticketRoutes.js`; `docs/STAFF_ROLES.md`; test `tests/auth/staffRoles.test.js` |
| "Team-permission checks happen only in the browser" | `requireTeamPermission` on every company API behind the 10 team pages (post job, my jobs, candidate search, messages, ATS, analytics, bulk messaging, bulk applicant management, interviews, AI matching): 32 gates. Team management (invite, permissions, seats, remove) is owner-only. | `server/config/teamPermissions.js`, `server/middlewares/teamPermission.js`, `routes/job.js`, `application.js`, `messageRoutes.js`, `interviewRoutes.js`; `docs/TEAM_PERMISSIONS.md`; test `tests/auth/teamPermissions.test.js` |

So the handover notes are out of date on these two points.

## Gaps still open

1. **Walk-in drives and job fairs have no permission.** Any recruiter in a company team (even one given only "Messages") can create a public walk-in drive, email job seekers about it, ask for paid add-ons, send a job fair and ask for a fair stall (`routes/drives.js`, `routes/jobFairs.js`). The browser shows these menu items to every team recruiter too, so this is not a browser-only check, but nothing limits it anywhere.
2. **Free drives are counted per person, not per company.** The monthly free walk-in drive allowance counts drives by organiser (`walkInDriveController.js`), so a company with 5 team recruiters gets 5 free drives a month.
3. **Live server not confirmed.** On 22 Nov a Limited admin could delete a job on the live site although main refuses it (still open in `ROADMAP.md`). The same could be true of the team and staff gates if the server runs older code.
4. **Org employees** (`org_employee`) have no permission picker by design. Left as is unless Kamar wants them limited.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | New team permission `walk_in_drives` ("Walk-in Drives and Job Fairs"): add to both permission lists (the existing test checks they match), gate the company drive routes and the job fair submit and stall routes for team-managed recruiters, and show it in the invite and "Manage permissions" picker. New invites start without it; existing team members keep their access through T1b (owner decision 7 Dec). Test. | `server/config/teamPermissions.js`, `client/src/config/teamPermissions.js`, `server/routes/drives.js`, `server/routes/jobFairs.js`, `server/tests/auth/teamPermissions.test.js` | 1.5 h | A team recruiter without the tick gets 403 on `POST /api/drives`; with it, it works; owners unaffected |
| T1b | Keep existing access: a one-time script that adds `walk_in_drives` to every team recruiter who exists when T1 goes live. Dry run by default (prints the count), `--apply` writes. Database work: run by hand on the live server (Sneha), straight after the T1 deploy. Test for the script's filter. | `server/scripts/grantWalkInDrives.js` (new), test | 45 min | Dry run count matches the team recruiters; after `--apply` an existing team recruiter can still create a drive |
| T2 | Free drives per company: when the organiser belongs to a company, count the month's free drives across everyone in that company. Solo recruiters keep their own count. Test. | `server/controllers/walkInDriveController.js`, test | 1 h | Test passes: a second team member gets the paid quote once the company's free drive is used |
| T3 | Menu: hide Walk-in Drives and Send a Job Fair for team recruiters without the T1 permission (mirrors the server; the page route also bounces them). | `client/src/config/teamPermissions.js` (routes for the key), `client/src/components/common/Sidebar.jsx` if needed | 30 min | The menu matches what the server allows |
| T4 | Security review (a person, Kamar or Sneha): read T1 to T3 before merge. Repo rule: no push to main without review. | Pull request | 30 min | Reviewer approves |
| T5 | Live check (Sneha, after deploy): run the manual check in `docs/TEAM_PERMISSIONS.md` (steps 1 to 3) on the live site; as a Sales staff account, `GET /api/admin/tickets` must give 403; as a Limited admin, deleting a job must give 403 (the open 22 Nov problem); as a team recruiter without the new tick, creating a drive gives 403; a team recruiter who existed before T1 can still create one (T1b). | `docs/FULL_TEST_SHEET.md` | 1 h | All rows pass on the live site |
| T6 | Update the handover notes: mark "subadmin stub" and "browser-only team checks" as fixed, with the commit and doc links above. | handover notes (`HANDOFF.md`, `docs/HANDOVER_STATUS.md`) | 15 min | Notes match the code |

## Owner decision (7 Dec 2026)

- Team recruiters who exist when T1 goes live **keep their walk-in drive and job fair access**: `walk_in_drives` is granted to them once (T1b). Only people invited after that start without it, and the owner ticks it for them. The owner can still untick it for anyone in "Manage permissions".

## Not in this item

- Permissions for org employees (product decision).
- New staff permissions (reviews, feedback, drives); those stay admin-only.
- Changing what the Limited admin level may do (separate item; T5 only checks it on the live site).
