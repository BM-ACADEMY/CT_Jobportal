// Who is signing the college up: the placement officer (TPO) or the Principal. Anything else means TPO.
const cleanCollegeRole = (value) => (String(value || '').trim().toLowerCase() === 'principal' ? 'Principal' : 'TPO');

module.exports = { cleanCollegeRole };
