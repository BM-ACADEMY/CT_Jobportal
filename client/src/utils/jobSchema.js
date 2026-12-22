// Shared by the job page and client/api/job.js. Keep in step with server/utils/seoPages.js.
// Google accepts only its own list of employment types; anything else is left out.
const EMPLOYMENT_TYPES = { 'full-time': 'FULL_TIME', 'part-time': 'PART_TIME', contract: 'CONTRACTOR', contractor: 'CONTRACTOR', freelance: 'CONTRACTOR', temporary: 'TEMPORARY', internship: 'INTERN', intern: 'INTERN', volunteer: 'VOLUNTEER' };
export const employmentType = (jobType) => EMPLOYMENT_TYPES[String(jobType || 'Full-time').trim().toLowerCase().replace(/[\s_]+/g, '-')];

// The state is sent only when the location text makes it clear; a wrong state is worse than none.
const PUDUCHERRY = /puducherry|pondicherry|pondy|karaikal|villianur|ariyankuppam|lawspet|kosapalayam/i;
const TAMIL_NADU = /tamil\s*nadu|chennai|coimbatore|madurai|salem|erode|tiruppur|tiruchirappalli|trichy|vellore|hosur|krishnagiri|dharmapuri|thanjavur|tirunelveli|thoothukudi|tuticorin|nagercoil|kanchipuram|kancheepuram|chengalpattu|tiruvallur|thiruvallur|tiruvannamalai|villupuram|viluppuram|tindivanam|kottakuppam|cuddalore|neyveli|chidambaram|panruti|kallakurichi|kumbakonam|dindigul|karur|namakkal|sivakasi|virudhunagar|ranipet|nagapattinam|mayiladuthurai/i;
export const jobRegion = (location) => {
  if (!location) return 'Tamil Nadu';
  if (PUDUCHERRY.test(location)) return 'Puducherry';
  return TAMIL_NADU.test(location) ? 'Tamil Nadu' : undefined;
};

export const breadcrumbSchema = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `https://velaivaaipu.in${path}` })),
});
