const mongoose = require('mongoose');

// A hiring requirement CT is working on (who we need, how many, where). Staff-only: see routes/ctRoutes.js.
const ctRequirementSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  openings: { type: Number, required: true, min: 1, max: 10000 },
  skills: [{ type: String, trim: true, maxlength: 50 }],
  // Same values as User.profile.experienceLevel, so resume matching (task 6) can compare them.
  experience: { type: String, enum: ['', 'fresher', 'under_2_years', '2_to_5_years', 'over_5_years'], default: '' },
  location: { type: String, trim: true, maxlength: 100, default: '' },
  notes: { type: String, trim: true, maxlength: 2000, default: '' },
  status: { type: String, enum: ['Open', 'In Progress', 'Closed'], default: 'Open', index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

ctRequirementSchema.index({ createdAt: -1 });

module.exports = mongoose.model('CtRequirement', ctRequirementSchema);
