// V2-22: page-by-page access for Limited admins (the second admin login).
// A Limited admin asks for a page; an Owner approves it at View only, Edit or Full, or declines; an Owner can
// change or remove a level at any time. Every request, answer and change is kept in AdminAccessRequest.
const { GRANTABLE_KEYS, LEVELS, labelOf, publicPages } = require('../config/adminPages');
const { levelOf, accessOf } = require('../middlewares/adminLevel');

const model = (name, deps) => (deps && deps.models && deps.models[name]) || require(`../models/${name}`);
const LEVEL_WORD = { view: 'View only', edit: 'Edit', full: 'Full access' };
const MAX_PENDING = 20;

const notifyOwners = async (deps, req, notification) => {
  try {
    const Admin = model('Admin', deps);
    const owners = await Admin.find({ role: 'admin', level: { $ne: 'limited' } }).select('_id').lean();
    const { notifyUsers } = (deps && deps.notify) || require('../utils/inAppNotifications');
    await notifyUsers({ io: req.io, recipientIds: owners.map((o) => o._id), email: false, ...notification });
  } catch (e) { console.error('[page access] notify owners:', e.message); }
};
const notifyAdmin = async (deps, req, adminId, notification) => {
  try {
    const { notifyUsers } = (deps && deps.notify) || require('../utils/inAppNotifications');
    await notifyUsers({ io: req.io, recipientIds: [adminId], email: false, ...notification });
  } catch (e) { console.error('[page access] notify admin:', e.message); }
};

// The signed-in admin, with level and access. Owners only for the owner endpoints.
const me = async (req, deps) => model('Admin', deps).findById(req.user.id).select('admin_id name level pageAccess').lean();
const ownerOnly = async (req, res, deps) => {
  const self = await me(req, deps);
  if (!self || levelOf(self) !== 'owner') { res.status(403).json({ msg: 'Only the Owner can do this.' }); return null; }
  return self;
};

