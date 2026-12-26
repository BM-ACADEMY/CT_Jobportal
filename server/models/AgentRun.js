const mongoose = require('mongoose');

// One row per run of an AI agent: what happened and what the AI cost. Used by the Agents panel and the monthly spend limit.
const agentRunSchema = new mongoose.Schema({
  agent: { type: String, required: true, index: true },
  status: { type: String, enum: ['ok', 'error', 'paused', 'budget', 'alert'], required: true },
  startedAt: { type: Date, default: Date.now, index: true },
  durationMs: { type: Number, default: 0 },
  aiCalls: { type: Number, default: 0 },
  tokens: { type: Number, default: 0 },
  costInr: { type: Number, default: 0 },   // estimate from tokens, see AGENT_COST_PER_1K_TOKENS_INR
  summary: { type: String, default: '' },
  error: { type: String, default: '' },
  about: { type: String },                 // on a 'failure_alert' row: the agent it is about
});
agentRunSchema.index({ startedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 120 }); // keep 120 days

module.exports = mongoose.models.AgentRun || mongoose.model('AgentRun', agentRunSchema);
