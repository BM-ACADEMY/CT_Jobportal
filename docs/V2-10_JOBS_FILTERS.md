# V2-10 Jobs page: stronger filters, easier to use, filter by place

Status: spec and tasks (2 Dec 2026). Owner decisions 9 and 12 Nov 2026. Release 7 Dec (set 28 Nov): build and test Wed 2 to Fri 4 Dec. Roadmap "Order of work" item 4 (place chips, no-degree, part-time and contract filters) is already done; this item finishes the job.

## What we want

1. A job seeker on a phone finds local jobs in a few taps: pick a town, tick "freshers" or "part-time", see the list.
2. One place, one name: "Pondicherry", "Puducherry" and "Pondy" are the same town, in the chips and in the search box.
3. A filtered list can be shared (WhatsApp) or reopened, and Back keeps the filters.
4. On a phone, the "Show jobs" button and "Clear all" are always in reach.

## Already in main (checked in `client/src/pages/Jobs.jsx`, 2 Dec)

| Part | Status |
|---|---|
| Search box (typo-tolerant) and place box; place from the link (`?loc=`, `/jobs/in/<place>`) | Done |
| Place chips: towns that have jobs now, with counts (top 10) | Done |
| Filters: category, job type, contract, part-time hours, salary, experience, freshers, education (incl. no degree), work mode, date posted, walk-in | Done |
| Quick filter row above the list; active filter chips; Clear all | Done |
| "No jobs: closest fix, remove one filter" hint | Done |
| Phone filter drawer with "Show N Results" | Done |
| Remembers pay, experience, type, mode, education and posted filters on this phone | Done |
| Sort; "Matched for you" tab for job seekers | Done |

## Gaps (the work left)

1. **Same town, two chips.** Chips group by the exact text before the first comma, so "Pondicherry" and "Puducherry" are counted apart. Typing "Pondy" or "Puducherry" misses jobs saved as "Pondicherry" (the spellings are too far apart for the typo matching). Same for Trichy / Tiruchirappalli, Chennai / Madras, Kovai / Coimbatore.
2. **Filters are not in the link.** Only search, place, category, education and tab are read from the link, and nothing is written back. A shared link or Back loses job type, pay, experience, mode, posted and walk-in.
3. **Phone drawer button is at the bottom.** "Show N Results" sits under the whole filter list; on a phone you scroll past every section to reach it, and Clear all is not in the drawer.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Place names: a short list of towns with their other spellings (Puducherry: Pondicherry, Pondy; Tiruchirappalli: Trichy; Chennai: Madras; Coimbatore: Kovai; ...). Chips count each town once under one name; the place box matches a job if any spelling matches. Test. | new `client/src/utils/placeNames.js`, `client/src/pages/Jobs.jsx`, new test | 1.5 h | Test passes; "Pondy" shows Puducherry and Pondicherry jobs; one chip |
| T2 | Filters in the link: every filter is written to the link as it changes (replacing, not adding, browser history) and read back on open. A link's filters win over the ones remembered on the phone. | `client/src/pages/Jobs.jsx` | 1.5 h | Copy a filtered link into a new tab or WhatsApp: same list; Back keeps the filters |
| T3 | Phone drawer: a bar fixed to the bottom of the drawer with "Clear all" and "Show N jobs"; the Filters button shows how many filters are on. 16px text, 44px buttons. | `client/src/pages/Jobs.jsx` | 1 h | On a 360px phone both buttons are visible without scrolling |
| T4 | Live check (Sneha), phone and laptop: chips for Puducherry; "Pondy" search; share a filtered link; drawer buttons; "closest fix" hint still works. Add rows to `docs/FULL_TEST_SHEET.md`. | test sheet | 45 min | All rows pass on the live site |

Order: any. T2 and T3 both edit `Jobs.jsx`; do them one after the other to avoid clashes.

## Schedule to the 7 Dec release

- Wed 2 Dec: T1, T2.
- Thu 3 Dec: T3; deploy.
- Fri 4 Dec: T4 live check; fixes the same day.
- Mon 7 Dec: release.

## Not in this item

- Distance or "near me" (needs map positions for every job).
- Moving filtering to the server or paging (the list is filtered in the browser; fine at today's numbers).
- Saved searches and alerts (WhatsApp job alerts are a separate item).
- Changing the job posting form or how cities are saved.
