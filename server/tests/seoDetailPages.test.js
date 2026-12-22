const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildPageResponse, buildDetailResponse, buildJobResponse, buildSitemap, loadFilePosts, employmentType, jobRegion, jobSlug, CATEGORY_PAGES } = require('../utils/seoPages');

const shell = '<html><head><title>Home</title></head><body><div id="root"></div></body></html>';
const has = (body, p) => body.includes(`<link rel="canonical" href="https://velaivaaipu.in${p}" />`);

test('every category page has its own title, canonical and breadcrumb; an empty one is noindex', () => {
  for (const p of Object.keys(CATEGORY_PAGES)) {
    const b = buildPageResponse({ path: p, shell, openJobs: 1 }).body;
    assert.ok(has(b, p), p);
    assert.match(b, /"index, follow"/);
    assert.match(b, /BreadcrumbList/);
  }
  assert.match(buildPageResponse({ path: '/jobs/category/healthcare', shell, openJobs: 0 }).body, /noindex, follow/);
});

test('blog, company, fair and drive pages carry their own canonical', () => {
  const rows = [
    ['companies', { _id: 'a'.repeat(24), name: 'Acme <Ltd>', location: 'Chennai' }, `/companies/${'a'.repeat(24)}`],
    ['job-fairs', { slug: 'fair-1', title: 'Mega fair', date: new Date('2026-12-30'), venue: { city: 'Villupuram' } }, '/job-fairs/fair-1'],
    ['drives', { slug: 'drive-1', title: 'Sales walk-in', date: new Date('2026-12-30') }, '/drives/drive-1'],
    ['blog', { slug: 'post-1', title: 'A post', excerpt: 'Text', publishedAt: new Date('2026-12-01'), coverImage: '/uploads/x.png' }, '/blog/post-1'],
  ];
  for (const [kind, record, p] of rows) {
    const r = buildDetailResponse({ kind, record, shell });
    assert.strictEqual(r.tag, kind);
    assert.ok(has(r.body, p), p);
    assert.doesNotMatch(r.body, /undefined|<Ltd>/);
  }
});

test('a missing record is noindex and points to its list page', () => {
  const r = buildDetailResponse({ kind: 'blog', record: null, shell });
  assert.match(r.body, /noindex, follow/);
  assert.ok(has(r.body, '/blog'));
});

test('posts in the client data file load and get BlogPosting data with a date', async () => {
  const posts = await loadFilePosts();
  assert.ok(posts.length > 3);
  for (const record of posts) {
    const b = buildDetailResponse({ kind: 'blog', record, shell }).body;
    assert.ok(has(b, `/blog/${record.slug}`));
    assert.match(b, /"datePublished":"\d{4}-\d\d-\d\d"/, record.slug);
  }
});

test('job data uses the employment types and states Google accepts', () => {
  assert.strictEqual(employmentType('Internship'), 'INTERN');
  assert.strictEqual(employmentType('Contract'), 'CONTRACTOR');
  assert.strictEqual(employmentType('Full-time'), 'FULL_TIME');
  assert.strictEqual(employmentType('Something'), undefined);
  assert.strictEqual(jobRegion('Lawspet, Pondicherry'), 'Puducherry');
  assert.strictEqual(jobRegion('Chennai'), 'Tamil Nadu');
  assert.strictEqual(jobRegion('Bengaluru'), undefined);
  const job = { _id: 'b'.repeat(24), title: 'Intern', location: 'Puducherry', jobType: 'Internship', status: 'active', createdAt: new Date(), company: { name: 'Acme', is_verified: true } };
  const b = buildJobResponse({ slug: jobSlug(job), job, shell }).body;
  assert.match(b, /"employmentType":"INTERN"/);
  assert.match(b, /"addressRegion":"Puducherry"/);
  assert.match(b, /BreadcrumbList/);
});

test('the copy used by the website gives the same answers', async () => {
  const src = fs.readFileSync(path.join(__dirname, '../../client/src/utils/jobSchema.js'), 'utf8');
  const c = await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);
  for (const t of ['Full-time', 'Part-time', 'Contract', 'Internship', '', 'Odd']) assert.strictEqual(c.employmentType(t), employmentType(t));
  for (const l of ['Chennai', 'Karaikal', 'Bengaluru', '']) assert.strictEqual(c.jobRegion(l), jobRegion(l));
});

test('sitemap lists walk-in drives', () => {
  assert.match(buildSitemap({ drives: [{ slug: 'drive-1' }] }), /\/drives\/drive-1</);
});

test('route: serves single pages, and never noindexes one because the database failed', async () => {
  const index = path.join(os.tmpdir(), `seo-shell-${process.pid}.html`);
  fs.writeFileSync(index, shell);
  process.env.CLIENT_INDEX_PATH = index;
  const Company = require('../models/Company');
  const Job = require('../models/Job');
  const chain = (v) => { const q = { select: () => q, lean: async () => v }; return q; };
  Company.findOne = () => chain({ _id: 'a'.repeat(24), name: 'Acme' });
  Company.find = () => chain([]);
  Job.countDocuments = async () => 20;
  Job.find = () => chain([{ title: 'Staff Nurse' }]);
  const app = require('express')();
  app.use('/seo', require('../routes/seoRoutes'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const get = async (p) => { const r = await fetch(`http://127.0.0.1:${server.address().port}/seo/page${p}`); return { tag: r.headers.get('x-velaivaaipu-seo'), body: await r.text() }; };
  try {
    assert.strictEqual((await get(`/companies/${'a'.repeat(24)}`)).tag, 'companies');
    assert.strictEqual((await get('/companies/not-an-id')).tag, 'unavailable');
    assert.strictEqual((await get('/blog/jobs-in-cuddalore')).tag, 'blog');
    assert.strictEqual((await get('/jobs/category/healthcare')).tag, 'page');
    assert.strictEqual((await get('/jobs/category/finance-accounts')).tag, 'page-thin');
    Company.findOne = () => { throw new Error('db down'); };
    const down = await get(`/companies/${'a'.repeat(24)}`);
    assert.strictEqual(down.tag, 'shell-error');
    assert.doesNotMatch(down.body, /noindex/);
  } finally { server.close(); fs.unlinkSync(index); }
});
