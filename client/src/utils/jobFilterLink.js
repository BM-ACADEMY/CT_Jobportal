// Jobs page filters in the link, so a filtered list can be shared on WhatsApp, reopened, and kept on Back.
// Pure: encode() builds the extra link parameters, decode() reads them back and drops anything not allowed.
// `allowed` = { types: [...], salaryCount, expCount, modes: [...], postedDays: [...], schedules: [...] } from the page.
const KEYS = ['type', 'pay', 'exp', 'mode', 'posted', 'noexp', 'walkin', 'sched'];

const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
const index = (v, count) => { const n = Number(v); return Number.isInteger(n) && n > 0 && n < count ? n : 0; };

export const decodeFilters = (params, allowed) => {
  const get = (k) => params.get(k) || '';
  const posted = Number(get('posted'));
  return {
    types: list(get('type')).filter((t) => allowed.types.includes(t)),
    salary: index(get('pay'), allowed.salaryCount),
    experience: index(get('exp'), allowed.expCount),
    modes: list(get('mode')).filter((m) => allowed.modes.includes(m)),
    postedDays: allowed.postedDays.includes(posted) && posted > 0 ? posted : 0,
    noExperience: get('noexp') === '1',
    walkIn: get('walkin') === '1',
    schedules: list(get('sched')).filter((s) => allowed.schedules.includes(s)),
  };
};

// Returns a new URLSearchParams: keeps every parameter that is not one of ours (q, loc, tab...), rewrites ours.
export const encodeFilters = (current, f) => {
  const next = new URLSearchParams(current);
  KEYS.forEach((k) => next.delete(k));
  if (f.types?.length) next.set('type', f.types.join(','));
  if (f.salary > 0) next.set('pay', String(f.salary));
  if (f.experience > 0) next.set('exp', String(f.experience));
  if (f.modes?.length) next.set('mode', f.modes.join(','));
  if (f.postedDays > 0) next.set('posted', String(f.postedDays));
  if (f.noExperience) next.set('noexp', '1');
  if (f.walkIn) next.set('walkin', '1');
  if (f.schedules?.length) next.set('sched', f.schedules.join(','));
  return next;
};

export const FILTER_LINK_KEYS = KEYS;
