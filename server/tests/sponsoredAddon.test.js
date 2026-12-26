const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { SPONSOR_PACKS, findSponsorPack, sponsorBlockedByFlags, pinPriority } = require('../utils/sponsorAddon');
const { checkSponsor, MAX_SPONSORED } = require('../utils/jobPromotion');
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const now = new Date('2026-11-12T00:00:00Z');
const future = new Date('2026-12-30T00:00:00Z');

test('only a usable sponsor pack is found, the shortest first, and a chosen key narrows it', () => {
  const list = [
    { _id: 1, featureKey: 'sponsoredJob30', isActive: true, usageLeft: 1, expiresAt: future },
    { _id: 2, featureKey: 'sponsoredJob7', isActive: true, usageLeft: 1, expiresAt: future },
    { _id: 3, featureKey: 'sponsoredJob15', isActive: true, usageLeft: 0, expiresAt: future },
    { _id: 4, featureKey: 'hasPriorityListing', isActive: true, usageLeft: 1, expiresAt: future },
  ];
  assert.strictEqual(findSponsorPack(list, '', now)._id, 2);
  assert.strictEqual(findSponsorPack(list, 'sponsoredJob30', now)._id, 1);
  assert.strictEqual(findSponsorPack(list, 'sponsoredJob15', now), null, 'used up');
  assert.strictEqual(findSponsorPack([{ featureKey: 'sponsoredJob7', isActive: true, usageLeft: 1, expiresAt: new Date('2026-11-01') }], '', now), null, 'expired');
  assert.deepStrictEqual(SPONSOR_PACKS, { sponsoredJob7: 7, sponsoredJob15: 15, sponsoredJob30: 30 });
});
test('the same safety rules as an admin sponsorship still apply', () => {
  const ok = { status: 'active', company: { is_verified: true } };
  assert.ok(checkSponsor({ job: ok, days: 7, note: 'Bought as an add-on', activeOthers: 0 }).until);
  assert.match(checkSponsor({ job: { status: 'active', company: { is_verified: false } }, days: 7, note: 'x', activeOthers: 0 }).error, /verified/);
  assert.match(checkSponsor({ job: { status: 'closed', company: { is_verified: true } }, days: 7, note: 'x', activeOthers: 0 }).error, /live/);
  assert.match(checkSponsor({ job: ok, days: 7, note: 'x', activeOthers: MAX_SPONSORED }).error, /already sponsored/);
});
test('a flagged, unchecked job cannot be sponsored; a cleared one can', () => {
  assert.strictEqual(sponsorBlockedByFlags({ scamFlags: ['asks_for_money'], scamReviewed: false }), true);
  assert.strictEqual(sponsorBlockedByFlags({ scamFlags: ['asks_for_money'], scamReviewed: true }), false);
  assert.strictEqual(sponsorBlockedByFlags({ scamFlags: [] }), false);
});
test('only three Priority jobs are pinned on top, the rest keep order', () => {
  const jobs = ['a', 'p1', 'p2', 'b', 'p3', 'p4', 'c'].map((n) => ({ n }));
  const out = pinPriority(jobs, (j) => j.n.startsWith('p')).map((j) => j.n);
  assert.deepStrictEqual(out, ['p1', 'p2', 'p3', 'a', 'b', 'p4', 'c']);
});
test('the route is for company roles only, uses a pack atomically, refunds on a failed save, and no price or Razorpay code is touched', () => {
  assert.match(read('../routes/job.js'), /sponsor-addon', verifyToken, authorizeRoles\('recruiter', 'company', 'org_employee'\)/);
  const c = read('../controllers/jobPromotionController.js');
  assert.match(c, /\$elemMatch: \{ _id: pack\._id, usageLeft: \{ \$gt: 0 \} \}/);
  assert.match(c, /'purchasedFeatures\.\$\.usageLeft': 1/);
  assert.ok(c.indexOf('checkSponsor(') < c.indexOf("'purchasedFeatures.$.usageLeft': -1"), 'slots are checked before anything is used up');
  assert.ok(!/razorpay|\bgst\b|₹|\d{3,}/i.test(read('../utils/sponsorAddon.js').replace(/\/\/.*$/gm, '').replace(/const SPONSOR_PRICES = [^\n]*/, '').replace(/const priceWithGst = [\s\S]*?\n};\n/, '')), 'no money or Razorpay in the add-on rules (only the one SPONSOR_PRICES line, V2-11)');
});

