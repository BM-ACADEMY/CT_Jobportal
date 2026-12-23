const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSamples, parseArgs, senderFor } = require('../scripts/sendLifecycleSamples');

const ENV = { JWT_SECRET: 'test-secret-for-lifecycle-samples-0123456789', FRONTEND_URL: 'https://velaivaaipu.in', API_PUBLIC_URL: 'https://api.velaivaaipu.in', LIFECYCLE_FROM: 'Velaivaaipu <updates@velaivaaipu.in>', LIFECYCLE_FROM_COLLEGE: 'Velaivaaipu Campus <updates@velaivaaipu.in>' };

test('one test mail each for job seeker, company and college, marked [TEST]', () => {
  const old = { ...process.env }; Object.assign(process.env, ENV);
  try {
    const s = buildSamples(ENV);
    assert.deepEqual(s.map((x) => x.audience), ['seeker', 'company', 'college']);
    for (const x of s) {
      assert.match(x.subject, /^\[TEST\] /);
      assert.ok(x.html.length > 200, 'full mail body');
      assert.ok(x.headers && x.headers['List-Unsubscribe'], 'unsubscribe header like a real lifecycle mail');
    }
    assert.match(s[0].subject, /noticed/); assert.match(s[1].subject, /first job/); assert.match(s[2].subject, /campus drive/);
  } finally { process.env = old; }
});

test('the sender per audience falls back to LIFECYCLE_FROM, as in the cron', () => {
  assert.equal(senderFor('college', ENV), 'Velaivaaipu Campus <updates@velaivaaipu.in>');
  assert.equal(senderFor('seeker', ENV), 'Velaivaaipu <updates@velaivaaipu.in>');
  assert.equal(senderFor('company', {}), '');
});

test('it sends only with --send, and only to the one address given', () => {
  assert.deepEqual(parseArgs(['node', 's', '--to', 'me@example.com']), { to: 'me@example.com', send: false });
  assert.deepEqual(parseArgs(['node', 's', '--to', 'me@example.com', '--send']), { to: 'me@example.com', send: true });
  assert.equal(parseArgs(['node', 's']).to, '');
});
