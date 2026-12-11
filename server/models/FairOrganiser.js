const mongoose = require('mongoose');

// A job fair or walk-in drive organiser the team is working with, from first contact to the report after the fair.
// Admin only. Holds a package NAME, never a price (prices are not decided yet).
const fairOrganiserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 140 },
  type: { type: String, default: 'other', maxlength: 40 },
  stage: { type: String, required: true, default: 'lead', index: true },
  contactPerson: { type: String, default: '', maxlength: 100 },
  phone: { type: String, default: '', maxlength: 25 },
  email: { type: String, default: '', maxlength: 120 },
  source: { type: String, default: '', maxlength: 200 }, // why them / where we found them
  owner: { type: String, default: '', maxlength: 60 },
  packageName: { type: String, default: '', maxlength: 40 },
  nextAction: { type: String, default: '', maxlength: 200 },
  nextActionDate: { type: Date, default: null },
  lastContactAt: { type: Date, default: null },
  fair: { type: mongoose.Schema.Types.ObjectId, ref: 'JobFair', default: null },
  lostReason: { type: String, default: '', maxlength: 200 },
  notes: { type: String, default: '', maxlength: 2000 },
  history: [{ stage: String, at: { type: Date, default: Date.now }, by: { type: String, default: '' } }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
fairOrganiserSchema.index({ stage: 1, nextActionDate: 1 });

module.exports = mongoose.model('FairOrganiser', fairOrganiserSchema);