// ---- V2-11 owner rules, locked in tests ----
const { SPONSOR_PRICES } = require('../utils/sponsorAddon');
const { slotInfo } = require('../utils/jobPromotion');
const okJob = { status: 'active', company: { is_verified: true } };

test('owner rule: packs are 7, 15 and 30 days at Rs 199, 399 and 699 before GST', () => {
  assert.deepStrictEqual(SPONSOR_PRICES, { 7: 199, 15: 399, 30: 699 });
  assert.deepStrictEqual(Object.values(SPONSOR_PACKS).sort((a, b) => a - b), [7, 15, 30]);
});

test('owner rule: no free sponsoring by hand, for any company', () => {
  const t = (days, amount) => checkSponsor({ job: okJob, days, note: 'UPI 1', amount, activeOthers: 0, requirePayment: true });
  assert.match(t(10, 500).error, /7, 15 or 30/);        // odd days
  assert.match(t(7, undefined).error, /Rs 199/);          // no amount
  assert.match(t(7, 150).error, /Rs 199/);                // too little
  assert.match(t(30, 600).error, /Rs 699/);
  assert.ok(t(7, 199).until && t(15, '399').until && t(30, 700).until);
  // Same for every company: nothing in the rule looks at who the company is.
  assert.ok(!/coretalents/i.test(read('../utils/jobPromotion.js')) && !/coretalents/i.test(read('../utils/sponsorAddon.js')));
});

test('owner rule: at most 5 sponsored, and the slots are known before paying', () => {
  assert.strictEqual(MAX_SPONSORED, 5);
  const day = (n) => new Date(now.getTime() + n * 86400000);
  assert.deepStrictEqual(slotInfo([{ sponsoredUntil: day(3) }, { sponsoredUntil: day(-1) }], now), { used: 1, max: 5, free: 4, nextFree: null });
  const full = slotInfo([4, 2, 9, 6, 5].map((n) => ({ sponsoredUntil: day(n) })), now);
  assert.strictEqual(full.free, 0);
  assert.strictEqual(full.nextFree, day(2).toISOString());
});

test('owner rule: plans never carry sponsored days (fails if a plan or seed gains a sponsor field)', () => {
  assert.ok(!/sponsor/i.test(read('../models/Subscription.js')));
  assert.ok(!/sponsor/i.test(read('../config/seedSubscriptions.js')));
});

test('owner rule: Priority plan pins at most 3', () => {
  const jobs = [1, 2, 3, 4, 5].map((id) => ({ id, p: true }));
  assert.strictEqual(require('../utils/sponsorAddon').MAX_PRIORITY_TOP, 3);
  assert.deepStrictEqual(pinPriority(jobs, (j) => j.p).map((j) => j.id), [1, 2, 3, 4, 5]);
  assert.strictEqual(pinPriority(jobs, (j) => j.id <= 4).slice(0, 3).every((j) => j.id <= 3), true);
});

// Kamarudeen, 24 Dec 2026: GST is added on top of the pack price, as at online checkout.
test('owner rule: GST on top; hand sponsoring needs the same total a company pays online', () => {
  const { priceWithGst } = require('../utils/sponsorAddon');
  assert.strictEqual(priceWithGst(199, 18), 234.82);
  assert.strictEqual(priceWithGst(399, 18), 470.82);
  assert.strictEqual(priceWithGst(699, 18), 824.82);
  assert.strictEqual(priceWithGst(199, 0), 199);
  const t = (days, amount) => checkSponsor({ job: okJob, days, note: 'UPI 1', amount, activeOthers: 0, requirePayment: true, gstPercentage: 18 });
  assert.match(t(7, 199).error, /Rs 199 \+ GST = at least Rs 234\.82/);   // the price alone is not enough
  assert.ok(t(7, 234.82).until && t(15, 470.82).until && t(30, 825).until);
  assert.match(t(30, 824.81).error, /824\.82/);
  const c = read('../controllers/jobPromotionController.js');
  assert.match(c, /fetchGstPercentage\(\)/);
  assert.match(c, /requirePayment: true, gstPercentage/);
});
