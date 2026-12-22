// Mounted at /seo. nginx rewrites /job/* and /sitemap.xml to these (docs/SEO_ON_OWN_SERVER.md).
const express = require('express');
const Job = require('../models/Job');
const Company = require('../models/Company');
const BlogPost = require('../models/BlogPost');
const { istDayStart } = require('../utils/istDay');
const { guessCategory } = require('../config/jobCategories');
const { publicJobConditions, publicCompanyConditions, hideUnverified } = require('../utils/publicVisibility');
const { CATEGORY_PAGES, LIST_PATHS, buildDetailResponse, loadFilePosts, CITY_PAGES, buildPageResponse, normalizePath, cityMinJobs, buildJobResponse, buildSitemap, getShell, jobIdFromSlug } = require('../utils/seoPages');

const router = express.Router();
const send = (res, out, tag) => {
  res.set('X-Velaivaaipu-SEO', tag || out.tag);
  Object.entries(out.headers).forEach(([k, v]) => res.set(k, v));
  return res.status(out.status).send(out.body);
};

router.get('/job/:slug', async (req, res) => {
  let shell = '';
  try {
    shell = await getShell();
    const id = jobIdFromSlug(req.params.slug);
    if (!id) return send(res, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, s-maxage=60' }, body: shell }, 'shell-no-id');
    const job = await Job.findById(id).populate('company', 'name logo website is_verified hiddenFromPublic').lean();
    return send(res, buildJobResponse({ slug: req.params.slug, job, shell }));
  } catch (err) {
    console.error('[SEO] job page failed, serving the plain app:', err.message);
    if (!shell) return res.status(502).send('Temporarily unavailable');
    res.set('X-Velaivaaipu-SEO', 'shell-error').set('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(shell);
  }
});

// How many public jobs each city and category page would show (same rules as the public list). Cached for a few minutes.
let cityCache = { at: 0, counts: null };
const pageCounts = async () => {
  if (cityCache.counts && Date.now() - cityCache.at < 300000) return cityCache.counts;
  const strict = hideUnverified();
  const companyDocs = await Company.find(strict ? publicCompanyConditions() : { hiddenFromPublic: true }).select('_id').lean();
  const ids = companyDocs.map((c) => c._id);
  const now = new Date();
  const counts = {};
  const isPublic = { status: 'active', $and: [{ $or: [{ validThrough: { $gte: now } }, { validThrough: null }] }, ...publicJobConditions(strict ? { verifiedCompanyIds: ids } : { hiddenCompanyIds: ids })] };
  for (const [path, { match }] of Object.entries(CITY_PAGES)) {
    counts[path] = await Job.countDocuments({ ...isPublic, location: match });
  }
  // Older jobs have no saved category; the public list guesses one, so the count does too.
  Object.keys(CATEGORY_PAGES).forEach((path) => { counts[path] = 0; });
  for (const j of await Job.find(isPublic).select('category title skillsRequired').lean()) {
    const path = `/jobs/category/${j.category || guessCategory(j)}`;
    if (path in counts) counts[path] += 1;
  }
  cityCache = { at: Date.now(), counts };
  return counts;
};

// One blog post, company, job fair or walk-in drive, by the same public rules as its own page. null = not public.
const findRecord = async (kind, key) => {
  if (kind === 'blog') {
    const filePosts = await loadFilePosts();
    const post = filePosts?.find((p) => p.slug === key)
      || await require('../models/BlogPost').findOne({ slug: key, status: 'published', publishedAt: { $lte: new Date() } }).lean();
    // Without the data file we cannot tell a missing post from a real one: serve the plain app, never noindex it.
    if (!post && !filePosts) throw new Error(`blog data file missing, cannot look up ${key}`);
    return post;
  }
  if (kind === 'companies') {
    if (!/^[a-f0-9]{24}$/.test(key)) return null;
    return Company.findOne({ _id: key, ...publicCompanyConditions() }).select('name display_name location').lean();
  }
  if (kind === 'job-fairs') return require('../models/JobFair').findOne({ slug: key, status: 'published' }).select('slug title date venue').lean();
  return require('../models/WalkInDrive').findOne({ slug: key, status: 'published', date: { $gte: istDayStart() } }).select('slug title date venue organiserName').lean();
};

// nginx sends the main public pages here: GET /seo/page/for-colleges, /seo/page/jobs/chennai, /seo/page (home)
router.get(['/page', '/page/*splat'], async (req, res) => {
  let shell = '';
  try {
    shell = await getShell();
    const path = normalizePath(`/${[].concat(req.params.splat || []).join('/')}`);
    const [, kind, key, extra] = path.split('/');
    if (LIST_PATHS[kind] && key && !extra) return send(res, buildDetailResponse({ kind, record: await findRecord(kind, key), shell }));
    let openJobs = null;
    if (CITY_PAGES[path] || CATEGORY_PAGES[path]) { try { openJobs = (await pageCounts())[path]; } catch (e) { console.error('[SEO] job count failed:', e.message); } }
    return send(res, buildPageResponse({ path, shell, openJobs }));
  } catch (err) {
    console.error('[SEO] page failed, serving the plain app:', err.message);
    if (!shell) return res.status(502).send('Temporarily unavailable');
    res.set('X-Velaivaaipu-SEO', 'shell-error').set('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(shell);
  }
});

router.get('/sitemap.xml', async (req, res) => {
  try {
    const now = new Date();
    // Same rules as the public lists: verified companies, jobs under 45 days (or renewed), nothing admin-hidden.
    const strict = hideUnverified();
    const companyDocs = await Company.find(strict ? publicCompanyConditions() : { hiddenFromPublic: true }).select('_id updatedAt').sort({ updatedAt: -1 }).limit(2000).lean();
    const ids = companyDocs.map((c) => c._id);
    const companyList = strict ? companyDocs : [];
    const fairs = await require('../models/JobFair').find({ status: 'published' }).select('slug updatedAt').sort({ date: -1 }).limit(200).lean().catch(() => []);
    const drives = await require('../models/WalkInDrive').find({ status: 'published', date: { $gte: istDayStart() } }).select('slug updatedAt').sort({ date: 1 }).limit(200).lean().catch(() => []);
    const [jobs, companies, posts] = await Promise.all([
      Job.find({ status: 'active', $and: [{ $or: [{ validThrough: { $gte: now } }, { validThrough: null }] }, ...publicJobConditions(strict ? { verifiedCompanyIds: ids } : { hiddenCompanyIds: ids })] }).select('title location updatedAt').sort({ updatedAt: -1 }).limit(5000).lean(),
      strict ? companyList : Company.find(publicCompanyConditions()).select('updatedAt').sort({ updatedAt: -1 }).limit(2000).lean(),
      BlogPost.find({ status: 'published', publishedAt: { $lte: now } }).select('slug updatedAt').sort({ publishedAt: -1 }).limit(1000).lean().catch(() => []),
    ]);
    res.set('Content-Type', 'application/xml; charset=utf-8').set('Cache-Control', 'public, s-maxage=900');
    let skipPaths = [];
    try { const c = await pageCounts(); skipPaths = Object.keys(c).filter((p) => (CITY_PAGES[p] ? c[p] < cityMinJobs() : c[p] === 0)); } catch { /* keep all pages if counting fails */ }
    return res.send(buildSitemap({ jobs, companies, posts, fairs, drives, skipPaths }));
  } catch (err) {
    console.error('[SEO] sitemap failed, serving the static pages:', err.message);
    res.set('Content-Type', 'application/xml; charset=utf-8');
    return res.send(buildSitemap({}));
  }
});

module.exports = router;
