// Who may own which Needs-action item (V2-02). Admins may own anything. A staff member may own a type only
// when their staff permissions let them open and finish it; every other type stays with admins.
// A rule key is an item type ('college') or, for requests, one request kind ('request:counselling').
const { STAFF_REQUEST_TYPES } = require('../config/staffPermissions');

const KINDS = ['college', 'ticket', 'message', 'review', 'request', 'feedback', 'drive', 'idea', 'job', 'whatsapp', 'fair', 'govt'];
// Same list as the `type` enum in models/AdminRequest.js (a test checks they match).
const REQUEST_TYPES = ['counselling', 'mock_interview', 'website_request', 'ai_resume_review', 'student_pack', 'college_call', 'college_upgrade', 'help_request', 'company_proof'];
const KIND_PERMISSION = { college: 'colleges_view', ticket: 'tickets_view', whatsapp: 'whatsapp_inbox', request: 'requests_view' };

const RULE_KEYS = [...KINDS, ...REQUEST_TYPES.map((t) => `request:${t}`)];
const isRuleKey = (key) => RULE_KEYS.includes(key);
const keyFor = (kind, sub) => (kind === 'request' && sub ? `request:${sub}` : kind);

// The staff permission needed to own this key, or null when only admins may own it.
// Staff only handle counselling, mock interview and resume review requests (STAFF_REQUEST_TYPES).
const permissionFor = (key) => {
  const [kind, sub] = String(key || '').split(':');
  if (kind === 'request' && sub && !STAFF_REQUEST_TYPES.includes(sub)) return null;
  return KIND_PERMISSION[kind] || null;
};

// owner: { admin: true } or { permissions: [...] } (from loadOwners). Anyone unknown (removed staff) owns nothing.
const canOwn = (owner, key) => {
  if (!owner) return false;
  if (owner.admin) return true;
  const needed = permissionFor(key);
  return !!needed && (owner.permissions || []).includes(needed);
};

const ownableKeys = (owner) => RULE_KEYS.filter((k) => canOwn(owner, k));

// Map of id -> { id, name, admin, permissions } for admins and current staff. Removed staff (no longer
// `subadmin`) and deleted accounts are left out, so they can own nothing. Models load lazily (testable).
const HEX = /^[0-9a-fA-F]{24}$/;
const loadOwners = async (ids, deps = {}) => {
  const Admin = deps.Admin || require('../models/Admin');
  const User = deps.User || require('../models/User');
  const clean = [...new Set((ids || []).map(String))].filter((id) => HEX.test(id));
  const map = new Map();
  if (!clean.length) return map;
  (await Admin.find({ _id: { $in: clean } }).select('name').lean()).forEach((a) => {
    map.set(String(a._id), { id: String(a._id), name: a.name, admin: true });
  });
  (await User.find({ _id: { $in: clean }, isDeleted: { $ne: true } }).populate('role', 'name').select('name staff role').lean()).forEach((u) => {
    if (u.role?.name !== 'subadmin' || map.has(String(u._id))) return;
    map.set(String(u._id), { id: String(u._id), name: u.name, admin: false, permissions: u.staff?.permissions || [] });
  });
  return map;
};

module.exports = { KINDS, REQUEST_TYPES, RULE_KEYS, isRuleKey, keyFor, permissionFor, canOwn, ownableKeys, loadOwners };
