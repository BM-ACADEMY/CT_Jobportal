import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Loader2, Users, FileText } from 'lucide-react';

const API = import.meta.env.VITE_API_BASE_URL;
const DOMAIN = import.meta.env.VITE_API_DOMAIN;
const STATUSES = ['pending', 'reviewed', 'shortlisted', 'rejected', 'accepted', 'withdrawn', 'completed'];
const LIMIT = 25;
const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const EMPTY = { search: '', jobTitle: '', status: '', location: '', from: '', to: '' };

// CT Recruitment (Telecaller and admin): every application, read-only. No export. Resume opens through a fresh signed link.
const CtRecruitment = () => {
  const [filters, setFilters] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [sort, setSort] = useState('appliedAt');
  const [dir, setDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: LIMIT, sort, dir };
      Object.entries(applied).forEach(([k, v]) => { if (v) params[k] = v; });
      const res = await axios.get(`${API}/ct/applications`, { params });
      setData(res.data);
    } catch (err) {
      setData(null);
      setError(err.response?.status === 403 ? 'Your login does not include this page.' : (err.response?.data?.msg || 'Could not load applications.'));
    } finally {
      setLoading(false);
    }
  }, [applied, page, sort, dir]);

  useEffect(() => { load(); }, [load]);

  const apply = (e) => { e.preventDefault(); setPage(1); setApplied(filters); };
  const clear = () => { setFilters(EMPTY); setApplied(EMPTY); setPage(1); };
  const sortBy = (key) => {
    if (sort === key) setDir(dir === 'asc' ? 'desc' : 'asc'); else { setSort(key); setDir(key === 'appliedAt' ? 'desc' : 'asc'); }
    setPage(1);
  };

  // Open the tab inside the click so the browser does not block it, then ask for a fresh signed link (this is logged).
  const openResume = async (id) => {
    const win = window.open('', '_blank');
    try {
      const res = await axios.get(`${API}/ct/applications/${id}/resume`);
      const url = `${DOMAIN}${res.data.url}`;
      if (win) { win.opener = null; win.location.href = url; } else window.open(url, '_blank');
    } catch (err) {
      if (win) win.close();
      toast.error(err.response?.data?.msg || 'Could not open the resume.');
    }
  };

  const total = data?.total || 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const th = (key, label) => (
    <button type="button" onClick={() => sortBy(key)} className="font-semibold text-left">
      {label}{sort === key ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}
    </button>
  );

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-4">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-emerald-700" />
        <h1 className="text-xl font-bold text-slate-900">CT Recruitment</h1>
      </div>

      <form onSubmit={apply} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
        <label className="text-sm text-slate-600">Name or phone
          <input value={filters.search} onChange={set('search')} className="block w-full border border-slate-300 rounded-md px-2 py-2 text-base mt-1" />
        </label>
        <label className="text-sm text-slate-600">Job title
          <input value={filters.jobTitle} onChange={set('jobTitle')} className="block w-full border border-slate-300 rounded-md px-2 py-2 text-base mt-1" />
        </label>
        <label className="text-sm text-slate-600">Location
          <input value={filters.location} onChange={set('location')} className="block w-full border border-slate-300 rounded-md px-2 py-2 text-base mt-1" />
        </label>
        <label className="text-sm text-slate-600">Status
          <select value={filters.status} onChange={set('status')} className="block w-full border border-slate-300 rounded-md px-2 py-2 text-base mt-1 capitalize">
            <option value="">All</option>
            {STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
          </select>
        </label>
        <label className="text-sm text-slate-600">From
          <input type="date" value={filters.from} max={filters.to || undefined} onChange={set('from')} className="block w-full border border-slate-300 rounded-md px-2 py-2 text-base mt-1" />
        </label>
        <label className="text-sm text-slate-600">To
          <input type="date" value={filters.to} min={filters.from || undefined} onChange={set('to')} className="block w-full border border-slate-300 rounded-md px-2 py-2 text-base mt-1" />
        </label>
        <div className="flex gap-2">
          <button type="submit" className="px-4 py-2 rounded-md bg-emerald-700 text-white text-sm min-h-[40px]">Search</button>
          <button type="button" onClick={clear} className="px-4 py-2 rounded-md border border-slate-300 text-sm min-h-[40px]">Clear</button>
        </div>
      </form>

      {data && <p className="text-sm text-slate-600">{total} application{total === 1 ? '' : 's'}</p>}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-emerald-700" /></div>
      ) : error ? (
        <p className="text-sm text-red-600 py-8 text-center">{error}</p>
      ) : !data || data.applications.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">No applications match.</p>
      ) : (
        <>
          <div className="hidden md:grid grid-cols-12 gap-2 px-3 text-xs text-slate-600">
            <div className="col-span-3">{th('name', 'Name')}</div>
            <div className="col-span-2">Phone</div>
            <div className="col-span-3">{th('jobTitle', 'Job')}</div>
            <div className="col-span-2">{th('appliedAt', 'Applied')}</div>
            <div className="col-span-1">{th('status', 'Status')}</div>
            <div className="col-span-1">Resume</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {data.applications.map((a) => (
              <div key={a._id} className="p-3 grid grid-cols-1 md:grid-cols-12 gap-1 md:gap-2 items-start text-sm">
                <div className="md:col-span-3 min-w-0">
                  <p className="font-medium text-slate-900 break-words">{a.name || '-'}</p>
                  <p className="text-xs text-slate-500 break-words">{a.email}</p>
                </div>
                <div className="md:col-span-2 break-words">{a.phone || '-'}</div>
                <div className="md:col-span-3 break-words">{a.jobTitle || '-'}</div>
                <div className="md:col-span-2 text-slate-600">{when(a.appliedAt)}</div>
                <div className="md:col-span-1 capitalize">{a.status}</div>
                <div className="md:col-span-1">
                  {a.resumeLink ? (
                    <button type="button" onClick={() => openResume(a._id)} className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-emerald-700 text-emerald-700 text-xs min-h-[40px]">
                      <FileText className="h-4 w-4" /> View resume
                    </button>
                  ) : <span className="text-xs text-slate-400">No resume</span>}
                </div>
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

export default CtRecruitment;
