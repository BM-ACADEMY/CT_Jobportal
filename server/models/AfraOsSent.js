const mongoose = require('mongoose');
// What was already sent to Afra OS, so one person is not sent twice for the same status. keys hold email and last-10-digit phone.
const schema = new mongoose.Schema({
  keys: { type: [String], index: true },
  status: { type: String, required: true },
  source: { type: String, default: '' },
  at: { type: Date, default: Date.now },
}, { versionKey: false });
schema.index({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 400 });
module.exports = mongoose.models.AfraOsSent || mongoose.model('AfraOsSent', schema);
