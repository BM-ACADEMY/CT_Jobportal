# V2-13 Job fairs: companies and other sectors create their own; admin creates a drive for a client

Status: spec and tasks (3 Dec 2026). Owner request 13 Nov 2026: **companies and other sectors (hospitals, shops, agencies) can create their own job fairs, not only Velaivaaipu admin; and the admin can create a drive for a client.** Free listing and per-drive pricing rules stay as they are (no price change here).

## Two things, and what each is

| | Job fair | Walk-in drive |
|---|---|---|
| What it is | A listing of an event on `/job-fairs` (date, place, who can come) | One interview day with registration, QR pass, check-in and a report |
| Who sends it | A signed-in company or recruiter: **Send a Job Fair** | A signed-in company or recruiter: **Walk-in Drives** |
| Review | Waits as `pending`; an admin publishes it | Waits as `pending_approval`; an admin approves it (paid plans are marked paid first) |
| Money | Free for job seekers, no charge | Free (1 a month) or Drive Plus / Drive Pro per drive, marked paid by hand |
| Admin on behalf of a client | Admin creates a fair under their own name | **Create a drive for a client** (built): goes live at once, payment note needed for paid plans |

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| Company or recruiter sends a fair: forced to `pending`, never "Supported by us", money-asking text refused, 3 waiting at a time, "My fairs" list | `server/controllers/jobFairController.js` (`submitFair`, `myFairs`), `client/src/pages/company/SendJobFair.jsx`, `fairSubmit.test.js` | Done |
| Public pages show only published fairs | `jobFairController.js`, `JobFair.js` | Done |
| Admin fair list, create, edit, publish or close; stalls, check-in, mail to seekers | `jobFairController.js`, `fairOpsController.js`, `admin/JobFairsAdmin.jsx`, `admin/FairCheckIn.jsx` | Done |
| Company creates a walk-in drive with plan and add-ons; admin approves, marks paid; organiser is emailed | `server/controllers/walkInDriveController.js`, `company/WalkInDrives.jsx`, `admin/WalkInDrivesAdmin.jsx` | Done |
| **Admin creates a drive for a client**: pick the company or recruiter account, drive goes live at once, owned by that account, paid plan or add-on needs a payment note | `walkInDriveController.js` (`adminOrganisers`, `adminCreateDrive`), `WalkInDrivesAdmin.jsx` (`CreateForClient`), `adminCreateDrive.test.js` | Done |
| New drives waiting for approval appear in Needs-action | `server/utils/needsActionLoader.js` | Done |

## Gaps (the work left)

1. **The sender is never told the result of a fair.** Publishing or closing a fair (`adminUpdate`) sends no email or bell, and a fair has no "not approved" state or reason. A drive does (`reviewDrive` emails the organiser). A company whose fair is not wanted just sees it stay `pending`.
2. **The admin is not told a fair arrived.** `submitFair` raises no alert. Pending drives reach Needs-action, but pending fairs do not (this is V2-01 T1, "Add pending job fairs ... to the inbox"; not repeated here).
3. **The reviewer cannot see who sent it.** `JobFairsAdmin.jsx` shows no sender, and `adminListDrives` shows only the organiser name. The admin cannot tell a verified company from a new Gmail sign-up (see V2-18) before publishing.
4. **Companies may not know which to use.** "Send a Job Fair" and "Walk-in Drives" sit side by side with no one-line explanation.
5. **Tests only read source text for fairs.** `fairSubmit.test.js` checks the code text; the admin-drive tests do run the logic.

## Decisions (defaults used if Kamar gives no other answer)

- **F1. Admin creating a fair on behalf of a client account** (so it shows in that client's "My fairs"): default **no**. Admin creating a *drive* for a client is already built and covers the request. Fairs made by admin stay admin-owned.
- **F2. Who can send fairs and drives:** company and recruiter accounts only. Hospitals, shops and agencies register as a company. Colleges keep Campus Drives. Default: **yes**.
- **F3. Must the sender be a verified company?** Default: **no gate**; the admin sees the Verified or Not verified tag (T3) and decides.
- **F4. Free drives:** the code gives 1 free drive per organiser per month; an older roadmap line says "five free pilot drives". Default: **leave as built**; Kamar says if the pilot should change.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Tell the sender: add a `rejected` state and a short reason for fairs; publishing or rejecting a fair sends the sender an email and a bell, with the reason when rejected; "My fairs" shows status and reason. Test. | `server/models/JobFair.js`, `server/controllers/jobFairController.js`, `client/src/pages/admin/JobFairsAdmin.jsx`, `client/src/pages/company/SendJobFair.jsx`, tests | 2 h | A rejected fair shows the reason to its sender; a published fair sends the link |
| T2 | Tell the admin: a new fair sent in raises a bell and the standard email to Super Admins, like a pack request. (The Needs-action inbox entry is V2-01 T1.) | `server/controllers/jobFairController.js`, test | 45 min | Super Admin gets the alert within a minute of submit |
| T3 | Show who sent it: sender name, email, company name and Verified or Not verified tag in the admin fair list and drive list. | `jobFairController.js` (`adminList`), `walkInDriveController.js` (`adminListDrives`), `JobFairsAdmin.jsx`, `WalkInDrivesAdmin.jsx` | 1.5 h | Reviewer sees the sender and the tag before publishing, on a phone too |
| T4 | One-line "which one?" hint at the top of Send a Job Fair and Walk-in Drives, each linking to the other. Plain words, phone check. | `company/SendJobFair.jsx`, `company/WalkInDrives.jsx` | 45 min | Both pages explain the difference in one line |
| T5 | Run-the-code tests: a company sends a fair (pending, not public); admin publishes (public); a job seeker account cannot send; admin creates a drive for a client (owned by that account, appears in its "My drives"). | `server/tests/` | 1.5 h | Tests pass |
| T6 | Live check (Sneha): company sends a fair, admin gets the alert, publish and reject both reach the sender, fair shows on `/job-fairs`; admin creates a drive for a test client and the client sees it. Tick rows in `docs/FULL_TEST_SHEET.md`. | `docs/FULL_TEST_SHEET.md` | 1 h | All rows pass; Kamar signs off |

Order: T1, T2, T3, T4, T5, T6. No money code and no price change.

## Not in this item

- Plan and add-on prices, GST (18%), Razorpay (drive payments stay marked paid by hand).
- Pending fairs in the Needs-action inbox (V2-01 T1).
- Letting colleges or job seekers send fairs.
- Deploying: Sneha merges and deploys after review (repo rule: no push to main without review).
