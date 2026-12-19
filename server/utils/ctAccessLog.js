const TeamActivityLog = require('../models/TeamActivityLog');

// Staff-only CT panels: every list, search, resume view and change is written to TeamActivityLog.
// It records who, when, which action and the NAMES of the filters used. It never stores the values
// typed into a filter (a phone number, a name) or any resume content.
const CT_ACTIONS = [
  'ct_applications_view', 'ct_resume_view', 'ct_requirement_view', 'ct_requirement_change',
  'ct_match_search', 'ct_shortlist_view', 'ct_shortlist_change'
];

const filterNames = (query = {}) =>
  Object.keys(query).filter((k) => !['page', 'limit', 'sort', 'dir'].includes(k) && String(query[k] ?? '') !== '').sort();

const logCtAccess = async (req, { action, description, entity, entityModel }) => {
  try {
    if (!CT_ACTIONS.includes(action)) throw new Error(`unknown CT action ${action}`);
    const user = req.user || {};
    await TeamActivityLog.create({
      actor: user.id,
      actorName: user.name || user.email || user.role || 'staff',
      action,
      description,
      entity,
      entityModel
    });
    return true;
  } catch (err) {
    console.error('logCtAccess error:', err.message);
    return false;
  }
};

module.exports = { logCtAccess, filterNames, CT_ACTIONS };
