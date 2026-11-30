# V2-16 College verification kept simple

Status: spec and tasks (30 Nov 2026). Owner decision 9 Nov 2026: **a TPO or Principal registers with their role; no heavy proof documents.** An admin confirms the college with a short phone call or a check of the college email, writes one line saying how, and verifies. A proof file stays optional.

## What we want

1. At sign-up the person says who they are: **TPO** (placement officer) or **Principal**. Nothing else is asked for.
2. Admins see that role, the person's name, phone and college email, call to confirm, add a one-line note ("Called principal office 30 Nov") and verify.
3. Colleges are never told that they must upload a document. Uploading one stays possible and can speed up the check.
4. Verification still unlocks the same things as today: public drives, student packs, the logo strip.

## Today (checked in the code, 30 Nov)

| Part | Where | Today |
|---|---|---|
| Sign-up form | `client/src/pages/auth/Register.jsx` | Labels say "TPO name / email / number". No role choice. |
| Sign-up server | `server/controllers/authController.js` (role `college`) | Role always saved as `designation: 'TPO'`, but the person is also saved as the Principal (`principalName`, `principalEmail`), even when they are the TPO. |
| Admin verify without a file | `collegeController.js` `adminVerifyCollege` | Already allowed with a note of 10+ characters (`PROOF_OR_NOTE_REQUIRED`). **Keep this; it is the simple check.** |
| Admin list | `client/src/pages/admin/CollegeVerification.jsx`, `CollegeKycDetails.jsx` | Header says "Verify uploaded proof documents"; amber warning "No proof document uploaded". Role not shown. |
| College side | `client/src/pages/college/Settings.jsx` | Asks for "an authorization document or AICTE/College proof". |
| Reminder mail | `server/utils/lifecycle/mails.js` `collegeVerify` | Says "Upload your proof once". Its button opens `/college/verification`, which is the **student** approvals page (wrong page). |

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Server sign-up: accept `collegeRole` (`tpo` or `principal`, default `tpo`). Save `designation` as `TPO` or `Principal`. Fill `principalName` and `principalEmail` only when the role is Principal. Test. | `server/controllers/authController.js`, new test in `server/tests/` | 1 h | Test passes for both roles; old sign-ups still work without the field |
| T2 | Register form: for colleges, a "Your role" choice with two big buttons (TPO / Principal), required. Labels become "Your name / email / number". Phone width checked. | `client/src/pages/auth/Register.jsx` | 1 h | A college can sign up as either role on a phone |
| T3 | Admin pages: show role, name, phone and college email on each college. Header becomes "Call or email the college to confirm, add a note, then verify". Replace the amber warning with "No file. Call to confirm and add a note." Make sure the list API returns the person's `collegeProfile.designation`. | `client/src/pages/admin/CollegeVerification.jsx`, `CollegeKycDetails.jsx`, the admin colleges list in `collegeController.js` | 1.5 h | Admin sees the role and can verify with a note, no file |
| T4 | College wording: in Settings, mark the upload "Optional: a letter or ID card photo helps us verify faster". Reminder mail: "We will call you to confirm your college. Please check your phone number is right." Button goes to `/college/settings`. Update the lifecycle test if it checks this text. | `client/src/pages/college/Settings.jsx`, `server/utils/lifecycle/mails.js`, `server/tests/auth/lifecycle.test.js` | 45 min | No page or mail tells a college a document is required; the mail button opens Settings |
| T5 | Live check after deploy (Sneha): sign up one test college as TPO and one as Principal; verify one with a note and no file; confirm its drive is public. Mark both colleges as test. Add rows to `docs/FULL_TEST_SHEET.md`. | test sheet | 45 min | All rows pass on the live site |

Order: T1 then T2; T3 and T4 any time. T1+T2 can be one PR.

## Not in this item

- Removing the proof upload (it stays, optional).
- Auto-verifying by college email domain (.ac.in, .edu.in). Could be a later item; admins still decide.
- Changing what verification unlocks, or the 10-character note rule.
- Fixing old colleges' Principal fields (TPOs saved as Principal before T1). An admin can correct them in the college page when calling.
