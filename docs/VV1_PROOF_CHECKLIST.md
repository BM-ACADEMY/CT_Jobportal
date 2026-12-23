# VV-1: Proof checklist for every deploy

Who: the developer who deploys. Who checks: Boss, with the screenshots. This list only records proof. It does not deploy anything.

Do it for every deploy, in this order. Keep the three items together in the daily report (by 7 pm) and in the group message.

## 1. Before the deploy: backup record
- [ ] Take a backup of the database and the server files.
- [ ] Write down: date and time (IST), who took it, where it is stored, its size, and the name of the backup.
- [ ] Open it once to check it is readable (list the files, or count the records in one collection).
- [ ] Screenshot of the backup listing showing the name, time and size.

## 2. The deploy log
- [ ] Branch name and the last commit id being deployed (first 7 characters).
- [ ] Date and time the deploy started and ended (IST), and who ran it.
- [ ] Copy the deploy log text into the report. Remove any key, password or token from it first. Never paste a secret.
- [ ] Result: succeeded or failed. If failed, write what happened and whether you rolled back.
- [ ] Screenshot of the host's deploy page showing the same commit id and "live".

## 3. After the deploy: the Agents page
- [ ] Sign in as admin and open Admin > AI agents.
- [ ] Screenshot of the whole page. It must show: every agent and whether it is on or off, the monthly AI cost against its limit, and the run log (the last 24 hours).
- [ ] Check each agent that Boss has not approved yet shows OFF. Outreach must show OFF.
- [ ] Screenshot of the Results card (7 days).

## 4. Where to keep the proof
- [ ] One folder per deploy, named with the date and the commit id (for example `2026-12-24_ab12cd3`).
- [ ] Put in it: backup record, deploy log (cleaned), the three screenshots, and a short note of anything unusual.
- [ ] Post one message in the official group: what was deployed, the commit id, the link to the folder, the next step for the developers, and the next step for the business side. Tag whoever must be informed.

## 5. If something is wrong
- [ ] Switch the affected agent OFF first (the setting, or Pause on the Agents page).
- [ ] Tell Boss in the group straight away. Do not wait for the daily report.
- [ ] Restore from the backup only if the site itself is broken, and write down that you did.

## Rules
- Never print or save any key, password or token in the log, the screenshots or the note.
- No agent is switched on in the same deploy that ships it. Switch-on is its own step, one agent per day, with its own screenshot.
- Customer-facing changes need an independent tester's screenshots as well.
