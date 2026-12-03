# V2-28 Home page and footer copy: stay all-India (Puducherry and Tamil Nadu as the home base)

Status: spec and tasks (3 Dec 2026). Owner decision 17 Nov 2026: **Velaivaaipu is pan-India. Home page and footer words must sound all-India, with Puducherry and Tamil Nadu shown only as the home base.** Copy and wording only: no layout, plan, price or logic change.

## What we want

1. A visitor from Bengaluru, Hyderabad or Delhi must not read the home page or footer and think "this is only for Tamil Nadu".
2. Puducherry and Tamil Nadu stay visible as "our home base" (true, and good for local trust), never as "the only area" or "our focus".
3. The office address, legal pages, and city job pages (`/jobs/pondicherry` and so on) stay local on purpose. Local pages are how we rank in Google for local searches.
4. Plain, short words. No new claims we cannot back up.

## Home page and footer wording that still sounds local (checked in the code, 3 Dec)

| # | Where | Today | Problem |
|---|---|---|---|
| 1 | `client/src/pages/home/HomeGuest.jsx` line 50 (hero floating badge) | "Local Jobs / Tamil Nadu and Puducherry" | Says the jobs are only there |
| 2 | `client/src/pages/home/HomeGuest.jsx` line 177 (hero text) | "Start with employers in Puducherry and Tamil Nadu, and find openings ... across India" | Mixed message; reads as TN first |
| 3 | `client/src/components/home/HireCta.jsx` line 13 (default text, used on the home page) | "...reach job seekers across Tamil Nadu and Puducherry." (heading just above says "India's Best Talent") | Heading and text disagree |
| 4 | `client/src/pages/home/HomeRecruiter.jsx` line 88 | "reach job seekers across Tamil Nadu and Puducherry" | Same |
| 5 | `client/src/components/home/ExplainerTabs.jsx` line 30 | "reach local job seekers" | "Local" suggests one area |
| 6 | `client/src/components/home/Footer.jsx` line 55 | "Jobs across India, with a focus on Tamil Nadu and Pondicherry." | "Focus" is the wrong signal; also "Pondicherry" here vs "Puducherry" elsewhere |
| 7 | `client/src/components/home/StepStory.jsx` (demo cards) | Every example job and company is in Chennai | Home page demo looks Chennai-only |
| 8 | Google title and description for the home page: `client/index.html`, `client/src/components/seo/PublicSEO.jsx` (`'/'` and the fallback), `server/utils/seoPages.js` (`'/'`), plus `areaServed` in `PublicSEO.jsx` | "Jobs in Tamil Nadu & Pondicherry – Apply Free" | What Google and WhatsApp previews show for the home page |

Left as it is on purpose: the footer line "not a government website or the Tamil Nadu employment exchange" (`Footer.jsx` line 98, a needed notice), the office address, the search box example "City, e.g. Puducherry", and the quick city chips on `/jobs`.

## Proposed wording (plain words, home base shown)

- Hero badge (1): **"Jobs in every city / Based in Puducherry"**
- Hero text (2): **"Free for job seekers. Find openings, walk-in drives and internships across India. Based in Puducherry, Tamil Nadu."**
- Hire CTA (3 and 4): **"Post a job in minutes and reach job seekers across India."**
- Explainer (5): **"...and reach job seekers across India."**
- Footer (6): **"Jobs across India. Based in Puducherry, Tamil Nadu. Free for job seekers."**
- Demo cards (7): mix cities (Chennai, Bengaluru, Hyderabad, Pune, Remote). Fake sample data, never real people or companies.
- Google (8): title **"Jobs in India – Apply Free | Velaivaaipu"**, description **"Find job vacancies across India, from Puducherry and Tamil Nadu to Bengaluru, Hyderabad and more. Free AI skill test, resume feedback and free applications."** and `areaServed` adds India.

## Decisions (defaults used if Kamar gives no other answer)

- **D1. Home base wording:** "Based in Puducherry, Tamil Nadu" (not "focus on"). Default: yes.
- **D2. Change the Google title of the home page now?** It can move our local Google ranking for "jobs in Pondicherry" searches. Default: change the home page only; city pages (`/jobs/pondicherry`, `/jobs/chennai` ...) keep their local titles. The SEO team checks Search Console after release. If you prefer to wait, skip T3.
- **D3. Tamil text:** Kamar checks any new Tamil wording himself before it goes live (this item adds none).

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Home page words: hero badge, hero text, Hire CTA default, recruiter band, explainer line (rows 1 to 5). Words only. Check the phone layout, since the badge text length changes. | `HomeGuest.jsx`, `HireCta.jsx`, `HomeRecruiter.jsx`, `ExplainerTabs.jsx` | 1 h | New words show; nothing wraps badly on a small phone |
| T2 | Footer line (row 6), using "Puducherry" everywhere. | `components/home/Footer.jsx` | 30 min | Footer shows the new line on every page that has it |
| T3 | Google title, description and `areaServed` for the home page (row 8), in all 3 places so they match. | `client/index.html`, `PublicSEO.jsx`, `server/utils/seoPages.js` | 1 h | View-source of `/` shows the new title; the 3 places agree |
| T4 | Mix the demo cities in `StepStory.jsx` (row 7). Sample data only. | `components/home/StepStory.jsx` | 45 min | Demo cards show more than one city |
| T5 | Guard test: a small source test that fails if the home and footer files again say "across Tamil Nadu and Puducherry" or "focus on Tamil Nadu". | `server/tests/` (new file) | 45 min | Test passes now and fails if the old words come back |
| T6 | Live check (Sneha): home page and footer on phone and desktop, logged out and logged in as job seeker, recruiter and college; link preview in WhatsApp; Google title after deploy. Tick rows in `docs/FULL_TEST_SHEET.md`. | `docs/FULL_TEST_SHEET.md` | 30 min | All rows pass; Kamar signs off |

Order: T1, T2, T4, T3, T5, T6. No database, no money code.

## Not in this item (follow-up V2-28b, if Kamar wants)

Other pages still say Tamil Nadu: `/jobs` (title, intro, "Jobs in Tamil Nadu"), `/companies`, `/plans`, `/blog`, `/free-assessment`, `/how-it-works`, `/for-companies`, `/internships`, `/drives`, category pages, the job-seeker assistant prompt (`server/utils/assistant.js`), and job pages that always write "Tamil Nadu" as the region in Google data (`JobDetails.jsx`). Each needs its own check, because some are local on purpose.

Also not here: the office address, legal pages, city pages, plan prices, GST, and any deploy (Sneha merges and deploys after review; no push to main without review).
