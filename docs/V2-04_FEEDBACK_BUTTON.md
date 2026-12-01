# V2-04 In-site feedback button, sent to the admin inbox

Status: spec and tasks (1 Dec 2026). Version 2 admin autopilot. Release 7 Dec (set 28 Nov): build and test Wed 2 to Fri 4 Dec. Builds on V2-01 (inbox), V2-02 (owners) and V2-03 (notifications).

## What we want

1. A signed-in user can send feedback from any page in two taps: stars (1 to 5) and an optional line of text.
2. It lands in Admin > Needs action and Admin > Feedback straight away, with the page it came from.
3. Bad feedback (1 or 2 stars) reaches a person the same hour.
4. The admin can answer the user from the feedback page, and the item is then closed.

## Already in main (checked in the code, 1 Dec)

| Part | Where | Status |
|---|---|---|
| Round button bottom right with "Ask for help" and "Give feedback"; stars plus 500 characters; sends the page path; phone sheet | `client/src/components/feedback/SupportMenu.jsx` | Done, **inside dashboards only** (`DashboardLayout.jsx`) |
| `POST /api/feedback` (signed-in, 10 per hour per person) | `server/routes/feedbackRoutes.js`, `controllers/feedbackController.js`, `models/Feedback.js` | Done |
| New feedback shows in Needs action (type "Feedback", status `new`) | `server/utils/needsActionLoader.js` | Done |
| Admin > Feedback: list, filter by status, average rating, change status | `client/src/pages/admin/ManageFeedback.jsx` | Done |
| Live check #6 (send feedback, it appears, "done" sticks) | `docs/AUTOPILOT_CHECK.md` | Passed |

## Gaps (the work left)

1. **Not on public pages.** A signed-in student browsing Jobs, a job page or Internships (`PublicLayout.jsx`) sees no button.
2. **Bad feedback is not flagged.** A 1-star note waits in the list like any other, until someone opens the page.
3. **No way to answer.** The status can be set to "Replied", but the admin has to write the email by hand outside the site.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Show the same button on public pages for signed-in users (not for visitors, not on `/admin`). Check it does not cover the Apply button or bottom bar on a phone. | `client/src/layouts/PublicLayout.jsx` | 45 min | A signed-in student sees it on Jobs and a job page; a visitor does not |
| T2 | Low rating alert: feedback with 1 or 2 stars notifies the person set for "Feedback" in Needs action > Auto-assign, else the admins, by bell and push: "2-star feedback from <role> on <page>". Opens `/admin/feedback`. Test. | `server/controllers/feedbackController.js`, test | 1 h | Test passes; a 1-star test note rings the admin bell |
| T3 | Reply from the feedback page: a "Reply" button opens a box; sending emails the user (site email template, reply-to the support address), saves the reply text and time on the feedback, and sets status "Replied" (it then leaves Needs action). Admin only. Test. | `server/models/Feedback.js` (`reply`, `repliedAt`), `controllers/feedbackController.js`, `routes/feedbackRoutes.js`, `client/src/pages/admin/ManageFeedback.jsx`, test | 1.5 h | Test passes; the test user gets the email; the item shows "Replied" with the text |
| T4 | Live check (Sneha, Fri 4 Dec): send 5-star and 1-star feedback from a job page on a phone; the 1-star rings the bell; both show in Needs action and Feedback with the page; reply to one and check the email arrives. Tick in `docs/AUTOPILOT_CHECK.md`. | `docs/AUTOPILOT_CHECK.md` | 45 min | All rows pass on the live site |

## Schedule to the 7 Dec release

- Tue 1 Dec: this spec agreed (Kamar).
- Wed 2 Dec: T1, T2.
- Thu 3 Dec: T3; deploy.
- Fri 4 Dec: T4 live check; fixes the same day.
- Mon 7 Dec: release.

## Not in this item

- Feedback from visitors who are not signed in (spam risk; they can use the Contact page).
- Screenshots, categories ("problem", "idea") or a public feedback board.
- Staff answering feedback (stays with admins; staff have no feedback permission).
