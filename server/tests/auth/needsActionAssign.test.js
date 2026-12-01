const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const stubModel = (name, exports = {}) => {
  const file = require.resolve(path.join(__dirname, '..', '..', 'models', name));
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
};
const calls = [];
const OWNER = 'b'.repeat(24);   // an admin
const SALES = 'c'.repeat(24);   // staff with the WhatsApp permission only
const COUNSELLOR = 'd'.repeat(24);
const chain = (rows) => { const q = { select: () => q, populate: () => q, lean: async () => rows }; return q; };
let requestType = 'counselling';
['Role', 'College', 'Ticket', 'ContactMessage', 'Review', 'Job', 'AdminRoutingRule', 'Feedback', 'WalkInDrive', 'AdvisorIdea', 'WhatsAppMessage'].forEach((n) => stubModel(n));
stubModel('Admin', { find: (q) => chain(q._id.$in.includes(OWNER) ? [{ _id: OWNER, name: 'Kamar' }] : []) });
stubModel('User', { find: (q) => chain([
  { _id: SALES, name: 'Sam', role: { name: 'subadmin' }, staff: { permissions: ['whatsapp_inbox'] } },
  { _id: COUNSELLOR, name: 'Meena', role: { name: 'subadmin' }, staff: { permissions: ['requests_view'] } }
].filter((u) => q._id.$in.includes(u._id))) });
stubModel('AdminRequest', { findById: () => chain({ type: requestType }) });
stubModel('AdminAssignment', {
  deleteOne: async (q) => { calls.push({ op: 'delete', q }); },
  findOneAndUpdate: async (q, u) => { calls.push({ op: 'upsert', q, u }); return { kind: q.kind, refId: q.refId, ownerId: u.$set.ownerId, ownerName: u.$set.ownerName }; }
});
const { assignItem } = require('../../controllers/needsActionController');

const run = async (body) => {
  const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await assignItem({ body, user: { id: 'f'.repeat(24) } }, res);
  return res;
};
const ID = 'a'.repeat(24);

test('saves an owner for an item and records who assigned it', async () => {
  calls.length = 0;
  const res = await run({ kind: 'college', id: ID, ownerId: OWNER, ownerName: 'Priya' });
  assert.equal(res.code, 200);
  assert.equal(calls[0].u.$set.assignedBy, 'f'.repeat(24));
  assert.equal(res.body.assignment.owner.name, 'Priya');
});

test('an empty owner removes the assignment', async () => {
  calls.length = 0;
  const res = await run({ kind: 'ticket', id: ID, ownerId: null });
  assert.equal(res.code, 200);
  assert.equal(calls[0].op, 'delete');
});

test('unknown type, bad ids, or a missing name are rejected before any database call', async () => {
  calls.length = 0;
  assert.equal((await run({ kind: 'payment', id: ID, ownerId: OWNER, ownerName: 'X' })).code, 400);
  assert.equal((await run({ kind: 'college', id: 'zz', ownerId: OWNER, ownerName: 'X' })).code, 400);
  assert.equal((await run({ kind: 'college', id: ID, ownerId: 'zz', ownerName: 'X' })).code, 400);
  assert.equal((await run({ kind: 'college', id: ID, ownerId: OWNER, ownerName: '  ' })).code, 400);
  assert.equal(calls.length, 0);
});

test('V2-02: staff can only own what their permissions let them open', async () => {
  calls.length = 0;
  const review = await run({ kind: 'review', id: ID, ownerId: SALES, ownerName: 'Sam' });
  assert.equal(review.code, 400, 'Sales cannot own a review');
  assert.match(review.body.msg, /cannot open this type/);
  assert.equal((await run({ kind: 'whatsapp', id: ID, ownerId: SALES, ownerName: 'Sam' })).code, 200, 'Sales can own WhatsApp');
  requestType = 'counselling';
  assert.equal((await run({ kind: 'request', id: ID, ownerId: COUNSELLOR, ownerName: 'Meena' })).code, 200, 'counsellor owns a counselling request');
  requestType = 'company_proof';
  assert.equal((await run({ kind: 'request', id: ID, ownerId: COUNSELLOR, ownerName: 'Meena' })).code, 400, 'but not company proof');
  assert.equal((await run({ kind: 'request', id: ID, ownerId: OWNER, ownerName: 'Kamar' })).code, 200, 'an admin owns anything');
  assert.equal((await run({ kind: 'college', id: ID, ownerId: 'e'.repeat(24), ownerName: 'Gone' })).code, 400, 'removed staff own nothing');
  assert.equal(calls.length, 3);
});
