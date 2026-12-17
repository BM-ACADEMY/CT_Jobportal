// A job found on the web sits under our own host company, but the person must see the real employer.
// Lists, cards and the home page use these helpers so the host company's name, logo and "verified" tick never show for a web job.
export const isWebJob = (job) => !!(job && job.externalApply && job.externalApply.url);
export const employerName = (job, fallback = '') => (job && job.externalApply && job.externalApply.employerName) || (job && job.company && job.company.name) || fallback;
export const employerLogo = (job) => (isWebJob(job) ? '' : (job && job.company && job.company.logo) || '');
