# Velaivaaipu Version 2 roadmap

See `ROADMAP.md` in the repo root for the master task list. Last updated: Mon 23 Nov 2026 (statuses checked against the code in main, commit `e3c5ed1`). Items that depend on the live server, the Brevo or Meta accounts, or people outside the code cannot be confirmed from the code; they keep their last reported status. Kamar sets the order. Sneha takes the items in this order and reports when each is done. No dates. Every item below carries a tag: [DONE] finished and merged into main (live on the server not always confirmed), [IN PROGRESS], [BLOCKED: reason], [NOT STARTED], [NOT SURE].

## Order of work

1. **Reliable codes.** Backup sender (branch `mail-fallback`), code counter (branch `otp-stats`), Brevo credits watch.
   Status: [DONE] Backup sender code (`server/utils/sendEmail.js`, BACKUP_* settings) and code counter (`otpStatsController.js`, shown on Admin > Daily activity) are merged. [NOT SURE] Brevo credits watch: no code in main reads Brevo credits or the daily limit; only the Brevo bounce webhook (`server/routes/emailWebhook.js`) exists. [BLOCKED: Hostinger refused the backup mailbox password (535); needs a mailbox with a working password] BACKUP_EMAIL_HOST is set but no test code has been delivered yet. [BLOCKED: needs the Brevo login holder] Brevo queue, 38 held resends, credits and daily limit.
   [DONE] Second admin by email invite (`admin-invites`, `adminInviteController.js`) and Limited access for new admins (`admin-restrict`, `level: owner | limited` in `server/models/Admin.js`) are merged.
2. **Admin autopilot check.** Test the needs-action inbox, auto-assign, notifications and feedback with real activity and fix the gaps.
   Status: features and unit tests exist. A tick-list for testing with real data is in `docs/AUTOPILOT_CHECK.md` (branch `v2-complete`); Sneha runs it. [IN PROGRESS] Checks #1 needs-action inbox, #2 auto-assign, #6 feedback and #7 bell are done. #3 reminders (24h/48h) and #4 daily summary (9:00) are waiting for time. #5 failed payment (Razorpay test mode only) and #8 switch-off are not done yet. Code check: the jobs behind all 8 checks are in main (`server/cron/index.js`: auto-assign and reminders every 15 min, daily summary 9:00, payment alerts every 30 min); `docs/AUTOPILOT_CHECK.md` is in main.
3. **Installable website** (Add to Home Screen). Branch `installable-site`.
   Status: the installable base (manifest, icons, service worker) is already in main. The branch `installable-site` only adds the camera QR scan for drive check-in and two shortcuts; it waits for merge. [DONE] Merged in #57; checked in main: `QrScanButton` is used on the drive check-in page and the manifest has shortcuts (Jobs, Internships, Drives). [NOT SURE] whether it is live on the server.
4. **Jobs page filters** by place, plus non-graduate, contract and part-time jobs.
   Status: done. Place chips and no-degree, part-time and contract filters are live on the Jobs page. [DONE] Checked in `client/src/pages/Jobs.jsx` (place counts, education level, part-time hours, Contract and Part-time job types).
5. **Government jobs section on autopilot.** The site watches official announcements, Kamar approves, admin posts.
   Status: built (branch `v2-complete`). Admin > Government jobs: add official recruitment pages; the site checks them every morning at 8:00 India time; new notices wait for Kamar; "Post as job" opens the web-jobs form prefilled. The 21 official pages chosen with the BD team (18 Nov) are built into `server/config/govtSources.js`; any page in that file not yet watched is added when the server starts (to add more, add a line there). A new page's first scan only sets the baseline. Madras High Court is left out until someone confirms the page. [DONE] Merged (#58, #60). Admin > Government jobs checked 21 Nov: 13 of 21 pages OK; 8 show "Last check failed" (4 too slow, 3 could not be read, UPSC link gives 404). [NOT STARTED] Fix the failed links once the BD team confirms the right pages. Code check 23 Nov: `govtSources.js` still has 21 pages and the same UPSC link; the 8:00 check and a scan 2 minutes after start are in `server/cron/index.js`.

## Built on branches (all merged into main)

