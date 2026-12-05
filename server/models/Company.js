const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  legal_name: {
    type: String,
    trim: true
  },
  display_name: {
    type: String,
    trim: true
  },
  slug: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true
  },
  website: {
    type: String,
    trim: true
  },
  website_url: {
    type: String,
    trim: true
  },
  location: {
    type: String,
    trim: true
  },
  headquarters_address: {
    type: String,
    trim: true
  },
  industry: {
    type: String,
    trim: true
  },
  industry_tag: [{
    type: String,
    trim: true
  }],
  description: {
    type: String,
    trim: true
  },
  about_us: {
    type: String,
    trim: true
  },
  tagline: {
    type: String,
    trim: true
  },
  logo: {
    type: String,
    default: ''
  },
  // Logo strips on the home page. showLogo = the company agreed; logoApproved = an admin checked the file (admin only).
  showLogo: { type: Boolean, default: false },
  logoApproved: { type: Boolean, default: false },
  hiddenFromPublic: { type: Boolean, default: false }, // Super Admin switch: keeps a test or doubtful company off public pages
  logo_url: {
    type: String,
    default: ''
  },
  cover_image_url: {
    type: String,
    default: ''
  },
  employeeCount: {
    type: String,
    trim: true
  },
  company_size_range: {
    type: String,
    trim: true
  },
  foundedYear: {
    type: Number
  },
  founded_year: {
    type: Number
  },
  mission_statement: {
    type: String,
    trim: true
  },
  culture_values: [{
    type: String
  }],
  video_intro_url: {
    type: String,
    trim: true
  },
  social_links: {
    linkedin: { type: String, default: '' },
    twitter: { type: String, default: '' },
    glassdoor: { type: String, default: '' },
    facebook: { type: String, default: '' },
    instagram: { type: String, default: '' }
  },
  work_model: [{
    type: String,
    enum: ['On-site', 'Remote', 'Hybrid']
  }],
  office_locations: [{
    type: String
  }],
  perks: {
    health_insurance: { type: Boolean, default: false },
    unlimited_pto: { type: Boolean, default: false },
    equity_package: { type: Boolean, default: false },
    learning_stipend: { type: Number, default: 0 },
    remote_stipend: { type: Number, default: 0 },
    gym_membership: { type: Boolean, default: false },
    free_meals: { type: Boolean, default: false }
  },
  tech_stack: [{
    type: String
  }],
  is_verified: {
    type: Boolean,
    default: false
  },
  // Set only through PATCH /api/admin/companies/:id/verify (Super Admin). Kept as an audit trail.
  verifiedAt: { type: Date, default: null },
  activationDraftAt: { type: Date, default: null }, // activation agent made (or tried) a first-job draft for this company: once only
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  verification_note: { type: String, trim: true, maxlength: 300, default: '' },
  // "Verified employer": a telecaller phoned the company and confirmed it is real. Set only by an admin
  // (PATCH /api/admin/companies/:id/verified-by-call). Separate from is_verified; it never verifies the company by itself.
  verifiedByCall: { type: Boolean, default: false },
  verifiedByCallAt: { type: Date, default: null },
  verifiedByCallNote: { type: String, trim: true, maxlength: 300, default: '' },
  verifiedByCallBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  tax_id_ein: {
    type: String,
    trim: true
  },
  admin_email: {
    type: String,
    lowercase: true,
    trim: true
  },
  gallery_images: [{
    type: String,
    default: ''
  }],
  norms_conditions: {
    type: String,
    trim: true
  },
  subscription_tier: {
    type: String,
    enum: ['Free', 'Basic', 'Pro', 'Enterprise'],
    default: 'Free'
  },
  subscription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subscription'
  },
  subscriptionExpiry: {
    type: Date
  },
  nextRenewalDate: {
    type: Date
  },
  autoRenewEnabled: {
    type: Boolean,
    default: true
  },
  razorpaySubscriptionId: {
    type: String,
    default: ''
  },
  renewalFailureCount: {
    type: Number,
    default: 0
  },
  display_id: {
    type: String,
    unique: true,
    sparse: true
  },
  pendingJoinRequests: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    statusType: { type: String, enum: ['Current', 'Previous'], default: 'Current' },
    requestedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

companySchema.pre('save', async function() {
  if (!this.display_id) {
    const generateDisplayId = require('../utils/generateDisplayId');
    const year = new Date().getFullYear();
    this.display_id = await generateDisplayId('VE', year);
  }
});

module.exports = mongoose.model('Company', companySchema);
