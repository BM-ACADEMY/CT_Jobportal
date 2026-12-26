const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { lowRatingText, replyHtml } = require('../utils/feedbackAlert');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('low rating text names the stars, the role and the page', () => {
  assert.equal(lowRatingText({ rating: 2, role: 'jobseeker', page: '/jobs' }).message, '2-star feedback from jobseeker on /jobs');
  assert.equal(lowRatingText({ rating: 1, role: 'org_employee' }).message, '1-star feedback from org employee');
});

test('the reply email is escaped and short', () => {
  const html = replyHtml({ name: 'Priya Raman', original: '<b>bad</b>', reply: 'We fixed it <script>' });
  assert.ok(html.includes('Hi Priya,'));
  assert.ok(!html.includes('<script>') && !html.includes('<b>bad'));
  assert.ok(html.includes('We fixed it &lt;script&gt;'));
});

test('wiring: only 1 and 2 stars alert, the reply route is admin only, a reply sets status replied', () => {
  const c = read('controllers/feedbackController.js');
  assert.match(c, /if \(rating <= 2\)/);
  assert.match(c, /f\.status = 'replied'/);
  assert.match(read('routes/feedbackRoutes.js'), /router\.post\('\/admin\/:id\/reply', verifyToken, authorizeRoles\('admin'\)/);
  const m = read('models/Feedback.js');
  assert.match(m, /reply:/); assert.match(m, /repliedAt:/);
});
