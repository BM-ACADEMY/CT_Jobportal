// Admin "Delete user" removes the person's data, so signing up again with the same email starts empty.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { purgeUserData } = require('../utils/adminDeleteUser');

const USER = 'a'.repeat(24);
const OTHER = 'b'.repeat(24);
const COMPANY = 'c'.repeat(24);
const COLLEGE = 'd'.repeat(24);

// Fake models: record every call; find/countDocuments answer from the scenario.
const makeDeps = ({ companiesByEmail = [], othersInCompany = 0, jobs = [], colleges = [] } = {}) => {
  const calls = [];
  const chain = (rows) => { const q = { select: () => q, lean: async () => rows }; return q; };
  const names = ['Application', 'Interview', 'JobReport', 'Job', 'Company', 'User', 'College', 'CollegeStudent', 'CampusDrive', 'SkillTestResult',
    'Notification', 'EmailLog', 'Message', 'Review', 'Ticket', 'Feedback', 'ProfileView', 'DriveRegistration', 'FairInterest', 'RecommendationEvent',
    'PushSubscription', 'PushDailyCounter', 'WhatsAppAlertLog', 'OtpEvent', 'AdminRoutingRule', 'AdminAssignment'];
  const models = {};
  names.forEach((n) => {
    models[n] = {
      deleteMany: async (q) => { calls.push([n, 'deleteMany', q]); return { deletedCount: 1 }; },
      updateOne: async (q, u) => { calls.push([n, 'updateOne', q, u]); return {}; },
      updateMany: async (q, u) => { calls.push([n, 'updateMany', q, u]); return {}; },
    };
  });
  models.Company.find = () => chain(companiesByEmail.map((_id) => ({ _id })));
  models.User.countDocuments = async () => othersInCompany;
  models.Job.find = () => chain(jobs.map((_id) => ({ _id })));
  models.College.find = () => chain(colleges.map((_id) => ({ _id })));
  return { deps: { models, skipFiles: true }, calls };
};
const deleted = (calls, name) => calls.filter(([n, op]) => n === name && op === 'deleteMany').map(([, , q]) => q);

test('company owner alone: company, its jobs and their applications go; the email link is gone', async () => {
  const { deps, calls } = makeDeps({ companiesByEmail: [COMPANY], jobs: ['j1', 'j2'] });
  const out = await purgeUserData({ _id: USER, email: 'Snega@Gmail.com', company: COMPANY }, deps);
  assert.deepEqual(deleted(calls, 'Company'), [{ _id: COMPANY }]);
  assert.ok(deleted(calls, 'Job').some((q) => q._id?.$in?.length === 2));
  assert.ok(deleted(calls, 'Application').some((q) => q.job));
  assert.deepEqual(out.keptCompanies, []);
  const userPatch = calls.find(([n, op]) => n === 'User' && op === 'updateOne')[3];
  assert.equal(userPatch.$set.email, `deleted-${USER}@deleted.invalid`, 'the real email is freed for a fresh sign-up');
  assert.equal(userPatch.$set.isDeleted, true);
  assert.deepEqual(userPatch.$set.savedJobs, []);
  assert.equal(userPatch.$unset.company, 1);
});

test('company still used by others: kept, but no longer linked to the email; their own jobs go', async () => {
  const { deps, calls } = makeDeps({ companiesByEmail: [COMPANY], othersInCompany: 2, jobs: ['j9'] });
  const out = await purgeUserData({ _id: USER, email: 'owner@acme.in', company: COMPANY }, deps);
  assert.deepEqual(out.keptCompanies, [COMPANY]);
  assert.equal(deleted(calls, 'Company').length, 0);
  const unlink = calls.find(([n, op]) => n === 'Company' && op === 'updateOne');
  assert.deepEqual(unlink[3], { $set: { admin_email: '' } });
  assert.ok(deleted(calls, 'Job').length >= 1, 'jobs they posted are still removed');
});

test('college TPO: the college, its students and drives go', async () => {
  const { deps, calls } = makeDeps({ colleges: [COLLEGE] });
  await purgeUserData({ _id: USER, email: 'tpo@college.edu' }, deps);
  assert.ok(deleted(calls, 'College').some((q) => q._id?.$in?.[0] === COLLEGE));
  assert.ok(deleted(calls, 'CollegeStudent').some((q) => q.college));
  assert.ok(deleted(calls, 'CampusDrive').some((q) => q.college));
});

test('job seeker: personal records go; payments are never touched', async () => {
  const { deps, calls } = makeDeps();
  await purgeUserData({ _id: USER, email: 'student@gmail.com' }, deps);
  for (const n of ['Application', 'SkillTestResult', 'Notification', 'Message', 'Review', 'Ticket', 'Feedback', 'PushSubscription', 'AdminAssignment']) {
    assert.ok(deleted(calls, n).length >= 1, `${n} cleared`);
  }
  assert.ok(!calls.some(([n]) => /Payment/.test(n)), 'payment records are kept (tax records)');
  assert.equal(deleted(calls, 'Company').length, 0);
  assert.ok(!deleted(calls, 'Application').some((q) => q.applicant === OTHER));
});

test('the admin route uses the full delete and the user list hides deleted accounts', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'controllers', 'adminController.js'), 'utf8');
  assert.match(src, /purgeUserData\(deletedUser\)/);
  assert.doesNotMatch(src, /User\.findByIdAndDelete\(req\.params\.id\)/);
  assert.match(src, /const filter = \{ isDeleted: \{ \$ne: true \} \}/);
});
