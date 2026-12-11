const User = require('../models/User');
const Role = require('../models/Role');
const AdminAssignment = require('../models/AdminAssignment');
const AdminRoutingRule = require('../models/AdminRoutingRule');
const AdminRequest = require('../models/AdminRequest');
const { loadNeedsAction } = require('../utils/needsActionLoader');
const { KINDS, isRuleKey, keyFor, canOwn, ownableKeys, loadOwners } = require('../utils/needsActionOwners');

const HEX = /^[0-9a-fA-F]{24}$/;
const CANNOT_OWN = (name) => `${name || 'This person'} cannot open this type of item with their staff permissions. Pick someone else, or add the permission under Admin > Staff.`;

// @route GET /api/admin/needs-action
// Everything waiting for an admin in one list, with its owner and how long it has waited. Super admin only.
// Each owner comes with `can`: the types (and request kinds) they may own, so the page lists only the right people.
const getNeedsAction = async (req, res) => {
  try {
    const result = await loadNeedsAction(new Date());
    const rules = (await AdminRoutingRule.find({}).lean().catch(() => [])).map((r) => ({ kind: r.kind, ownerId: r.ownerId, ownerName: r.ownerName }));

    let owners = [];
    try {
      const subadmin = await Role.findOne({ name: 'subadmin' }).select('_id');
      const staff = subadmin ? await User.find({ role: subadmin._id, isDeleted: { $ne: true } }).select('name staff').lean() : [];
      owners = staff.map((s) => {
        const owner = { id: String(s._id), name: s.name, admin: false, permissions: s.staff?.permissions || [] };
        return { id: owner.id, name: owner.name, can: ownableKeys(owner) };
      });
    } catch (e) {
      console.error('Needs-action owners failed:', e.message);
    }
    owners.unshift({ id: String(req.user.id), name: 'Me', can: ownableKeys({ admin: true }) });
    res.json({ ...result, owners, rules });
  } catch (err) {
    console.error('Needs-action error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route PUT /api/admin/needs-action/assign   Body: { kind, id, ownerId, ownerName }  (ownerId null removes the owner)
const assignItem = async (req, res) => {
  try {
    const { kind, id, ownerId, ownerName } = req.body || {};
    if (!KINDS.includes(kind)) return res.status(400).json({ msg: 'Unknown item type' });
    if (!HEX.test(String(id))) return res.status(400).json({ msg: 'Invalid item id' });
    if (ownerId === null || ownerId === undefined || ownerId === '') {
      await AdminAssignment.deleteOne({ kind, refId: id });
      return res.json({ msg: 'Owner removed' });
    }
    if (!HEX.test(String(ownerId))) return res.status(400).json({ msg: 'Invalid owner' });
    const name = String(ownerName || '').trim().slice(0, 80);
    if (!name) return res.status(400).json({ msg: 'Owner name is required' });
    const sub = kind === 'request' ? (await AdminRequest.findById(id).select('type').lean())?.type : '';
    const owners = await loadOwners([ownerId]);
    if (!canOwn(owners.get(String(ownerId)), keyFor(kind, sub))) return res.status(400).json({ msg: CANNOT_OWN(name) });
    const doc = await AdminAssignment.findOneAndUpdate(
      { kind, refId: id },
      { $set: { ownerId: String(ownerId), ownerName: name, assignedBy: String(req.user.id) } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    // V2-03 T1: tell the new owner once (bell and push, no email), unless they assigned it to themselves.
    if (String(ownerId) !== String(req.user.id)) {
      try {
        const AdminAlertLog = require('../models/AdminAlertLog');
        const { assignedKey, assignedText } = require('../utils/adminFollowUp');
        const key = assignedKey(kind, id, ownerId);
        const item = (await loadNeedsAction(new Date())).items.find((i) => i.kind === kind && i.id === String(id));
        if (item && !(await AdminAlertLog.exists({ key }))) {
          const t = assignedText(item);
          await require('../utils/inAppNotifications').notifyUser({ recipientId: ownerId, title: t.title, message: t.message, type: 'admin_assigned', link: item.link || '/admin/needs-action', email: false });
          await AdminAlertLog.updateOne({ key }, { $setOnInsert: { key } }, { upsert: true });
        }
      } catch (e) { console.error('Assigned notice failed:', e.message); }
    }
    res.json({ msg: 'Owner saved', assignment: { kind: doc.kind, id: String(doc.refId), owner: { id: doc.ownerId, name: doc.ownerName } } });
  } catch (err) {
    console.error('Assign error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route PUT /api/admin/needs-action/rules   Body: { kind, ownerId, ownerName }  (ownerId null removes the rule)
const setRule = async (req, res) => {
  try {
    const { kind, ownerId, ownerName } = req.body || {};
    if (!isRuleKey(kind)) return res.status(400).json({ msg: 'Unknown item type' });
    if (ownerId === null || ownerId === undefined || ownerId === '') {
      await AdminRoutingRule.deleteOne({ kind });
      return res.json({ msg: 'Rule removed' });
    }
    if (!HEX.test(String(ownerId))) return res.status(400).json({ msg: 'Invalid owner' });
    const name = String(ownerName || '').trim().slice(0, 80);
    if (!name) return res.status(400).json({ msg: 'Owner name is required' });
    const owners = await loadOwners([ownerId]);
    if (!canOwn(owners.get(String(ownerId)), kind)) return res.status(400).json({ msg: CANNOT_OWN(name) });
    await AdminRoutingRule.findOneAndUpdate({ kind }, { $set: { ownerId: String(ownerId), ownerName: name } }, { upsert: true, setDefaultsOnInsert: true });
    res.json({ msg: 'Rule saved' });
  } catch (err) {
    console.error('Routing rule error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route GET /api/admin/needs-action/mine   Admin or staff
// The waiting items this person owns, oldest and most overdue first, for the staff home page.
const getMyItems = async (req, res) => {
  try {
    const { items } = await loadNeedsAction(new Date());
    const mine = items.filter((i) => i.owner && String(i.owner.id) === String(req.user.id))
      .map(({ kind, id, label, link, title, ageHours, level }) => ({ kind, id, label, link, title, ageHours, level }));
    res.json({ items: mine });
  } catch (err) {
    console.error('My items error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

module.exports = { getNeedsAction, getMyItems, assignItem, setRule };
