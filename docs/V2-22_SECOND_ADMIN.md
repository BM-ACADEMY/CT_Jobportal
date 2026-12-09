# V2-22 Second admin login (Lokeshwari): every admin page listed, each OFF until the owner approves it

Status: spec and tasks (9 Dec 2026). Owner decision 16 Nov; scope from Kamar, 5 Dec. **Security work: a person reviews the code before it is merged.** Database and production steps are done by hand.

## What the owner wants

- The second admin sees **every admin page** in the menu, but **all of them are switched off** at the start.
- A page works only after the **owner approves it**. The owner can switch it off again at any time.
- **Any new admin page** added later must show up in this list automatically, also switched off.

## Already in main (checked 9 Dec)

| What | Where |
|---|---|
| Second admin by email invite; each admin is **Owner** or **Limited** (new admins are Limited) | `server/models/Admin.js` (`level`), `adminInviteController.js`, Admin > Admins (`ManageAdmins.jsx`), test `adminInvite.test.js` |
| Server-wide check for Limited admins, inside every admin route: **blocks** deleting, money and plans, editing or blocking users, CSV exports, security settings, adding admins | `server/middlewares/adminLevel.js` (`BLOCKED` list), test `adminLevel.test.js` |
| Staff accounts (role `subadmin`): 5 areas only (tickets, users read-only, requests, colleges, WhatsApp) | `server/config/staffPermissions.js`, `docs/STAFF_ROLES.md` |

**The gap:** today a Limited admin can open **every** admin page except the risky actions (a block list). The owner wants the opposite: **nothing** until approved, page by page (an allow list). Lokeshwari's account is already set to Limited, and her invite is on hold (22 Nov problem: a Limited test admin deleted a job on the live site, although main refuses it).

## How it will work

1. **One page list.** Each admin menu page (about 41) gets a key, a name and the server paths it uses (`server/config/adminPages.js`, the same list in the client). A test fails if an admin menu item or an admin-only server route is not in the list, so new pages can't be missed.
2. **Per-admin switches.** A Limited admin gets `pages: []` (all off). Admin > Admins shows a switch for each page. **Only an Owner** can change them, and every change is logged (who, which page, when).
3. **Server check.** A Limited admin's request is allowed only if its path belongs to a page that is switched on. Unknown paths are refused. The current `BLOCKED` list **still applies on top**, so deleting, money, plans, exports and adding admins stay Owner-only even when the page is on.
4. **Menu.** Every page shows. Pages that are off are greyed out with a lock and a **"Request access"** button. Opening one directly shows the same message, not the page.
5. **Approval.** "Request access" puts an item in the owner's **Needs action** and bell. The owner approves with one click, which switches that page on, or declines.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Page list: key, name, menu path and server paths for every admin page, in server and client; test that every admin menu item and every admin-only route is listed | `server/config/adminPages.js`, `client/src/config/adminPages.js`, test | 2 h | Test passes and fails when a page or route is left out |
| T2 | Per-admin switches: `pages` on Admin (default empty); Owner-only endpoint to set them, with a log entry; `/admin/me` returns level and pages | `models/Admin.js`, `adminInviteController.js` (or new controller), `routes/adminRoutes.js`, test | 1.5 h | A Limited admin cannot change their own or anyone's pages (403); an Owner can |
| T3 | Server check: Limited admin allowed only on switched-on pages; unknown paths refused; `BLOCKED` list still applies | `middlewares/adminLevel.js`, test | 2 h | Tests: page off = 403; page on = 200; page on + delete = 403; Owner unaffected |
| T4 | Admin > Admins: page switches for each Limited admin, grouped like the menu, all off at the start | `client/src/pages/admin/ManageAdmins.jsx` | 1.5 h | The owner can switch pages on and off and sees the change straight away |
| T5 | Menu and page guard: all pages listed; pages that are off are greyed with a lock and "Request access"; direct links show the message | `Sidebar.jsx`, `routes/AppRoutes.jsx` (admin route guard) | 1.5 h | Screenshots: Limited admin with no pages, and with 2 pages switched on |
| T6 | Request and approve: "Request access" creates a Needs action item and bell alert for Owners; approve switches the page on; decline tells the admin | `needsAction.js` source, small controller, `NeedsAction.jsx` | 2 h | Request → owner approves → the page opens for the admin without signing out |
| T7 | Security review (a person: Kamar or Sneha) of T1 to T6 before merge. Repo rule: no push to main without review | Pull request | 30 min | Reviewer approves |
| T8 | Live check (Sneha, after deploy) with a **test** Limited admin: menu all locked; API refuses; switch on Companies → works; delete a job → still refused (closes the 22 Nov problem) | `docs/FULL_TEST_SHEET.md` | 1 h | All rows pass on the live site |
| T9 | Invite Lokeshwari (Kamar): send the invite, then switch on only the pages she needs | Admin > Admins | 15 min | She signs in and sees only her approved pages working |

Order: T1 → T2 → T3 (the security core), then T4, T5, T6, then T7 review, deploy, T8, T9.

## Questions for Kamar (before T3)

1. **Which login?** Recommended: build this on the **Limited admin** (Admin collection), which already sees the full admin panel and is checked on every admin route. Staff accounts (role `subadmin`) stay as they are, for support, counsellor, college verifier and sales. Default in this spec: Limited admin.
2. **Risky actions:** should an approved page ever allow deleting, refunds, prices or exports for the second admin? Default in this spec: **no, those stay Owner-only** even when the page is on.

## Not in this item

- Changing Staff (subadmin) roles or their 5 areas.
- Time limits on approvals (for example, access that ends after 7 days).
- Two-step login for admins (separate item).
