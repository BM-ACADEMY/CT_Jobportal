// V2-22: which admin pages the signed-in admin may use. Owners: every page. Limited admins (second admin
// login): only pages an Owner approved, at View only, Edit or Full. The server decides; this only drives
// the menu locks, the locked-page screen and the "View only" tag. Refreshed on every admin page change, so
// an approval works without signing out.
import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';

const API = import.meta.env.VITE_API_BASE_URL;
const LEVEL_RANK = { view: 1, edit: 2, full: 3 };
export const LEVEL_WORD = { view: 'View only', edit: 'Edit', full: 'Full access' };

let state = { loaded: false, level: 'owner', access: {}, pending: [], pages: [] };
const listeners = new Set();
const set = (next) => { state = { ...state, ...next }; listeners.forEach((fn) => fn(state)); };
let inflight = null;

export const refreshAdminAccess = () => {
  if (inflight) return inflight;
  inflight = axios.get(`${API}/admin/page-access/me`)
    .then(({ data }) => set({ loaded: true, level: data.level || 'owner', access: data.access || {}, pending: data.pending || [], pages: data.pages || [] }))
    .catch(() => set({ loaded: true })) // older server or not an admin: behave as before (no locks)
    .finally(() => { inflight = null; });
  return inflight;
};

// The page a menu path belongs to (the longest matching path wins).
export const pageForPath = (pages, uiPath) => {
  const p = String(uiPath || '').split('?')[0].replace(/\/+$/, '');
  let best = null;
  for (const page of pages || []) for (const base of page.paths || []) {
    if ((p === base || p.startsWith(`${base}/`)) && (!best || base.length > best.len)) best = { page, len: base.length };
  }
  return best ? best.page : null;
};

// For one path: is it locked for me, and at which level am I?
export const accessForPath = (s, uiPath) => {
  if (s.level !== 'limited') return { locked: false, page: null, have: 'full' };
  const page = pageForPath(s.pages, uiPath);
  if (!page) return { locked: false, page: null, have: null };
  const have = page.never ? null : s.access[page.key] || null;
  return { locked: !have, page, have, pending: s.pending.includes(page.key) };
};

export const requestPageAccess = async (pageKey) => {
  const { data } = await axios.post(`${API}/admin/page-access/request`, { pageKey });
  set({ pending: [...new Set([...state.pending, pageKey])] });
  return data;
};

// A refused action (403 with limited: true) shows the server's plain message once, not a raw error.
let interceptorOn = false;
const installInterceptor = () => {
  if (interceptorOn) return;
  interceptorOn = true;
  axios.interceptors.response.use(undefined, (err) => {
    const d = err?.response?.data;
    if (err?.response?.status === 403 && d?.limited && d?.msg && err.config?.method !== 'get') toast.error(d.msg, { id: `limited-${d.page || 'x'}` });
    return Promise.reject(err);
  });
};

export const useAdminAccess = (user, pathname) => {
  const [s, setS] = useState(state);
  useEffect(() => { listeners.add(setS); return () => listeners.delete(setS); }, []);
  const isAdmin = user?.role === 'admin';
  useEffect(() => { if (isAdmin) { installInterceptor(); refreshAdminAccess(); } }, [isAdmin, pathname]);
  useEffect(() => {
    if (!isAdmin) return undefined;
    const onFocus = () => refreshAdminAccess();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isAdmin]);
  const forPath = useCallback((p) => accessForPath(s, p), [s]);
  return { ...s, isAdmin, isLimited: isAdmin && s.level === 'limited', forPath, rank: LEVEL_RANK };
};
