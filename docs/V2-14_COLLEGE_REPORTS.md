# V2-14 College reports: standard, NAAC-format, or monthly summary

Status: spec and tasks (3 Dec 2026; checked again against the code on 4 Dec: the gaps below are still open, nothing built yet). Owner decision 11 Nov 2026: **paid colleges get the full placement report and the NAAC-format report — and choose either report or both; free colleges get a short monthly summary email.**

## What we want

1. **Free colleges (`campus_free`):** receive one short monthly summary email (3 key numbers and 1 next step, no PDF/XLSX). Full PDF and NAAC exports are locked with a clear upgrade prompt.
2. **Paid colleges (`campus_lite`, `campus_pro`, `campus_elite`):** choose whether they want the **Standard placement report** (PDF), the **NAAC-format report** (6-sheet XLSX workbook), or **Both**.
3. **Scheduled & one-tap delivery:** automatic reports (monthly for Lite, weekly for Pro/Elite) and "Generate Report Now" / "Send again" deliver the format(s) the college picked to the Principal Email and Additional Report Recipients.
4. **Simple and mobile-first:** easy format switch on Reports and College Settings, and action buttons that wrap cleanly on phones.

## Already in main (checked in the code, 3 Dec)

| Part | Where | Status |
|---|---|---|
| Free colleges short monthly summary email (once a month in India time, 3 numbers + next step, off with `FREE_COLLEGE_SUMMARY=off`) | `server/utils/freeCollegeSummary.js`, `server/cron/freeCollegeSummary.js`, `server/tests/freeCollegeSummary.test.js` | Done |
| Standard placement report PDF (manual + scheduled weekly for Pro/Elite, monthly for Lite; skips `campus_free`) + 1-page & full summary PDFs | `server/controllers/collegeController.js`, `server/controllers/collegeToolsController.js`, `server/utils/pdfGenerator.js`, `server/cron/reportScheduler.js`, `server/models/CollegePlacementReport.js` | Done (standard PDF only) |
| NAAC-format export (6-sheet XLSX + CSV, academic year & department filters, evidence-gap log, CSV import) | `server/controllers/accreditationController.js` (`buildWorkbook`, `exportAccreditation`), `server/routes/collegeRoutes.js` (`/accreditation-export`) | Done (on-demand only) |
| College Reports & Settings pages (buttons, past reports list, "Send again", Principal Email + Additional Report Recipients) | `client/src/pages/college/Reports.jsx`, `client/src/pages/college/Settings.jsx` | Done |

## Gaps (the work left)

1. **No choice of report format.** `College` has no `reportFormat` field (`standard`, `naac`, `both`), and neither `Reports.jsx` nor `Settings.jsx` lets a paid college pick Standard, NAAC-format, or Both.
2. **Scheduled and "Generate Report Now" reports ignore NAAC.** `generatePlacementReportForCollege` (`collegeController.js`) only builds the standard PDF (`generatePlacementReportPdf`); `CollegePlacementReport` has no `reportFormat` or `naacReportUrl`, and `reportEmail.js` only links one PDF.
3. **Free colleges are not gated on paid report endpoints.** `POST /api/college/reports/generate`, `GET /api/college/reports/summary-pdf`, `GET /api/college/reports/one-page-pdf`, `POST /api/college/reports/send-to-principal`, and `GET /api/college/accreditation-export` do not block `campus_free` colleges, and `Reports.jsx` tells every college — even free ones — that PDF reports are auto-generated monthly.
4. **Mobile button wrapping on Reports.** The top action bar in `Reports.jsx` (`flex gap-2` without `flex-wrap`) can overflow on narrow phone screens.

## Tasks (each 2 hours or less)

| # | Task | Files | Time | Done when |
|---|---|---|---|---|
| T1 | Report format preference & paid gating on the server: add `reportFormat` (`'standard' \| 'naac' \| 'both'`, default `'standard'`) to `College` and allow saving it in `PUT /api/college/profile` (returned in profile and `dashboard-stats`). Gate paid report/export routes (`/reports/generate`, `/reports/summary-pdf`, `/reports/one-page-pdf`, `/reports/send-to-principal`, `/accreditation-export`) for `campus_free` with a plain 403 upgrade message. | `server/models/College.js`, `server/controllers/collegeController.js`, `server/controllers/collegeToolsController.js`, `server/controllers/accreditationController.js` | 1.5 h | Paid colleges can save `reportFormat`; `campus_free` gets 403 on paid report exports |
| T2 | Generate & email Standard, NAAC, or Both: share `loadAccreditationData` + `buildWorkbook` from `accreditationController.js`, save `reportFormat` and `naacReportUrl` (`.xlsx` in uploads) on `CollegePlacementReport`, and update `generatePlacementReportForCollege` + `reportEmail.js` so `standard`, `naac`, and `both` create and email the chosen link(s). | `server/controllers/accreditationController.js`, `server/controllers/collegeController.js`, `server/models/CollegePlacementReport.js`, `server/utils/reportEmail.js` | 1.5 h | Generating a report with `naac` or `both` saves and emails the NAAC `.xlsx` link (and PDF when `both`) |
| T3 | Reports & Settings UI: add the 3-way `Report format` picker (`Standard`, `NAAC-format`, `Both`) in `Reports.jsx` and `Settings.jsx` for paid colleges; show both PDF and NAAC download links in the past-reports list; show `campus_free` colleges a clear "Monthly summary email" card with an Upgrade button instead of locked export clutter; add `flex-wrap` to action buttons on phones. | `client/src/pages/college/Reports.jsx`, `client/src/pages/college/Settings.jsx` | 1.5 h | Paid colleges pick Standard / NAAC / Both in 1 tap; free colleges see the monthly summary card; clean on phone width |
| T4 | Lock the rules in tests: `campus_free` gets the monthly summary (`freeCollegeSummary`), is skipped by `reportScheduler`, and gets 403 on paid exports; paid colleges generate `standard`, `naac`, or `both` as configured and email the right links. | `server/tests/collegeReports.test.js`, `server/tests/freeCollegeSummary.test.js` | 1 h | All tests pass |
| T5 | Live check (Sneha): test a verified Free college (exports blocked with upgrade prompt, monthly summary preview clean on phone) and a Paid college (switch between Standard, NAAC, and Both; click "Generate Report Now"; check email links and downloads on phone and laptop). Tick rows in `docs/FULL_TEST_SHEET.md`. | `docs/FULL_TEST_SHEET.md` | 1 h | All rows pass |

## Open question for Kamar (before T1)

- **Taking exports away from free colleges.** Today a free college can download the PDF reports and the NAAC export. Gap 3 and T1 would block them (403 with an upgrade message). The 11 Nov decision says free colleges get the monthly summary email; it does not say to remove what they have now. Kamar to confirm: block them (as T1 says), or keep the downloads and only send the paid formats by email to paid colleges. If he says keep, drop the gating part of T1 and the "locked" card in T3 (saves about 45 minutes).

## Not in this item

- Changing the Campus plan prices or features matrix.
- Custom NAAC framework formulas beyond the existing 6-sheet workbook in `accreditationController.js`.
- WhatsApp template changes (the existing `report_delivery_for_tp_officers_tpos` template stays as is).
