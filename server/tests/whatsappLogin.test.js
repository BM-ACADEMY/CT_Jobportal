const test = require('node:test');
const assert = require('node:assert/strict');
const w = require('../utils/whatsappLogin');

const makeDeps = (over = {}) => {
  const rows = [];
  const PhoneOtp = {
    rows,
    countDocuments: async (q) => rows.filter(r => (!q.phone || r.phone === q.phone) && r.createdAt > q.createdAt.$gt).length,
    create: async (r) => { const row = { ...r, attempts: 0, save: async () => {} }; rows.push(row); return row; },
    findOne: (q) => ({ sort: async () => rows.filter(r => r.phone === q.phone && r.expiresAt > q.expiresAt.$gt).sort((a, b) => b.createdAt - a.createdAt)[0] || null }),
    deleteMany: async (q) => { for (let i = rows.length - 1; i >= 0; i--) if (rows[i].phone === q.phone) rows.splice(i, 1); },
  };
  const users = [];
  const User = {
    users,
    findOne: (q) => { const u = users.find(x => x.whatsappPhone === q.whatsappPhone) || null; const p = Promise.resolve(u); p.populate = async () => u; return p; },
    create: async (d) => { const u = { ...d, populate: async function () { this.role = { name: 'jobseeker' }; return this; } }; users.push(u); return u; },
  };
  const Role = { findOne: async () => ({ _id: 'r1' }) };
  const sent = [];
  return { PhoneOtp, User, Role, sent, env: { WHATSAPP_LOGIN_ENABLED: 'true' }, secret: 's',
    sendTemplate: async (m) => { sent.push(m); return { ok: true }; }, ...over };
};

test('normalises Indian mobiles and rejects others', () => {
  assert.equal(w.normalizeIndianMobile('98765 43210'), '919876543210');
  assert.equal(w.normalizeIndianMobile('+91 98765-43210'), '919876543210');
  assert.equal(w.normalizeIndianMobile('09876543210'), '919876543210');
  assert.equal(w.normalizeIndianMobile('12345'), null);
  assert.equal(w.normalizeIndianMobile('5876543210'), null);
});

test('off by default', async () => {
  await assert.rejects(() => w.requestCode('9876543210', makeDeps({ env: {} })), { status: 503 });
});

test('sends a code over WhatsApp with the button param, stores only a hash', async () => {
  const d = makeDeps();
  const r = await w.requestCode('9876543210', d);
  assert.equal(r.sent, 'whatsapp');
  assert.equal(d.sent.length, 1);
  assert.match(d.sent[0].params[0], /^\d{6}$/);
  assert.equal(d.sent[0].urlButtonParam, d.sent[0].params[0]);
  assert.notEqual(d.PhoneOtp.rows[0].hash, d.sent[0].params[0]);
});

test('limits to 3 codes per hour per number', async () => {
  const d = makeDeps();
  for (let i = 0; i < 3; i++) await w.requestCode('9876543210', d);
  await assert.rejects(() => w.requestCode('9876543210', d), { status: 429 });
});

test('daily cap stops sending', async () => {
  const d = makeDeps({ env: { WHATSAPP_LOGIN_ENABLED: 'true', WA_OTP_DAILY_CAP: '2' } });
  await w.requestCode('9876543210', d);
  await w.requestCode('9876543211', d);
  await assert.rejects(() => w.requestCode('9876543212', d), { status: 503 });
});

test('right code creates a job seeker with a placeholder email; code is single use', async () => {
  const d = makeDeps();
  await w.requestCode('9876543210', d);
  const code = d.sent[0].params[0];
  const u = await w.verifyCode('9876543210', code, d);
  assert.equal(u.whatsappPhone, '919876543210');
  assert.equal(u.email, '919876543210@whatsapp.portal');
  assert.equal(u.isVerified, true);
  await assert.rejects(() => w.verifyCode('9876543210', code, d), { status: 400 });
});

test('existing number logs in to the same account', async () => {
  const d = makeDeps();
  d.User.users.push({ whatsappPhone: '919876543210', email: 'a@b.com', role: { name: 'jobseeker' }, populate: async () => {} });
  await w.requestCode('9876543210', d);
  const u = await w.verifyCode('9876543210', d.sent[0].params[0], d);
  assert.equal(u.email, 'a@b.com');
  assert.equal(d.User.users.length, 1);
});

test('wrong code counts attempts and locks after 5', async () => {
  const d = makeDeps();
  await w.requestCode('9876543210', d);
  const rec = d.PhoneOtp.rows[0];
  const right = d.sent[0].params[0];
  const wrong = right === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) { await assert.rejects(() => w.verifyCode('9876543210', wrong, d), { status: 400 }); rec.attempts = i + 1; }
  await assert.rejects(() => w.verifyCode('9876543210', right, d), { status: 429 });
});

test('expired code is refused', async () => {
  const d = makeDeps();
  await w.requestCode('9876543210', d);
  const later = () => new Date(Date.now() + 6 * 60 * 1000);
  await assert.rejects(() => w.verifyCode('9876543210', d.sent[0].params[0], { ...d, now: later }), { status: 400 });
});

test('falls back to email only for a number already linked to a real email', async () => {
  const mails = [];
  const base = { sendTemplate: async () => ({ ok: false }), sendEmail: async (m) => { mails.push(m); return true; } };
  const d1 = makeDeps(base);
  d1.User.users.push({ whatsappPhone: '919876543210', email: 'kamar@example.com', name: 'K' });
  const r = await w.requestCode('9876543210', d1);
  assert.equal(r.sent, 'email');
  assert.equal(r.maskedEmail, 'k***@example.com');
  assert.equal(mails.length, 1);
  const d2 = makeDeps(base);
  d2.User.users.push({ whatsappPhone: '919876543211', email: '919876543211@whatsapp.portal' });
  await assert.rejects(() => w.requestCode('9876543211', d2), { status: 502 });
  await assert.rejects(() => w.requestCode('9876543299', makeDeps(base)), { status: 502 });
});

test('a sign-up that chose WhatsApp becomes verified by the right code', async () => {
  const d = makeDeps();
  const pending = { whatsappPhone: '919876543210', email: 'new@x.com', password: 'hash', isVerified: false, role: { name: 'jobseeker' }, save: async () => {} };
  d.User.users.push(pending);
  await w.requestCode('9876543210', d);
  const code = d.sent[0].params[0];
  const u = await w.verifyCode('9876543210', code, d);
  assert.equal(u, pending);
  assert.equal(u.isVerified, true);
  assert.ok(u.whatsappVerifiedAt);
  assert.equal(d.User.users.length, 1);
});

test('a number already on a verified email account links to it, no second account', async () => {
  const owner = { _id: 'u1', email: 'a@b.com', isVerified: true, role: { name: 'jobseeker' }, save: async () => {} };
  const d = makeDeps({ findPhoneOwner: async () => owner });
  d.User.findOne = (q) => { const u = q._id ? owner : (d.User.users.find(x => x.whatsappPhone === q.whatsappPhone) || null); const p = Promise.resolve(u); p.populate = async () => u; return p; };
  await w.requestCode('9876543210', d);
  const u = await w.verifyCode('9876543210', d.sent[0].params[0], d);
  assert.equal(u, owner);
  assert.equal(owner.whatsappPhone, '919876543210');
  assert.equal(d.User.users.length, 0);
});