[DONE] All merged: `mail-fallback`, `otp-stats`, `qc-fixes`, `brand-leads-help`, `admin-invites`, `admin-restrict`, `whatsapp-link`. [NOT SURE] WhatsApp inbox test (Kamar).

- `qc-fixes`: home job count matches the public list, same-day jobs show Pondicherry and Tamil Nadu first, job titles and cities tidied when saved, footer line corrected, Plans page grammar. [DONE]
- `brand-leads-help`: help requests readable in Admin > Requests (no recruiter Assign), Brand leads with priority, WhatsApp, follow-up dates. [DONE]
- `admin-restrict`: new admins are Limited. They cannot delete, change money, plans or users, export data, change security or add admins. After deploying, test one blocked action with the new admin's login. [DONE] merged. Lokeshwari set to Limited in the database. [BLOCKED: PROBLEM] On 22 Nov a test admin with level "limited" in the database was able to delete a job on the live site. The code on main refuses it (checked with the real routes), so the live server or the path used must be checked. Do not send Lokeshwari's invite until fixed.

## From the live-site review (16 Nov)

- Companies page shows only BM Academy. Check why Core Talents and The Balified Villa are not listed (verified or hidden setting). [DONE] They were unverified; verified now and listed.
- Job fairs page is empty. Add 2 or 3 real fairs, or hide the menu item until there is one. [NOT STARTED] The Job Fairs menu item is still shown in the header and footer (not hidden in code). [NOT SURE] whether real fairs were added (database, Kamar).
- Mostly Core Talents jobs, outside Tamil Nadu. Get local employers to post (Puducherry shops, clinics, schools). [NOT STARTED] Kamar and the BD team.
- Phone layout and the admin pages on a real phone. [DONE] Checked 22-23 Nov on a real phone, no problems reported.
- Ideas, in order: WhatsApp job alerts (needs a WhatsApp Business account; consent is already recorded), new-jobs-today strip on the home page, Tamil toggle (after the Tamil text check), referral rewards (referral tracking exists). [BLOCKED: WhatsApp alerts wait for Meta template approval; the code is in main, switched off]. [NOT STARTED] New-jobs-today strip (not in the home page code). [NOT STARTED] Tamil toggle (no language switch in the code). [NOT STARTED] Referral rewards (only `referredBy` tracking exists).

## Also open from the launch

- Merge `whatsapp-link` (Chat on WhatsApp in the footer and Contact page) after the WhatsApp inbox test passes. [DONE] Merged. [NOT SURE] WhatsApp inbox test (Kamar).
- Ask Hostinger why its mail refused mail on Sat 14 Nov night (it is the backup sender). [DONE] Asked 21 Nov. Hostinger: the free mailbox allows 100 outgoing mails per rolling 24 hours (shared with login codes), cannot be raised; paid plans give 1,000 to 3,000 a day. DNS (MX, SPF, DKIM, DMARC) is correct.
- Link the office computer. [NOT SURE] Kamar.
- Tamil text check (needs a Tamil reader). [BLOCKED: needs a Tamil reader]
- Lawyer review of Terms and Privacy (Kamar). [NOT SURE] Kamar.
- Prices from Kamar: the three Sponsored add-ons, Campus Lite, fair stall. Invoice details for Admin > Settings. [NOT SURE] Kamar.

## Later (status 17 Nov)

- Companies and other sectors creating their own job fairs. Built (branch `job-fairs-orgs`): companies and recruiters send a fair in, it waits for admin review, nothing is public until published. [DONE] Merged (JobFair status draft, pending, published, closed; Send a Job Fair page).
- Permanent email fix through a transactional mail service with the domain verified (SPF, DKIM, DMARC). Steps written in `docs/EMAIL_AND_APP_PLAN.md` (branch `later-items`); needs DNS access, so Sneha and Kamar do it. [DONE 7 Dec check] SPF, DKIM and DMARC are live in DNS; the rest is V2-25 (`docs/V2-25_EMAIL_FIX.md`).
- Stricter checking of flagged internship postings. Built (branch `later-items`): a flagged internship stays off the public pages until an admin reviews it. [DONE] Merged.
- Mobile app in Version 3 (installable website first, then a Play Store wrapper of the same site). Steps in `docs/EMAIL_AND_APP_PLAN.md`. [NOT STARTED] Version 3.
- Sales staff role with a WhatsApp inbox permission. Built (branch `later-items`): Admin > Staff now has a Sales role that can use the WhatsApp inbox only. [DONE] Merged.

