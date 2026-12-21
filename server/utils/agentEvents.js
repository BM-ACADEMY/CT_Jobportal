// Records what an agent achieved, for the Results card on the Agents page. Never throws and never blocks the agent.
const record = (agent, type, ref = '') => {
  try { require('../models/AgentEvent').create({ agent, type, ref: String(ref || '').slice(0, 80) }).catch(() => {}); } catch { /* results are optional */ }
};
module.exports = { record };
