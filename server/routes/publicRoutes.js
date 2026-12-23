const express = require('express');
const escapeRegex = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const router = express.Router();
const mongoose = require('mongoose');
const axios = require('axios');
const { publicCompanyConditions } = require('../utils/publicVisibility');
const Company = require('../models/Company');
const User = require('../models/User');
const Job = require('../models/Job');
const Role = require('../models/Role');
const Review = require('../models/Review');
const Application = require('../models/Application');
const College = require('../models/College');
const CollegeStudent = require('../models/CollegeStudent');
const PayPerFeature = require('../models/PayPerFeature');
const ContactMessage = require('../models/ContactMessage');
const sendEmail = require('../utils/sendEmail');
const { rateLimit, rateLimitBy, honeypot } = require('../middlewares/rateLimit');
const { computeHeroStats, createCache } = require('../utils/publicStats');
const { verifyAlertToken, lifecycleWrapper, button, esc, frontend } = require('../utils/lifecycleEmails');

// @desc  GET /api/public/unsubscribe?token=...
//        One-click unsubscribe from marketing / lifecycle mail (receipts and security mail still arrive).
const handleUnsubscribe = async (req, res) => {
  const page = (msg) => res.status(200).type('html').send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Velaivaaipu</title><body style="font-family:Arial,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;color:#1e293b;text-align:center"><h2>${msg}</h2><p style="color:#64748b">You can still get payment receipts and account security mail.</p></body>`);
  const payload = verifyAlertToken(req.query.token);
  if (!payload || !mongoose.isValidObjectId(payload.uid)) return page('This link has expired or is not valid.');
  try {
    await User.updateOne({ _id: payload.uid }, { $set: { 'emailPrefs.marketingOptOut': true, 'emailPrefs.optOutAt': new Date() } });
    return page('You have been unsubscribed.');
  } catch (err) {
    console.error('Unsubscribe error:', err.message);
    return page('Something went wrong. Please write to hello@velaivaaipu.in.');
  }
};
// GET = the link in the mail footer; POST = the one-click button in Gmail / Yahoo (RFC 8058).
router.get('/unsubscribe', handleUnsubscribe);
router.post('/unsubscribe', handleUnsubscribe);

// Outreach unsubscribe. GET only shows a confirm button (mail scanners open links); POST (button or Gmail one-click) does it.
const outreachUnsub = async (req, res) => {
  const q = { ...req.query, ...(req.body || {}) }; const id = String(q.p || ''); const t = String(q.t || '');
  const page = (m, btn) => res.status(200).type('html').send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Velaivaaipu</title><body style="font-family:Arial,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;color:#1e293b;text-align:center"><h2>${m}</h2>${btn || ''}</body>`);
  if (!mongoose.isValidObjectId(id) || !require('../utils/outreach').verify(id, t)) return page('This link is not valid.');
  if (req.method === 'GET') return page('Stop these mails?', `<form method="post" action="?p=${id}&t=${t}"><button style="padding:10px 20px;border-radius:8px;border:0;background:#0f172a;color:#fff">Unsubscribe</button></form>`);
  try { await require('../models/OutreachProspect').updateOne({ _id: id }, { $set: { stopped: 'unsubscribed' } }); return page('You have been unsubscribed. No more mails.'); }
  catch (e) { console.error('Outreach unsubscribe:', e.message); return page('Something went wrong. Please write to hello@velaivaaipu.in.'); }
};
// Intake for Afra OS: it posts public hiring contacts (each with its source link). Needs the key in OUTREACH_INTAKE_KEY; off when unset.
router.post('/outreach/intake', rateLimit({ windowMs: 60000, max: 20 }), async (req, res) => {
  const o = require('../utils/outreach');
  const given = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!o.keyOk(given)) return res.status(401).json({ msg: 'Unauthorized' });
  try { res.json(await o.importMany(req.body && req.body.prospects, 'afra-os', undefined, o.approvalOf(req.body))); } catch (e) { console.error('Outreach intake:', e.message); res.status(500).json({ msg: 'Server Error' }); }
});
router.get('/outreach/unsubscribe', outreachUnsub);
router.post('/outreach/unsubscribe', express.urlencoded({ extended: false }), outreachUnsub);