## V2-01 Needs-action inbox (7 Dec release)

Owner decision 7 Nov 2026: one list of everything waiting on the admin. [DONE] In main: the inbox with 10 sources, owners, rules, 24 h and 48 h levels, auto-assign, reminders and the 9:00 summary. [NOT STARTED] T1 to T5: add pending job fairs and government notices, open the item itself, sidebar count, dashboard numbers from the inbox, live check (with autopilot #3, #4, #5, #8). Build Wed 2 to Fri 4 Dec, release Mon 7 Dec. Spec and tasks: `docs/V2-01_NEEDS_ACTION_INBOX.md`.

## V2-20 Free AI for candidates

[DONE] In main: resume builder and checker limited for free-plan candidates only (5 and 10 per rolling 7 days), with the exact time the next use opens; paid plans skip them; job match and skill tests have no count; admin cost view. [NOT STARTED] T1 to T7: exact time and clear message for the job match safety stop, paid users skip the hidden safety stops, skill test limit per person instead of per college network, clear AI Resume Review message, live numbers, live check, notes. [NOT SURE] Kamar: free numbers and monthly budget; paid users no stop or a high one; AI Resume Review page paid or free. Spec and tasks: `docs/V2-20_FREE_AI.md`.

## V2-22 Second admin login (Lokeshwari)

Security work: a person reviews before merge. [DONE] In main: email invite, Owner/Limited level, server check on every admin route (`adminLevel.js`). Why only a few menus today: that screen is the Staff (subadmin) login; the Limited admin already opens the full menu. [IN PROGRESS] T1 to T7 built on branch `v2-22-page-access`, waiting for the security review (T8). T1 to T10: every admin menu shown to the Limited admin, each page locked with "Get access from admin"; the owner approves per page with View only, Edit (add/change) or Full (delete, export), or declines; change or remove later in Admin > Admins; review; live check (incl. the 22 Nov delete problem); invite Lokeshwari. [DECIDED 9 Dec, Kamar] Admins, Staff and security settings never grantable; money pages only by the admin's approval, like any page. Spec and tasks: `docs/V2-22_SECOND_ADMIN.md`.

## V2-25 Permanent email fix

Must-have for the launch. [DONE] Live DNS (checked 7 Dec): one SPF with Hostinger and Brevo, Brevo DKIM (brevo1, brevo2), DMARC p=none with reports to hello@; MAIL_FROM hello@velaivaaipu.in; sending code works with any SMTP relay. [NOT STARTED] T1 to T6: live proof in Gmail "Show original", Brevo account clean-up (two brevo-code records, held mails, webhook), free or paid plan (Kamar), daily credits warning, DMARC to quarantine after 2 clean weeks, notes. Spec and tasks: `docs/V2-25_EMAIL_FIX.md`.

## V2-23 Staff and team permissions on the server

Security work: a person reviews before merge. [DONE] In main: staff (subadmin) roles with server-checked permissions (`requireAdminOr`, 19 gates) and team permissions checked on the server (`requireTeamPermission`, 32 gates), both with tests; the handover notes are out of date on this. [NOT STARTED] T1 to T6: permission for walk-in drives and job fairs, one-time grant so existing team recruiters keep it (T1b), free drives counted per company, menu to match, security review, live check (incl. the open Limited admin delete problem), handover notes. [DECIDED 7 Dec] Existing team recruiters keep drive access. Spec and tasks: `docs/V2-23_SERVER_PERMISSIONS.md`.

## V2-11 Sponsored jobs (7 Dec release)

Owner rules: Rs 199 / 399 / 699 for 7 / 15 / 30 days, max 5 at once, Priority plan pins at most 3 on page one, no free sponsored days in plans, CoreTalents gets no free slots. Money work: a person reviews before deploy. [DONE] In main: add-on keys and purchase, "Sponsor this job" in My Jobs, max 5, Priority pins 3, verified companies only, flagged jobs blocked. [NOT STARTED] T1 to T6: prices set in Admin > Pay-per (GST to confirm), admin "Sponsor" without free days, free slots shown before paying, tests for the owner rules, money review, live check. [BLOCKED: Kamar to confirm whether the prices include GST] Spec and tasks: `docs/V2-11_SPONSORED_JOBS.md`.

## V2-10 Jobs page filters (7 Dec release)

Owner decisions 9 and 12 Nov 2026. [DONE] In main: search and place boxes, place chips with counts, category, type, contract, part-time, pay, experience, freshers, education, work mode, posted, walk-in, quick filters, Clear all, "closest fix" hint, phone drawer, remembered filters. [NOT STARTED] T1 to T4: one name per town (Pondy, Pondicherry, Puducherry), all filters in the link, phone drawer buttons always visible, live check. Build Wed 2 to Fri 4 Dec, release Mon 7 Dec. Spec and tasks: `docs/V2-10_JOBS_FILTERS.md`.

## V2-04 Feedback button (7 Dec release)

[DONE] In main: "Give feedback" button inside dashboards, feedback API (10 per hour), feedback in Needs action and Admin > Feedback; live check #6 passed. [NOT STARTED] T1 to T4: button on public pages for signed-in users, alert on 1- and 2-star feedback, reply to the user from Admin > Feedback, live check. Build Wed 2 to Fri 4 Dec, release Mon 7 Dec. Spec and tasks: `docs/V2-04_FEEDBACK_BUTTON.md`.

## V2-03 Needs-action notifications (7 Dec release)

[DONE] In main: new-request alert to the owner, owner reminder at 24 h, admin escalation at 48 h, 9:00 summary, failed-payment alerts, all by bell and email (push built but off). [NOT STARTED] T1 to T5: "assigned to you" notice, notices open the item's own page (staff currently get a link they cannot open), owner told when overdue, phone push switched on (Sneha, Kamar's OK), live check. Build Wed 2 to Fri 4 Dec, release Mon 7 Dec. Spec and tasks: `docs/V2-03_NEEDS_ACTION_NOTIFICATIONS.md`.

