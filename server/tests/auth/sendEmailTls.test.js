const test = require('node:test');
const assert = require('node:assert/strict');
const { buildTransportConfig } = require('../../utils/sendEmail');

test('relay SMTP verifies the TLS certificate by default', () => {
  const cfg = buildTransportConfig({ EMAIL_HOST: 'smtp-relay.brevo.com', EMAIL_PORT: '587', USER_EMAIL: 'u', USER_PASS: 'p' });
  assert.equal(cfg.tls.rejectUnauthorized, true);
  assert.equal(cfg.port, 587);
  assert.equal(cfg.secure, false);
});

test('port 465 uses implicit TLS', () => {
  const cfg = buildTransportConfig({ EMAIL_HOST: 'smtp.hostinger.com', EMAIL_PORT: '465' });
  assert.equal(cfg.secure, true);
  assert.equal(cfg.tls.rejectUnauthorized, true);
});

test('SMTP_TLS_INSECURE=true is the only way to skip the certificate check', () => {
  assert.equal(buildTransportConfig({ EMAIL_HOST: 'x', SMTP_TLS_INSECURE: 'true' }).tls.rejectUnauthorized, false);
  assert.equal(buildTransportConfig({ EMAIL_HOST: 'x', SMTP_TLS_INSECURE: 'false' }).tls.rejectUnauthorized, true);
});

test('gmail host keeps the gmail service config', () => {
  assert.equal(buildTransportConfig({ EMAIL_HOST: 'smtp.gmail.com' }).service, 'gmail');
});

const { isConnectionFailure } = require('../../utils/sendEmail');

test('mail connections give up quickly instead of hanging for minutes', () => {
  for (const env of [{ EMAIL_HOST: 'smtp.gmail.com' }, { EMAIL_HOST: 'smtp.hostinger.com' }]) {
    const cfg = buildTransportConfig(env);
    assert.equal(cfg.connectionTimeout, 8000);
    assert.equal(cfg.greetingTimeout, 8000);
    assert.equal(cfg.socketTimeout, 15000);
  }
  assert.equal(buildTransportConfig({ EMAIL_HOST: 'x', SMTP_CONNECT_TIMEOUT_MS: '3000' }).connectionTimeout, 3000);
});

test('only a failed connection is retried, never a message the server may already have accepted', () => {
  assert.equal(isConnectionFailure({ code: 'ECONNECTION' }), true);
  assert.equal(isConnectionFailure({ code: 'ECONNREFUSED' }), true);
  assert.equal(isConnectionFailure({ code: 'ETIMEDOUT', command: 'CONN' }), true);
  assert.equal(isConnectionFailure({ code: 'ETIMEDOUT', command: 'DATA' }), false);
  assert.equal(isConnectionFailure({ code: 'ESOCKET' }), false);
  assert.equal(isConnectionFailure({ code: 'EAUTH' }), false);
  assert.equal(isConnectionFailure(null), false);
});

const { buildBackupConfig } = require('../../utils/sendEmail');

test('the backup sender is off unless host and user are set', () => {
  assert.equal(buildBackupConfig({}), null);
  assert.equal(buildBackupConfig({ BACKUP_EMAIL_HOST: 'smtp.hostinger.com' }), null);
});

test('the backup sender uses its own host, port and login, not the main ones', () => {
  const cfg = buildBackupConfig({ EMAIL_HOST: 'smtp-relay.brevo.com', EMAIL_PORT: '587', USER_EMAIL: 'main', USER_PASS: 'm',
    BACKUP_EMAIL_HOST: 'smtp.hostinger.com', BACKUP_EMAIL_PORT: '465', BACKUP_USER_EMAIL: 'hello@velaivaaipu.in', BACKUP_USER_PASS: 'b' });
  assert.equal(cfg.host, 'smtp.hostinger.com');
  assert.equal(cfg.port, 465);
  assert.equal(cfg.secure, true);
  assert.deepEqual(cfg.auth, { user: 'hello@velaivaaipu.in', pass: 'b' });
  assert.equal(cfg.tls.rejectUnauthorized, true);
});

