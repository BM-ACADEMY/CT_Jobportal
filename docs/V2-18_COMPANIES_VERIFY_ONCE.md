# V2-18 Companies: verify once; free-email (Gmail) companies get 1 live job for 14 days

Status: spec and tasks, plan approved with defaults A, B, C (3 Dec 2026). Owner decision 12 Nov 2026: **verify each company once, not every job. Companies on a free email (Gmail and the like) may register but get one live job at a time, shown for 14 days. Companies on a company email get the full free listing.**

## What we want

1. A company is verified once. After that, its jobs go live with no per-job approval.
2. A company email on the same website domain is verified at once. A free-email company sends one proof and an admin approves it.
3. A free-email company on no paid plan has one live job at a time. Each job is public for 14 days and cannot be renewed.
4. A company email or any paid plan lifts the limit.
5. No plan, price or GST change in this item.

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| Free-email list and tier rule (`isLimitedTier`, 14 days, 1 job, message) | `server/utils/emailKind.js`, `server/utils/companyTier.js` | Done |
| Company-email auto-verify at sign-up; free email never auto-verified | `server/controllers/recruiterController.js` | Done |
| Proof upload, admin approve or reject with a note, verified badge, notification | `server/controllers/companyProofController.js`, `ProofUploadForm.jsx`, `CompanyTrustCards.jsx` | Done |
| One live job check on post and on publishing a draft; server sets `shortLife`; poster cannot set it | `server/controllers/jobController.js` (`createJob`, `updateJob`, `limitedTierFull`) | Done (see gaps 1, 2) |
| Public lists and search pages hide a `shortLife` job after 14 days; no renewing | `server/utils/publicVisibility.js`, `visibilityController.js` | Done (see gap 3) |
| Unverified companies' jobs hidden from public pages | `publicVisibility.js` (`HIDE_UNVERIFIED_JOBS`) | Done |
| Banner and sign-up text explain the rule | `VerificationBanner.jsx`, `Register.jsx` | Done |
| Tests (source checks only) | `server/tests/companyTiers.test.js`, `companyTrust.test.js` | Done, but none posts a real job |

## Gaps (the work left)

1. **Clone skips the limit.** `cloneJob` strips `shortLife` and saves a draft. When the draft is published, `updateJob` only checks the limit if `job.shortLife` is true, so a free-email company can clone and publish extra jobs that live 45 days.
2. **The limit counts people, not companies.** `limitedTierFull` counts jobs by `recruiter: user._id`. A free-email company with several logins (team members) gets one job per login.
3. **The 14 days start before anyone can see the job.** A free-email company is hidden until the admin approves its proof, but the 14 days count from `createdAt`. A slow approval uses up days the public never saw.
4. **The company is not told on the job itself.** The 14-day rule shows only in the banner and on the 403 message after the second post. `PostJob.jsx` and `MyJobs.jsx` show no "shown until" date or "expired, post a new one".
5. **No test posts a real job.** Existing tests read source text, so gaps 1 to 3 pass today.

## Decisions (Kamar, 3 Dec 2026: defaults approved)

- **A. One job per company or per login?** Default: per company (T2).
- **B. When do the 14 days start for an unverified company?** Default: from the day the company is verified, or the post date if already verified (T3).
- **C. When a free-email company buys a paid plan, do its live 14-day jobs become normal 45-day jobs?** Default: no change in this item; they finish their 14 days.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Close the clone gap: when the cloner is on the limited tier, `cloneJob` sets `shortLife: true`, so publishing the draft runs the one-job check and the 14-day rule. Add a test that clones and publishes. | `server/controllers/jobController.js`, `server/tests/companyTiers.test.js` | 1 h | Test passes; second live job via clone is refused with `free_email_one_job` |
| T2 | One live job per company (question A): in `limitedTierFull`, also count the company's active `shortLife` jobs inside the 14 days (match `recruiter` OR `company`). Test with two logins on one company. | `server/controllers/jobController.js`, `server/tests/companyTiers.test.js` | 1.5 h | Two free-email logins on one company still get one live job |
| T3 | Start the 14 days when the job can be seen (question B): add `shortLifeFrom` (date) on `Job`; set it at post time if the company is verified, else set it when the admin approves the proof (`companyProofController` approve and the admin verify route). Use `shortLifeFrom` in `publicVisibility.js` (list query and `jobIsPublic`), `limitedTierFull` and the closing mail. Old jobs fall back to `createdAt`. Test. | `server/models/Job.js`, `server/utils/publicVisibility.js`, `server/utils/companyTier.js`, `server/controllers/companyProofController.js`, `server/controllers/jobController.js`, `server/cron/lifecycleMails.js`, tests | 2 h | A job posted before approval is public for 14 full days after approval |
| T4 | Show the rule on the job: in `PostJob.jsx` for limited accounts, a one-line note before publish ("Shown for 14 days. Need more? Use your company email or a paid plan."); in `MyJobs.jsx`, "Shown until <date>" or "Expired, post a new one" on short-life jobs; the 403 message gets a plain upgrade link. Check on a phone. | `client/src/pages/company/PostJob.jsx`, `client/src/pages/company/MyJobs.jsx` | 1.5 h | A free-email company sees the 14-day date on each job, on phone and desktop |
| T5 | Live check on the test site (Sneha): Gmail sign-up, proof approved, post 1 job, post 2nd (blocked), clone and publish (blocked), second login on same company (blocked), job visible after approval, hidden on day 15, company-email sign-up posts many jobs. Add rows to `docs/FULL_TEST_SHEET.md` and tick them. | `docs/FULL_TEST_SHEET.md` | 1 h | All rows pass; Kamar signs off |

Order: T1, T2, T3 (T3 after T2, same files), T4, T5. No money code, no migrations that change existing data (old jobs fall back to `createdAt`).

## Not in this item

- Plan prices, GST (18%), Razorpay settings.
- Changing the free-email list or turning company sign-up for Gmail off again.
- Approving every job (decided against on 12 Nov; bad wording is handled by V2-19).
- Deploying: Sneha merges and deploys after review (repo rule: no push to main without review).
