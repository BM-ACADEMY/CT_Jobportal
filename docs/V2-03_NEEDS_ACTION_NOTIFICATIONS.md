# V2-03 Admin: notifications for needs-action items

Status: spec and tasks (1 Dec 2026). Version 2 admin autopilot. Release 7 Dec (set 28 Nov): build and test Wed 2 to Fri 4 Dec. Builds on V2-01 (inbox) and V2-02 (auto-assign).

## What we want

1. The person who owns an item hears about it **when it becomes theirs**, not only a day later.
2. Every notice opens a page that person can use (staff cannot open Admin > Needs action).
3. Nothing waits silently: the owner is told at 24 hours and again when it is overdue at 48 hours; the admins are told at 48 hours; a summary arrives every morning.
4. Few, useful messages: bell and phone (push) for "yours now"; email only for reminders, overdue items and the summary.

## Already in main (checked in the code, 1 Dec)

| Notice | Who | How | Where |
|---|---|---|---|
| New request arrived | Its owner (by rule), else admins | Bell, email, push | `server/utils/requestOwnerAlert.js` |
| Waiting more than 24 hours | Owner, once | Bell, email, push | `server/cron/adminFollowUp.js` (every 15 min) |
| Waiting more than 48 hours | Admins, once per item, with a list | Bell, email, push | same |
| Daily summary 9:00 India time | Admins | Bell, email | `runDailyDigest` |
| Failed payments | Admins, every 30 min | Bell, email | `runPaymentAlerts` |
| Switch off all of the above | `ADMIN_FOLLOWUP_ENABLED=false` | | |
| Channels: bell + email + push in one call | | | `server/utils/inAppNotifications.js` (`notifyUser`, `notifyRoles`) |
| Phone push | Built, **off until the push keys are set on the server** | | `docs/WEB_PUSH.md` |

## Gaps (the work left)

1. **No "assigned to you" notice.** When the 15-minute job or an admin gives an item to someone (other than new requests), nothing is sent. They learn about it at 24 hours.
2. **Staff get a link they cannot open.** Reminders link to `/admin/needs-action`, which is admin-only. Staff land on an error.
3. **The owner is not told when their item goes overdue.** Only the admins are told at 48 hours.
4. **Push is off**, so nothing reaches a phone unless the email is read.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | "Assigned to you" notice: when auto-assign gives an item, or an admin assigns one to someone else, send that person "New for you: <label>: <title>" by bell and push (`email: false`). Sent once per item and owner (`AdminAlertLog` key `assigned:<kind>:<id>:<owner>`). New requests are skipped (they already get the arrival alert). Test. | `server/cron/adminFollowUp.js`, `server/controllers/needsActionController.js` (`assignItem`), `server/utils/adminFollowUp.js`, test | 1.5 h | Test passes; a test ticket assigned to Support shows in their bell within 15 min |
| T2 | Right link: reminders and "assigned" notices open the item's own page (`item.link`, such as `/admin/tickets`) instead of `/admin/needs-action`. Admin escalations and the summary keep the inbox link. Test. | `server/cron/adminFollowUp.js`, test | 30 min | Staff tap the notice and land on a page they can use |
| T3 | Overdue notice to the owner: at 48 hours, besides telling the admins, tell the owner once: "Overdue: <title>. The admin has been told." Test. | `server/utils/adminFollowUp.js` (`planReminders`), `server/cron/adminFollowUp.js`, `server/tests/adminFollowUp.test.js` | 45 min | Test passes; a reminder key `overdue-owner:<kind>:<id>` is sent once |
| T4 | Switch on phone push (Sneha, with Kamar's OK): set the push keys on the server as in `docs/WEB_PUSH.md`, then each admin and staff member taps "Allow notifications" once on their phone. Claude does not touch `.env`. | server `.env` (Sneha only), `docs/WEB_PUSH.md` | 45 min | A test notice reaches a phone |
| T5 | Live check (Sneha, Fri 4 Dec): assign a ticket to Support (bell and push within 15 min, link opens Tickets); leave one 24 h and 48 h (set the date back in the database) and check owner and admin notices; 9:00 summary arrives; with `ADMIN_FOLLOWUP_ENABLED=false` nothing is sent. Tick in `docs/AUTOPILOT_CHECK.md`. | `docs/AUTOPILOT_CHECK.md` | 1.5 h | All rows pass on the live site |

## Schedule to the 7 Dec release

- Tue 1 Dec: this spec agreed (Kamar). Kamar says yes or no to push (T4).
- Wed 2 Dec: T1, T2, T3.
- Thu 3 Dec: deploy; T4 push keys.
- Fri 4 Dec: T5 live check; fixes the same day.
- Mon 7 Dec: release.

## Not in this item

- WhatsApp or SMS notices to admins (cost and Meta approval).
- Per-person settings (quiet hours, choose channels).
- A morning summary for each staff member (they have "My items" on their home page from V2-02).
- Changing the 24 h and 48 h times or the 9:00 summary.
