# V2-17 Internships: free for students and verified companies

Status: spec and tasks (30 Nov 2026). Owner decision 9 Nov 2026: **internships are free for students, and free for verified companies up to 3 live at a time. The home page leads with "Find your internship. Free."** We earn later through add-ons (Sponsored, Urgent and the like), **not** through new plans or price changes.

## What we want

1. Students never pay to find or apply for an internship.
2. A verified company can keep 3 internships live without using a paid job slot, and can see how many of the 3 it has used.
3. An unverified company is told that verifying makes internships free.
4. Students see "Find your internship. Free." near the top of the home page, both when logged out and when logged in.
5. No plan, price or add-on changes in this item.

## Already in main (checked in the code, 30 Nov)

| Part | Where | Status |
|---|---|---|
| 3 free live internships for verified companies, not counted against job slots | `server/utils/internship.js` (`FREE_LIVE_INTERNSHIPS = 3`, `freeInternshipSlot`), `jobController.js` create and reopen | Done |
| `free` can never be set from the form | `jobController.js` (update strips `internship.free`) | Done |
| Internship details required (duration, paid/unpaid stipend, mode) | `cleanInternship` | Done |
| "Internships must be free for students" rule on the post form; "Never pay" warning on the Internships page | `PostJob.jsx`, `Internships.jsx`, test `internshipFreeNotice.test.js` | Done |
| Applying is free; only the Priority badge is a paid extra | `applicationController.js` | Done |
| "Find your internship. Free." home band with up to 3 live internships | `client/src/components/home/HomeInternships.jsx` | Built, but placed low |
| Public `/internships` page | `client/src/pages/Internships.jsx` | Done |

## Gaps (the work left)

1. **Home focus.** The band sits about ten sections down the logged-out home page (`HomeGuest.jsx`). The hero has no internship link. Logged-in job seekers (`HomeJobseeker.jsx`) do not see it at all.
2. **Companies cannot see their free count.** The post form says "up to 3 free" but not how many are used. A 4th internship falls back to the plan and gets "Job posting limit reached... upgrade your plan", which does not mention internships.
3. **Unverified companies are not told** that verifying makes internships free.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Server: `GET /api/jobs/internship-slots` (recruiter or company user) returns `{ verified, used, max: 3 }`. When a non-free internship hits the plan limit, the message says "You already have 3 free internships live. Close one, or use a job slot." Test. | `server/controllers/jobController.js`, `server/routes/job.js`, `server/utils/internship.js`, new test | 1.5 h | Test passes; numbers match the company's live free internships |
| T2 | Post Job form: when the job type is Internship, show "2 of 3 free internships used", or for an unverified company "Get your company verified to post up to 3 internships free" with a link to verification. | `client/src/pages/company/PostJob.jsx` | 1 h | The right line shows for a verified and an unverified test company, on a phone |
| T3 | Logged-out home: move `<HomeInternships />` to straight after the hero, and add a small "Looking for an internship? Free" link under the search box that opens `/internships`. | `client/src/pages/home/HomeGuest.jsx` | 1 h | Band is the second section; link works; phone layout fine |
| T4 | Logged-in job seeker home: show `<HomeInternships />` near the top. Hide its "Hiring interns? Post free" button for logged-in job seekers. | `client/src/pages/home/HomeJobseeker.jsx`, `client/src/components/home/HomeInternships.jsx` | 45 min | A logged-in student sees the band and no hiring button |
| T5 | Live check after deploy (Sneha): post 3 internships as a verified test company (no slot used), try a 4th (clear message), check the line on the form for an unverified company, and check both home pages on a phone. Add rows to `docs/FULL_TEST_SHEET.md`. | test sheet | 45 min | All rows pass on the live site |

Order: T1 then T2; T3 and T4 any time (no server change needed).

## Not in this item

- New plans, price changes or new add-ons (owner said earn through add-ons later). Existing Sponsored and Urgent add-ons already work on any job, internships included.
- Changing the number 3.
- Paging or a server filter for internships (the Internships page and band filter the public job list in the browser; fine at today's numbers).
- Internship certificates and college internship tracking (already built, unchanged).
