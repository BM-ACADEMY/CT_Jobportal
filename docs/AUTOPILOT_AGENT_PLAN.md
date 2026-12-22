# Admin-panel autopilot agent: plan, tools and monthly cost

For: Kamar, to approve or change. Written 21 Dec 2026. Kamar's decisions added 22 Dec 2026.
Status: **approved with changes (22 Dec), build by 31 Dec.** Nothing is switched on yet. Staging first; each part goes live only after Kamar sees the staging test. Do not disturb the sales push. Aakash splits the tasks.

## Kamar's decisions (22 Dec 2026)

These replace the matching parts of the plan below.

1. **Doubtful job posts: flag and hide** until a person reviews. New: a **daily review queue** in the admin panel (Needs action > Job review), listing hidden jobs with the reason, oldest first, with Approve (goes live) and Reject (stays hidden, the company is told why).
2. **College enquiry replies are sent automatically**, with these safeguards:
   - at most **50 replies a day**; **100 a day after one week with no complaints** (Kamar or Karthika raises it, it does not raise itself)
   - reply **only to colleges that wrote to us first** (a saved enquiry), never cold mail
   - a STOP or unsubscribe message gets **one confirmation**, then nothing ever again
   - anything about **price, a complaint or legal** is not answered by the agent; it goes to **Karthika**
   - **every reply is logged** (who, when, what was sent, why)
   - **one pause switch** stops all autopilot sending (mail and WhatsApp) at once
3. **WhatsApp job alerts: ON**, only for students who opted in. **Daily cap 150 messages, monthly limit Rs 500.** First step: submit the job-alert template to Meta for approval.
4. **Demo booking calendar: Karthika owns it.** The agent sends Karthika's booking link.
5. **Build by 31 Dec.**

**Check before building (WhatsApp):** at about Rs 0.9 a message (Meta marketing rate, to be confirmed), Rs 500 buys about 550 messages a month, about 18 a day. A cap of 150 a day would use Rs 500 in about 4 days. Both limits will be built: sending stops at whichever comes first, so the Rs 500 is never passed, but alerts would stop early in the month. Kamar to choose: keep Rs 500 (about 18 a day), or raise the monthly limit to match 150 a day (about Rs 4,000). If Meta classes the template as utility (about Rs 0.12), Rs 500 covers about 140 a day.

## In one paragraph

The autopilot does five jobs: checks new job posts, welcomes new companies and seekers, sends seekers matching new jobs, replies to college enquiries with a demo link, and sends Kamar a daily report. Most of the parts are already in the code; the autopilot connects them and adds AI only where reading text is needed. Estimated AI cost is **about Rs 100 to 200 a month**, under a hard cap of **Rs 1,000**, with an alert at **Rs 800 (80%)**. People still decide anything about money, deleting accounts or rejecting a company.

## What already exists (we reuse it)

| Part | Where | State |
|---|---|---|
| Agent switchboard: on/off per agent, pause, Rs 1,000 monthly AI cap, a log of every run | `server/utils/agentGuard.js`, Admin > Agents | In main. The cap stops agents at Rs 1,000. **No 80% alert yet.** |
| Scam and bad-word flags on job posts | `utils/jobScamFlags.js`, `utils/contentFlags.js` | Word rules only, no AI. Flagged jobs go to Needs action. |
| Needs-action inbox, auto-assign, reminders | `utils/needsAction.js`, `cron/adminFollowUp.js` | In main |
| Welcome mails (day 0, 2 and 5) | `cron/lifecycleMails.js` | In main, no AI |
| Job matching for a seeker | `utils/lifecycle/jobMatch.js` | In main, no AI. WhatsApp job alerts exist but are off. |
| Contact form | `POST /api/public/contact`, `ContactMessage` | Saves and emails us. Nobody replies automatically. |
| Morning brief to the Super Admin, 09:15 | `cron/morningBrief.js` | In main, off unless switched on |

## The five jobs

| # | Job | What the agent does | AI? | Guardrails |
|---|---|---|---|---|
| 1 | Check job posts | Every 15 minutes, reads new posts. Clean posts stay live and are marked "checked". Doubtful ones (fee to apply, no company, odd pay, adult or abusive words, copied text) go to Needs action with the reason. | Yes, small model, only for posts the word rules did not already decide | Never deletes a job. Hiding a doubtful job before review is **Kamar's choice** (see Decisions). |
| 2 | Welcome | Uses the existing welcome mails. Adds one in-app "first step" for each new company (post a job) and seeker (finish the profile). | No | Mail only to people who signed up. Once per person. |
| 3 | Match seekers to new jobs | Once a day, sends each seeker up to 3 new matching jobs by email and in the app. WhatsApp only to people who said yes. | No (rules) | At most one message a week per person. Unsubscribe link. |
| 4 | College enquiries and demos | Reads each college enquiry, writes a reply that answers the question and includes the demo booking link. **A person presses Send for the first 2 weeks**; after that it can send on its own if Kamar agrees. | Yes, mid-size model | Never quotes a price other than the live plan prices. Never promises discounts. |
| 5 | Daily report to Kamar | Adds an "Autopilot" part to the 09:15 morning brief: jobs checked and flagged, welcomes and matches sent, enquiries answered, demos booked, AI spend this month against the cap. | Yes, one short summary | Read-only |