test('a failed main send goes out once through the backup (sendEmail wiring)', async () => {
  const Module = require('module');
  const sent = { main: 0, backup: [] };
  const real = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'nodemailer') {
      return { createTransport: (cfg) => ({ sendMail: async (m) => {
        if (cfg.host === 'smtp.hostinger.com') { sent.backup.push(m); return { messageId: 'b1' }; }
        sent.main++; const e = new Error('refused'); e.code = 'EAUTH'; throw e;
      } }) };
    }
    return real.call(this, request, ...rest);
  };
  const saved = { ...process.env };
  Object.assign(process.env, { EMAIL_HOST: 'smtp-relay.brevo.com', EMAIL_PORT: '587', USER_EMAIL: 'x', USER_PASS: 'y', MAIL_FROM: '"V" <hello@velaivaaipu.in>',
    BACKUP_EMAIL_HOST: 'smtp.hostinger.com', BACKUP_EMAIL_PORT: '465', BACKUP_USER_EMAIL: 'hello@velaivaaipu.in', BACKUP_USER_PASS: 'z' });
  delete require.cache[require.resolve('../../utils/sendEmail')];
  try {
    const send = require('../../utils/sendEmail');
    assert.equal(await send({ email: 'a@gmail.com', subject: 's', html: 'h' }), true);
    assert.equal(sent.main, 1);
    assert.equal(sent.backup.length, 1);
    assert.equal(sent.backup[0].to, 'a@gmail.com');
    assert.match(sent.backup[0].from, /hello@velaivaaipu\.in/);
  } finally {
    Module._load = real;
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
    delete require.cache[require.resolve('../../utils/sendEmail')];
  }
});

// ---- Separate mailboxes per kind of mail (verify@ for codes, updates@ for everything else) ----
const { buildChannelConfig, senderFor, htmlToText, kindOf } = require('../../utils/sendEmail');

test('a kind has its own mailbox only when both its login and password are set', () => {
  assert.equal(buildChannelConfig('code', {}), null);
  assert.equal(buildChannelConfig('code', { CODE_USER_EMAIL: 'verify@velaivaaipu.in' }), null);
  assert.equal(buildChannelConfig('nope', { NOPE_USER_EMAIL: 'a', NOPE_USER_PASS: 'b' }), null);
});

test('a kind mailbox defaults to Hostinger SSL on 465, even when the main login is another service', () => {
  const cfg = buildChannelConfig('updates', { EMAIL_HOST: 'smtp-relay.brevo.com', EMAIL_PORT: '587',
    UPDATES_USER_EMAIL: 'updates@velaivaaipu.in', UPDATES_USER_PASS: 'p' });
  assert.equal(cfg.host, 'smtp.hostinger.com');
  assert.equal(cfg.port, 465);
  assert.equal(cfg.secure, true);
  assert.deepEqual(cfg.auth, { user: 'updates@velaivaaipu.in', pass: 'p' });
  assert.equal(cfg.tls.rejectUnauthorized, true);
  const own = buildChannelConfig('code', { CODE_USER_EMAIL: 'v', CODE_USER_PASS: 'p', CODE_EMAIL_HOST: 'smtp.example.com', CODE_EMAIL_PORT: '587' });
  assert.equal(own.host, 'smtp.example.com');
  assert.equal(own.port, 587);
});

test('only kind "code" is a code; everything else is an update', () => {
  assert.equal(kindOf({ kind: 'code' }), 'code');
  assert.equal(kindOf({}), 'updates');
  assert.equal(kindOf({ kind: 'whatever' }), 'updates');
});

test('a mailbox sends as itself, keeps the display name and points replies to hello@', () => {
  const env = { MAIL_FROM: '"Velaivaaipu" <hello@velaivaaipu.in>', MAIL_REPLY_TO: 'hello@velaivaaipu.in' };
  assert.deepEqual(senderFor('verify@velaivaaipu.in', {}, env), { from: '"Velaivaaipu" <verify@velaivaaipu.in>', replyTo: 'hello@velaivaaipu.in' });
  assert.deepEqual(senderFor('updates@velaivaaipu.in', { from: '"Lokeshwari from Velai Vaaippu" <hello@velaivaaipu.in>' }, env),
    { from: '"Lokeshwari from Velai Vaaippu" <updates@velaivaaipu.in>', replyTo: 'hello@velaivaaipu.in' });
  // No MAIL_REPLY_TO: replies still go to the address the caller wanted to send as.
  assert.deepEqual(senderFor('updates@velaivaaipu.in', { from: 'hello@velaivaaipu.in' }, {}), { from: '"Velaivaaipu" <updates@velaivaaipu.in>', replyTo: 'hello@velaivaaipu.in' });
  assert.equal(senderFor('updates@velaivaaipu.in', { replyTo: 'x@y.in' }, env).replyTo, 'x@y.in');
});

