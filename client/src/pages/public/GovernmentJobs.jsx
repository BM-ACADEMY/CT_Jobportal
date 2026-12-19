import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Landmark, Search, Loader2, CalendarClock, Users, MapPin, ArrowRight } from 'lucide-react';
import SEOHead from '../../components/seo/SEOHead';
import { trackEvent } from '../../utils/analytics';

const API = import.meta.env.VITE_API_BASE_URL;
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

// Government job notices an admin has checked and posted. Each opens the normal job page, which links to the official site.
const GovernmentJobs = () => {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const dept = params.get('dept') || '';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const [text, setText] = useState(q);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { trackEvent('govt_jobs_view', { content_name: 'Government jobs' }); }, []);

  useEffect(() => {
    let live = true;
    setLoading(true); setError('');
    axios.get(`${API}/public/govt-jobs`, { params: { q, dept, page } })
      .then((r) => { if (live) setData(r.data); })
      .catch(() => { if (live) setError('Could not load government jobs. Please try again.'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [q, dept, page]);

  const set = (next) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => { if (v) p.set(k, v); else p.delete(k); });
    if (!('page' in next)) p.delete('page');
    setParams(p);
  };
  const pages = data ? Math.ceil(data.total / data.pageSize) : 1;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
      <SEOHead
        title="Government Jobs in Tamil Nadu and India | Velaivaaipu"
        description="Checked government job notices from official sites: vacancies, last dates and the official apply link. Free to browse."
        path="/government-jobs"
      />
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#34B678] mb-2">Checked against official sites</p>
      <h1 className="text-3xl sm:text-4xl font-bold text-[#10213D] leading-tight flex items-center gap-3"><Landmark className="text-[#34B678]" /> Government jobs</h1>
      <p className="mt-3 text-zinc-600">New notices from official recruitment pages, with the last date and the official link to apply. Always confirm details on the official site before you apply.</p>

      <form onSubmit={(e) => { e.preventDefault(); set({ q: text.trim() }); }} className="mt-6 flex gap-2" role="search">
        <label className="sr-only" htmlFor="govt-q">Search government jobs</label>
        <input id="govt-q" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by post, department or place"
          className="flex-1 h-11 rounded-xl border border-zinc-300 bg-white px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#34B678]/40" />
        <button type="submit" className="h-11 px-4 rounded-xl bg-[#10213D] text-white text-sm font-bold inline-flex items-center gap-2"><Search size={16} /> Search</button>
      </form>

      {data?.departments?.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Departments">
          <button type="button" onClick={() => set({ dept: '' })} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${!dept ? 'border-[#34B678] bg-[#f4faf7] text-[#10213D]' : 'border-zinc-200 bg-white text-zinc-500'}`}>All</button>
          {data.departments.map((d) => (
            <button key={d} type="button" onClick={() => set({ dept: d })} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${dept === d ? 'border-[#34B678] bg-[#f4faf7] text-[#10213D]' : 'border-zinc-200 bg-white text-zinc-500'}`}>{d}</button>
          ))}
        </div>
      )}

      <div className="mt-6" aria-live="polite">
        {loading && <div className="py-12 flex justify-center"><Loader2 className="animate-spin text-zinc-400" /></div>}
        {!loading && error && <p role="alert" className="text-sm font-medium text-rose-600">{error}</p>}
        {!loading && !error && data && data.jobs.length === 0 && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center">
            <p className="font-bold text-[#10213D]">No notices match right now</p>
            <p className="mt-1 text-sm text-zinc-600">We check official pages every morning. Create a free account and we will tell you about new openings.</p>
            <Link to="/register?role=jobseeker&source=govt_jobs" className="mt-3 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#10213D] px-5 text-sm font-bold text-white">Create free account <ArrowRight size={16} /></Link>
          </div>
        )}
        {!loading && !error && data?.jobs?.length > 0 && (
          <ul className="space-y-3">
            {data.jobs.map((j) => (
              <li key={j.id}>
                <Link to={`/job/${j.id}`} onClick={() => trackEvent('govt_job_click', { content_name: j.title })}
                  className="block rounded-2xl border border-zinc-200 bg-white p-4 hover:border-[#34B678] transition">
                  <p className="text-xs font-bold text-[#1f8a57]">{j.department}</p>
                  <h2 className="mt-0.5 text-base font-bold text-[#10213D]">{j.title}</h2>
                  {j.summary && <p className="mt-1 text-sm text-zinc-600 line-clamp-2">{j.summary}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-zinc-500">
                    {j.vacancies > 0 && <span className="inline-flex items-center gap-1"><Users size={12} /> {j.vacancies} posts</span>}
                    {j.location && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {j.location}</span>}
                    {j.lastDate && <span className="inline-flex items-center gap-1 text-amber-700"><CalendarClock size={12} /> Last date {fmt(j.lastDate)}</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pages > 1 && (
        <div className="mt-6 flex items-center justify-between text-sm font-bold">
          <button type="button" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })} className="h-10 px-4 rounded-xl border border-zinc-200 disabled:opacity-40">Previous</button>
          <span className="text-zinc-500">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })} className="h-10 px-4 rounded-xl border border-zinc-200 disabled:opacity-40">Next</button>
        </div>
      )}

      <div className="mt-10 rounded-2xl bg-[#f4faf7] ring-1 ring-[#34B678]/20 p-5">
        <p className="text-sm font-bold text-[#10213D]">Preparing for a government exam?</p>
        <p className="mt-1 text-sm text-zinc-600">Check your resume free, take a free skill test and get new notices as they come.</p>
        <div className="mt-3 flex flex-col sm:flex-row gap-2">
          <Link to="/free-resume-check" className="inline-flex h-11 items-center justify-center rounded-xl border border-emerald-300 bg-white px-5 text-sm font-bold text-emerald-800">Check my resume free</Link>
          <Link to="/register?role=jobseeker&source=govt_jobs" className="inline-flex h-11 items-center justify-center rounded-xl bg-[#10213D] px-5 text-sm font-bold text-white">Create free account</Link>
        </div>
      </div>
    </div>
  );
};

export default GovernmentJobs;
