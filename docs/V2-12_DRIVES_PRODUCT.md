# V2-12 Drives product: a walk-in drive for any organiser, priced per drive (not monthly)

Status: spec and tasks (3 Dec 2026). Owner decision 7 Nov 2026: **a walk-in / "random" drives product for any organiser (a company, hospital, shop or agency), priced per drive and not as a monthly plan.** Plan prices are locked (9 Nov 2026): **Free ₹0, Drive Plus ₹999, Drive Pro ₹2,999, plus 18% GST, per drive.** No price, GST or Razorpay change in this item. Money work: a person (Kamar or Sneha) reviews T4 and T5 before deploy.

## What an organiser gets (as built)

| | Free | Drive Plus ₹999 | Drive Pro ₹2,999 |
|---|---|---|---|
| Registrations | 50 | 300 | 1,000 |
| Pass with QR check-in | no | yes | yes |
| Reminders | email | email and WhatsApp | email and WhatsApp |
| Screening questions | 0 | 3 | 10 |
| Invites to matching job seekers | 0 | 100 | 500 |
| Home page spot (labelled Sponsored) | no | 3 days | 7 days |
| After-drive report | counts | full | full and cost per hire |

Add-ons for any plan, per drive: 100 more registrations ₹199, 100 more invites ₹199, screening questions ₹99, home page spot ₹499, full report ₹99, WhatsApp reminders ₹149, team check a day before ₹499. The first drive each month is free. Payment is confirmed by hand by an admin (UPI or bank); nothing goes through Razorpay.

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| Plans, add-ons, quote with GST, free drive each month, limits switch on only when an add-on is paid | `server/config/driveConfig.js`, `driveConfig.test.js` | Done |
| Organiser creates a drive (roles, slots, venue, documents, screening, plan, add-ons) with a live total; sent for approval | `server/controllers/walkInDriveController.js` (`createDrive`), `server/utils/driveRules.js`, `client/src/pages/company/WalkInDrives.jsx` | Done |
| Admin approves or rejects (reason needed), marks plan or add-on paid with a note; a paid plan cannot be approved before it is marked paid; organiser is emailed | `walkInDriveController.js` (`reviewDrive`, `markPaid`), `admin/WalkInDrivesAdmin.jsx` | Done |
| Admin creates a drive for a client | `adminCreateDrive` (also V2-13) | Done |
| Public Drives list and page, price list from the server, register free, pass and QR, walk-up desk, check-in, selected or not, thank-you, invites, CSV report, reminders | `drives.js` routes, `client/src/pages/drives/*`, `WalkInManage.jsx`, `server/cron/driveReminders.js` | Done |
| Tests (run the controller logic) | `walkInDriveController.test.js`, `driveRules.test.js`, `driveConfig.test.js`, `adminCreateDrive.test.js` | Done |

## Gaps (the work left)

1. **The public page shows the person's name, not the organiser's.** `createDrive` fills `organiserName` from the account holder's name, and never saves the `company` field that the drive model has. A hospital or shop drive can read "Ramesh" on the public page. Only the admin-for-client form lets staff type a display name.
2. **The free drive is counted per login, not per organiser.** The monthly free check uses the user id, so one business with several logins gets several free drives (same pattern as V2-18).
3. **A published drive cannot be cancelled or changed.** No route cancels a drive, and nothing sets a drive to `closed`. If the venue is not available, the registered job seekers get no message, and the page keeps saying "Register free".
4. **A paid drive that is rejected leaves the money in limbo.** An admin must mark a paid plan as paid before approving, but `reviewDrive` can then reject it, and nothing records or shows that a refund is due.
5. **No price document for the organiser.** The screen shows a total with GST, but there is no quote or receipt to download, and the college side already has one (`collegeQuote.js`).

## Decisions (defaults used if Kamar gives no other answer)

- **G1. Free drive per business, not per login.** Default: yes (T1).
- **G2. Rejected after payment:** the admin writes how it was refunded; full refund by hand. Default: yes. Refund by Razorpay is not built because payment was not taken through Razorpay either.
- **G3. Cancelled by the organiser after payment:** no automatic rule; the admin decides the refund by hand and records it with a note. Default: yes.
- **G4. Paper for the organiser:** a one-page quote with GST now (T5). A proper GST tax invoice (needs invoice details from Kamar and the accountant, see Admin > Settings) is not in this item.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Organiser name and business: new optional "Name shown to job seekers" box (default: company name, else account name); save `company` on the drive; count the free monthly drive per business (company if set, else login). Same for the admin-for-client form. Test. | `walkInDriveController.js`, `company/WalkInDrives.jsx`, `walkInDriveController.test.js` | 1.5 h | Public page shows the business name; two logins of one business share one free drive |
| T2 | Cancel a drive: organiser or admin can cancel a pending or published drive with a short reason; status becomes `closed` with `cancelledAt` and reason; registered job seekers get one email; public page shows "This drive is cancelled" and stops registrations. Test. | `WalkInDrive.js`, `walkInDriveController.js`, `drives.js`, `WalkInManage.jsx`, `DriveDetail.jsx` | 2 h | A cancelled drive cannot be registered for and its registrants are told once |
| T3 | Post an update: organiser can change venue name, address or map link and add a short note ("Gate 2 now"); registrants get one email; the page shows the note. Date changes are done by cancel and create again. Test. | `walkInDriveController.js`, `drives.js`, `WalkInManage.jsx`, `DriveDetail.jsx` | 1.5 h | Registered job seekers receive the new venue; plan and payment cannot be changed here |
| T4 | Refund safety (money work): rejecting or cancelling a drive that is paid needs a refund note; store `refund { note, at, by }`; admin list shows "Refund due" until noted and "Refunded" after; Needs-action shows a drive with a refund due. Test. | `WalkInDrive.js`, `walkInDriveController.js` (`reviewDrive`, cancel), `admin/WalkInDrivesAdmin.jsx`, `server/utils/needsActionLoader.js` | 2 h | A paid drive cannot leave the list as rejected or cancelled without a refund note |
| T5 | One-page quote: organiser downloads a PDF quote with GST for a drive (plan, add-ons, total, what is paid and due), reusing the college quote builder. Wording says it is a quote, not a tax invoice. Test. | `walkInDriveController.js`, `drives.js`, `server/utils/collegeQuote.js` (reuse only), `WalkInManage.jsx` | 1.5 h | PDF total equals `quote()` with 18% GST |
| T6 | Money review (Kamar or Sneha): T4 and T5 code, refund wording, quote wording. Repo rule: no push to main without review. | Pull request | 30 min | Reviewer approves |
| T7 | Live check (Sneha): create a drive as a business, public page name, second login free-drive refusal, cancel with registrants, post an update, paid drive rejected needs a refund note, quote PDF. Tick rows in `docs/FULL_TEST_SHEET.md`. | `docs/FULL_TEST_SHEET.md` | 1 h | All rows pass; Kamar signs off |

Order: T1, T2, T3, T4, T5, T6, T7. T2 and T3 touch the same page (`WalkInManage.jsx`), so do them one after the other.

## Not in this item

- Plan and add-on prices, GST (18%), Razorpay (payment stays marked paid by hand), a GST tax invoice (G4).
- Who may create drives: company and recruiter accounts only (see V2-13, F2); colleges keep Campus Drives.
- Sender checks and the Verified tag in the admin drive list (V2-13 T3); the "Tamil Nadu" wording on the Drives page title (V2-28 follow-up).
- Deploying: Sneha merges and deploys after review.
