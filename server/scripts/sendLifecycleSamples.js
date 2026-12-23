// One test lifecycle mail each for job seeker, company and college (lifecycle go-live, Velaivaaipu task 22).
// Sends the real day-2 welcome mail of each audience, built the same way the cron builds it (wrapper, unsubscribe
// headers, sender per audience), to ONE test address only. It never reads or writes the database and never mails users.
//
//   node scripts/sendLifecycleSamples.js --to you@example.com          -> dry run: prints what would be sent
//   node scripts/sendLifecycleSamples.js --to you@example.com --send   -> sends the 3 test mails
//
// Then check each mail in the inbox: arrived (not spam), From address, subject, button link, unsubscribe link.
const { Types } = require('mongoose');

const AUDIENCES = ['seeker', 'company', 'college'];
const SENDER_ENV = { seeker: 'LIFECYCLE_FROM_SEEKER', company: 'LIFECYCLE_FROM_COMPANY', college: 'LIFECYCLE_FROM_COLLEGE' };
const senderFor = (audience, env = process.env) => env[SENDER_ENV[audience]] || env.LIFECYCLE_FROM || '';
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;

// The three mails, as the cron would send them, marked [TEST]. Pure apart from the templates, so it is tested.
const buildSamples = (env = process.env) => {
  const { welcomeMail } = require('../utils/lifecycle/welcomeSeries');
  const { wrap } = require('../utils/lifecycle/mails');
  return AUDIENCES.map((audience) => {
    const testUserId = new Types.ObjectId();   // a made-up id: the unsubscribe link in a test mail matches no real person
    const m = welcomeMail(audience, 'd2', { name: 'Test' });
    const mail = wrap(m, testUserId);
    return { audience, from: senderFor(audience, env), subject: `[TEST] ${mail.subject}`, html: mail.html, headers: mail.headers };
  });
};

const parseArgs = (argv) => {
  const i = argv.indexOf('--to');
  const to = i >= 0 ? String(argv[i + 1] || '').trim() : '';
  return { to, send: argv.includes('--send') };
};

module.exports = { buildSamples, parseArgs, senderFor, AUDIENCES };

if (require.main === module) {
  require('dotenv').config({ path: `${__dirname}/../.env` });
  const { to, send } = parseArgs(process.argv);
  if (!EMAIL.test(to)) { console.error('Give one test address: --to you@example.com'); process.exit(1); }
  (async () => {
    const samples = buildSamples();
    for (const s of samples) console.log(`${s.audience.padEnd(8)} from: ${s.from || '(default sender)'}  subject: ${s.subject}`);
    if (!send) { console.log(`Dry run only. Add --send to send these ${samples.length} mails to ${to}.`); return; }
    const sendEmail = require('../utils/sendEmail');
    let ok = 0;
    for (const s of samples) {
      const sent = await sendEmail({ email: to, subject: s.subject, html: s.html, headers: s.headers, ...(s.from ? { from: s.from } : {}) });
      console.log(`${s.audience.padEnd(8)} ${sent ? 'sent' : 'FAILED'}`);
      if (sent) ok += 1;
    }
    console.log(`${ok} of ${samples.length} sent to ${to}.`);
    if (ok < samples.length) process.exitCode = 1;
  })().catch((e) => { console.error('Failed:', e.message); process.exitCode = 1; });
}
