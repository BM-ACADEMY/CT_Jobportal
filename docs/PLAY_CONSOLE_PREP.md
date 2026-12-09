# Velai Vaaippu Android app: Play Console prep (task E)

Checked against the code in main on 9 Dec 2026 (commit after `ceb560d`). The Android app is a wrapper of https://velaivaaipu.in (`android/`, Trusted Web Activity), so everything the website collects counts for the app.

## 1. Test job seeker login (done by hand; never in a task comment)

Google's reviewers sign in with it (Play Console > App content > App access).

1. On https://velaivaaipu.in/register choose **Job seeker**. Name: **Test Student (Play review)**. Use a company-controlled email (e.g. a new Gmail for Play review), not a personal one, and a strong password.
2. Enter the email code. The account must sign in with **email + password** (reviewers cannot receive codes later).
3. Fill in the profile: city, a sample resume (no real person's data), two skills, education. Take one free skill test.
4. Sign out, sign in again with email + password to confirm it works.
5. Send the email and password to Kamar **directly by WhatsApp or phone**. Kamar enters them in Play Console > App content > App access ("All or some functionality is restricted").

## 2. Data safety form: answers that match the code

**Data collected** (all "Collected"; required unless marked optional):

| Play data type | What it is in Velaivaaipu | Purpose |
|---|---|---|
| Name | Account name | Account management, app functionality |
| Email address | Login and messages | Account management, communications |
| Phone number | Profile, WhatsApp alerts (opt-in) | Account management, communications |
| Other info: user IDs | Google sign-in ID | Account management |
| Photos (optional) | Profile photo, cover photo, company logo; picked from the phone (Android may offer the camera; the app itself has no camera permission) | App functionality |
| Files and docs | Resume and uploaded documents (certificates, KYC for companies and colleges) | App functionality |
| Approximate location (optional) | City and state the user types. No GPS | App functionality (jobs near you) |
| Other info: profile details | Education, work experience, skills, current and expected salary, notice period | App functionality |
| Messages: other in-app messages | Chat between candidates and recruiters; support tickets | App functionality |
| Purchase history | Plans and add-ons bought (on the website) and invoices | Account management |
| App activity: app interactions | Pages viewed, jobs viewed, applications, skill tests (Google Analytics, Meta Pixel) | Analytics, advertising or marketing |
| Device or other IDs | Push notification token (only if the user allows notifications) | App functionality |

**Data shared** (given to another company that uses it for its own purposes):

| Shared with | Data | Why |
|---|---|---|
| **Employers on Velaivaaipu** | Profile and resume when a candidate applies, or when the candidate's profile is visible in candidate search | App functionality (user expects it) |
| **Meta (Facebook Pixel)** | App interactions, sign-up and job-posted events | Advertising or marketing |

**Service providers** (process data for us; Play does not count these as "shared", but list them in the privacy policy):

| Service | Data | Use |
|---|---|---|
| Razorpay | Name, email, phone, payment details (card data stays with Razorpay) | Payments on the website |
| Google Analytics | App interactions | Analytics |
| OpenRouter, OpenAI, Google Gemini | Resume text and profile details when the user uses an AI feature | AI resume review, skill tests, job match |
| Hostinger mail (Brevo planned) | Email address and message | Sign-up codes, receipts, alerts |
| Meta WhatsApp Cloud API | Phone number and message | WhatsApp alerts and support inbox |
| Cloudflare Turnstile | Browser signals at sign-up and login | Bot protection |
| Jitsi (meet.jit.si) | Video and audio of an interview, only when a video interview is used | Video interviews |
| Google sign-in | Name, email, Google ID | Sign-in |
| Google Firebase Cloud Messaging | Push token | Notifications |

**Corrections to the draft in the task:**
- **LinkedIn sign-in: remove.** The code supports it but it is not switched on (no LinkedIn keys on the server). Only **Google** sign-in is live. GitHub sign-in is also not set up.
- **"Camera or photo access"**: declare **Photos** (and Files and docs). The app does not ask for the camera permission; the phone's file picker offers the camera.
- **Shared with Razorpay and Google Analytics**: they are **service providers**, not "shared". The ones to declare as shared are **employers** (candidate applies) and **Meta Pixel** (advertising).
- **Privacy policy gap (checked 9 Dec):** it already names Google Analytics, Meta Pixel, OpenAI, OpenRouter, Razorpay and WhatsApp, but **not** Cloudflare Turnstile, Jitsi, the mail service (Hostinger/Brevo), Google Gemini or push notifications. Add them before submitting, so the policy matches the form. Policy wording changes go to Kamar (and the lawyer review) first.

**Security practices**
- Data is encrypted in transit: **Yes** (HTTPS on velaivaaipu.in and api.velaivaaipu.in).
- Users can request deletion: **Yes**. Delete account URL: **https://velaivaaipu.in/delete-account**.
- Data sold: **No**.

## 3. Delete account: yes, a page exists

- Public page (put this URL in Play Console): **https://velaivaaipu.in/delete-account** (live, linked in the site footer).
- In the app: Settings > "Delete my account" for job seekers, recruiters and team members (type DELETE and the password). It removes profile, resume, documents, photo, notifications, email history and skill test results, and signs out everywhere.
- Company and college owners: by email to hello@velaivaaipu.in (the page says so).
- Kept: payment and invoice records without the name (tax law). Declare: "Some data is kept for legal reasons (payments)."

## 4. Payments in the Android app: decided and live

- Kamar chose **option A on 7 Dec: hide all buying in the Android app.** Built and live: in the app (it opens `/?source=twa`), the plans, subscription and extras pages show "Not available in the app"; Plans, My Plan, Buy Extras and Upgrade links are hidden; walk-in drives offer the free plan only; no prices or add-on offers. Purchases made on the website still work in the app. The website is unchanged.
- **Opening the website to pay from inside the app is not allowed** by Google's Payments policy (no links or buttons that lead to another way to pay), unless the app joins Google's alternative billing programme for India, which still charges a Google fee.
- Check on a phone: `https://velaivaaipu.in/plans?source=twa` shows "Not available in the app".

## Who does what

| Who | What |
|---|---|
| Sneha | Create the test login (section 1) and send it to Kamar directly |
| Kamar | Enter the test login (App access) and the data safety answers (section 2) in Play Console; delete-account URL (section 3) |
| Claude | Update the privacy policy text if Kamar wants the service list added |
