# V2-08 Government jobs section on autopilot: watch official announcements, notify the owner, admin-only posting

Status: spec and tasks (3 Dec 2026). Owner decision 9 Nov 2026: **the site watches official recruitment announcements on its own, Kamar is told, and only an admin posts a government job on Velaivaaipu. Nothing is posted by itself.** No plan, price or payment change here.

## How it works today (as built)

1. Every morning at 8:00 India time, `server/cron/govtWatch.js` reads each watched official page (and 2 minutes after the server starts, for pages not read in the last 20 hours).
2. `server/utils/govtNotices.js` picks out recruitment-looking links, keeps only https, and gives each link a stable fingerprint. A page's first scan is a baseline: old notices are saved but hidden.
3. New notices wait in **Admin > Government jobs** (`client/src/pages/admin/GovtNotices.jsx`). Kamar or an admin clicks **Post as job** or **Ignore**.
4. **Post as job** opens **Admin > Web jobs** with the title, link and source filled in (`ExternalJobs.jsx`). The admin adds a short description in their own words and posts. Candidates apply on the official site.

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| 22 official pages built in (TNPSC, TRB, MRB, TNUSRB, Puducherry departments, JIPMER, SSC, UPSC, IBPS, SBI, India Post, universities and others); new ones are added on server start; admin can add, pause or resume a page | `server/config/govtSources.js`, `server/controllers/govtNoticeController.js`, `GovtNotices.jsx` | Done |
| Daily scan, baseline on first scan, duplicate and tracking-link handling, safety checks on the address and redirects, failures reported not thrown | `server/cron/govtWatch.js`, `server/utils/govtNotices.js`, `server/tests/govtNotices.test.js` | Done |
| Admin-only: the routes sit behind the admin gate; posting is the admin-only web-jobs form | `server/routes/adminRoutes.js`, `server/controllers/externalJobController.js` | Done |
| Check on 21 Nov: 13 of 21 pages read fine; 8 showed "Last check failed" (4 too slow, 3 could not be read, UPSC gave 404) | `docs/VERSION_2_ROADMAP.md` | Known |

## Gaps (the work left)

1. **Kamar is not told.** A new notice sends no bell, email or message. He has to open Admin > Government jobs. The Needs-action inbox does not list notices either (that is V2-01 T1, "Add pending job fairs and new government notices to the inbox"; not repeated here).
2. **"Post as job" can lose a notice.** `GovtNotices.jsx` marks the notice `posted` first and only then opens the web-jobs form. If the admin closes the form, the notice shows "Posted" but no job exists, and it never comes back.
3. **Failing pages are silent.** A failing page shows a red line only if someone opens the admin page. The 10-second limit is too short for slow government sites, there is no second try, and nobody is told when a page has been failing for days. 8 pages failed on 21 Nov and the list was not fixed.
4. **Too many non-job links.** The word list includes "result", "admit", "exam", "apply" and "interview", so result pages and admit cards turn up as notices. When a page changes its layout, every link looks new and up to 60 notices can arrive at once.
5. **Job seekers cannot find government jobs.** A posted notice becomes an ordinary web job (`externalApply`) under a host company. The Job model has no government marker, so there is no label on the card and no "Government" filter on the Jobs page.

## Decisions (defaults used if Kamar gives no other answer)

- **H1. A "Government" label on the card and a "Government" filter chip on the Jobs page** (no separate page yet). Default: yes (T6).
- **H2. Do not show result, admit card, hall ticket, answer key or syllabus links** unless the same link also says recruitment, vacancy or notification. Default: yes (T3).
- **H3. Who is told:** Super Admins (Kamar first), one message a day, only when something is new or a page has failed 3 days in a row. Default: yes (T1, T4).
- **H4. Nothing posts without an admin.** Stays as built. Default: yes.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Tell the owner: after the 8:00 scan, if new notices were found, one bell and one email to Super Admins with the count, the top 5 titles and a link to Admin > Government jobs. Nothing is sent when there is nothing new. Test. | `server/cron/govtWatch.js`, `server/cron/index.js`, test | 1.5 h | A new notice reaches Kamar by about 8:05; a quiet day sends nothing |
| T2 | Safer "Post as job": mark the notice `posted` only after the web job is saved (pass the notice id to the form, then call the notice update on success). Test. | `client/src/pages/admin/GovtNotices.jsx`, `client/src/pages/admin/ExternalJobs.jsx` | 1 h | Closing the form leaves the notice as "New" |
| T3 | Less noise (H2): drop result, admit card, hall ticket, answer key and syllabus links unless the link also names recruitment, vacancy or notification; if a page that was already scanned suddenly gives more than 20 new links, save them as baseline and show "This page changed" in the admin list instead of 20 notices. Tests. | `server/utils/govtNotices.js`, `server/cron/govtWatch.js`, `govtNotices.test.js`, `GovtNotices.jsx` | 1.5 h | Result pages are not listed; a layout change does not flood the list |
| T4 | Failing pages: wait up to 20 seconds and try once more; store how many days in a row a page failed (`failDays`); show "Failed N days" in the admin list; include any page failing 3 days or more in the T1 message. Test. | `server/utils/govtNotices.js`, `server/cron/govtWatch.js`, `server/models/GovtSource.js`, `GovtNotices.jsx` | 1.5 h | Slow pages succeed on retry; a dead page is reported to Kamar |
| T5 | Fix the bad links: replace the 8 failing addresses (UPSC gives 404 and others) with the pages the BD team confirms, in `govtSources.js`; Sneha pauses the old dead entries in Admin. **Blocked until the BD team sends the right pages.** | `server/config/govtSources.js` | 45 min | Admin shows no "Last check failed" for the confirmed pages |
| T6 | Government label and filter (H1): a `government` flag on the Job, set only when an admin posts from a notice; label on the job card and detail page; "Government" chip in the Jobs filters. Test. | `server/models/Job.js`, `server/controllers/externalJobController.js`, `server/controllers/jobController.js` (list filter), `client/src/pages/Jobs.jsx`, `ExternalJobs.jsx` | 2 h | A posted notice shows "Government" and appears under the filter |
| T7 | Live check (Sneha), on the live site after deploy: scan runs, Kamar gets the 8:05 message, Post as job (and close the form without saving), result pages not listed, retry works, Government filter on a phone. Tick rows in `docs/AUTOPILOT_CHECK.md`. | `docs/AUTOPILOT_CHECK.md` | 1 h | All rows pass; Kamar signs off |

Order: T1, T2, T3, T4, T6, T7. T5 any time once the BD team answers. T3 and T4 both touch `govtNotices.js` and `govtWatch.js`, so do them one after the other.

## Not in this item

- Posting by itself, or posting without an admin (H4).
- The Needs-action inbox entry for notices (V2-01 T1).
- Non-graduate, contract and skilled part-time job types, and the wider Jobs page filters (V2-10 and later).
- Madras High Court (left out until someone confirms the page).
- Deploying: Sneha merges and deploys after review (repo rule: no push to main without review).