test('every mail gets a plain-text copy of its HTML', () => {
  const t = htmlToText('<style>p{color:red}</style><p>Hi <b>Asha</b>,</p><p>Your code is <strong>123456</strong>.</p><a href="https://velaivaaipu.in/x">Open</a><br>Thanks &amp; bye');
  assert.equal(t, 'Hi Asha,\nYour code is 123456.\nOpen (https://velaivaaipu.in/x)\nThanks & bye');
});

const withMailer = async (env, behaviour, fn) => {
  const Module = require('module');
  const sent = [];
  const real = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'nodemailer') {
      return { createTransport: (cfg) => ({ sendMail: async (m) => {
        const who = cfg.auth && cfg.auth.user;
        if (behaviour[who] === 'refuse') { const e = new Error('limit'); e.code = 'EENVELOPE'; e.responseCode = 550; throw e; }
        sent.push({ via: who, ...m }); return { messageId: 'm' + sent.length };
      } }) };
    }
    return real.call(this, request, ...rest);
  };
  const saved = { ...process.env };
  for (const k of Object.keys(process.env)) if (/^(CODE|UPDATES|BACKUP)_/.test(k)) delete process.env[k];
  Object.assign(process.env, env);
  delete require.cache[require.resolve('../../utils/sendEmail')];
  try {
    await fn(require('../../utils/sendEmail'), sent);
  } finally {
    Module._load = real;
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
    delete require.cache[require.resolve('../../utils/sendEmail')];
  }
};
const SPLIT = { EMAIL_HOST: 'smtp.hostinger.com', EMAIL_PORT: '465', USER_EMAIL: 'hello@velaivaaipu.in', USER_PASS: 'h',
  MAIL_FROM: '"Velaivaaipu" <hello@velaivaaipu.in>', MAIL_REPLY_TO: 'hello@velaivaaipu.in',
  CODE_USER_EMAIL: 'verify@velaivaaipu.in', CODE_USER_PASS: 'v', UPDATES_USER_EMAIL: 'updates@velaivaaipu.in', UPDATES_USER_PASS: 'u' };

test('codes go from verify@ and every other mail from updates@, replies to hello@', async () => {
  await withMailer(SPLIT, {}, async (send, sent) => {
    assert.equal(await send({ email: 'a@gmail.com', kind: 'code', subject: 'code', html: '<p>1</p>' }), true);
    assert.equal(await send({ email: 'b@gmail.com', subject: 'welcome', html: '<p>hi</p>' }), true);
    assert.equal(sent[0].via, 'verify@velaivaaipu.in');
    assert.equal(sent[0].from, '"Velaivaaipu" <verify@velaivaaipu.in>');
    assert.equal(sent[0].replyTo, 'hello@velaivaaipu.in');
    assert.equal(sent[0].text, '1');
    assert.equal(sent[1].via, 'updates@velaivaaipu.in');
    assert.equal(sent[1].from, '"Velaivaaipu" <updates@velaivaaipu.in>');
    assert.equal(sent[1].replyTo, 'hello@velaivaaipu.in');
  });
});

test('a code still goes out through hello@ when verify@ refuses (daily limit used up)', async () => {
  await withMailer(SPLIT, { 'verify@velaivaaipu.in': 'refuse' }, async (send, sent) => {
    assert.equal(await send({ email: 'a@gmail.com', kind: 'code', subject: 'code', html: 'x' }), true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].via, 'hello@velaivaaipu.in');
    assert.match(sent[0].from, /hello@velaivaaipu\.in/);
  });
});

test('a follow-up does not spill over into hello@ when updates@ refuses', async () => {
  await withMailer(SPLIT, { 'updates@velaivaaipu.in': 'refuse' }, async (send, sent) => {
    assert.equal(await send({ email: 'a@gmail.com', subject: 'nudge', html: 'x' }), false);
    assert.equal(sent.length, 0);
  });
});

test('without the new mailboxes set, all mail goes through the main login as before', async () => {
  const env = { ...SPLIT }; for (const k of Object.keys(env)) if (/^(CODE|UPDATES)_/.test(k)) delete env[k];
  await withMailer(env, {}, async (send, sent) => {
    assert.equal(await send({ email: 'a@gmail.com', kind: 'code', subject: 'c', html: 'x' }), true);
    assert.equal(await send({ email: 'b@gmail.com', subject: 'u', html: 'x' }), true);
    assert.deepEqual(sent.map((m) => m.via), ['hello@velaivaaipu.in', 'hello@velaivaaipu.in']);
    assert.equal(sent[0].from, '"Velaivaaipu" <hello@velaivaaipu.in>');
  });
});
