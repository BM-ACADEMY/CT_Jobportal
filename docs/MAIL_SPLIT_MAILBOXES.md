# Split app mail across three mailboxes

Each Hostinger mailbox on the free Business Email plan can send about 100 mails a day. hello@ hit that limit four
times on 11 Dec 2026, which delayed sign-up codes. App mail is now split:

| Mailbox | Sends | Env |
|---|---|---|
| verify@velaivaaipu.in | sign-up, login, password-reset and admin codes, admin invite link | `CODE_USER_EMAIL`, `CODE_USER_PASS` |
| updates@velaivaaipu.in | every other automatic mail: welcome, follow-ups, notifications, receipts, reports | `UPDATES_USER_EMAIL`, `UPDATES_USER_PASS` |
| hello@velaivaaipu.in | nothing day to day; it is the Reply-To on every mail and the overflow for codes only | existing `EMAIL_HOST`, `EMAIL_PORT`, `USER_EMAIL`, `USER_PASS`, `MAIL_FROM`, `MAIL_REPLY_TO` |

Rules in `server/utils/sendEmail.js`:
- A mailbox always sends as itself (Hostinger refuses any other From) and keeps the display name, for example
  `"Lokeshwari from Velai Vaaippu" <updates@velaivaaipu.in>`. Replies go to hello@ (`MAIL_REPLY_TO`).
- If verify@ refuses (for example its 100 are used up), the code goes once through hello@, so people can still sign in.
- If updates@ refuses, the mail fails as before (lifecycle mails retry on the next run). It never spills into hello@,
  so follow-ups cannot use up the room that codes and human replies need.
- Every mail now carries a plain-text copy next to the HTML, which spam filters like.
- Leave a pair empty and that kind of mail goes through hello@ exactly as before, so the deploy is safe before the
  passwords are set.

## Server env (Sneha)

Set on the API server (values from the Hostinger mailbox, never in git or chat):

```
CODE_USER_EMAIL=verify@velaivaaipu.in
CODE_USER_PASS=<verify@ mailbox password>
UPDATES_USER_EMAIL=updates@velaivaaipu.in
UPDATES_USER_PASS=<updates@ mailbox password>
LIFECYCLE_MAX_PER_RUN=50
FAIR_MAILS_MAX=50
RECRUITER_NUDGE_MAX_PER_RUN=30
```

Keep `MAIL_FROM="Velaivaaipu" <hello@velaivaaipu.in>` and `MAIL_REPLY_TO=hello@velaivaaipu.in` as they are.
Host and port default to `smtp.hostinger.com` and `465`; set `CODE_EMAIL_HOST`/`CODE_EMAIL_PORT` or
`UPDATES_EMAIL_HOST`/`UPDATES_EMAIL_PORT` only to use something else.

## Deploy and test

1. Merge the PR, pull on the server, set the env above, restart the API.
2. Sign up on velaivaaipu.in with a fresh Gmail address. The code should arrive in the Inbox (not Spam) from
   `verify@velaivaaipu.in`. Server log: `Email sent (code mailbox)`.
3. In Gmail open the mail, then More (three dots) > Show original. SPF, DKIM and DMARC should all say PASS, and
   DKIM should show `velaivaaipu.in`.
4. Finish sign-up. The welcome mail should come from `updates@velaivaaipu.in`. Press Reply: it should address
   hello@velaivaaipu.in.
5. If a code lands in Spam, press "Not spam" once and send a screenshot of Show original.
6. If the log shows `EAUTH` for a mailbox, its password in the env is wrong; that kind of mail falls back as
   described above until it is fixed.
