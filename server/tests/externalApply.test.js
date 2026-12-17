const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { cleanApplyUrl, cleanExternalApply, isExternal, lastDateToValidThrough } = require('../utils/externalApply');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('apply link must be a real https employer link', () => {
  assert.ok(cleanApplyUrl('https://careers.acme.com/job/12?id=3').url);
  for (const bad of ['', 'http://acme.com/x', 'javascript:alert(1)', 'https://bit.ly/abc', 'https://localhost/x', 'https://10.0.0.1/x', 'https://user:pw@acme.com', 'not a link', 'https://wa.me/9199']) {
    assert.ok(cleanApplyUrl(bad).error, bad);
  }
});

test('external job needs the real employer name; clicks start at zero', () => {
  assert.ok(cleanExternalApply({ url: 'https://acme.com/j', employerName: '' }).error);
  const r = cleanExternalApply({ url: 'https://acme.com/j', employerName: ' Acme Ltd ', sourceName: 'Careers page' });
  assert.deepStrictEqual(r.data, { url: 'https://acme.com/j', employerName: 'Acme Ltd', sourceName: 'Careers page', clicks: 0 });
  assert.strictEqual(isExternal({ externalApply: r.data }), true);
  assert.strictEqual(isExternal({}), false);
});

test('only admin routes create external jobs; recruiters cannot set the link', () => {
  const admin = read('routes/adminRoutes.js');
  assert.ok(admin.indexOf("'/external-jobs'") > admin.indexOf("router.use(authorizeRoles('admin'))"));
  const jobs = read('controllers/jobController.js');
  assert.ok(/'externalApply', 'applicantsCount'/.test(jobs), 'updateJob strips it');
  assert.ok(/'renewedAt', 'externalApply'\]\.forEach\(\(k\) => \{ delete newJobData/.test(jobs), 'clone drops it');
  assert.ok(!/externalApply/.test(jobs.split('const createJob')[1].split('const cloneJob')[0] || ''), 'createJob never reads it');
});

test('in-portal apply refuses external jobs; search data says not direct apply', () => {
  assert.ok(/EXTERNAL_APPLY/.test(read('controllers/applicationController.js')));
  assert.ok(/directApply: !job\.externalApply\?\.url/.test(read('utils/seoPages.js')));
});

test('last date: empty keeps the 30-day default; a date stays live to the end of that day in India', () => {
  const now = new Date('2026-12-17T08:00:00Z');
  assert.strictEqual(lastDateToValidThrough('', now).date.toISOString(), '2027-01-16T08:00:00.000Z');
  assert.strictEqual(lastDateToValidThrough('2026-12-20', now).date.toISOString(), '2026-12-20T18:29:59.999Z');
  assert.ok(lastDateToValidThrough('2026-12-17', now).date, 'today is still allowed until the end of the day');
  for (const bad of ['2026-12-16', '2026-02-30', '20-12-2026', 'abc', '2028-01-01']) assert.ok(lastDateToValidThrough(bad, now).error, bad);
});

test('web jobs: draft first, publish is a separate admin step, drafts can be edited or deleted', () => {
  const ctl = read('controllers/externalJobController.js');
  const admin = read('routes/adminRoutes.js');
  assert.ok(/status: draft \? 'draft' : 'active'/.test(ctl), 'draft flag decides the status');
  assert.ok(/b\.draft === true/.test(ctl), 'only an explicit draft flag makes a draft');
  for (const r of ["router.patch('/external-jobs/:id'", "router.post('/external-jobs/:id/publish'", "router.delete('/external-jobs/:id'"]) {
    assert.ok(admin.indexOf(r) > admin.indexOf("router.use(authorizeRoles('admin'))"), r + ' is admin only');
  }
  assert.ok(/job\.status !== 'draft'/.test(ctl), 'publish and edit only work on a draft');
  assert.ok(/deleteOne\(\{ _id: req\.params\.id, status: 'draft'/.test(ctl), 'only a draft can be deleted here');
});
