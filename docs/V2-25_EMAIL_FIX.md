# V2-25 Permanent email fix: codes from hello@velaivaaipu.in through a mail service, with SPF, DKIM and DMARC

Status: spec and tasks (7 Dec 2026). Must-have for the V2 launch (scope approved by Kamar, 5 Dec). DNS, mail account and server settings are done by hand.

## Update 21 Dec 2026: re-check before the proof (T1, T2)

Live DNS checked again through Google DNS:

| Record | State |
|---|---|
| SPF | One record, `v=spf1 include:_spf.mail.hostinger.com include:spf.brevo.com ~all`. Covers both Hostinger and Brevo. |
| DKIM, Brevo | `brevo1` and `brevo2` resolve to live RSA keys (`brevo15`, `brevo16.dkim.brevo.com`). |
| DKIM, Hostinger | `hostingermail-a` has a live key. `-b` and `-c` are empty (`p=`), which is how Hostinger marks retired keys. |
| DMARC | `v=DMARC1; p=none; rua=mailto:hello@velaivaaipu.in` |
| `brevo-code` | **Still two:** `47b2cadac640fe3f1240a74c75387fec` and `2741c837b1404d440d57f0ad80123feb`. T2 is not done. |
| Bounce webhook | `POST https://api.velaivaaipu.in/api/webhooks/email/brevo` answers 401 without the secret (as designed). Whether Brevo reaches it with 200 is checked in Brevo. |

**This spec changed on 12 Dec.** `docs/MAIL_SPLIT_MAILBOXES.md` (commit b306a96) moved app mail to Hostinger mailboxes: codes come from `verify@velaivaaipu.in`, other mail from `updates@velaivaaipu.in`, replies go to hello@. Where those env pairs are set, mail does **not** go through Brevo. So for T1 and T2:

1. On the server, first check which path is live: is `CODE_USER_EMAIL` set, and what is `EMAIL_HOST`? Also check that the running code includes b306a96 (the server can lag main).
2. T1 proof: the code mail should be From `verify@velaivaaipu.in`. In Show original, SPF, DKIM and DMARC should be PASS, with DKIM `d=velaivaaipu.in`. Hostinger signs with `hostingermail-a`; Brevo would sign with `brevo1`/`brevo2`. Either passes DMARC because both sign as velaivaaipu.in. Check Gmail, Outlook (message source) and Yahoo (View raw message). Write down which selector signed it.
3. T2 then depends on step 1. If Brevo still carries mail (`EMAIL_HOST=smtp-relay.brevo.com`, or the overflow through hello@), do the clean-up as written. If nothing is sent through Brevo any more, Kamar decides whether to keep one Brevo account as a standby or close it. Either way, remove the `brevo-code` TXT of the account that is not kept, and clear or cancel the held resends.

## Finding (7 Dec): most of it is already done

Checked on 7 Dec, in the code and in the live DNS (Google DNS, `nslookup`):

| Part | State | Where |
|---|---|---|
| Sending service | Brevo chosen and its domain records are live (see below). The code sends through any SMTP relay; no code change is needed to switch. | `server/utils/sendEmail.js`, `docs/MAIL_SWITCH_AND_ROLLBACK.md` |
| Sender address | `MAIL_FROM="Velaivaaipu" <hello@velaivaaipu.in>`, `MAIL_REPLY_TO=hello@velaivaaipu.in` | `server/.env.example` |
| SPF | PASS: one record, `v=spf1 include:_spf.mail.hostinger.com include:spf.brevo.com ~all` | live DNS |
| DKIM | PASS: `brevo1._domainkey` and `brevo2._domainkey` point to Brevo keys; Hostinger keys (`hostingermail-a`, `-b`) also there for the backup sender | live DNS |
| DMARC | PASS (monitor mode): `v=DMARC1; p=none; rua=mailto:hello@velaivaaipu.in` | live DNS |
| MX (replies) | Hostinger `mx1`/`mx2`; replies reach the hello@ mailbox | live DNS |
| TLS check, timeouts, backup sender, bounce webhook, code counter | In main | `sendEmail.js`, `routes/emailWebhook.js`, `docs/BOUNCE_HANDLING.md` |

