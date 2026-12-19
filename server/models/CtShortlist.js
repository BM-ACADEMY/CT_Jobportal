const mongoose = require('mongoose');

// One shortlisted candidate (a job seeker User) for one CT requirement. The pair is unique.
const ctShortlistSchema = new mongoose.Schema({
  requirement: { type: mongoose.Schema.Types.ObjectId, ref: 'CtRequirement', required: true, index: true },
  candidate: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  note: { type: String, trim: true, maxlength: 500, default: '' },
}, { timestamps: true });

ctShortlistSchema.index({ requirement: 1, candidate: 1 }, { unique: true });

module.exports = mongoose.model('CtShortlist', ctShortlistSchema);