## V2-02 Auto-assign to team members (7 Dec release)

[DONE] In main: one-person-per-type rules, auto-assign every 15 minutes, 24 h and 48 h reminders, new-request alert to the owner; live check #2 passed. [DONE] T1 to T5 built 1 Dec (not yet deployed). [NOT STARTED] T6 live check. Built: owners limited to people with the right permission, rules per request kind, rules box for every type, removed staff lose their items, "My items" on the staff home. Build Wed 2 to Fri 4 Dec, release Mon 7 Dec. Spec and tasks: `docs/V2-02_AUTO_ASSIGN.md`.

## V2-17 Internships free

Owner decision 9 Nov 2026: free for students and verified companies (up to 3 live); home page focus on "Find your internship. Free."; earn later through add-ons, not new plans or prices. [DONE] In main: 3 free live internships for verified companies, free-for-students rules, the home band component and the Internships page. [NOT STARTED] T1 to T5: free count shown to companies, clear 4th-internship message, band moved up on the logged-out home and added to the student home, live check. Spec and tasks: `docs/V2-17_INTERNSHIPS_FREE.md`.

## V2-16 College verification kept simple

Owner decision 9 Nov 2026: a TPO or Principal registers with their role; no heavy proof documents. [DONE] In main: an admin can verify a college without a file by adding a note. [NOT STARTED] T1 to T5: role choice at sign-up, role shown to admins, proof marked optional, reminder mail fixed (its button opens the student approvals page), live check. Spec and tasks: `docs/V2-16_COLLEGE_VERIFICATION.md`.

## V2-14 College reports

Owner decision 11 Nov 2026: standard placement report and NAAC-format report (paid colleges choose either report or both); free colleges get a short monthly summary email. [DONE] In main: free-college monthly summary email (`freeCollegeSummary.js`), standard placement PDF + scheduled weekly/monthly delivery (`reportScheduler.js`), and on-demand NAAC 6-sheet XLSX export (`accreditationController.js`). [NOT STARTED] T1 to T5: `reportFormat` choice (`standard`, `naac`, `both`), paid gating on report exports, scheduled/manual delivery of NAAC or both, Reports & Settings UI + phone wrap, tests and live check. [NOT SURE] Kamar to confirm whether free colleges lose the PDF and NAAC downloads they have today (T1 gating). Spec and tasks: `docs/V2-14_COLLEGE_REPORTS.md`.

