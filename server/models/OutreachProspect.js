const mongoose = require('mongoose');
// A business hiring contact the admin added from a PUBLIC listing. The agent mails each one at most twice, then stops.
const schema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  company: { type: String, default: '', maxlength: 120 },
  contactName: { type: String, default: '', maxlength: 80 },
  sourceUrl: { type: String, required: true, maxlength: 300 }, // where the contact was published: proof it is a hiring contact
  addedBy: { type: String, default: '' },
  step: { type: Number, default: -1 }, // -1 = not mailed yet, 0 = day 0 sent, 1 = day 3 sent
  firstAt: { type: Date },
  lastAt: { type: Date },
  // VV-5: only contacts that came through AllianceOS (approvedBy 'allianceos', with its batch id) can ever be mailed.
  approvedBy: { type: String, default: '' },
  batchId: { type: String, default: '', maxlength: 60 },
  stopped: { type: String, default: '' }, // '' | signed_up | unsubscribed | replied | done
}, { timestamps: true, versionKey: false });
schema.index({ stopped: 1, step: 1 });
module.exports = mongoose.models.OutreachProspect || mongoose.model('OutreachProspect', schema);