const makeHandlers = (deps = {}) => {
  // GET /api/admin/page-access/me: the page list, my level, my access and my waiting requests.
  const getMine = async (req, res) => {
    try {
      const self = await me(req, deps);
      if (!self) return res.status(404).json({ msg: 'Admin not found.' });
      const level = levelOf(self);
      const pending = level === 'limited'
        ? (await model('AdminAccessRequest', deps).find({ adminId: self._id, status: 'pending' }).select('pageKey').lean()).map((r) => r.pageKey)
        : [];
      res.json({ level, access: accessOf(self), pending, pages: publicPages() });
    } catch (e) { res.status(500).json({ msg: 'Could not load your access.' }); }
  };

  // POST /api/admin/page-access/request  Body: { pageKey }
  const requestAccess = async (req, res) => {
    try {
      const pageKey = String((req.body && req.body.pageKey) || '');
      if (!GRANTABLE_KEYS.includes(pageKey)) return res.status(400).json({ msg: 'This page cannot be requested.' });
      const self = await me(req, deps);
      if (!self) return res.status(404).json({ msg: 'Admin not found.' });
      if (levelOf(self) !== 'limited') return res.status(400).json({ msg: 'You already have full access.' });
      const Req = model('AdminAccessRequest', deps);
      const existing = await Req.findOne({ adminId: self._id, pageKey, status: 'pending' }).lean();
      if (existing) return res.json({ msg: 'Request already sent. Waiting for the admin.', request: existing });
      if ((await Req.countDocuments({ adminId: self._id, status: 'pending' })) >= MAX_PENDING) {
        return res.status(429).json({ msg: 'You have many requests waiting. Please wait for the admin to answer them.' });
      }
      const current = accessOf(self)[pageKey];
      const created = await Req.create({ adminId: self._id, adminName: self.name || '', pageKey });
      await notifyOwners(deps, req, {
        title: `${self.name || 'The second admin'} asks for access: ${labelOf(pageKey)}`,
        message: current ? `Has ${LEVEL_WORD[current]} now and asks for more. Approve View only, Edit or Full, or decline.` : 'Approve View only, Edit or Full, or decline.',
        type: 'admin_access_request', link: '/admin/admins', metadata: { requestId: created._id, pageKey },
      });
      res.status(201).json({ msg: 'Request sent to the admin.', request: created });
    } catch (e) { res.status(500).json({ msg: 'Could not send the request.' }); }
  };

  // GET /api/admin/page-access/requests: waiting requests (Owner).
  const listRequests = async (req, res) => {
    try {
      if (!(await ownerOnly(req, res, deps))) return;
      const rows = await model('AdminAccessRequest', deps).find({ status: 'pending' }).sort({ createdAt: 1 }).limit(200).lean();
      res.json(rows.map((r) => ({ ...r, pageLabel: labelOf(r.pageKey) })));
    } catch (e) { res.status(500).json({ msg: 'Could not load the requests.' }); }
  };

  // POST /api/admin/page-access/requests/:id/decide  Body: { level: 'view' | 'edit' | 'full' | 'decline' } (Owner)
  const decideRequest = async (req, res) => {
    try {
      const owner = await ownerOnly(req, res, deps);
      if (!owner) return;
      const choice = String((req.body && req.body.level) || '');
      if (![...LEVELS, 'decline'].includes(choice)) return res.status(400).json({ msg: 'Choose View only, Edit, Full or Decline.' });
      const Req = model('AdminAccessRequest', deps);
      const r = await Req.findById(req.params.id);
      if (!r || r.status !== 'pending') return res.status(404).json({ msg: 'This request was already answered.' });
      const Admin = model('Admin', deps);
      const target = await Admin.findById(r.adminId).select('name level pageAccess');
      if (!target || levelOf(target) !== 'limited') return res.status(400).json({ msg: 'This admin is not a Limited admin any more.' });
      if (choice !== 'decline') {
        target.pageAccess = target.pageAccess || new Map();
        target.pageAccess.set(r.pageKey, choice);
        await target.save();
      }
      r.status = choice === 'decline' ? 'declined' : 'approved';
      r.level = choice === 'decline' ? '' : choice;
      r.decidedBy = owner.admin_id || String(owner._id);
      r.decidedByName = owner.name || '';
      r.decidedAt = new Date();
      await r.save();
      await notifyAdmin(deps, req, r.adminId, choice === 'decline'
        ? { title: `Access declined: ${labelOf(r.pageKey)}`, message: 'The admin declined this request.', type: 'admin_access_answer', link: '/admin/dashboard' }
        : { title: `Access given: ${labelOf(r.pageKey)} (${LEVEL_WORD[choice]})`, message: 'You can open the page now.', type: 'admin_access_answer', link: '/admin/dashboard' });
      res.json({ msg: choice === 'decline' ? 'Declined.' : `Approved: ${LEVEL_WORD[choice]}.`, request: r });
    } catch (e) { res.status(500).json({ msg: 'Could not save the answer.' }); }
  };

  // GET /api/admin/page-access/admins/:adminId: one Limited admin's access (Owner).
  const getAdminAccess = async (req, res) => {
    try {
      if (!(await ownerOnly(req, res, deps))) return;
      if (!/^[a-f0-9]{24}$/i.test(String(req.params.adminId))) return res.status(400).json({ msg: 'Invalid admin.' });
      const target = await model('Admin', deps).findById(req.params.adminId).select('name level pageAccess').lean();
      if (!target) return res.status(404).json({ msg: 'Admin not found.' });
      res.json({ level: levelOf(target), access: accessOf(target), pages: publicPages() });
    } catch (e) { res.status(500).json({ msg: 'Could not load the access.' }); }
  };

  // PUT /api/admin/page-access/admins/:adminId  Body: { pageKey, level: 'view' | 'edit' | 'full' | 'none' } (Owner)
  const setAdminAccess = async (req, res) => {
    try {
      const owner = await ownerOnly(req, res, deps);
      if (!owner) return;
      const pageKey = String((req.body && req.body.pageKey) || '');
      const level = String((req.body && req.body.level) || '');
      if (!GRANTABLE_KEYS.includes(pageKey)) return res.status(400).json({ msg: 'This page cannot be given to a Limited admin.' });
      if (![...LEVELS, 'none'].includes(level)) return res.status(400).json({ msg: 'Choose None, View only, Edit or Full.' });
      if (!/^[a-f0-9]{24}$/i.test(String(req.params.adminId))) return res.status(400).json({ msg: 'Invalid admin.' });
      const Admin = model('Admin', deps);
      const target = await Admin.findById(req.params.adminId).select('name level pageAccess');
      if (!target) return res.status(404).json({ msg: 'Admin not found.' });
      if (levelOf(target) !== 'limited') return res.status(400).json({ msg: 'Owners already have every page.' });
      target.pageAccess = target.pageAccess || new Map();
      if (level === 'none') target.pageAccess.delete(pageKey); else target.pageAccess.set(pageKey, level);
      await target.save();
      const Req = model('AdminAccessRequest', deps);
      await Req.create({ adminId: target._id, adminName: target.name || '', pageKey, status: 'set', level,
        decidedBy: owner.admin_id || String(owner._id), decidedByName: owner.name || '', decidedAt: new Date() });
      // A waiting request for this page is answered by this change.
      await Req.updateMany({ adminId: target._id, pageKey, status: 'pending' },
        { $set: { status: level === 'none' ? 'declined' : 'approved', level: level === 'none' ? '' : level, decidedBy: owner.admin_id || String(owner._id), decidedByName: owner.name || '', decidedAt: new Date() } });
      res.json({ msg: level === 'none' ? `${labelOf(pageKey)}: access removed.` : `${labelOf(pageKey)}: ${LEVEL_WORD[level]}.`, access: accessOf(target) });
    } catch (e) { res.status(500).json({ msg: 'Could not save the access.' }); }
  };

  return { getMine, requestAccess, listRequests, decideRequest, getAdminAccess, setAdminAccess };
};

module.exports = { makeHandlers, ...makeHandlers() };
