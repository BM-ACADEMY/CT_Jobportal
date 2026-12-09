import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Loader2, KeyRound } from 'lucide-react';

// V2-22, Owner side (Admin > Admins): answer the second admin's access requests, and set each page's level.
const API = import.meta.env.VITE_API_BASE_URL;
const LEVELS = [['view', 'View only'], ['edit', 'Edit'], ['full', 'Full']];
const LEVEL_HELP = 'View only = open and read. Edit = also add and change. Full = also delete and export.';
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');

// Waiting requests, oldest first, with one-click answers.
export const AccessRequests = ({ onChange }) => {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState('');
  const load = useCallback(() => axios.get(`${API}/admin/page-access/requests`).then((r) => setRows(r.data)).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  const answer = async (r, level) => {
    setBusy(r._id);
    try {
      const { data } = await axios.post(`${API}/admin/page-access/requests/${r._id}/decide`, { level });
      toast.success(`${r.adminName || 'Admin'} · ${r.pageLabel}: ${data.msg}`);
      await load();
      onChange?.();
    } catch (e) { toast.error(e.response?.data?.msg || 'Could not save the answer.'); } finally { setBusy(''); }
  };
  if (!rows || rows.length === 0) return null;
  return (
    <section id="access-requests" className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3" data-testid="access-requests">
      <div>
        <h2 className="text-lg font-bold text-slate-900 m-0 flex items-center gap-2"><KeyRound size={18} /> Waiting for your approval ({rows.length})</h2>
        <p className="text-xs text-slate-600 m-0 mt-1">{LEVEL_HELP}</p>
      </div>
      {rows.map((r) => (
        <div key={r._id} className="bg-white rounded-xl border border-amber-100 p-3 flex flex-col sm:flex-row sm:items-center gap-3" data-testid="access-request">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-900 m-0">{r.pageLabel}</p>
            <p className="text-xs text-slate-500 m-0">{r.adminName || 'Second admin'} · asked {when(r.createdAt)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {LEVELS.map(([key, label]) => (
              <button key={key} type="button" disabled={busy === r._id} onClick={() => answer(r, key)}
                className="h-10 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold">{label}</button>
            ))}
            <button type="button" disabled={busy === r._id} onClick={() => answer(r, 'decline')}
              className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold">Decline</button>
          </div>
        </div>
      ))}
    </section>
  );
};

// One Limited admin's level on every page, changeable by the Owner.
export const AdminPageAccess = ({ admin, refreshKey }) => {
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState('');
  const load = useCallback(() => axios.get(`${API}/admin/page-access/admins/${admin._id}`).then((r) => setData(r.data)).catch(() => setData({ error: true })), [admin._id]);
  useEffect(() => { load(); }, [load, refreshKey]);
  const setLevel = async (pageKey, level) => {
    setSaving(pageKey);
    try {
      const { data: d } = await axios.put(`${API}/admin/page-access/admins/${admin._id}`, { pageKey, level });
      setData((cur) => ({ ...cur, access: d.access }));
      toast.success(d.msg);
    } catch (e) { toast.error(e.response?.data?.msg || 'Could not save.'); } finally { setSaving(''); }
  };
  if (!data) return <Loader2 className="animate-spin text-emerald-600" size={18} />;
  if (data.error) return <p className="text-sm text-rose-600 m-0">Could not load the page access.</p>;
  const groups = [];
  data.pages.filter((p) => !p.never).forEach((p) => {
    const g = groups.find((x) => x.name === p.group) || (groups.push({ name: p.group, pages: [] }), groups[groups.length - 1]);
    g.pages.push(p);
  });
  const given = Object.keys(data.access || {}).length;
  return (
    <div className="space-y-3" data-testid="page-access-panel">
      <p className="text-xs text-slate-600 m-0">{given} of {data.pages.filter((p) => !p.never).length} pages open. {LEVEL_HELP} Admins and Staff stay Owner-only.</p>
      {groups.map((g) => (
        <div key={g.name}>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0 mb-1">{g.name}</p>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1">
            {g.pages.map((p) => (
              <label key={p.key} className="flex items-center justify-between gap-3 py-1 text-sm">
                <span className={data.access?.[p.key] ? 'font-semibold text-slate-900' : 'text-slate-500'}>{p.label}</span>
                <select value={data.access?.[p.key] || 'none'} disabled={saving === p.key} onChange={(e) => setLevel(p.key, e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 px-2 text-sm bg-white" aria-label={`${p.label} access`}>
                  <option value="none">No access</option>
                  {LEVELS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
