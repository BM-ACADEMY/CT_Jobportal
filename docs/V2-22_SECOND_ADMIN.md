# V2-22 Second admin login (Lokeshwari): all admin menus, each page locked until the owner approves it

Status: T1 to T7 built on branch `v2-22-page-access` (9 Dec 2026), waiting for the T8 security review. Spec updated with Kamar's flow the same day. Owner decision 16 Nov; scope from Kamar, 5 Dec. **Security work: a person reviews the code before it is merged.** Database and production steps are done by hand.

## What the owner wants

1. The second admin sees **the same menu as the admin**: every admin page.
2. Opening a page they have no access to shows a lock and a **"Get access from admin"** button. Nothing on the page loads.
3. The button sends a request to the admin (bell and Needs action).
4. The admin approves **for that page** with one of three levels, or declines:
   - **View only**: can open and read the page.
   - **Edit**: view, plus add and change things.
   - **Full**: edit, plus delete.
5. The second admin gets that access on that page straight away, without signing out. The admin can change or remove it at any time.
6. Any admin page added later shows up in the menu the same way, locked.

## Why the second admin today sees only a few menus

There are two different logins:

| Login | What it sees today | Use |
|---|---|---|
| **Staff** (role `subadmin`, Admin > Staff) | Home plus only the areas ticked for that person (tickets, users, requests, colleges, WhatsApp). **This is the screen with only a few menus.** | Support, counsellor, college verifier, sales. Unchanged by this item. |
| **Limited admin** (Admin > Admins, invite, `level: limited`) | The full admin menu, with every page open except risky actions (delete, money, exports, adding admins), which are always blocked | **Lokeshwari's login.** This item changes it. |

This item builds on the **Limited admin** login. It already opens the full admin panel and is checked on every admin route (`server/middlewares/adminLevel.js`). Today it works as a block list (everything except risky actions). It becomes an allow list: locked until approved, page by page, at the approved level.

## Already in main (checked 9 Dec)

- Email invite for a second admin; Owner and Limited levels (`server/models/Admin.js`, `adminInviteController.js`, Admin > Admins). Lokeshwari is already set to Limited, and her invite is on hold.
- A server check that runs inside every admin route for Limited admins (`adminLevel.js`, test `adminLevel.test.js`).
- Needs action inbox and the bell (`server/utils/needsAction.js`, `notifyUser`).
- Open problem (22 Nov): a Limited test admin deleted a job on the live site, although main refuses it. T9 checks this on the live site.

## How it will work

- **Page list:** one list of every admin page (about 41), each with a key, a name, its menu path and the server paths it uses. It lives in `server/config/adminPages.js`, with the same list in the client. A test fails if an admin menu item or an admin-only server route is missing, so new pages can't be left out.
- **Access per page:** saved on the Limited admin as `pageAccess: { companies: 'view', jobs: 'edit', … }`, empty at the start.
- **Server check:** for a Limited admin request, the server finds the page from the path, then:
  - **View only** allows reading (GET).
  - **Edit** also allows adding and changing (POST, PUT, PATCH).
  - **Full** also allows deleting (DELETE) and CSV exports.
  - No access, or a path that isn't in the list, is refused (403).
- **Never grantable, Owner only:** Admin > Admins and Staff (who is admin), and security settings (2-step login). Confirmed by Kamar, 9 Dec.
- **Requests:** at most one waiting request per page per admin. Requests show in the admin's Needs action with buttons for **View only**, **Edit**, **Full** and **Decline**. Every approval, change and removal is logged (who, which page, which level, when).

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Page list for every admin page (server and client), with a test that every admin menu item and admin-only route is listed | `server/config/adminPages.js`, `client/src/config/adminPages.js`, test | 2 h | Test passes, and fails when a page or route is left out |
| T2 | Access records: `pageAccess` on Admin (empty at start); Owner-only endpoint to set or remove a level, logged; `/admin/me` returns level and access | `models/Admin.js`, controller, `routes/adminRoutes.js`, test | 1.5 h | A Limited admin can't change anyone's access (403); an Owner can |
| T3 | Server check: path → page → level (view = read, edit = add/change, full = delete and export); unknown paths refused; never-grantable pages stay Owner-only | `middlewares/adminLevel.js`, test | 2 h | Tests for each level, for an unknown path and for a never-grantable page; Owner unaffected |
| T4 | Menu and locked page: the Limited admin sees the full admin menu; a page without access shows a lock card and **"Get access from admin"**; after sending: "Request sent, waiting for the admin" | `Sidebar.jsx`, admin route guard in `routes/AppRoutes.jsx`, small `LockedPage` component | 1.5 h | Screenshots: full menu; locked page; request sent |
| T5 | Request and approve: the request endpoint (one waiting request per page) creates a Needs action item and bell alert for Owners, with **View only / Edit / Full / Decline**; the second admin gets a bell message with the answer; access works without signing out | `needsAction.js` source, controller, `NeedsAction.jsx`, test | 2 h | Request → owner picks Edit → the page opens with edit access; Decline → the page stays locked with a message |
| T6 | Admin > Admins: for each Limited admin, a list of pages with their level (None / View only / Edit / Full), so the owner can change or remove it | `ManageAdmins.jsx` | 1.5 h | The owner changes a level and the second admin sees the change on the next click |
| T7 | Clear limits on the page: a "View only" or "Edit" tag at the top of the page; a refused action shows "Your access is View only. Ask the admin for Edit." instead of an error | admin layout, axios error handler | 1 h | Screenshot of a View only page and the message on a refused action |
| T8 | Security review (a person: Kamar or Sneha) of T1 to T7 before merge. Repo rule: no push to main without review | Pull request | 30 min | Reviewer approves |
| T9 | Live check (Sneha, after deploy) with a **test** Limited admin: full menu, all locked; request Companies, owner approves View only (can read, can't change); change to Full (can delete); a page that isn't approved is still refused; the 22 Nov delete problem is closed | `docs/FULL_TEST_SHEET.md` | 1 h | All rows pass on the live site |
| T10 | Invite Lokeshwari (Kamar), then approve her requests as they come | Admin > Admins | 15 min | She signs in, sees all menus, and only approved pages work |

Order: T1 → T2 → T3 (the security core), then T4, T5, T6, T7, then T8 review, deploy, T9, T10.

## Owner decisions (Kamar, 9 Dec 2026)

1. **Never grantable: yes.** Admin > Admins, Staff and security settings (2-step login) stay Owner-only, even with Full access.
2. **Money pages** (refunds, prices, coupons, plans, job limits): **yes, by the admin's approval**, like any other page, at the level the admin chooses (View only, Edit or Full). Nothing on them is open without an approval.

## Not in this item

- Staff (subadmin) logins: unchanged.
- Access that ends by itself after a few days.
- Hiding single buttons on each page (the server refuses the action and the page explains why; per-button hiding can come later).
- Two-step login for admins (separate item).
