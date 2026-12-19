import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Loader2, FileText } from 'lucide-react';

const API = import.meta.env.VITE_API_BASE_URL;
const DOMAIN = import.meta.env.VITE_API_DOMAIN;
const LIMIT = 20;

// Inside one CT requirement: "Matches" (profiles that fit) and "Shortlisted" (people picked for it). Staff-only, no export.
// A resume opens through a fresh signed link (logged); the raw resume address is never used.
const CtCandidates = ({ requirement }) => {
  const [tab, setTab] = useState('matches');
  const [matches, setMatches] = useState(null);
  const [shortlisted, setShortlisted] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const id = requirement._id;

  const loadMatches = useCallback(async () => {
    const res = await axios.get(`${API}/ct/match`, { params: { requirementId: id, page, limit: LIMIT } });
    setMatches(res.data);
  }, [id, page]);
  const loadShortlist = useCallback(async () => {
    const res = await axios.get(`${API}/ct/requirements/${id}/shortlist`);
    setShortlisted(res.data);
  }, [id]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'matches') await Promise.all([loadMatches(), shortlisted ? null : loadShortlist()]);
      else await loadShortlist();
    } catch (err) {
      setError(err.response?.data?.msg || 'Could not load.');
    } finally {
      setLoading(false);
    }
  }, [tab, loadMatches, loadShortlist, shortlisted]);

  useEffect(() => { load(); }, [tab, page, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const openResume = async (userId) => {
    const win = window.open('', '_blank');
    try {
      const res = await axios.get(`${API}/ct/candidates/${userId}/resume`);
      const url = `${DOMAIN}${res.data.url}`;
      if (win) { win.opener = null; win.location.href = url; } else window.open(url, '_blank');
    } catch (err) {
      if (win) win.close();
      toast.error(err.response?.data?.msg || 'Could not open the resume.');
    }
  };
  const add = async (userId) => {
    try {
      await axios.post(`${API}/ct/requirements/${id}/shortlist`, { candidateId: userId });
      toast.success('Shortlisted');
      await loadShortlist();
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Could not shortlist.');
    }
  };
  const remove = async (userId) => {
    try {
      await axios.delete(`${API}/ct/requirements/${id}/shortlist/${userId}`);
      await loadShortlist();
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Could not remove.');
    }
  };

  const picked = new Set((shortlisted?.shortlisted || []).map((s) => s._id));
  const rows = tab === 'matches' ? (matches?.matches || []) : (shortlisted?.shortlisted || []);
  const pages = Math.max(1, Math.ceil((matches?.total || 0) / LIMIT));
  const btn = 'px-3 py-2 rounded-md border text-xs min-h-[40px]';

  return (
    <div className="mt-3 border-t border-slate-100 pt-3 space-y-3">
      <div className="flex gap-2">
        {[['matches', 'Matches'], ['shortlisted', 'Shortlisted']].map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setTab(k); setPage(1); }}
            className={`px-4 py-2 rounded-md text-sm min-h-[40px] ${tab === k ? 'bg-emerald-700 text-white' : 'border border-slate-300 text-slate-700'}`}>
            {l}{k === 'shortlisted' && shortlisted ? ` (${shortlisted.total})` : ''}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-emerald-700" /></div>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-500">{tab === 'matches' ? 'No matching profiles.' : 'Nobody shortlisted yet.'}</p>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {rows.map((c) => (
            <div key={c._id} className="p-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-900 break-words">{c.name || '-'}{tab === 'matches' && <span className="text-slate-500 font-normal"> · score {c.score}</span>}</p>
                <p className="text-xs text-slate-500 break-words">{[c.phone, c.location].filter(Boolean).join(' · ')}</p>
                {(c.skills || []).length > 0 && <p className="text-xs text-slate-600 break-words">{c.skills.join(', ')}</p>}
                {tab === 'shortlisted' && c.note && <p className="text-xs text-slate-700 mt-1 break-words">{c.note}</p>}
              </div>
              <div className="flex gap-2 shrink-0">
                {c.resumeLink && (
                  <button type="button" onClick={() => openResume(c._id)} className={`${btn} border-emerald-700 text-emerald-700 inline-flex items-center gap-1`}>
                    <FileText className="h-4 w-4" /> View resume
                  </button>
                )}
                {tab === 'matches' && (picked.has(c._id)
                  ? <span className="text-xs text-slate-500 self-center">Shortlisted</span>
                  : <button type="button" onClick={() => add(c._id)} className={`${btn} border-slate-300`}>Shortlist</button>)}
                {tab === 'shortlisted' && <button type="button" onClick={() => remove(c._id)} className={`${btn} border-slate-300`}>Remove</button>}
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === 'matches' && !loading && !error && (matches?.total || 0) > LIMIT && (
        <div className="flex items-center justify-between gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={`${btn} border-slate-300 disabled:opacity-40`}>Previous</button>
          <span className="text-sm text-slate-600">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className={`${btn} border-slate-300 disabled:opacity-40`}>Next</button>
        </div>
      )}
    </div>
  );
};

export default CtCandidates;
