const mongoose = require('mongoose');

// Sales agent ledger: one row per person per reason. step 0,1,2 = day 0, day 3, day 7. Revenue attribution starts at firstAt.
const salesNudgeSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true }, // applicants_waiting | job_limit | college_full
  step: { type: Number, default: 0 },
  firstAt: { type: Date, default: Date.now },
  lastAt: { type: Date, default: Date.now },
  stopped: { type: String, default: '' }, // '' | bought | opted_out | done
}, { versionKey: false });
salesNudgeSchema.index({ user: 1, reason: 1 }, { unique: true });
salesNudgeSchema.index({ firstAt: 1 });
module.exports = mongoose.models.SalesNudge || mongoose.model('SalesNudge', salesNudgeSchema);