## V2-19 Bad content

Owner decision 12 Nov 2026: no approval of every job. [DONE] In main: vulgar or adult wording blocks a job post with the reason shown to the recruiter, job seekers can report with the reason "Vulgar, abusive or adult content", and both flags put the job in Admin > Manage jobs "Needs review". [NOT STARTED] Gaps T1 to T5 (admin cannot read report reasons, wrong message on job fairs, block reason fades too fast on phones, live check). Spec and tasks: `docs/V2-19_BAD_CONTENT.md`.

## V2-24 Cancel recurring-plan mandate (before college and company plans open)

Must work before `RECURRING_PLANS_ENABLED=true` opens college and company plans. Money work: a person reviews before deploy. [DONE] In main: `cancelRecurring.js` (`cancelRecurringMandates`), `POST /api/payments/cancel-plan` calling Razorpay first, unit tests (`cancelRecurring.test.js`), and the `RECURRING_PLANS_ENABLED` closed gate. [NOT STARTED] T1 to T8 (T8 added 4 Dec: Admin > Users > Delete must stop the org's mandate first): `College`/`Company` plan reset and `collegeProfile` lookup on cancel, Auto-Renewal OFF stopping the Razorpay mandate at cycle end, Cancel button on `company/Subscription.jsx`, stopping old mandates on refunds/upgrades/Free switches, `subscription.cancelled`/`.completed` webhooks, money review, Razorpay test-mode live check. Spec and tasks: `docs/V2-24_CANCEL_RECURRING_MANDATE.md`.

## WhatsApp job alerts (built and merged, switched off)

Branch `v2-complete`. Opted-in job seekers get at most one message a week (Tuesday or Friday 11:00 India time) with up to 3 matching jobs. To switch on:
1. Meta approves a template with 4 variables: `Hi {{1}}, {{2}} new jobs match you: {{3}}. See them: {{4}}`. [BLOCKED: waiting for Meta approval]
2. Sneha sets `WA_TEMPLATE_JOB_ALERT` (the template name) and `WHATSAPP_JOB_ALERTS_ENABLED=true`. `WA_PHONE_NUMBER_ID`, `META_PAGE_ACCESS_TOKEN` and `FRONTEND_URL` must already be set. [NOT STARTED] (after approval)
3. Test with one opted-in account before leaving it on. [NOT STARTED]

## Status (21 Nov 2026)

Done (merged into main): mail-fallback, otp-stats, qc-fixes, brand-leads-help, admin-invites, admin-restrict, whatsapp-link, installable-site (#57), job-fairs-orgs, later-items, government watcher list (#58), PRs #60-#64 (watcher list, mobile header, roadmap, Admin > Applications, profile photos), the Post Job refresh fix, and the 5 outdated server tests (fix-tests; all 1026 tests pass). The full build passes. Core Talents and The Balified Villa were unverified; they are verified now and listed.

In progress (Sneha): limited-admin delete test, then Admins, Government jobs, Job fairs and Send a Job Fair open without errors. Check that the latest main is deployed on the server.

Blocked: Brevo queue, the 38 held resends, credits and daily limit (needs the Brevo login holder). WhatsApp job alerts (Meta template approval; switched off on purpose). Lokeshwari's invite (after the limited-admin test passes).

Not started: SPF, DKIM and DMARC for email. Kamar's items below.

Corrected 23 Nov (this list used to say "not started" for items done since): Hostinger backup sender is [BLOCKED: mailbox password refused (535)], code merged. Ask Hostinger about 14 Nov is [DONE]. docs/AUTOPILOT_CHECK.md is [IN PROGRESS] (4 of 8 checks passed). Stuck-user mails are [IN PROGRESS] (95 of 208 sent). Screenshot of Admin > Government jobs is [DONE]. Admin > Applications check is [DONE]. Old branches: `remove-fake-job-counts`, `installable-site`, `launch-fixes` and `charles` are all deleted from GitHub [DONE] (backup kept outside the repo). `v2-complete` is also still on GitHub; its one remaining commit is already covered in main.

Extra work done: fixed 5 outdated tests; Part 43 phone-check sheet (local file); unverified-user apology mail script (server only); WhatsApp follow-ups set back to false on the server.

## Open task list (status 18 Nov, evening; see Status above for 21 Nov)

Sneha:
1. Merge and deploy PR #60 (government watcher list), PR #61 (mobile header: icon left, name centred), PR #62 (this roadmap) and PR #63 (Admin > Applications page). [DONE] #60-#63 merged. [NOT SURE] deployed on the server.
2. Describe the problem she mentioned with the build. [DONE] No build error; 5 old tests fixed and merged.
3. Hostinger backup mail settings (`BACKUP_*`) and send a test code. [BLOCKED: mailbox password refused (535)]
4. Brevo: the queue, the 38 held resends, credits and daily limit. [BLOCKED: needs the Brevo login holder]
5. Test delete with a limited admin login; open Admins, Government jobs, Job fairs and Send a Job Fair. [BLOCKED: PROBLEM, see admin-restrict above] The delete went through for a limited test admin. Not yet diagnosed; next step is to check the live server (pm2 script path, checkLimited in the running files, last commit of adminLevel.js).
6. After deploy: screenshot of Admin > Government jobs; report any "Last check failed". [DONE] 13 of 21 OK, 8 failed (listed above).
7. Explain why Core Talents and The Balified Villa do not show on the Companies page (cache or account type). [DONE] They were unverified; now verified.
8. Close the old branches: `remove-fake-job-counts`, `launch-fixes`, `charles`, old `installable-site`. [DONE] All four deleted from GitHub (23 Nov). Their code was already in main; a backup of both is in CT_Jobportal_branch_backups (outside the repo), with 3 plan docs that were only on launch-fixes.

Kamar:
1. Send BD the health and other pages brief; relay their list so it can be checked and added to `server/config/govtSources.js`. [NOT SURE] Kamar's item.
2. Send Lokeshwari's invite only after the limited-admin test passes. [BLOCKED: do not send until the limited-admin problem is fixed]
3. Add 2 or 3 real job fairs, or hide the menu item. [NOT SURE] Kamar's item.
4. Lawyer review of Terms and Privacy. [NOT SURE] Kamar's item.
5. Prices: Sponsored add-ons, Campus Lite, fair stall. Invoice details in Admin > Settings. [NOT SURE] Kamar's item.
6. Tamil text check, link the office computer, Razorpay first-week numbers, WhatsApp inbox test. [NOT SURE] Kamar's item.
7. Meta approval of the WhatsApp alert template; SPF, DKIM and DMARC for email. [NOT SURE] Kamar's item.

Claude:
1. Re-check the Companies page and the government watcher pages after the deploy. [DONE] Companies page. [DONE] Government watcher pages checked 21 Nov (see above).
2. Keep this roadmap and the plan docs up to date. [DONE] Updated 21 Nov.
3. Open Admin > Applications after the deploy and check it lists today's applications (the dashboard card opens it). [DONE] Opens and shows today's count.

## Extra work done (21 Nov)

- Fixed 5 outdated server tests (all 1026 tests pass).
- Stuck-user apology mails: script `server/scripts/notifyUnverified.js` added (#69). 95 of 208 mailed so far, 0 refused; about 113 left, 15 to 20 per batch because of the 100-a-day Hostinger limit. Next batch 22 Nov.
- Admin autopilot check: #1, #2, #6 and #7 passed. #3 and #4 are waiting for time.
- WhatsApp follow-ups set back to false on the server.
- Deploy check: the live site was rebuilt and restarted on 20 Nov after the `e0795bb` pull.
- Part 43 phone-check sheet built (`docs/PART43_PHONE_CHECK.xlsx`, local only).

## Extra work done (22-23 Nov)

- Backup sender: BACKUP_EMAIL_HOST set to Hostinger; test code refused by Hostinger (535, wrong mailbox password). Left off until a working mailbox password exists.
- Hostinger answered: 100 outgoing mails per rolling 24 hours on the free mailbox, shared with login codes. Paid plans give 1,000 to 3,000 a day.
- Duplicate MONGODB_URI line removed from the server .env (identical copy); database connects.
- Government watcher checked: 13 of 21 pages OK, 8 failed (4 too slow, 3 could not be read, UPSC 404).
- Phone layout checked on a real phone: no problems reported.
- Server shows "System restart required" (pending system update). Needs a quiet time chosen by Kamar.
- Part 43 phone-check sheet added to docs/.
