// One town, one name. Jobs are saved with whatever spelling the employer typed ("Pondicherry", "Pondy"...),
// so chips and the place box treat the spellings below as the same town. Add a town by adding one line.
// First name in each list is the one shown on the chip.
const TOWNS = [
  ['Puducherry', 'Pondicherry', 'Pondy', 'Pondichery', 'Puduchery'],
  ['Tiruchirappalli', 'Trichy', 'Tiruchi', 'Trichirappalli'],
  ['Chennai', 'Madras'],
  ['Coimbatore', 'Kovai', 'Koyambuthur'],
  ['Madurai', 'Madura'],
  ['Thiruvananthapuram', 'Trivandrum'],
  ['Kochi', 'Cochin', 'Ernakulam'],
  ['Bengaluru', 'Bangalore'],
  ['Mumbai', 'Bombay'],
  ['Kolkata', 'Calcutta'],
  ['Tirunelveli', 'Nellai'],
  ['Thanjavur', 'Tanjore'],
  ['Villupuram', 'Viluppuram'],
  ['Cuddalore', 'Kadalur'],
  ['Kanchipuram', 'Kancheepuram', 'Kanchi'],
];

const clean = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const INDEX = new Map();
TOWNS.forEach((names) => names.forEach((n) => INDEX.set(clean(n), names)));

// The shown name for a town spelling, or the text tidied up when it is not in the list.
export const canonicalPlace = (name) => {
  const hit = INDEX.get(clean(name));
  if (hit) return hit[0];
  return String(name || '').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());
};

// All spellings of the town the user typed (lower case), or null when it is not a known town.
export const spellingsFor = (term) => {
  const hit = INDEX.get(clean(term));
  return hit ? hit.map(clean) : null;
};

// True when the job's place text mentions the town the user asked for, under any spelling.
// Returns null when the term is not a known town (the caller then uses its normal typo-tolerant search).
export const jobInPlace = (jobLocation, term) => {
  const spellings = spellingsFor(term);
  if (!spellings) return null;
  const loc = ` ${clean(jobLocation)} `;
  return spellings.some((s) => loc.includes(` ${s} `));
};
