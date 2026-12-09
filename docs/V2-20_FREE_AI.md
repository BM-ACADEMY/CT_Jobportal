# V2-20 Free AI for candidates: job match and skill tests unlimited, resume tools say when the limit opens again, paid users not limited

Status: spec and tasks (9 Dec 2026). Owner decision 9 Nov 2026. AI goes through OpenRouter and counts as marketing budget.

## Already in main (checked 9 Dec)

| Rule | State | Where |
|---|---|---|
| Resume tools limited for free-plan candidates only | Done. AI resume builder 5 and resume checker 10 uses per rolling 7 days (each use comes back 7 days after it was used). Settings: `FREE_AI_RESUME_BUILD`, `FREE_AI_RESUME_CHECK`, `FREE_AI_WINDOW_DAYS`, `FREE_AI_LIMITS=off` | `server/utils/freeAi.js`, `middlewares/freeAiLimit.js`, `routes/user.js` |
| Says exactly when the limit opens again | Done for the resume builder and checker: the server sends the exact time and the screen shows "no checks now (next one on Thu 10 Dec, 4:30 pm)" and how many are left | `freeAiLimit.js`, `client/.../AIGenerateModal.jsx`, `GET /api/user/free-ai-status` |
| Paid users not limited | Done for the resume tools (an active plan with a price skips the count) | `isPaid` in `freeAi.js` |
| Job match checks unlimited | Done: no plan count. Only a hidden safety stop of 40 a day per person against scripts | `routes/job.js` (`aiDailyCap('match')`) |
| Skill tests unlimited | Done per person: no count | `routes/assessmentRoutes.js` |
| Marketing budget view | Done: Admin > Signup sources shows free AI use and an estimated cost (`FREE_AI_COST_PER_CALL`); optional site-wide daily ceiling (`FREE_AI_DAILY_CEILING`) and auto-adjusting target (`FREE_AI_TARGET_PER_DAY`) | `freeAiController.js`, `Growth.jsx` |

## Gaps

1. **Job match: no exact time, and an unclear error.** When the 40-a-day safety stop is reached, the server says "try again tomorrow" and the job page only shows "Failed to calculate AI match score".
2. **Paid users still hit the hidden safety stops** (40 job match checks, 15 resume tool uses a day), with the same "tomorrow" message.
3. **Skill tests can be blocked at colleges.** The limit is per network: 40 test starts per 15 minutes. A college computer lab shares one network, so a class taking tests together is stopped with "Too many tests started from this network".
4. **AI Resume Review page** (`/candidate/ai-resume-review`, the expert review) is a plan or pay-per feature with a lifetime count. When used up it says "limit reached or not included", with no time and no next step.
5. **Live numbers not confirmed.** No `FREE_AI_*` values are in the live server `.env`, so the defaults (5 builds, 10 checks per 7 days, no daily ceiling) are in use, and the admin cost estimate has no price per call.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Job match: the safety-stop message gives the exact time it opens again (midnight India time, e.g. "from 12:00 am, Thu 10 Dec"); the job page shows the server's message instead of "Failed to calculate" | `middlewares/aiDailyCap.js`, `client/src/pages/JobDetails.jsx`, test | 1 h | Test: the 429 message has the time; the job page shows it |
| T2 | Paid users not limited: skip the hidden daily safety stops for an active paid plan (or a much higher stop; Kamar picks) | `middlewares/aiDailyCap.js`, test | 1 h | Test: paid user passes after 40 checks; free user stops with the time |
| T3 | Skill tests at colleges: count signed-in candidates per person instead of per network; keep the network limit only for signed-out visitors | `routes/assessmentRoutes.js`, `middlewares/rateLimit.js` (key by user id), test | 1.5 h | Test: 60 signed-in students on one network can all start a test; a script without login is still slowed |
| T4 | AI Resume Review page: when used up, say what is included and when (or that it is in paid plans), with the next step, instead of "limit reached or not included" | `controllers/requestController.js`, `client/.../AiResumeReview.jsx` | 1 h | Message names the plan count and the next step |
| T5 | Live numbers (Sneha, by hand, after Kamar's answer): set `FREE_AI_RESUME_BUILD`, `FREE_AI_RESUME_CHECK`, `FREE_AI_WINDOW_DAYS`, `FREE_AI_COST_PER_CALL` and, if wanted, `FREE_AI_DAILY_CEILING` in the server `.env`; restart | server `.env` | 15 min | Admin > Signup sources shows the numbers and a cost estimate |
| T6 | Live check (Sneha): free test candidate uses the resume checker until the limit and sees the exact time; a paid test candidate is not stopped; 3 job match checks work; a skill test starts | `docs/FULL_TEST_SHEET.md` | 45 min | All rows pass on the live site |
| T7 | Notes: roadmap and handover | `ROADMAP.md`, `docs/VERSION_2_ROADMAP.md` | 15 min | Notes match |

Order: T1, T2, T3, T4 (code, one branch), then T5 and T6 after deploy, T7.

## Questions for Kamar

1. **Numbers:** keep 5 AI resume builds and 10 resume checks per 7 days for free candidates, or change them? And the monthly marketing budget for free AI (to set the daily ceiling)?
2. **Paid users:** no safety stop at all, or a high one (for example 200 a day) only to stop scripts? Default in this spec: a high one.
3. **AI Resume Review page** (the expert review): stay a paid feature, or also free with the same 7-day limit?

## Not in this item

- AI for companies and recruiters (candidate matching, job post help).
- Changing the AI model or provider (stays OpenRouter).