So the roadmap line "SPF, DKIM and DMARC [NOT STARTED, needs DNS access]" is out of date.

## Gaps still open

1. **Not proven on the live site.** Nobody has recorded a code mail with SPF, DKIM and DMARC all PASS in Gmail "Show original". We also don't know from the code whether the live server's `EMAIL_HOST` is Brevo.
2. **Codes can still be held.** Brevo held 38 resends (roadmap, Nov). The free plan is about 300 mails a day, shared by codes, receipts and other mail. When the credits or the daily limit run out, Brevo accepts the mail and then holds it. Our server sees a success, so the backup sender never runs. Nothing in the code warns anyone.
3. **Two `brevo-code` TXT records** in DNS: the domain was verified from two Brevo accounts. Only one should be in use.
4. **DMARC is monitor-only** (`p=none`). It should move to `p=quarantine` after two clean weeks.
5. Backup sender: Hostinger refused the mailbox password (535) and its limit is 100 a day. That is tracked under "Reliable codes" and is not part of this item.

## Tasks (each 2 hours or less)

| # | Task | Who | Time | Done when |
|---|---|---|---|---|
| T1 | Live proof: on the server, confirm `EMAIL_HOST=smtp-relay.brevo.com` and `MAIL_FROM` is hello@. Sign up with a Gmail, an Outlook and a Yahoo test address (fake names). In Gmail, "Show original": SPF, DKIM and DMARC PASS, From hello@velaivaaipu.in. Note the mail-tester.com score. If the server is not on Brevo yet, follow `docs/MAIL_SWITCH_AND_ROLLBACK.md` (keep the old values for rollback). By hand. | Sneha | 45 min | Screenshot of "Show original" with 3 PASS; codes in the inbox (not spam) for all 3 |
| T2 | Brevo account clean-up with the Brevo login: find which account the server uses; remove the other account's `brevo-code` TXT; check the plan, credits and daily limit; clear the held resends; confirm the bounce webhook is set (`docs/BOUNCE_HANDLING.md`). By hand. | Kamar (login) and Sneha | 1 h | One Brevo account, one `brevo-code` record, no held mails, webhook shows 200 |
| T3 | Decide the plan so codes are never held: stay on the free plan (about 300 a day) or a paid Brevo plan. Check current prices in Brevo. Money: Kamar decides. | Kamar | 15 min | Decision written in this file |
| T4 | Credits warning (code): once a day, read the Brevo account (`GET https://api.brevo.com/v3/account` with `BREVO_API_KEY`). If credits are low, or today's sending is near the daily limit, alert admins in the bell and by email (through the backup sender). It does nothing if the key is unset. Add `BREVO_API_KEY` to `.env.example`. Test with a fake response. | Claude, reviewed by Sneha | 1.5 h | Test passes; with a real key, Admin gets the alert when the limit is set low |
| T5 | DMARC tighten: after 2 clean weeks of reports (from about 21 Dec), change `_dmarc` to `v=DMARC1; p=quarantine; rua=mailto:hello@velaivaaipu.in`. DNS by hand. | Sneha | 15 min | `nslookup -type=txt _dmarc.velaivaaipu.in` shows `p=quarantine` |
| T6 | Update the roadmap and handover notes: SPF, DKIM and DMARC done, with the T1 proof. | Claude | 15 min | Notes match the live state |

Order: T1 and T2 before the 7 Dec launch, then T3, T4, and T5 last.

## How to check DNS yourself

`nslookup -type=txt velaivaaipu.in 8.8.8.8`, `nslookup -type=txt _dmarc.velaivaaipu.in 8.8.8.8`, `nslookup -type=cname brevo1._domainkey.velaivaaipu.in 8.8.8.8`. Or `cd server && node scripts/checkMailDns.js velaivaaipu.in brevo1._domainkey brevo2._domainkey` (needs a network that allows DNS lookups from Node).

## Not in this item

- Moving to Amazon SES (only if Brevo's limits are not enough after T3).
- The Hostinger backup mailbox password (Reliable codes item).
- Lifecycle mail rollout (after T1 passes, 20 a day first).
