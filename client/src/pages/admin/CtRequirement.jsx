import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Loader2, ClipboardList } from 'lucide-react';
import CtCandidates from './CtCandidates';

const API = import.meta.env.VITE_API_BASE_URL;
const STATUSES = ['Open', 'In Progress', 'Closed'];
const EXPERIENCE = [
  ['', 'Any'], ['fresher', 'Fresher'], ['under_2_years', 'Under 2 years'], ['2_to_5_years', '2 to 5 years'], ['over_5_years', 'Over 5 years'],
];
const LIMIT = 25;
const EMPTY_FORM = { title: '', openings: '1', skills: '', experience: '', location: '', notes: '' };
const when = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const expLabel = (v) => (EXPERIENCE.find(([k]) => k === v) || [, 'Any'])[1];

// CT Requirement (Telecaller and admin): the hiring requirements we work on. Add, edit, change status. No delete, no export.
const CtRequirement = () => {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null); // requirement whose Matches and Shortlisted tabs are open
  const [editing, setEditing] = useState(null); // null = closed, 'new' = add, or a requirement
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: LIMIT };
      if (status) params.status = status;
      const res = await axios.get(`${API}/ct/requirements`, { params });
      setData(res.data);
    } catch (err) {
      setData(null);
      setError(err.response?.status === 403 ? 'Your login does not include this page.' : (err.response?.data?.msg || 'Could not load requirements.'));
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => { load(); }, [load]);

  const openForm = (r) => {
    setFormError('');
    if (r === 'new') { setForm(EMPTY_FORM); setEditing('new'); return; }
    setForm({ title: r.title, openings: String(r.openings), skills: (r.skills || []).join(', '), experience: r.experience || '', location: r.location || '', notes: r.notes || '' });
    setEditing(r);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    const body = {
      title: form.title, openings: Number(form.openings), experience: form.experience, location: form.location, notes: form.notes,
      skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (editing === 'new') await axios.post(`${API}/ct/requirements`, body);
      else await axios.patch(`${API}/ct/requirements/${editing._id}`, body);
      toast.success('Saved');
      setEditing(null);
      load();
    } catch (err) {
      // Keep what was typed; show the server's message.
      setFormError(err.response?.data?.msg || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (r, next) => {
    try {
      await axios.patch(`${API}/ct/requirements/${r._id}/status`, { status: next });
      load();
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Could not change the status.');
    }
  };

  const total = data?.total || 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const input = 'block w-full border border-slate-300 rounded-md px-2 py-2 text-base mt-1';

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-emerald-700" />
          <h1 className="text-xl font-bold text-slate-900">CT Requirement</h1>
        </div>
        <button type="button" onClick={() => openForm('new')} className="px-4 py-2 rounded-md bg-emerald-700 text-white text-sm min-h-[40px]">Add requirement</button>
      </div>

      <label className="text-sm text-slate-600 block">Status
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="block border border-slate-300 rounded-md px-2 py-2 text-base mt-1">
          <option value="">All</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>

      {editing && (
        <form onSubmit={save} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h2 className="font-semibold text-slate-900">{editing === 'new' ? 'Add requirement' : 'Edit requirement'}</h2>
          <label className="text-sm text-slate-600 block">Title
            <input required maxLength={120} value={form.title} onChange={set('title')} className={input} />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm text-slate-600 block">Openings
              <input required type="number" min="1" max="10000" step="1" value={form.openings} onChange={set('openings')} className={input} />
            </label>
            <label className="text-sm text-slate-600 block">Experience
              <select value={form.experience} onChange={set('experience')} className={input}>
                {EXPERIENCE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <label className="text-sm text-slate-600 block">Location
              <input maxLength={100} value={form.location} onChange={set('location')} className={input} />
            </label>
            <label className="text-sm text-slate-600 block">Skills (separate with commas)
              <input value={form.skills} onChange={set('skills')} className={input} />
            </label>
          </div>
          <label className="text-sm text-slate-600 block">Notes
            <textarea rows={3} maxLength={2000} value={form.notes} onChange={set('notes')} className={input} />
          </label>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-md bg-emerald-700 text-white text-sm min-h-[40px] disabled:opacity-60">{saving ? 'Saving...' : 'Save'}</button>
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-slate-300 text-sm min-h-[40px]">Cancel</button>
          </div>
        </form>
      )}

      {data && <p className="text-sm text-slate-600">{total} requirement{total === 1 ? '' : 's'}</p>}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-emerald-700" /></div>
      ) : error ? (
        <p className="text-sm text-red-600 py-8 text-center">{error}</p>
      ) : !data || data.requirements.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">No requirements yet.</p>
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {data.requirements.map((r) => (
              <div key={r._id} className="p-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 break-words">{r.title} <span className="text-slate-500 font-normal">· {r.openings} opening{r.openings === 1 ? '' : 's'}</span></p>
                  <p className="text-xs text-slate-500 break-words">{[r.location, expLabel(r.experience), (r.skills || []).join(', ')].filter(Boolean).join(' · ')}</p>
                  {r.notes && <p className="text-sm text-slate-700 mt-1 break-words whitespace-pre-wrap">{r.notes}</p>}
                  <p className="text-xs text-slate-400 mt-1">Added {when(r.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select aria-label="Status" value={r.status} onChange={(e) => changeStatus(r, e.target.value)} className="border border-slate-300 rounded-md px-2 py-2 text-sm min-h-[40px]">
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <button type="button" onClick={() => openForm(r)} className="px-3 py-2 rounded-md border border-slate-300 text-sm min-h-[40px]">Edit</button>
                  <button type="button" onClick={() => setOpenId(openId === r._id ? null : r._id)} className="px-3 py-2 rounded-md border border-emerald-700 text-emerald-700 text-sm min-h-[40px]">Candidates</button>
                </div>
                {openId === r._id && <div className="sm:basis-full w-full"><CtCandidates requirement={r} /></div>}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-md border border-slate-300 text-sm disabled:opacity-40 min-h-[40px]">Previous</button>
            <span className="text-sm text-slate-600">Page {page} of {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-md border border-slate-300 text-sm disabled:opacity-40 min-h-[40px]">Next</button>
          </div>
        </>
      )}
    </div>
  );
};

export default CtRequirement;
