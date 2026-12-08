# College test sheet - run on the live site (velaivaaipu.in)

For Kamar or the team. Use a fresh college account and a private window. Keep the admin account in a normal window so you can approve the college.

Code facts used to write this sheet (`client/src/components/common/Sidebar.jsx`, `server/controllers/adminController.js`):
- The college menu has: Dashboard, Students, Internships, Campus Drives, Student Verification, Placement Tools, Calendar & Employers, Reports, My Plan, Payment History, College Settings & Documents, Help & Support, Review Velaivaaipu.
- A new college waits in Admin -> College Verification until an admin approves it. Test colleges (`isTest`) are left out of the admin "colleges pending" count.
- The admin menu shows a red count on College Verification (PRs #86 and #87).
- Do not run `server/scripts/createCollegeAccount.js` against the live database; it writes a demo college there.

## Set up
| # | Step | Expected | Result |
|---|---|---|---|
| 1 | In a private window sign up as a **College** with an email you control, for example `name+college1@gmail.com`, and a clearly fake college name (Test College Puducherry) | Account created, email/OTP verification works | |
| 2 | As admin, open the left menu | College Verification shows a red count that went up by 1 within a minute | |
| 3 | Admin: College Verification, open the new college, approve it | Status changes to approved; the red count goes down | |
| 4 | College window: reload and log in | Dashboard opens; the welcome tour and "how this page works" banners show once | |

## Pages (as the college)
| # | Page | What to try | Expected | Result |
|---|---|---|---|---|
| 5 | Dashboard | Open it | Checklist (details, verification, first drive, first students) with a percent; no errors | |
| 6 | Students | Invite one student by email and by link/QR | Invite arrives; the student can join; the list updates | |
| 7 | Student Verification | Open it | Pending/verified students listed; verify or reject one works | |
| 8 | Campus Drives | Create a drive (title, date, venue) | Drive saved; QR / share link works | |
| 9 | Internships | Open it | Internships are free for colleges; page loads | |
| 10 | Placement Tools and Calendar & Employers | Open both | Pages load; adding a calendar item works | |
| 11 | Reports | Open it | Report page loads; empty states are friendly | |
| 12 | College Settings & Documents | Edit the college details and upload a document | Saves; the file opens | |
| 13 | My Plan and Payment History | Open both | Plan shown (free limits); Payment History empty for a new college | |
| 14 | Help & Support | Raise a test ticket | Ticket created; admin sees it and the Support Tickets count goes up | |

## Admin side checks
| # | Check | Expected | Result |
|---|---|---|---|
| 15 | Admin -> Needs action | The new ticket and the college appear | |
| 16 | A browser alert beep when a new item arrives (bell in the admin menu) | Beep once; mute button works | |
| 17 | Admin -> Users | The test college user is listed | |

## Android app
| # | Check | Expected | Result |
|---|---|---|---|
| 18 | Log in as the college in the Android app | Same menu; no buying button anywhere (payments are hidden in the app) | |

## Clean up
Delete the test college and its user from Admin -> Users, and the test ticket, so real college numbers stay clean.
