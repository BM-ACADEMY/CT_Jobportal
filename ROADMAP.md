# Velaivaaipu roadmap

Last updated: Mon 23 Nov 2026. This is the master plan. Kamar sets the order; Sneha builds, merges and deploys; Claude plans, builds and checks. Details for Version 2 are in `docs/VERSION_2_ROADMAP.md`. Tick a box when it is done.

## Now (this week)

### Sneha
- [x] Merge and deploy PRs #60 to #64 (government watcher list, mobile header, roadmap, Admin > Applications, Post Job timeout). Merged 19 Nov.
- [x] Fix the Post Job form reloading on auth refresh (pushed 19 Nov).
- [x] Merge the roadmap PRs (#65 and this file). Merged 23 Nov.
- [ ] Deploy the latest main on the server (pull, build the client, restart with pm2). Still pending at 23 Nov 13:00: PR #67 (mobile header with login) and PR #70 (Puducherry recruitment portal, 22nd watched page) are merged but the live Government jobs page still lists 21 pages.
- [ ] Government watcher: 8 of 21 pages still failed on 23 Nov. Look at JIPMER and UPSC first (both links open in a normal browser, so the fault may be in the watcher). Then the 4 "took too long" pages (TRB, MRB, TNUSRB, TNPCB). Puducherry Health and Local Administration can be dropped; py.gov.in/recruitment covers them.
- [ ] Razorpay refund of Rs 588.82 (payment of 7 Nov): refund shows Processed, the customer's bank has not credited it. Support ticket #21938160 raised 20 Nov; Razorpay replies by 24 Nov.
- [ ] Hostinger backup mail settings (`BACKUP_*`) and send a test code. Blocked: Hostinger refused the mailbox password (535).
- [ ] Brevo: the queue, the 38 held resends, credits and daily limit. Blocked: needs the Brevo login holder.
- [ ] Test delete with a limited admin login (problem found 22 Nov: a limited test admin could delete a job on the live site; check the server); open Admins, Government jobs, Job fairs, Send a Job Fair and Applications.
- [x] Send a screenshot of Admin > Government jobs; report any "Last check failed". 13 of 21 OK, 8 failed (21 Nov).
- [x] Explain why Core Talents and The Balified Villa do not show on the Companies page. They were unverified; verified now.
- [x] Close the old branches: `remove-fake-job-counts`, `launch-fixes`, `charles`, old `installable-site`. All deleted from GitHub (23 Nov); a backup of both is in CT_Jobportal_branch_backups (outside the repo), with 3 plan docs that were only on launch-fixes.

### Kamar
- [ ] Send BD the health and other pages brief; give their list to Claude to check and add to `server/config/govtSources.js`.
- [ ] Send Lokeshwari's invite only after the limited-admin test passes.
- [ ] Add 2 or 3 real job fairs, or ask Claude to hide the menu item.
- [ ] Lawyer review of Terms and Privacy.
- [ ] Prices: Sponsored add-ons, Campus Lite, fair stall. Invoice details in Admin > Settings.
- [ ] Tamil text check, link the office computer, Razorpay first-week payment numbers, WhatsApp inbox test.
- [ ] Meta approval of the WhatsApp alert template; SPF, DKIM and DMARC for email (steps in `docs/EMAIL_AND_APP_PLAN.md`).
- [ ] Ask Babila to post a job on the Core Talent account and confirm the form works.

### Claude
- [ ] Company mail outreach: PAUSED by Kamar on 5 Dec. He will plan it later, after the AllianceOS launch. The draft plan (20 emails a day, approved drafts, no purchased lists, IT and BPO companies in Puducherry and Chennai) is not started; no lead sheet is needed from the BD team yet.
- [ ] Merge PRs #75 (rupee icon) and #76 (morning brief); set `MORNING_BRIEF_ENABLED=true` and, after a test mail, `LIFECYCLE_EMAILS_ENABLED=true`.
- [ ] Check the live site after the deploy: mobile header, Admin > Applications, Companies page, government watcher pages. Checked 23 Nov (before deploy): home page, Admin > Applications and Admin > Government jobs load fine; mobile header (logged in) still to check on a phone.
- [ ] Keep this file and the plan docs up to date as things change.

## Version 2 (built and merged)
- [x] Reliable codes: backup sender, code counter. (No Brevo credits check found in the code, 23 Nov.)
- [x] Admin autopilot check (`docs/AUTOPILOT_CHECK.md`).
- [x] Installable website.
- [x] Jobs page filters by place; no-degree, part-time and contract jobs.
- [x] Government jobs watcher with 21 official pages, scanned daily at 08:00 India time.
- [x] Limited admin access, Sales staff role, job fairs sent in by companies, flagged internships hidden.
- [x] WhatsApp job alerts built, switched off until Meta approves the template.
- [x] Home page now says Find Your Dream Job Across India.
- [x] Admin > Applications page.

## V2-19 Bad content (spec 30 Nov, `docs/V2-19_BAD_CONTENT.md`)
Owner decision 12 Nov: no approval of every job. Block, report reason and flags are already in main; these are the gaps.
- [ ] T1 Server: admin can fetch a job's report reasons (1 h).
- [ ] T2 Manage jobs: show the report reasons (1.5 h).
- [ ] T3 Job fair sent with vulgar wording gets the right reason (45 min).
- [ ] T4 Post Job form keeps the block reason on screen (1 h).
- [ ] T5 Live check after deploy, Sneha (45 min).

## V2-01 Needs-action inbox, 7 Dec release (spec 30 Nov, `docs/V2-01_NEEDS_ACTION_INBOX.md`)
Owner decision 7 Nov: one list of everything waiting on the admin. The inbox, owners, reminders and daily summary are already in main. Build Wed 2 to Fri 4 Dec.
- [ ] T1 Add pending job fairs and new government notices to the inbox (1.5 h).
- [ ] T2 College rows open that college, not the list (30 min).
- [ ] T3 Sidebar count next to Needs action (1 h).
- [ ] T4 Dashboard box uses the inbox numbers (1 h).
- [ ] T5 Live check incl. autopilot #3, #4, #5, #8, Sneha (2 h).

## V2-20 Free AI for candidates (spec 9 Dec, `docs/V2-20_FREE_AI.md`)
Already in main: resume tools limited for free plans only with the exact time they open again; job match and skill tests have no count; paid plans skip the resume limits. Left:
- [ ] T1 Job match: exact time in the safety-stop message, shown on the job page (1 h).
- [ ] T2 Paid users skip the hidden daily safety stops (1 h).
- [ ] T3 Skill tests: limit per signed-in person, not per college network (1.5 h).
- [ ] T4 AI Resume Review page: clear message when used up (1 h).
- [ ] T5 Live FREE_AI_* numbers and cost per call in the server .env, Sneha (15 min).
- [ ] T6 Live check, Sneha (45 min).
- [ ] T7 Notes (15 min).

## V2-22 Second admin login: all admin menus, each page locked until the owner approves (spec 9 Dec, `docs/V2-22_SECOND_ADMIN.md`)
Security work: reviewed before merge. Builds on the Limited admin login (Staff logins unchanged). Owner approves per page: View only, Edit or Full. Kamar 9 Dec: Admins, Staff, security never grantable; money pages only by approval.
- [x] T1 Page list for every admin page, with a test so new pages can't be missed (2 h).
- [x] T2 Per-page access records, Owner-only, logged (1.5 h).
- [x] T3 Server check: view = read, edit = add/change, full = delete and export (2 h).
- [x] T4 Full menu; locked page with "Get access from admin" (1.5 h).
- [x] T5 Request → owner approves View only / Edit / Full or declines, in Needs action (2 h).
- [x] T6 Admin > Admins: change or remove each page level (1.5 h).
- [x] T7 View only / Edit tag and a clear message when an action is refused (1 h).
- [ ] T8 Security review, Kamar or Sneha (30 min).
- [ ] T9 Live check with a test Limited admin, incl. the 22 Nov delete problem, Sneha (1 h).
- [ ] T10 Invite Lokeshwari and approve her requests, Kamar (15 min).

## V2-25 Permanent email fix (spec 7 Dec, `docs/V2-25_EMAIL_FIX.md`)
Must-have for the launch. Already live: Brevo SPF, DKIM and DMARC (p=none) in DNS; code needs no change to send through Brevo. Left: proof, account clean-up, credits warning.
- [ ] T1 Live proof: server on Brevo, codes to Gmail, Outlook, Yahoo with SPF, DKIM, DMARC PASS, Sneha (45 min).
- [ ] T2 Brevo clean-up: one account, one `brevo-code`, held mails, webhook, Kamar and Sneha (1 h).
- [ ] T3 Free or paid Brevo plan, Kamar (15 min).
- [ ] T4 Daily Brevo credits and limit warning to admins (1.5 h).
- [ ] T5 DMARC to quarantine after 2 clean weeks, from about 21 Dec, Sneha (15 min).
- [ ] T6 Update roadmap and handover notes (15 min).

## V2-23 Staff and team permissions on the server (spec 7 Dec, `docs/V2-23_SERVER_PERMISSIONS.md`)
Security work: reviewed before merge. Both handover gaps (subadmin stub, browser-only team checks) are already fixed in main; these are the remaining gaps.
- [ ] T1 New team permission for walk-in drives and job fairs, enforced on the server (1.5 h).
- [ ] T1b One-time grant so existing team recruiters keep drive access (owner decision 7 Dec); run by hand by Sneha after deploy (45 min).
- [ ] T2 Free walk-in drives counted per company, not per person (1 h).
- [ ] T3 Menu hides drives and fairs without the permission (30 min).
- [ ] T4 Security review, Kamar or Sneha (30 min).
- [ ] T5 Live check of team, staff and Limited admin gates, Sneha (1 h).
- [ ] T6 Update the handover notes (15 min).

## V2-11 Sponsored jobs, 7 Dec release (spec 2 Dec, `docs/V2-11_SPONSORED_JOBS.md`)
Rs 199 / 399 / 699 for 7 / 15 / 30 days, max 5 at once, Priority pins 3, no free days in plans, no free slots for CoreTalents. Money work: reviewed before deploy. Add-on purchase, max 5 and pin 3 are already in main.
- [ ] T1 Set the three prices in Admin > Pay-per, Sneha after Kamar confirms GST (30 min).
- [ ] T2 Admin "Sponsor" only 7 / 15 / 30 days and needs the amount: no free sponsoring (1 h).
- [ ] T3 Show free slots before paying; buy button off when all 5 are taken (1.5 h).
- [ ] T4 Tests that lock the owner rules (30 min).
- [ ] T5 Money review, Kamar or Sneha (30 min).
- [ ] T6 Live check in Razorpay test mode, Sneha (1 h).

## V2-10 Jobs page filters, 7 Dec release (spec 2 Dec, `docs/V2-10_JOBS_FILTERS.md`)
Owner decisions 9 and 12 Nov. Place chips, quick filters, the phone drawer and most filters are already in main. Build Wed 2 to Fri 4 Dec.
- [ ] T1 One name per town (Pondy, Pondicherry, Puducherry) in chips and search (1.5 h).
- [ ] T2 All filters kept in the link, so it can be shared and Back works (1.5 h).
- [ ] T3 Phone drawer: Clear all and Show jobs always visible (1 h).
- [ ] T4 Live check, Sneha (45 min).

## V2-04 Feedback button, 7 Dec release (spec 1 Dec, `docs/V2-04_FEEDBACK_BUTTON.md`)
The button (inside dashboards), the feedback API, Needs action and Admin > Feedback are already in main. Build Wed 2 to Fri 4 Dec.
- [ ] T1 Button on public pages for signed-in users (45 min).
- [ ] T2 1- and 2-star feedback alerts the owner or admins (1 h).
- [ ] T3 Reply to the user from Admin > Feedback (1.5 h).
- [ ] T4 Live check, Sneha (45 min).

## V2-03 Needs-action notifications, 7 Dec release (spec 1 Dec, `docs/V2-03_NEEDS_ACTION_NOTIFICATIONS.md`)
Reminders at 24 h, admin escalation at 48 h, 9:00 summary and failed-payment alerts are already in main. Build Wed 2 to Fri 4 Dec.
- [ ] T1 "Assigned to you" notice by bell and push (1.5 h).
- [ ] T2 Notices open the item's own page, so staff can use them (30 min).
- [ ] T3 Owner told when their item goes overdue (45 min).
- [ ] T4 Switch on phone push, Sneha with Kamar's OK (45 min).
- [ ] T5 Live check, Sneha (1.5 h).

## V2-02 Auto-assign to team members, 7 Dec release (spec 1 Dec, `docs/V2-02_AUTO_ASSIGN.md`)
One-person-per-type rules and the 15-minute auto-assign are already in main. Build Wed 2 to Fri 4 Dec, after V2-01 T1.
- [x] T1 Only people with the right permission can own a type (1.5 h).
- [x] T2 Rules per request kind (counselling, company proof, ...) (2 h).
- [x] T3 Rules box covers every type and request kind (1 h).
- [x] T4 Removed staff: their items go back to No owner (1 h).
- [x] T5 "My items" list on the staff home (1.5 h). Built 1 Dec; T6 live check left.
- [ ] T6 Live check, Sneha (1.5 h).

## V2-17 Internships free (spec 30 Nov, `docs/V2-17_INTERNSHIPS_FREE.md`)
Owner decision 9 Nov: free for students and verified companies (up to 3 live); home page leads with "Find your internship. Free."; earn later through add-ons, no new plans or prices. The 3 free slots are already in main.
- [ ] T1 Server: free internship count for the company, clear 4th-internship message (1.5 h).
- [ ] T2 Post Job form shows "x of 3 free used" or "verify to post free" (1 h).
- [ ] T3 Logged-out home: internship band second, link under search (1 h).
- [ ] T4 Logged-in student home shows the internship band (45 min).
- [ ] T5 Live check after deploy, Sneha (45 min).

## V2-16 College verification kept simple (spec 30 Nov, `docs/V2-16_COLLEGE_VERIFICATION.md`)
Owner decision 9 Nov: TPO or Principal registers with their role, no heavy proof documents. Admin can already verify with a note and no file.
- [ ] T1 Server sign-up saves the role (TPO or Principal) (1 h).
- [ ] T2 Register form: "Your role" choice for colleges (1 h).
- [ ] T3 Admin pages show the role; wording "call to confirm" (1.5 h).
- [ ] T4 College Settings and reminder mail: proof optional, mail opens the right page (45 min).
- [ ] T5 Live check after deploy, Sneha (45 min).

## V2-14 College reports (spec 3 Dec, `docs/V2-14_COLLEGE_REPORTS.md`)
Owner decision 11 Nov: standard placement report and NAAC-format report (paid colleges choose either or both); free colleges get a short monthly summary email. Monthly free summary, standard PDF, and on-demand NAAC export are already in main; these are the gaps.
- [ ] T1 Server `reportFormat` preference (`standard` / `naac` / `both`) and paid gating on report exports (1.5 h).
- [ ] T2 Scheduled and manual reports generate and email Standard, NAAC, or Both (1.5 h).
- [ ] T3 Reports & Settings UI: format picker, free-college monthly summary card, phone wrap (1.5 h).
- [ ] T4 Tests locking free vs. paid and report format rules (1 h).
- [ ] T5 Live check after deploy, Sneha (1 h).

## V2-24 Cancel recurring-plan mandate (spec 3 Dec, `docs/V2-24_CANCEL_RECURRING_MANDATE.md`)
Must work before college and company recurring plans (`RECURRING_PLANS_ENABLED=true`) open. Money work: reviewed before deploy. Immediate `POST /api/payments/cancel-plan` mandate stop (`cancelRecurring.js`) is already in main; these are the gaps.
- [ ] T1 Fix `cancelRecurring.js` (`collegeProfile.college`) and reset `College`/`Company` plan fields on cancel (1.5 h).
- [ ] T2 Auto-Renewal OFF stops the Razorpay mandate at cycle end (1.5 h).
- [ ] T3 Add Cancel button and safe Auto-Renewal toggle on `company/Subscription.jsx` (1.5 h).
- [ ] T4 Stop old mandates on refund, plan switch, and Free downgrade (1.5 h).
- [ ] T5 Handle `subscription.cancelled` and `subscription.completed` in webhook (1 h).
- [ ] T8 Admin > Users > Delete stops the org's Razorpay mandate first; nothing deleted if Razorpay refuses (1 h, found 4 Dec).
- [ ] T6 Money review, Kamar or Sneha (30 min).
- [ ] T7 Live check in Razorpay test mode before opening recurring plans, Sneha (1.5 h).

## Next: Version 2.1 Grow
- [ ] Job seeker welcome email series.
- [ ] Home page latest and sponsored jobs, and logo strips.
- [ ] Matching engine on, with match reasons on job cards (test on 10 real profiles first).
- [ ] Quick apply, WhatsApp share and alerts.
- [ ] Admin WhatsApp alerts for urgent items only (refund requests, failed payments); the rest stays in the 9 am daily summary. Needs the Meta alert template approved first (Aakash #443). Kamar asked on 7 Dec 2026 to plan this for the next launch.
- [ ] College first-week tools.
- [ ] Blog admin (needs real photos first).

## Later: Version 2.2 Drives and 2.3
- [ ] Walk-in drives for companies, hospitals and shops; drive tracking for colleges; five free pilot drives.
- [ ] Tamil and English language switch.
- [ ] Category pages and tests, NAAC export, referrals, phone OTP if needed, response time on company profiles, banner slots.
- [ ] Spike alerts to Kamar; Monday advisor note emailed.

## Version 3
- [ ] Android app on Google Play (a wrapper of the installable website). Brought forward by Kamar on 6 Dec 2026.
  - Done 6 Dec: Android wrapper built and the cloud build passed (PR #82); Play listing text and assetlinks template are in `android/`.
  - Kamar: tell Claude the Play Console account type (Organisation or Personal) and the date it was created; install the test APK from the GitHub Actions run (artifact `velaivaaipu-android`) and test on a phone: Razorpay payment, Google and LinkedIn login return, resume upload from camera.
  - Sneha: merge PR #82; create the app in the Play Console; put `assetlinks.json` (template in `android/`) on velaivaaipu.in with the Play signing SHA-256; add the upload-key secrets in GitHub; upload the release bundle to the closed test (Personal account) or production (Organisation).
  - Dates: Personal account created after 13 Nov 2023 needs 12+ testers opted in for 14 days in a row before the production request, so live about 2.5 weeks after the closed test starts. Organisation account has no closed test; live about 1 week after submit. Exact dates once the account type is known.
  - Claude cannot sign in to the Play Console.
- [ ] iPhone: use Add to Home Screen for now. Apple App Store app (needs a Mac, Apple Developer account about $99 a year, and real app features beyond the website) to be decided on Mon 4 Jan 2027 after looking at Android install numbers.
- [ ] A native app only if the numbers justify it.

## Rules that stay
Never push to main without review. Do not enter or print passwords, keys or tokens. Do not touch `.env` values. Do not change plan prices, GST (18%) or the Razorpay setup. Do not loosen any admin check without a test.
