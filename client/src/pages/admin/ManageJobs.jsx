import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Trash2, Search, Loader2, Briefcase, MapPin, Users } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import Pagination from '@/components/shared/Pagination';

const ManageJobs = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0, totalApplicants: 0 });

  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const recruiterId = searchParams.get('recruiter');

  // Sponsored and urgent are switched on by hand after the company has paid. Nothing here sets a price.
  const promote = async (jobId, kind) => {
    const days = window.prompt(kind === 'sponsor' ? 'Sponsor for how many days? (1 to 30)' : 'Urgent hiring tag for how many days? (1 to 14, or 0 to remove)');
    if (days === null || days === '') return;
    const body = { days: Number(days) };
    if (kind === 'sponsor') {
      body.note = window.prompt('How was it paid? (for example the UPI reference)') || '';
      body.amount = window.prompt('Amount received in rupees, GST included. Leave empty only if you will note it elsewhere.') || '';
    }
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/admin/jobs/${jobId}/${kind}`, body);
      const until = new Date(Date.now() + body.days * 86400000).toISOString();
      setJobs((prev) => (Array.isArray(prev) ? prev.map((j) => (j._id === jobId ? { ...j, [kind === 'sponsor' ? 'sponsoredUntil' : 'urgentUntil']: body.days ? until : null } : j)) : prev));
      toast.success('Saved');
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Failed to update');
    }
  };
  const toggleHide = async (job) => {
    try {
      const res = await axios.patch(`${import.meta.env.VITE_API_BASE_URL}/admin/jobs/${job._id}/hide`, { hidden: !job.hiddenFromPublic });
      setJobs((prev) => (Array.isArray(prev) ? prev.map((x) => (x._id === job._id ? { ...x, hiddenFromPublic: res.data.hiddenFromPublic } : x)) : prev));
      toast.success(res.data.hiddenFromPublic ? 'Hidden from public pages' : 'Shown on public pages');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    }
  };
  const stopSponsor = async (jobId) => {
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/admin/jobs/${jobId}/unsponsor`);
      setJobs((prev) => (Array.isArray(prev) ? prev.map((j) => (j._id === jobId ? { ...j, sponsoredUntil: null } : j)) : prev));
      toast.success('Sponsorship stopped');
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Failed to update');
    }
  };

  // What reporters chose and wrote for one job (admin only, first names only). Opens under the "Needs review" row.
  const [reportsOpen, setReportsOpen] = useState({ id: '', rows: [], loading: false });
  const toggleReports = async (jobId) => {
    if (reportsOpen.id === jobId) { setReportsOpen({ id: '', rows: [], loading: false }); return; }
    setReportsOpen({ id: jobId, rows: [], loading: true });
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/admin/jobs/${jobId}/reports`);
      setReportsOpen({ id: jobId, rows: Array.isArray(res.data) ? res.data : [], loading: false });
    } catch { toast.error('Could not load the reasons'); setReportsOpen({ id: '', rows: [], loading: false }); }
  };
  const markChecked = async (jobId) => {
    try {
      await axios.patch(`${import.meta.env.VITE_API_BASE_URL}/admin/jobs/${jobId}/scam-review`, { reviewed: true });
      setJobs((prev) => (Array.isArray(prev) ? prev.map((j) => (j._id === jobId ? { ...j, scamReviewed: true } : j)) : prev));
      toast.success('Marked as checked');
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Failed to update');
    }
  };

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (recruiterId) params.recruiter = recruiterId;
      if (search) params.search = search;
      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/admin/jobs`, { params });
      setJobs(Array.isArray(res.data.jobs) ? res.data.jobs : []);
      setTotal(res.data.total);
      setPages(res.data.pages);
      setStats(res.data.stats);
    } catch (err) {
      console.error('Error fetching jobs:', err);
      toast.error('Failed to load jobs');
      setJobs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [page, recruiterId]);

  const handleSearchEnter = (e) => {
    if (e.key !== 'Enter') return;
    setPage(1);
    if (page === 1) fetchJobs();
  };

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = (id) => setDeleteTarget(id);

  const confirmDelete = async () => {
    const id = deleteTarget;
    setDeleting(true);
    try {
      await axios.delete(`${import.meta.env.VITE_API_BASE_URL}/admin/jobs/${id}`);
      toast.success('Job deleted successfully');
      setDeleteTarget(null);
      fetchJobs();
    } catch (err) {
      toast.error('Failed to delete job');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-12">
      {/* Header - Simple & Professional */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold text-[#0f172a] tracking-tight">Opportunity Registry</h1>
            <p className="text-base text-slate-500 font-medium">Global database of active and historical employment opportunities.</p>
          </div>
          
          <div className="relative w-full md:w-96 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-600 transition-colors" size={18} />
            <Input
              type="text"
              className="pl-12 h-12 border border-slate-200 rounded-xl focus:border-emerald-600 focus:ring-0 font-medium text-sm bg-white shadow-sm transition-all"
              placeholder="Search by title or company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchEnter}
            />
          </div>
        </div>
        <div className="h-px bg-slate-200 w-full" />
      </div>

      {/* Metrics Row - Elegant Style */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
        {[
          { label: 'Total Jobs Listed', value: stats.total, color: 'text-slate-900', bg: 'bg-slate-50/50' },
          { label: 'Active Jobs', value: stats.active, color: 'text-emerald-600', bg: 'bg-emerald-50/50' },
          { label: 'Inactive Jobs', value: stats.inactive, color: 'text-rose-600', bg: 'bg-rose-50/50' },
          { label: 'Total Applications', value: stats.totalApplicants, color: 'text-blue-600', bg: 'bg-blue-50/50' }
        ].map((stat, i) => (
          <Card key={i} className="p-6 rounded-[24px] border-slate-200 shadow-sm bg-white">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{stat.label}</p>
            <p className={`text-2xl font-bold ${stat.color} tracking-tight tabular-nums`}>{stat.value}</p>
          </Card>
        ))}
      </div>

      {/* Table Section */}
      <Card className="rounded-[24px] border-slate-200 shadow-sm overflow-hidden bg-white">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-96 bg-white gap-4">
            <Loader2 className="animate-spin h-8 w-8 text-slate-400" />
            <p className="text-xs font-bold text-slate-400">Syncing registry...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="p-6 text-[10px] font-bold uppercase text-slate-400 tracking-widest">Opportunity</th>
                  <th className="p-6 text-[10px] font-bold uppercase text-slate-400 tracking-widest">Organization</th>
                  <th className="p-6 text-[10px] font-bold uppercase text-slate-400 tracking-widest">Classification</th>
                  <th className="p-6 text-[10px] font-bold uppercase text-slate-400 tracking-widest text-center">Date</th>
                  <th className="p-6 text-[10px] font-bold uppercase text-slate-400 tracking-widest text-center">Status</th>
                  <th className="p-6 text-[10px] font-bold uppercase text-slate-400 tracking-widest text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {(jobs || []).length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-20 text-center text-slate-400 font-medium text-sm italic">No records identified.</td>
                  </tr>
                ) : (
                  Array.isArray(jobs) && jobs.map((job) => (
                    <tr key={job._id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="p-6">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center shadow-sm transition-all group-hover:scale-105 group-hover:text-emerald-600 group-hover:border-emerald-100">
                            <Briefcase size={18} />
                          </div>
                          <div className="space-y-0.5">
                            <Link to={`/job/${job._id}`} className="text-sm font-bold text-slate-900 tracking-tight hover:text-emerald-600 transition-colors">
                              {job.title}
                            </Link>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold uppercase tracking-tight">
                              <MapPin size={12} className="text-emerald-600" />
                              {job.location}
                            </div>
                            <div className="flex items-center gap-2 pt-1 flex-wrap">
                              {job.sponsoredUntil && new Date(job.sponsoredUntil) > new Date()
                                ? <button type="button" onClick={() => stopSponsor(job._id)} className="text-[10px] font-bold text-amber-700 hover:underline">Sponsored until {new Date(job.sponsoredUntil).toLocaleDateString('en-IN')} (stop)</button>
                                : <button type="button" onClick={() => promote(job._id, 'sponsor')} className="text-[10px] font-bold text-emerald-600 hover:underline">Sponsor</button>}
                              <button type="button" onClick={() => promote(job._id, 'urgent')} className="text-[10px] font-bold text-rose-600 hover:underline">{job.urgentUntil && new Date(job.urgentUntil) > new Date() ? 'Urgent (change)' : 'Mark urgent'}</button>
                              <button type="button" onClick={() => toggleHide(job)} className="text-[10px] font-bold text-slate-600 hover:underline">{job.hiddenFromPublic ? 'Hidden (show)' : 'Hide from public'}</button>
                            </div>
                            {job.scamFlags?.length > 0 && !job.scamReviewed && (
                              <div className="flex items-center gap-2 pt-1">
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
                                  Needs review: {job.scamFlags.map((f) => ({ asks_for_money: 'asks for money', private_chat_or_otp: 'asks for OTP or private chat', pay_too_good: 'pay looks too good', inappropriate_content: 'vulgar or adult wording', reported_by_users: `reported by ${job.reportCount || 1} user${(job.reportCount || 1) > 1 ? 's' : ''}` }[f] || f)).join(', ')}
                                </span>
                                {job.scamFlags.includes('reported_by_users') && (
                                  <button type="button" onClick={() => toggleReports(job._id)} className="min-h-9 px-2 text-[11px] font-bold text-indigo-600 hover:underline">
                                    {reportsOpen.id === job._id ? 'Hide reasons' : 'See reasons'}
                                  </button>
                                )}
                                <button type="button" onClick={() => markChecked(job._id)} className="text-[10px] font-bold text-emerald-600 hover:underline">Looks fine</button>
                              </div>
                            )}
                            {reportsOpen.id === job._id && (
                              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 max-w-md">
                                {reportsOpen.loading ? <p className="text-xs text-slate-400">Loading...</p>
                                  : reportsOpen.rows.length === 0 ? <p className="text-xs text-slate-400">No reports found.</p>
                                  : reportsOpen.rows.map((r) => (
                                    <div key={r.id} className="text-xs text-slate-700">
                                      <p className="font-bold">{r.reasonLabel} <span className="font-normal text-slate-400">· {r.reporter} · {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></p>
                                      {r.note && <p className="text-slate-600 break-words">{r.note}</p>}
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-6">
                        <div className="text-xs font-bold text-slate-600 tracking-tight">{job.company?.name || job.company?.display_name || job.recruiter?.name || 'Unknown'}</div>
                      </td>
                      <td className="p-6">
                        <span className="inline-flex items-center px-3 py-1 rounded-lg border border-slate-100 text-[9px] font-bold uppercase tracking-tight text-slate-400 bg-slate-50 group-hover:bg-white transition-colors">
                          {job.jobType}
                        </span>
                      </td>
                      <td className="p-6 text-center">
                         <span className="text-xs text-slate-400 font-bold tabular-nums">
                            {new Date(job.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                         </span>
                      </td>
                      <td className="p-6 text-center">
                        <span className={`inline-flex items-center px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest ${
                          job.status === 'active' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                          job.status === 'closed' ? 'bg-rose-50 text-rose-600 border border-rose-100' :
                          job.status === 'inactive' ? 'bg-amber-50 text-amber-600 border border-amber-100' :
                          'bg-slate-50 text-slate-500 border border-slate-200'
                        }`}>
                          {job.status || 'active'}
                        </span>
                      </td>
                      <td className="p-6 text-right">
                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all">
                           <Link to={`/admin/jobs/${job._id}/applicants`}>
                             <Button
                               variant="ghost"
                               size="icon"
                               className="h-9 w-9 text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all rounded-lg"
                               title="View Applicants"
                             >
                               <Users size={16} />
                             </Button>
                           </Link>
                           <Button
                             variant="ghost"
                             size="icon"
                             onClick={() => handleDelete(job._id)}
                             className="h-9 w-9 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all rounded-lg"
                             title="Terminate Listing"
                           >
                             <Trash2 size={16} />
                           </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pages={pages} total={total} onPageChange={setPage} itemLabel="jobs" />
      </Card>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this job posting?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

export default ManageJobs;
