// V2-22: request access → Owner approves View only / Edit / Full or declines; Owner can change or remove a level.
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeHandlers } = require('../controllers/pageAccessController');

const OWNER = 'o'.repeat(24).replace(/o/g, 'a');
const LIMITED = 'b'.repeat(24);

// In-memory Admin and AdminAccessRequest, close enough to Mongoose for these handlers.
const makeDeps = () => {
  const admins = {
    [OWNER]: { _id: OWNER, admin_id: 'ADM-OWNER', name: 'Kamar', role: 'admin', level: 'owner', pageAccess: new Map() },
    [LIMITED]: { _id: LIMITED, admin_id: 'ADM-LIM', name: 'Test Second Admin', role: 'admin', level: 'limited', pageAccess: new Map() },
  };
  const requests = [];
  const sent = [];
  const q = (v) => ({ select: () => q(v), lean: async () => (v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : v), sort: () => q(v), limit: () => q(v),
    then: (res, rej) => Promise.resolve(v).then(res, rej) });
  const Admin = {
    findById: (id) => { const a = admins[String(id)]; return q(a ? Object.assign(a, { save: async () => a }) : null); },
    find: (f) => q(Object.values(admins).filter((a) => a.role === f.role && (!f.level || a.level !== f.level.$ne))),
  };
  const match = (r, f) => Object.entries(f).every(([k, v]) => String(r[k]) === String(v));
  const AdminAccessRequest = {
    findOne: (f) => q(requests.find((r) => match(r, f)) || null),
    find: (f) => q(requests.filter((r) => match(r, f))),
    findById: async (id) => requests.find((r) => r._id === id) || null,
    countDocuments: async (f) => requests.filter((r) => match(r, f)).length,
    create: async (d) => { const r = { _id: `r${requests.length + 1}`, status: 'pending', ...d, save: async () => r }; requests.push(r); return r; },
    updateMany: async (f, u) => { requests.filter((r) => match(r, f)).forEach((r) => Object.assign(r, u.$set)); },
  };
  const notify = { notifyUsers: async (n) => { sent.push(n); } };
  return { deps: { models: { Admin, AdminAccessRequest }, notify }, admins, requests, sent };
};
const call = async (handler, { userId, body = {}, params = {} }) => {
  let status = 200; let json;
  const res = { status(s) { status = s; return this; }, json(b) { json = b; return this; } };
  await handler({ user: { id: userId, role: 'admin' }, body, params }, res);
  return { status, json };
};

test('a Limited admin asks for a page; the Owner gets a bell message', async () => {
  const { deps, requests, sent } = makeDeps();
  const h = makeHandlers(deps);
  const r = await call(h.requestAccess, { userId: LIMITED, body: { pageKey: 'companies' } });
  assert.equal(r.status, 201);
  assert.equal(requests.length, 1);
  assert.deepEqual(sent[0].recipientIds, [OWNER], 'only Owners are told');
  assert.match(sent[0].title, /Companies/);
  const again = await call(h.requestAccess, { userId: LIMITED, body: { pageKey: 'companies' } });
  assert.equal(requests.length, 1, 'one waiting request per page');
  assert.match(again.json.msg, /already sent/);
});

test('Admins and Staff cannot be requested', async () => {
  const h = makeHandlers(makeDeps().deps);
  for (const pageKey of ['admins', 'staff', 'nope']) assert.equal((await call(h.requestAccess, { userId: LIMITED, body: { pageKey } })).status, 400);
});

test('the Owner approves Edit: the access is saved and the second admin is told', async () => {
  const { deps, admins, requests, sent } = makeDeps();
  const h = makeHandlers(deps);
  await call(h.requestAccess, { userId: LIMITED, body: { pageKey: 'jobs' } });
  const r = await call(h.decideRequest, { userId: OWNER, params: { id: requests[0]._id }, body: { level: 'edit' } });
  assert.equal(r.status, 200);
  assert.equal(admins[LIMITED].pageAccess.get('jobs'), 'edit');
  assert.equal(requests[0].status, 'approved');
  assert.equal(requests[0].decidedBy, 'ADM-OWNER');
  assert.deepEqual(sent.at(-1).recipientIds, [LIMITED]);
  assert.match(sent.at(-1).title, /Jobs \(Edit\)/);
});

test('Decline keeps the page locked', async () => {
  const { deps, admins, requests } = makeDeps();
  const h = makeHandlers(deps);
  await call(h.requestAccess, { userId: LIMITED, body: { pageKey: 'refunds' } });
  await call(h.decideRequest, { userId: OWNER, params: { id: requests[0]._id }, body: { level: 'decline' } });
  assert.equal(admins[LIMITED].pageAccess.has('refunds'), false);
  assert.equal(requests[0].status, 'declined');
});

test('a Limited admin cannot answer requests or change anyone’s access', async () => {
  const { deps, requests } = makeDeps();
  const h = makeHandlers(deps);
  await call(h.requestAccess, { userId: LIMITED, body: { pageKey: 'jobs' } });
  assert.equal((await call(h.decideRequest, { userId: LIMITED, params: { id: requests[0]._id }, body: { level: 'full' } })).status, 403);
  assert.equal((await call(h.setAdminAccess, { userId: LIMITED, params: { adminId: LIMITED }, body: { pageKey: 'jobs', level: 'full' } })).status, 403);
  assert.equal((await call(h.listRequests, { userId: LIMITED })).status, 403);
});

test('the Owner sets and removes a level directly; each change is logged', async () => {
  const { deps, admins, requests } = makeDeps();
  const h = makeHandlers(deps);
  await call(h.setAdminAccess, { userId: OWNER, params: { adminId: LIMITED }, body: { pageKey: 'users', level: 'view' } });
  assert.equal(admins[LIMITED].pageAccess.get('users'), 'view');
  await call(h.setAdminAccess, { userId: OWNER, params: { adminId: LIMITED }, body: { pageKey: 'users', level: 'none' } });
  assert.equal(admins[LIMITED].pageAccess.has('users'), false);
  assert.deepEqual(requests.map((r) => [r.status, r.level]), [['set', 'view'], ['set', 'none']]);
  assert.equal((await call(h.setAdminAccess, { userId: OWNER, params: { adminId: LIMITED }, body: { pageKey: 'admins', level: 'full' } })).status, 400, 'never grantable');
  assert.equal((await call(h.setAdminAccess, { userId: OWNER, params: { adminId: OWNER }, body: { pageKey: 'users', level: 'view' } })).status, 400, 'Owners already have every page');
});

test('getMine returns level, access, waiting requests and the page list', async () => {
  const { deps, admins } = makeDeps();
  admins[LIMITED].pageAccess.set('companies', 'view');
  const h = makeHandlers(deps);
  await call(h.requestAccess, { userId: LIMITED, body: { pageKey: 'jobs' } });
  const r = await call(h.getMine, { userId: LIMITED });
  assert.equal(r.json.level, 'limited');
  assert.deepEqual(r.json.access, { companies: 'view' });
  assert.deepEqual(r.json.pending, ['jobs']);
  assert.ok(r.json.pages.length >= 40);
});
