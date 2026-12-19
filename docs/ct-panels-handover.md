# CT panels: hand-over (tasks #686 to #693)

Staff-only panels for Telecallers and admin: CT Recruitment (all applications) and CT Requirement (requirements, resume match, shortlist). Eight stacked PRs: merge in order #686 > #687 > #688 > #689 > #690 > #691 > #692 > #693.

## Rules these PRs follow
Feature branches and PRs only. Nothing in payments, plan prices, GST, Razorpay, sign-in, OTP or .env. Staff-only (Telecaller and admin). No export anywhere. Resume files only through signed links. Every view and change is logged in TeamActivityLog.

## What was NOT run (the author had no package install and no browser)
- The full server suite (`cd server && npm test`). Five existing tests in `tests/auth/staffRoles.test.js` need express and fail the same way on main without packages.
- The client build (`cd client && npm run build`).
- Anything against a real MongoDB (aggregation in #687, `$in` regex in #691, unique index in #692).
- Any screen on a phone or desktop. No screenshots were taken.
The 89 new tests (`node --test tests/ct*.test.js`) use stubs and static checks and do pass.

## Before deploy (Aakash)
- [ ] Merge in order. Run full server tests and the client build in CI or locally.
- [ ] Read #686, #687 and #691 (permissions, applications, resume match).
- [ ] Read the `models/TeamActivityLog.js` change in #687: `company` is now required only for non-`ct_` actions; 7 `ct_` actions added.
- [ ] Staging with a real database and fake data: create a Telecaller in Admin > Staff, sign in, walk each page.
- [ ] Phone check at 360 px for CT Recruitment, CT Requirement and the Candidates tabs. Take screenshots (fake data) and put them in the PRs. Kamarudeen approves the screenshots before live.
- [ ] A Limited admin: if page approvals have a list of pages, add the two CT pages [check].
- [ ] On live: confirm `PROTECT_DOCUMENT_UPLOADS=true` is set (check the setting name only, never paste the value). Then check that a raw `/uploads/...` resume address without a signature is refused.
- [ ] After a test round, TeamActivityLog (filter action starting `ct_`) shows list, resume view, search, shortlist add and remove.
- [ ] Live deploy waits for Kamarudeen's approval.

## Permission test table (run by hand on staging)
| Caller | /api/ct/applications | /api/ct/requirements, /match, shortlist |
| --- | --- | --- |
| No login | 401 | 401 |
| Job seeker, company, recruiter, college | 403 | 403 |
| Other staff roles (support, counsellor, college verifier, sales) | 403 | 403 |
| Staff with only ct_recruitment_view | 200 | 403 |
| Staff with only ct_requirement_manage | 403 | 200 |
| Telecaller (both) | 200 | 200 |
| Admin | 200 | 200 |

## After deploy (Karthika)
Create the Telecaller logins in Admin > Staff with the `telecaller` preset, one login per person. Durga first; Kamarudeen names the others. Only after Aakash confirms the deploy and the live check passed.

## Decisions marked [confirm]
- `experience` on a requirement uses the four experience levels already on job seeker profiles.
- Any status can change to any status (Closed can be re-opened).
- A closed requirement refuses new shortlist entries.
- Any Telecaller can remove any shortlist entry.
- Resume match searches job seeker accounts only; there is no "do not contact" flag on profiles yet.
- Telecallers should not call applicants about other roles until the Privacy Policy wording is confirmed, reviewed by the lawyer and live.
