const mongoose = require('mongoose');

// What an agent achieved, one row each (a lead logged, a demo booked, a job held, a post drafted, a mail sent).
// Revenue is not stored here: it is counted from real payments by users the sales agent contacted (see utils/agentResults.js).
const agentEventSchema = new mongoose.Schema({
  agent: { type: String, required: true, index: true },
  type: { type: String, required: true },
  at: { type: Date, default: Date.now, index: true },
  ref: { type: String, default: '' },
}, { versionKey: false });
agentEventSchema.index({ agent: 1, type: 1, at: -1 });
agentEventSchema.index({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 400 });
module.exports = mongoose.models.AgentEvent || mongoose.model('AgentEvent', agentEventSchema);
