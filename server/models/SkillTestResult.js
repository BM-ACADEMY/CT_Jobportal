const mongoose = require('mongoose');

const skillTestResultSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  skill: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  difficulty: {
    type: String,
    default: 'medium'
  },
  score: {
    type: Number,
    required: true
  },
  total: {
    type: Number,
    required: true
  },
  percentage: {
    type: Number,
    required: true
  },
  passed: {
    type: Boolean,
    default: false
  },
  questions: {
    type: Array,
    default: []
  },
  answers: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  // Certificate for a passed test. The first pass issues the code; a later, higher pass upgrades the stored result.
  // A failed retake never removes it. Public check: GET /api/certificates/skill/:code
  certificateCode: { type: String, index: { unique: true, sparse: true } },
  // The job seeker chooses whether their profile photo appears on the public certificate (default off).
  certificateShowPhoto: { type: Boolean, default: false },
  certificate: {
    percentage: Number,
    level: String,
    issuedAt: Date,
  },
}, { timestamps: true });

skillTestResultSchema.index({ user: 1, skill: 1 });

module.exports = mongoose.model('SkillTestResult', skillTestResultSchema);
