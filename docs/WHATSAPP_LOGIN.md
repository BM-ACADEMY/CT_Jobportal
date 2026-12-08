# WhatsApp OTP login (job seekers, India)

Off by default. Nothing shows on the login page until `WHATSAPP_LOGIN_ENABLED=true`.

## Meta template to request (Kamar, in WhatsApp Manager)
- Category: Authentication
- Name: `velaivaaipu_login_otp` (or set `WA_OTP_TEMPLATE` to whatever name you use)
- Language: English (`en`), same as the other approved templates
- Button: "Copy code"
- Options: add the security recommendation ("For your security, do not share this code"); code expiry 5 minutes
- Meta writes the message text for this category: "*{{1}}* is your verification code."

## Switching on (Sneha)
1. Merge and deploy. The new database fields are `whatsappPhone` (unique, sparse), `whatsappVerifiedAt` and a `PhoneOtp` collection that clears itself.
2. `WA_PHONE_NUMBER_ID` and `META_PAGE_ACCESS_TOKEN` are the existing WhatsApp settings; no new keys.
3. After Meta approves the template: set `WHATSAPP_LOGIN_ENABLED=true`, optionally `WA_OTP_DAILY_CAP` (default 500 codes a day), restart.
4. Test with a real phone: new number (creates a job seeker), the same number again (same account), a wrong code 5 times (locks).

## Rules built in
- Code: 6 digits, valid 5 minutes, single use, stored only as a hash.
- 5 wrong tries burn the code. At most 3 codes per number per hour. Daily cap on total codes. Per-IP limit and the same bot check as email login.
- A new number creates a job seeker with a placeholder `<phone>@whatsapp.portal` address (never mailed). The person can add a real email in the profile.
- If WhatsApp cannot deliver and the number is linked to a real email, the code goes to that email instead.
- India numbers only in version 1.
