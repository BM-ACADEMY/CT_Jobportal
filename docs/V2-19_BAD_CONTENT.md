# V2-19 Bad content: block, report reason, flags

Status: spec and tasks (30 Nov 2026). Owner decision 12 Nov 2026: **no approval of every job.** Jobs go live straight away; bad wording is stopped by a word check, and anything the check misses is caught by job seeker reports and the admin "Needs review" list.

## What we want

1. A recruiter who posts a job with vulgar, abusive or adult wording is stopped and told why in plain words, so they can fix it and post again.
2. A job seeker can report a live job and choose "Vulgar, abusive or adult content" as the reason.
3. Admins see every flagged or reported job in one place, with the reasons, and can mark it fine or hide it.

## Already in main (checked in the code, 30 Nov)

| Part | Where | Status |
|---|---|---|
| Word list (English letters, plus common Tamil and Hindi abuse in English letters; honest job words like "escort driver" left out) | `server/utils/contentFlags.js` | Done |
| Block on post and on edit, with the reason to the recruiter (`code: content_blocked`); drafts are not checked until published; admins get a bell notice | `server/controllers/jobController.js` (`blockForContent`, `CONTENT_BLOCK_MSG`) | Done |
| Post Job form shows the server's reason as a toast | `client/src/pages/company/PostJob.jsx` | Done |
| Report a job, with reason "Vulgar, abusive or adult content" and a short note; one report per person per job; the job stays visible | `ReportJobButton.jsx`, `jobReportController.js`, `models/JobReport.js` | Done |
| Flags `inappropriate_content` and `reported_by_users` put the job in Admin > Manage jobs "Needs review"; admin marks it checked | `jobScamFlags.js`, `jobScamReviewController.js`, `ManageJobs.jsx` | Done |
| Tests | `server/tests/contentHold.test.js`, `contentReview.test.js` | Done |

## Gaps (the work left)

1. **Admins cannot read the report reasons.** Manage jobs shows "reported by 3 users" but not what they chose or wrote. The reasons are saved in `JobReport` and never shown.
2. **Job fair wording gives the wrong reason.** A fair sent in with vulgar wording is refused with "A job fair must be free for job seekers..." (`jobFairController.js`, `submitFair`). It should say the wording is the problem.
3. **The reason disappears too fast on phones.** The block reason is a long toast that fades in a few seconds. It should stay on the form above the Post button until the recruiter edits the text.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Server: `GET /api/admin/jobs/:id/reports` (admin, subadmin) returns each report's reason, note and date, newest first. Reporter's name only, no email or phone. Test. | `jobReportController.js`, `server/routes/adminRoutes.js` (next to `scam-review`), new test | 1 h | Test passes; a non-admin gets 403 |
| T2 | Manage jobs: make "reported by N users" a button that opens a small list (reason in plain words, note, date). Works at phone width. | `client/src/pages/admin/ManageJobs.jsx` | 1.5 h | Admin taps it on a phone and reads the reasons |
| T3 | Job fair: check `inappropriateText` first and refuse with "This fair was not sent because the wording is vulgar, abusive or adult. Please remove it and send it again." Keep the money/OTP message for scam flags. Test. | `server/controllers/jobFairController.js`, `server/tests/fairSubmit.test.js` | 45 min | Test passes for both messages |
| T4 | Post Job form: when the answer has `code: 'content_blocked'`, show the reason in a red box above the Post button (as well as the toast); clear it when title or description changes. | `client/src/pages/company/PostJob.jsx` | 1 h | Box shows and stays; goes away after an edit |
| T5 | Live check after deploy (Sneha): post a job with a blocked word, then fix and post; report a test job as vulgar; open the reasons in Manage jobs; send a fair with a blocked word. Add the rows to `docs/FULL_TEST_SHEET.md`. | test sheet | 45 min | All rows pass on the live site |

Order: T1 then T2; T3 and T4 can go any time. One branch and one PR per task, or T1+T2 together.

## Not in this item

- Approving every job before it goes live (owner said no, 12 Nov).
- Checking company profile text, candidate profiles, chat messages or images. Ask Kamar if any of these is needed; each would be its own item.
- Tamil-script words (the list only covers English letters). Needs a Tamil reader to give the list.
- Auto-hiding a job after a number of reports. Reports only put the job in "Needs review"; an admin decides.