// @desc  GET /api/public/payment-feedback?token=...&met=yes|partly|no  (one tap from the mail: saves the answer, shows a short form)
//       POST /api/public/payment-feedback  { token, rating, text }  (refines the score and adds a comment)
const { verifyFeedbackToken, MET, MET_RATING } = require('../utils/paymentFeedback');
const feedbackPage = (res, inner) => res.status(200).type('html').send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your feedback</title><body style="font-family:system-ui,sans-serif;max-width:480px;margin:40px auto;padding:0 16px;color:#0f172a">${inner}</body>`);
const loadFeedbackTarget = async (token) => {
  const p = verifyFeedbackToken(token);
  if (!p || !mongoose.isValidObjectId(p.uid) || !mongoose.isValidObjectId(p.pid)) return null;
  const Payment = require('../models/Payment');
  const pay = await Payment.findOne({ _id: p.pid, user: p.uid }).populate('plan', 'name').populate('payPerFeature', 'name').lean();
  return pay ? { uid: p.uid, pay, item: pay.plan?.name || pay.payPerFeature?.name || 'Plan' } : null;
};
router.get('/payment-feedback', async (req, res) => {
  try {
    const t = await loadFeedbackTarget(req.query.token);
    if (!t) return feedbackPage(res, '<p>This link has expired or is not valid.</p>');
    const met = MET.includes(req.query.met) ? req.query.met : '';
    const Feedback = require('../models/Feedback');
    const existing = await Feedback.findOne({ payment: t.pay._id }).select('rating').lean();
    if (met && !existing) {
      await Feedback.updateOne({ payment: t.pay._id }, { $setOnInsert: { user: t.uid, role: 'paid', source: 'payment', met, item: String(t.item).slice(0, 120), rating: MET_RATING[met], payment: t.pay._id } }, { upsert: true });
    }
    const tok = esc(String(req.query.token));
    return feedbackPage(res, `<h2>Thank you</h2><p>${met === 'no' ? 'Sorry it fell short. ' : ''}Tell us a little more so we can improve (optional):</p>
      <form method="POST" action="/api/public/payment-feedback"><input type="hidden" name="token" value="${tok}">
      <p>Your rating: ${[1, 2, 3, 4, 5].map((n) => `<label style="margin-right:8px"><input type="radio" name="rating" value="${n}" ${n === MET_RATING[met] ? 'checked' : ''}> ${n}</label>`).join('')}</p>
      <textarea name="text" maxlength="500" rows="4" style="width:100%" placeholder="What worked, what did not, what you expected"></textarea>
      <p><button style="background:#059669;color:#fff;border:0;padding:11px 18px;border-radius:8px;font-weight:bold">Send</button></p></form>`);
  } catch (err) {
    console.error('Payment feedback error:', err.message);
    return feedbackPage(res, '<p>Something went wrong. Please write to hello@velaivaaipu.in.</p>');
  }
});
router.post('/payment-feedback', express.urlencoded({ extended: false, limit: '4kb' }), rateLimit({ windowMs: 60 * 60 * 1000, max: 20, message: 'Too many tries. Please try later.' }), async (req, res) => {
  try {
    const t = await loadFeedbackTarget(req.body?.token);
    if (!t) return feedbackPage(res, '<p>This link has expired or is not valid.</p>');
    const rating = Number(req.body?.rating);
    const set = { text: String(req.body?.text || '').trim().slice(0, 500) };
    if (Number.isInteger(rating) && rating >= 1 && rating <= 5) set.rating = rating;
    const Feedback = require('../models/Feedback');
    await Feedback.updateOne({ payment: t.pay._id }, { $set: set, $setOnInsert: { user: t.uid, role: 'paid', source: 'payment', item: String(t.item).slice(0, 120), payment: t.pay._id, ...(set.rating ? {} : { rating: 3 }) } }, { upsert: true });
    return feedbackPage(res, '<h2>Thank you</h2><p>We read every reply and use it to improve.</p>');
  } catch (err) {
    console.error('Payment feedback save error:', err.message);
    return feedbackPage(res, '<p>Something went wrong. Please write to hello@velaivaaipu.in.</p>');
  }
});

// @desc  GET /api/public/sitemap-feed
//        Lightweight list of public URLs' data for the dynamic sitemap (jobs + companies).
router.get('/sitemap-feed', async (req, res) => {
  try {
    const now = new Date();
    const [jobs, companies] = await Promise.all([
      Job.find({ status: 'active', $or: [{ validThrough: { $gte: now } }, { validThrough: null }] })
        .select('title location updatedAt').sort({ updatedAt: -1 }).limit(5000).lean(),
      Company.find({}).select('name updatedAt').sort({ updatedAt: -1 }).limit(2000).lean()
    ]);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      jobs: jobs.map((j) => ({ id: j._id, title: j.title, location: j.location, updatedAt: j.updatedAt })),
      companies: companies.map((c) => ({ id: c._id, updatedAt: c.updatedAt }))
    });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// @desc  GET /api/public/logos : logo strips for the home page (real, agreed, approved; cached about 10 minutes).
const logosCache = createCache();
router.get('/logos', async (req, res) => {
  try { res.json(await logosCache.get(() => require('../controllers/logoController').publicLogos())); }
  catch (err) { console.error('Public logos:', err.message); res.json({ hiring: [], colleges: [] }); }
});

// @desc  GET /api/public/govt-jobs?q=&dept=&page=
//        Government jobs an admin approved from an official notice. Same visibility rules as the main Jobs page.
router.get('/govt-jobs', async (req, res) => {
  try {
    const gj = require('../utils/publicGovtJobs');
    const GovtSource = require('../models/GovtSource');
    const { publicJobConditions, hideUnverified } = require('../utils/publicVisibility');
    const f = gj.cleanFilters(req.query);
    const names = (await GovtSource.find({}).select('name').lean()).map((x) => x.name);
    const strict = hideUnverified();
    const companyIds = (await Company.find(strict ? publicCompanyConditions() : { hiddenFromPublic: true }).select('_id').lean()).map((x) => x._id);
    const now = new Date();
    const where = {
      status: 'active',
      // closed notices (last date passed) are not listed
      $and: [
        ...gj.buildConditions(f, names),
        ...publicJobConditions(strict ? { verifiedCompanyIds: companyIds } : { hiddenCompanyIds: companyIds }),
        { $or: [{ validThrough: null }, { validThrough: { $exists: false } }, { validThrough: { $gte: now } }] },
      ],
    };
    const [total, rows] = await Promise.all([
      Job.countDocuments(where),
      Job.find(where).select('title location vacancies validThrough createdAt description externalApply.employerName externalApply.sourceName')
        .sort({ createdAt: -1 }).skip((f.page - 1) * gj.PAGE_SIZE).limit(gj.PAGE_SIZE).lean(),
    ]);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ total, page: f.page, pageSize: gj.PAGE_SIZE, departments: names.sort(), jobs: rows.map(gj.shapeJob) });
  } catch (err) {
    console.error('Public govt jobs:', err.message);
    res.status(500).json({ msg: 'Could not load government jobs. Please try again.' });
  }
});

// @desc  GET /api/public/stats
//        Real, aggregate platform counts for the public home page.
//        No placement/success-rate figures are returned — the platform
//        has no "hired" status to honestly back that claim.
//        openJobs / companiesHiring / students leave out test accounts.
//        The answer is cached in memory for 2 minutes (STATS_CACHE_SECONDS to change) and the
//        browser may keep it for 1 minute, so a new college or sign-up shows within about 3 minutes.
//        activeJobsCount / companiesCount / jobseekersCount are the same clean numbers as
//        openJobs / companiesHiring / students, so every home page shows one figure per label.
const STATS_CACHE_SECONDS = Math.max(10, Number(process.env.STATS_CACHE_SECONDS) || 120);
const statsCache = createCache(STATS_CACHE_SECONDS * 1000);
router.get('/stats', async (req, res) => {
  try {
    const payload = await statsCache.get(async () => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      applicationsToday,
      ratingAgg,
      studentsPlacedCount,
      collegesOnboardedCount,
      placementHighlights,
    ] = await Promise.all([
      Application.countDocuments({ createdAt: { $gte: startOfToday } }),
      Review.aggregate([
        { $match: { status: 'approved' } },
        { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
      CollegeStudent.countDocuments({ placementStatus: 'placed' }),
      College.countDocuments({ verificationStatus: 'verified', isActive: true }),
      // Anonymized highlights only — company + package, never the student's identity.
      CollegeStudent.aggregate([
        { $match: { placementStatus: 'placed', placedDetails: { $ne: [] } } },
        { $unwind: '$placedDetails' },
        { $sort: { 'placedDetails.placedAt': -1 } },
        { $limit: 6 },
        { $project: {
          _id: 0,
          companyName: '$placedDetails.companyName',
          packageLPA: '$placedDetails.packageLPA',
          tierPolicy: '$placedDetails.tierPolicy',
        } },
      ]),
    ]);

    const hero = await computeHeroStats({ User, Job, Role, Company });

    return {
      ...hero,
      activeJobsCount: hero.openJobs,
      companiesCount: hero.companiesHiring,
      jobseekersCount: hero.students,
      applicationsToday,
      avgRating: ratingAgg[0]?.avgRating || 0,
      reviewsCount: ratingAgg[0]?.count || 0,
      studentsPlacedCount,
      collegesOnboardedCount,
      placementHighlights,
    };
    });
    res.set('Cache-Control', 'public, max-age=60');
    res.json(payload);
  } catch (err) {
    console.error('Public Stats Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
});

// @desc  GET /api/public/companies
//        Returns paginated Company docs + recruiter users
// @query page, limit, search, industry, type (company|recruiter|all)
router.get('/companies', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit) || 9));
    const search = (req.query.search || '').trim();
    const industry = (req.query.industry || '').trim();
    const type = req.query.type || 'all'; // 'company' | 'recruiter' | 'all'

    const skip = (page - 1) * limit;

    let companies = [];
    let recruiters = [];
    let totalCompanies = 0;
    let totalRecruiters = 0;

    // ── Company profiles ──────────────────────────────────────────────────
    if (type === 'all' || type === 'company') {
      const companyQuery = { ...publicCompanyConditions() };
      if (search) {
        companyQuery.$or = [
          { name: { $regex: escapeRegex(search), $options: 'i' } },
          { location: { $regex: escapeRegex(search), $options: 'i' } },
          { description: { $regex: escapeRegex(search), $options: 'i' } },
        ];
      }
      if (industry) companyQuery.industry = { $regex: escapeRegex(industry), $options: 'i' };

      [companies, totalCompanies] = await Promise.all([
        Company.find(companyQuery)
          .select('name display_name logo location industry description tagline employeeCount company_size_range foundedYear is_verified verifiedByCall social_links work_model perks tech_stack about_us website createdAt')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Company.countDocuments(companyQuery),
      ]);

      // Attach open job count per company
      const jobCounts = await Job.aggregate([
        { $match: { company: { $in: companies.map(c => c._id) }, status: 'active', hiddenFromPublic: { $ne: true } } },
        { $group: { _id: '$company', count: { $sum: 1 } } },
      ]);
      const countMap = Object.fromEntries(jobCounts.map(j => [j._id.toString(), j.count]));
      companies = companies.map(c => ({
        ...c.toObject(),
        openPositions: countMap[c._id.toString()] || 0,
        profileType: 'company',
      }));
    }

    // ── Recruiter profiles ────────────────────────────────────────────────
    if (type === 'all' || type === 'recruiter') {
      const recruiterRole = await Role.findOne({ name: 'recruiter' });
      if (recruiterRole) {
        const recruiterQuery = { role: recruiterRole._id, isAdminBlocked: { $ne: true } };
        if (search) {
          recruiterQuery.$or = [
            { name: { $regex: escapeRegex(search), $options: 'i' } },
            { 'recruiterProfile.location': { $regex: escapeRegex(search), $options: 'i' } },
            { 'recruiterProfile.jobTitle': { $regex: escapeRegex(search), $options: 'i' } },
          ];
        }

        [recruiters, totalRecruiters] = await Promise.all([
          User.find(recruiterQuery)
            .select('name avatar recruiterProfile company createdAt')
            .populate('company', 'name logo location industry')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
          User.countDocuments(recruiterQuery),
        ]);

        recruiters = recruiters.map(r => ({
          _id: r._id,
          name: r.name,
          avatar: r.avatar,
          jobTitle: r.recruiterProfile?.jobTitle || '',
          location: r.recruiterProfile?.location || r.company?.location || '',
          bio: r.recruiterProfile?.bio || '',
          skills: r.recruiterProfile?.skills || [],
          experience: r.recruiterProfile?.experience || [],
          company: r.company,
          profileType: 'recruiter',
          createdAt: r.createdAt,
        }));
      }
    }

    // Build unified industries list for filter UI
    const industries = await Company.distinct('industry', { industry: { $ne: null, $ne: '' } });

    res.json({
      companies,
      recruiters,
      totalCompanies,
      totalRecruiters,
      total: totalCompanies + totalRecruiters,
      page,
      pages: Math.ceil((type === 'recruiter' ? totalRecruiters : totalCompanies) / limit),
      industries: industries.filter(Boolean).sort(),
    });
  } catch (err) {
    console.error('Public Companies Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
});

// @desc  GET /api/public/companies/:id  — full company detail
router.get('/companies/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ msg: 'Invalid ID' });
    }

    const company = await Company.findById(id);
    if (!company) return res.status(404).json({ msg: 'Company not found' });

    const openJobs = await Job.find({ company: id, status: 'active' })
      .select('title location jobType salary experienceLevel createdAt')
      .sort({ createdAt: -1 })
      .limit(10);

    // Never publish billing / tax / internal fields on a public profile.
    const publicCompany = company.toObject();
    ['tax_id_ein', 'admin_email', 'legal_name', 'razorpaySubscriptionId', 'renewalFailureCount',
      'nextRenewalDate', 'autoRenewEnabled', 'subscriptionExpiry', 'pendingJoinRequests',
      'verifiedByCallNote', 'verifiedByCallBy', 'verifiedByCallAt'
    ].forEach((field) => delete publicCompany[field]);

    // "Usually responds in X": only when enough real first-response times exist (utils/recruiterResponse.js).
    let responseTime = null;
    try { responseTime = await require('../utils/recruiterResponse').getCompanyResponseTime(id); } catch (e) { console.error('Response time error:', e.message); }

    res.json({ ...publicCompany, openJobs, responseTime, profileType: 'company' });
  } catch (err) {
    console.error('Company Detail Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
});

// @desc  GET /api/public/recruiters/:id  — full recruiter detail
router.get('/recruiters/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ msg: 'Invalid ID' });
    }

    const user = await User.findById(id)
      .select('name avatar recruiterProfile company createdAt')
      .populate('company', 'name logo location industry description');

    if (!user) return res.status(404).json({ msg: 'Recruiter not found' });

    // Fetch jobs posted by this recruiter's company
    const openJobs = user.company
      ? await Job.find({ company: user.company._id, status: 'active' })
          .select('title location jobType salary experienceLevel createdAt')
          .sort({ createdAt: -1 })
          .limit(10)
      : [];

    res.json({
      _id: user._id,
      name: user.name,
      avatar: user.avatar,
      recruiterProfile: (() => {
        const profile = user.recruiterProfile ? user.recruiterProfile.toObject() : {};
        delete profile.phone; // contact details are unlocked through the platform, never published
        return profile;
      })(),
      company: user.company,
      openJobs,
      profileType: 'recruiter',
      createdAt: user.createdAt,
    });
  } catch (err) {
    console.error('Recruiter Detail Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
});

// @desc  GET /api/public/colleges
//        Verified, active colleges onboarded to the platform — for the
//        public college/TPO home page ("colleges already registered").
router.get('/colleges', async (req, res) => {
  try {
    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit) || 12));
    const colleges = await College.find({ verificationStatus: 'verified', isActive: true })
      .select('name logo university location display_id')
      .sort({ createdAt: -1 })
      .limit(limit);
    res.json(colleges);
  } catch (err) {
    console.error('Public Colleges Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
});

// @desc  GET /api/public/pay-per-features?role=recruiter|company|college
//        Real, active pay-per-use add-ons for a given role — a public
//        pricing teaser (no auth), independent of the authenticated
//        `/api/pay-per/features` endpoint used inside the dashboard.
router.get('/pay-per-features', async (req, res) => {
  try {
    const role = (req.query.role || '').trim();
    if (!['jobseeker', 'recruiter', 'company', 'college'].includes(role)) {
      return res.status(400).json({ msg: 'A valid role query param is required' });
    }
    const features = await PayPerFeature.find({ role, isActive: true })
      .select('name description featureKey cost pricingOptions days')
      .sort({ cost: 1 });
    res.json(features);
  } catch (err) {
    console.error('Public Pay-Per Features Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
});

// @desc  POST /api/public/contact
//        Saves a contact form submission and sends an email notification.
router.post('/contact', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many messages. Please try again later.' }), honeypot(), require('../middlewares/turnstile').turnstile(), rateLimitBy({ fields: ['email'], windowMs: 60 * 60 * 1000, max: 5, message: 'Too many messages from this email. Please try again later.' }), async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({
        msg: 'Please provide name, email, and message.'
      });
    }

    // Save contact message
    const newContactMessage = new ContactMessage({
      name,
      email,
      subject: subject || 'No Subject',
      message
    });

    await newContactMessage.save();

    // Lead goes to Afra OS (brand Velaivaaipu). Fire and forget: off unless AFRA_OS_URL/KEY are set; never blocks the form.
    const segText = String(req.body.segment || "").toLowerCase();
    require('../utils/afraOsLead').logLead({ name, email, source: segText.includes("college") ? 'college-enquiry' : 'website', status: 'new', note: String(subject || '').slice(0, 120), externalId: `contact:${newContactMessage._id}` }).catch(() => {});

    // Send admin email
    const emailSubject =
      `New Contact Form Submission: ${subject || 'No Subject'}`;

    const emailHtml = `
      <div style="font-family:sans-serif;max-width:600px;padding:20px;color:#333">
        <h2>New Contact Form Submission</h2>
        <p><strong>Website Enquiry:</strong> velaivaaipu.in</p>
        <p><strong>I am a:</strong> ${esc(String(req.body.segment || 'not said'))}</p>
        <p><strong>Name:</strong> ${esc(name)}</p>
        <p><strong>Email:</strong> ${esc(email)}</p>
        <p><strong>Subject:</strong> ${esc(subject || 'No Subject')}</p>
        <p><strong>Message:</strong> ${esc(message)}</p>
      </div>
    `;

    const emailSent = await sendEmail({
      email: 'abmvelaivaaipu@gmail.com, admin@bmtechx.in',
      subject: emailSubject,
      html: emailHtml
    });

    if (!emailSent) {
      console.warn('Contact email notification failed.');
    }

    // Instant reply: mirror what they asked and point to the right sign-up (Smart Reply Mail Plan, Day 0).
    const SEGMENTS = {
      jobseeker: { label: 'job seeker', path: '/register?role=jobseeker', cta: 'Create my free profile' },
      company: { label: 'company', path: '/register?role=company', cta: 'Post my first job free' },
      college: { label: 'college', path: '/for-colleges', cta: 'See how campus placement works' },
    };
    const seg = SEGMENTS[req.body.segment] || null;
    const first = esc(String(name).split(' ')[0]);
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) sendEmail({
      email: String(email).trim(),
      subject: 'We got your message',
      html: lifecycleWrapper('Thanks for contacting Velaivaaipu', `
        <p>Hi ${first},</p>
        <p>We got your message${seg ? ` as a ${seg.label}` : ''} and our team will reply soon.</p>
        <p>${seg ? 'You can get started right now:' : 'While you wait, you can create a free account:'}</p>
        ${frontend() ? button(`${frontend()}${seg ? seg.path : '/register'}`, seg ? seg.cta : 'Create my free account') : ''}
      `, null),
    }).catch(() => {});

    // Send enquiry to n8n
    try {
      // Only the known fields go out. Never forward the raw body: anyone can add extra fields to it.
      const clip = (v, n) => String(v ?? '').slice(0, n);
      const webhookData = {
        name: clip(name, 120),
        email: clip(email, 200),
        subject: clip(subject, 200),
        message: clip(message, 4000),
        segment: clip(req.body.segment, 40),
        website: 'velaivaaipu.in',
        form: 'Contact Form'
      };

      await axios.post(
        'https://leados-n8n.abmgroups.org/webhook/contact-form',
        webhookData
      );
    } catch (webhookError) {
      console.error(
        'n8n webhook error:',
        webhookError.message
      );
    }

    return res.status(201).json({
      msg: 'Message sent successfully.'
    });

  } catch (err) {
    console.error('Public Contact Form Error:', err.message);

    return res.status(500).json({
      msg: 'Server Error'
    });
  }
});


// @desc  POST /api/public/resume-check  (no login)
//        Home page "Check my resume free". PDF upload or pasted text in, a short review out. Nothing is saved.
//        Off unless PUBLIC_RESUME_CHECK_ENABLED=true. Limits per visitor and per day: see utils/publicResumeCheck.js.
// GET: is the free check open? The home button and the page only show when it is.
router.get('/resume-check/status', (req, res) => res.json({ enabled: require('../utils/publicResumeCheck').enabled() }));
const resumeUpload = require('multer')({ storage: require('multer').memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } }).single('resume');
router.post('/resume-check', rateLimit({ windowMs: 60 * 60 * 1000, max: 6, message: 'Too many checks from this connection. Please try again later.' }), (req, res, next) => {
  const rc = require('../utils/publicResumeCheck');
  if (!rc.enabled()) return res.status(503).json({ msg: 'The free resume check is not open yet. Please check back soon.' });
  resumeUpload(req, res, (err) => {
    if (err) return res.status(400).json({ msg: err.code === 'LIMIT_FILE_SIZE' ? 'That file is too big. Please use a PDF under 2 MB, or paste your resume text.' : 'Could not read that upload.' });
    next();
  });
}, async (req, res) => {
  const rc = require('../utils/publicResumeCheck');
  try {
    let raw = '';
    if (req.file) {
      const isPdf = req.file.buffer?.slice(0, 5).toString('latin1') === '%PDF-';
      if (!isPdf) return res.status(400).json({ msg: 'Please upload a PDF, or paste your resume text.' });
      try { raw = (await require('pdf-parse')(req.file.buffer)).text; }
      catch (e) { return res.status(400).json({ msg: 'Could not read that PDF. Please paste your resume text instead.' }); }
    } else {
      raw = typeof req.body?.text === 'string' ? req.body.text : '';
    }
    const text = rc.cleanText(raw);
    if (!text) return res.status(400).json({ msg: 'We could not find enough text. Please paste your full resume (at least a few lines).' });

    const taken = await rc.takePublicCheck(require('../models/AssistantUsage'), { ip: req.ip || req.socket?.remoteAddress });
    if (!taken.ok) {
      return res.status(429).json({
        msg: taken.reason === 'person'
          ? 'You have used today\'s free checks. Create a free account to check more, or come back tomorrow.'
          : 'The free resume check is very busy today. Please try again tomorrow, or create a free account.',
        reason: taken.reason,
      });
    }

    const { GoogleGenerativeAI } = require('../utils/aiHelper');
    const model = new GoogleGenerativeAI(process.env.OPENROUTER_API_KEY).getGenerativeModel({ model: 'gemini-2.5-flash', generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } });
    const out = await model.generateContent(rc.buildPrompt(text));
    const result = rc.normaliseResult(rc.parseModelJson(out.response.text()));
    res.set('Cache-Control', 'no-store');
    return res.json(result);
  } catch (err) {
    console.error('Public resume check failed:', err.message); // never log the resume
    return res.status(502).json({ msg: 'The check did not work this time. Please try again in a minute.' });
  }
});

// Demo booking from the link in the reply mail. GET only shows a confirm button (mail scanners open links); POST books.
const demoPage = (body) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Velaivaaipu demo</title><body style="font-family:sans-serif;max-width:420px;margin:15vh auto;padding:0 16px;text-align:center">${body}</body>`;
const demoCheck = async (q) => {
  const demoToken = require('../utils/demoToken'); const { demoSlots } = require('../utils/autopilot');
  const i = Number(q.s);
  if (!/^[a-f0-9]{24}$/.test(String(q.c || '')) || !Number.isInteger(i) || i < 0 || i > 4 || !demoToken.verify(q.c, i, q.t)) return null;
  const m = await ContactMessage.findById(q.c);
  const slot = m && m.replyDraft && m.replyDraft.slots && m.replyDraft.slots[i];
  return m && slot ? { m, slot, i } : null;
};
router.get('/demo/book', rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }), async (req, res) => {
  try {
    const r = await demoCheck(req.query);
    if (!r) return res.status(400).send(demoPage('<h3>This link is not valid.</h3><p>Please reply to our mail and we will book it for you.</p>'));
    if (r.m.demo && r.m.demo.status === 'booked') return res.send(demoPage(`<h3>Your demo is already booked.</h3><p>${esc(r.m.demo.slot)}</p>`));
    res.send(demoPage(`<h3>Book your free demo</h3><p>${esc(r.slot)}</p><form method="post" action="/api/public/demo/book"><input type="hidden" name="c" value="${esc(req.query.c)}"><input type="hidden" name="s" value="${esc(req.query.s)}"><input type="hidden" name="t" value="${esc(req.query.t)}"><button style="padding:12px 24px;font-size:16px">Confirm this slot</button></form>`));
  } catch (e) { res.status(500).send(demoPage('<h3>Something went wrong. Please try again.</h3>')); }
});
router.post('/demo/book', rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }), express.urlencoded({ extended: false }), async (req, res) => {
  try {
    const r = await demoCheck(req.body || {});
    if (!r) return res.status(400).send(demoPage('<h3>This link is not valid.</h3>'));
    const out = await require('../utils/demoBooking').bookDemo(r.m, r.slot);
    res.send(demoPage(`<h3>${out.already ? 'Already booked' : 'Demo booked'}</h3><p>${esc(out.slot)}</p><p>Our team will call you then.</p>`));
  } catch (e) { console.error('[Demo booking]', e.message); res.status(500).send(demoPage('<h3>Something went wrong. Please try again.</h3>')); }
});

module.exports = router;
