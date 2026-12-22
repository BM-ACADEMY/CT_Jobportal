// Signed links for demo booking, so nobody can book for someone else by guessing an id.
const crypto = require('crypto');
const secret = (env = process.env) => env.DEMO_LINK_SECRET || env.JWT_SECRET || '';
const sign = (id, slotIndex, env = process.env) => crypto.createHmac('sha256', secret(env)).update(`${id}:${slotIndex}`).digest('hex').slice(0, 32);
const verify = (id, slotIndex, token, env = process.env) => {
  if (!secret(env) || !token) return false;
  const a = Buffer.from(sign(id, slotIndex, env)); const b = Buffer.from(String(token));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const link = (id, slotIndex, env = process.env) => `${String(env.API_PUBLIC_URL || '').replace(/\/$/, '')}/api/public/demo/book?c=${id}&s=${slotIndex}&t=${sign(id, slotIndex, env)}`;
module.exports = { sign, verify, link };
