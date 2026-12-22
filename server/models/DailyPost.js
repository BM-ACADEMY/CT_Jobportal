const mongoose = require('mongoose');

// One row a day per kind: the drafted Instagram caption and WhatsApp Channel text. A person approves; nothing posts by itself
// unless DAILY_POST_ROUTE is set up and the row is approved. kind 'govt' holds the government jobs digest.
const dailyPostSchema = new mongoose.Schema({
  kind: { type: String, enum: ['jobs', 'govt'], required: true },
  day: { type: String, required: true }, // YYYY-MM-DD, India date
  instagram: { type: String, default: '' },
  channel: { type: String, default: '' },
  jobIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }],
  status: { type: String, enum: ['draft', 'approved', 'posted', 'skipped', 'failed'], default: 'draft', index: true },
  note: { type: String, default: '' },
}, { timestamps: true });
dailyPostSchema.index({ kind: 1, day: 1 }, { unique: true });
module.exports = mongoose.models.DailyPost || mongoose.model('DailyPost', dailyPostSchema);