## Tools

| Tool | Used for | Already have? |
|---|---|---|
| OpenRouter (AI) | Jobs 1, 4, 5 | Yes. **A separate key for the agents, with its own Rs 1,000 credit limit, set by hand.** That limit stops spending even if our counter is wrong. |
| MongoDB, node-cron, the existing server | Everything | Yes |
| Hostinger mail (updates@) | Welcome and match mails | Yes. Limit about 100 mails a day per mailbox, see Risks. |
| WhatsApp Cloud API (Meta) | Job matches, opted-in seekers only | Set up, off. Needs the approved job-alert template. |
| Booking link (Google Calendar appointment page or Cal.com free) | Demo bookings | No. Kamar or sales creates it; the agent only sends the link. |
| Admin > Agents panel | On/off, pause, spend | Yes |

## Monthly cost (estimate)

Prices to check on openrouter.ai and Meta's rate card before approval. Rate used: Rs 90 to the dollar.

| Item | Volume (guess) | Model | Cost a month |
|---|---|---|---|
| Job checks | 900 posts | Gemini 2.5 Flash-Lite ($0.10 / $0.40 per million tokens in / out) | about Rs 20 |
| Enquiry replies | 300 enquiries | Gemini 2.5 Flash ($0.30 / $2.50) | about Rs 45 |
| Daily report summary | 30 | Gemini 2.5 Flash | about Rs 10 |
| Welcome and matches | all | no AI | Rs 0 |
| **AI total** | | | **about Rs 75; plan for Rs 100 to 200 with retries and growth** |
| AI cap | | | **Rs 1,000, alert at Rs 800** |
| WhatsApp job alerts (outside the AI cap) | capped at 300 messages | Meta marketing rate, about Rs 0.9 each | up to about Rs 270, or Rs 0 if left off |
| Server and staging | same VPS | | Rs 0 extra |

**Important fix before the cap can be trusted.** The counter now guesses Rs 0.30 for every 1,000 tokens. That is about 10 times the real price of these models, so the cap would stop the agents at roughly Rs 100 of real spend. The build reads the real cost from OpenRouter's reply instead of guessing.

## The Rs 1,000 cap and the 80% alert

1. Every agent call goes through `agentGuard`. At Rs 1,000 this month, all agents stop until the 1st (this part exists).
2. **New:** when spend passes Rs 800, Kamar gets one bell notification and one email that month: "Autopilot has used Rs 800 of Rs 1,000".
3. Backstop: the agents' own OpenRouter key has a Rs 1,000 credit limit, set by hand in OpenRouter.
4. The cap covers the autopilot only. The job-seeker AI tools (resume check, assistant) keep their own daily limits.

## How it goes live

1. **Kamar approves this plan** (or changes it).
2. **Staging (1 day, by hand):** a second copy of the API on the same VPS, with its own database copy, port and address (for example `staging.velaivaaipu.in`). All mail goes to a test inbox, WhatsApp to test numbers only. A backup of the live database is taken before the copy.
3. **Build (about 5 working days):** each job is a separate agent in the switchboard, off by default, with tests. Order: 80% alert and real cost first, then 5 (report), 1 (job checks), 2, 3, 4.
4. **Test on staging:** someone who did not build it tests each job with test accounts and test numbers, with screenshots.
5. **Kamar approves the test results.**
6. **Live, one job at a time,** one week each, starting with the report and job checks. Database backup before every deploy.

## Decisions for Kamar

Decided on 22 Dec, see the top of this page. Still open: the WhatsApp monthly limit against the daily cap.

## Risks

- **Mail limit.** updates@ can send about 100 mails a day. Welcome and match mails share it with receipts. Matches go as one weekly mail per person, capped per day; if signups grow, keep one Brevo account as a second sender (see `docs/V2-25_EMAIL_FIX.md`).
- **Wrong AI judgement.** The agent never deletes, never rejects a company, never touches payments. Everything it flags is shown to a person.
- **Price in replies.** Enquiry replies take prices from the live plans, never from the AI.
