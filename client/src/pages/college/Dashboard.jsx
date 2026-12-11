import StudentKit from '@/components/college/StudentKit';
import PlanQuotes from '@/components/college/PlanQuotes';
import React, { useState, useEffect } from 'react';
import PageSOPBanner from '@/components/common/PageSOPBanner';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import {
  GraduationCap, Users, Briefcase, TrendingUp, CheckCircle2,
  Award, UserCheck, Building2, ArrowRight, BookOpen, QrCode,
  ShieldCheck, BarChart2, Clock, Send, Plus
} from 'lucide-react';
import { Button, Card, Tag, Typography, Modal, Input } from 'antd';
import MilestonesCard from '@/components/college/MilestonesCard';
import { isAndroidApp } from '@/utils/androidApp';
const { Title, Text } = Typography;

const API = import.meta.env.VITE_API_BASE_URL;

const StatCard = ({ icon: Icon, label, value, bgGradient, subtext, onClick }) => (
  <div
    onClick={onClick}
    className={`rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4 hover:-translate-y-1 transition-all duration-300 ${onClick ? 'cursor-pointer' : ''}`}
  >
    <div className="flex items-center gap-3 relative">
      <div className={`w-12 h-12 bg-gradient-to-br ${bgGradient} rounded-none flex items-center justify-center shrink-0 border border-white/50 shadow-sm relative z-10`}>
        <Icon size={22} className="text-white" />
      </div>
      <div className="relative z-10 min-w-0">
        <p className={`${typeof value === 'string' && !/^[\d.,%]+$/.test(value) ? 'text-xl' : 'text-3xl'} font-black tracking-tight text-slate-800 break-words`}>{value}</p>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5 leading-tight break-words">{label}</p>
        {subtext && <p className="text-[9px] text-slate-400 font-semibold mt-1">{subtext}</p>}
      </div>
    </div>
  </div>
);

const CollegeDashboard = () => {
  const auth = useAuth();
  const user = auth?.user;
  const token = auth?.token || localStorage.getItem('token');
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ department: '', batchYear: '' });
  const [pack, setPack] = useState(null);
  const [packOpen, setPackOpen] = useState(false);
  const [packN, setPackN] = useState(1);
  const [packNote, setPackNote] = useState('');
  const [packBusy, setPackBusy] = useState(false);
  const noBuy = isAndroidApp(); // Android app: no packs, quotes or plan offers (no buying in the app)

  useEffect(() => {
    axios.get(`${API}/college/me/student-pack`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => setPack(r.data)).catch(() => setPack(null));
  }, []);

  const sendPackRequest = async () => {
    setPackBusy(true);
    try {
      const r = await axios.post(`${API}/college/me/student-pack-request`, { packs: packN, note: packNote }, { headers: { Authorization: `Bearer ${token}` } });
      toast.success(r.data?.msg || 'Request sent');
      setPackOpen(false); setPackNote('');
      setPack(p => (p ? { ...p, pending: true, canRequest: false } : p));
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Could not send the request');
    } finally { setPackBusy(false); }
  };

  useEffect(() => {
    fetchDashboard();
  }, [filters.department, filters.batchYear]);

  const fetchDashboard = async () => {
    try {
      const params = {};
      if (filters.department) params.department = filters.department;
      if (filters.batchYear) params.batchYear = filters.batchYear;
      const res = await axios.get(`${API}/college/me/dashboard-stats`, {
        headers: { Authorization: `Bearer ${token}` },
        params
      });
      setData(res.data);
    } catch (err) {
      if (err.response?.status === 404) {
        toast.info('No college linked yet. Please contact admin to set up your college.');
      } else {
        toast.error('Failed to load dashboard');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-[#34b678] rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8">
        <div className="w-20 h-20 bg-slate-100 flex items-center justify-center mb-6">
          <GraduationCap size={36} className="text-slate-400" />
        </div>
        <h2 className="text-xl font-black text-slate-900 mb-2">No College Linked</h2>
        <p className="text-sm text-slate-500 max-w-md">
          Your account doesn't have a college linked yet. Please contact the admin to set up your college profile.
        </p>
      </div>
    );
  }

  const { college, stats, totalStudents, successRate, verifiedCount, departments, batches, totalDrives, recentStudents, placementFunnel, recruiterSpotlight } = data;

  return (
    <div className="max-w-7xl mx-auto flex flex-col xl:flex-row gap-10 py-6 px-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex-1 min-w-0 space-y-12">
        <PageSOPBanner pageKey="collegeDashboard" />
      
      {/* Premium Welcome Header */}
      <Card bordered={false} bodyStyle={{ padding: 0 }} style={{ background: 'linear-gradient(135deg, #1b496d 0%, #153e5e 50%, #0d2e49 100%)', borderRadius: 0 }} className="relative shadow-sm overflow-hidden group">
        <div className="p-8 sm:p-10 relative z-10">
          <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: 'radial-gradient(circle at 80% 50%, white 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-[#34b678]/10 blur-[80px] rounded-full transition-all duration-700" />
          
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="relative shrink-0">
                {college.logo ? (
                  <img src={college.logo.startsWith('http') ? college.logo : `${import.meta.env.VITE_API_DOMAIN}${college.logo}`} alt="" className="w-16 h-16 object-cover border border-white/10" />
                ) : (
                  <div className="w-16 h-16 bg-[#34b678] rounded-none flex items-center justify-center border border-white/10 shrink-0">
                    <GraduationCap className="w-7 h-7 text-white" />
                  </div>
                )}
              </div>
              <div>
                <div className="flex items-center gap-3 mb-2">
                   <Tag style={{ background: 'rgba(52, 182, 120, 0.2)', borderColor: 'rgba(52, 182, 120, 0.3)', color: '#34b678', fontWeight: 'bold', letterSpacing: 1, textTransform: 'uppercase', fontSize: 9, padding: '2px 8px', borderRadius: 0 }}>
                     TPO Dashboard
                   </Tag>
                </div>
                <h2 className="text-2xl font-black text-white tracking-tight m-0">{college.name}</h2>
                <p className="text-xs text-slate-400 font-medium max-w-xl leading-relaxed mt-1 m-0">
                  Manage your institution's placement drives, student verification and results in one place.
                </p>
              </div>
            </div>
            
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button
                type="primary"
                onClick={() => navigate('/college/drives/new')}
                icon={<QrCode size={16} />}
                style={{ borderRadius: 0, backgroundColor: '#34b678', borderColor: '#34b678', height: 44, padding: '0 24px', fontWeight: 'bold', textTransform: 'uppercase', fontSize: 11, letterSpacing: 1 }}
              >
                Launch Drive
              </Button>
              <Button
                ghost
                onClick={() => navigate('/college/students')}
                icon={<Users size={16} />}
                style={{ borderRadius: 0, height: 44, padding: '0 24px', fontWeight: 'bold', textTransform: 'uppercase', fontSize: 11, letterSpacing: 1, borderColor: 'rgba(255,255,255,0.15)', color: '#fff' }}
              >
                Students
              </Button>
              {!noBuy && pack && (pack.canRequest || pack.pending) && (
                <Button
                  ghost
                  disabled={!pack.canRequest}
                  onClick={() => setPackOpen(true)}
                  icon={<Plus size={16} />}
                  style={{ borderRadius: 0, height: 44, padding: '0 24px', fontWeight: 'bold', textTransform: 'uppercase', fontSize: 11, letterSpacing: 1, borderColor: 'rgba(255,255,255,0.15)', color: '#fff' }}
                >
                  {pack.pending ? 'Pack requested' : `Add ${pack.students} students`}
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>
      <Modal open={packOpen} onCancel={() => setPackOpen(false)} onOk={sendPackRequest} confirmLoading={packBusy} okText="Send request" title={`Add ${pack?.students || 250} students`}>
        <p style={{ marginBottom: 8 }}>Each pack adds {pack?.students} students for a year. Price: ₹{pack?.price?.toLocaleString('en-IN')} + 18% GST per pack. You can have up to {pack?.maxPacks} packs.</p>
        <p style={{ marginBottom: 4 }}>How many packs?</p>
        <select value={packN} onChange={e => setPackN(Number(e.target.value))} style={{ border: '1px solid #d9d9d9', padding: '6px 10px', marginBottom: 12 }}>
          {Array.from({ length: Math.max(1, (pack?.maxPacks || 2) - (pack?.havePacks || 0)) }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n} pack{n > 1 ? 's' : ''}: ₹{(n * (pack?.price || 0) * 1.18).toLocaleString('en-IN', { maximumFractionDigits: 2 })} with GST</option>)}
        </select>
        <Input.TextArea value={packNote} onChange={e => setPackNote(e.target.value)} maxLength={300} rows={2} placeholder="Anything we should know (optional)" />
        <p style={{ marginTop: 8, fontSize: 12, color: '#64748b' }}>Our team will contact you within 24 hours with payment details. The students are added once payment is confirmed.</p>
      </Modal>

      {/* Title & Filters Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-6">
        <h2 className="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">TPO Analytics Overview</h2>
        <div className="flex items-center gap-2.5">
          <select
            value={filters.department}
            onChange={e => setFilters(p => ({ ...p, department: e.target.value }))}
            className="w-40 text-[10px] font-bold text-slate-600 border border-slate-200 rounded-none px-3 py-2 bg-white hover:bg-slate-50 focus:ring-1 focus:ring-[#34b678] outline-none cursor-pointer"
          >
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.name} value={d.name}>{d.name}</option>)}
          </select>
          <select
            value={filters.batchYear}
            onChange={e => setFilters(p => ({ ...p, batchYear: e.target.value }))}
            className="w-36 text-[10px] font-bold text-slate-600 border border-slate-200 rounded-none px-3 py-2 bg-white hover:bg-slate-50 focus:ring-1 focus:ring-[#34b678] outline-none cursor-pointer"
          >
            <option value="">All Batches</option>
            {batches.map(b => <option key={b.year} value={b.year}>Batch {b.year}</option>)}
          </select>
          {(filters.department || filters.batchYear) && (
            <button onClick={() => setFilters({ department: '', batchYear: '' })} className="px-3 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 text-[9px] font-bold uppercase tracking-widest transition-colors cursor-pointer rounded-none border border-rose-200">
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Stats - Grid of Gradient Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard icon={Users} label="Total Students" value={totalStudents} bgGradient="from-[#6b62fc] to-[#8d7cff]" />
        <StatCard icon={BookOpen} label="Registered" value={stats.registered} bgGradient="from-[#a855f7] to-[#c084fc]" />
        <StatCard icon={Briefcase} label="Applied" value={stats.applied} bgGradient="from-[#f97316] to-[#fb923c]" />
        <StatCard icon={Clock} label="Interviewing" value={stats.interviewing} bgGradient="from-[#0ea5e9] to-[#38bdf8]" />
        <StatCard icon={CheckCircle2} label="Placed" value={stats.placed} bgGradient="from-[#10b981] to-[#34d399]" />
        <StatCard icon={TrendingUp} label="Success Rate" value={`${successRate}%`} bgGradient="from-[#f43f5e] to-[#fb7185]" />
      </div>

      {(() => {
        const limit = pack?.studentLimit; const used = totalStudents || 0;
        if (!limit || limit >= 100000) return null;
        const pct = (used / limit) * 100;
        if (pct < 70) return null;
        const full = pct >= 100;
        const goQuotes = () => { const el = document.getElementById('plan-quotes'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
        const askCall = async (interest) => {
          try {
            const r = await axios.post(`${API}/college/me/upgrade-call`, { interest }, { headers: { Authorization: `Bearer ${token}` } });
            toast.success(r.data?.msg || 'Request sent');
          } catch (err) { toast.error(err.response?.data?.msg || 'Could not send the request'); }
        };
        const optionClass = 'text-left border border-slate-200 bg-white px-3 py-3 cursor-pointer hover:border-[#1b496d]';
        return (
          <div className={`border px-4 py-4 ${full ? 'border-rose-200 bg-rose-50' : 'border-amber-200 bg-amber-50'}`} role="status">
            <p className="m-0 text-sm font-bold text-slate-800">{full ? 'Your student limit is full' : 'Your student limit is filling up'}: {used} of {limit} students</p>
            <p className="m-0 mt-1 text-xs text-slate-600">{full ? 'New students cannot join or be uploaded until you add more room.' : 'Add room before the last students are turned away.'}{noBuy ? '' : ' Choose what suits your college:'}</p>
            {pack?.waiting > 0 && <p className="m-0 mt-1 text-xs font-bold text-rose-700">{pack.waiting} student{pack.waiting === 1 ? ' is' : 's are'} waiting to join your college.</p>}
            {!noBuy && <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {pack?.canRequest && (
                <button type="button" className={optionClass} onClick={() => setPackOpen(true)}>
                  <span className="block text-sm font-bold text-slate-800">Add a student pack</span>
                  <span className="block text-xs text-slate-500">+{pack.students} students for a year, ₹{Number(pack.price).toLocaleString('en-IN')} + GST. Best for a small gap.</span>
                </button>
              )}
              <button type="button" className={optionClass} onClick={goQuotes}>
                <span className="block text-sm font-bold text-slate-800">Move to a bigger plan</span>
                <span className="block text-xs text-slate-500">More students, reports and drive invites. Get a quote for your principal.</span>
              </button>
              <button type="button" className={optionClass} onClick={() => askCall(pack?.canRequest ? 'unsure' : 'plan')}>
                <span className="block text-sm font-bold text-slate-800">Ask us to call you</span>
                <span className="block text-xs text-slate-500">Not sure which is right? Our team will call within 24 hours.</span>
              </button>
            </div>}
          </div>
        );
      })()}

      {(totalStudents || 0) < 50 && <StudentKit collegeName={college?.name} />}

      {!noBuy && <div id="plan-quotes"><PlanQuotes /></div>}

      {/* Secondary Actions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard icon={QrCode} label="Active Drives" value={totalDrives} bgGradient="from-[#1b496d] to-[#2a73ab]" onClick={() => navigate('/college/drives')} subtext="Manage drives →" />
        <StatCard icon={ShieldCheck} label="Verified Students" value={verifiedCount} bgGradient="from-[#0d7c7f] to-[#12adac]" onClick={() => navigate('/college/verification')} subtext="Verify IDs →" />
        <StatCard icon={Building2} label="Company Matches" value="View List" bgGradient="from-[#b45309] to-[#d97706]" onClick={() => navigate('/college/company-match')} subtext="See who is hiring →" />
      </div>

      {/* Placement Funnel - Sequential Flow Funnel */}
      {placementFunnel && (
        <div className="space-y-4">
          <h3 className="text-[9px] font-bold uppercase tracking-[0.25em] text-slate-400 flex items-center gap-3">
            <span>Placement Funnel Metrics</span>
            <div className="h-[1px] flex-1 bg-slate-200" />
          </h3>
          <div className="flex flex-col lg:flex-row items-stretch gap-4">
            {[
               { label: 'Applications', value: placementFunnel.applicationsSubmitted, bgGradient: 'from-blue-600 to-sky-500', desc: 'Total submissions' },
               { label: 'Shortlisted', value: placementFunnel.shortlistsReceived, bgGradient: 'from-indigo-600 to-purple-500', desc: 'Selected profiles' },
               { label: 'Interviews', value: placementFunnel.interviewsScheduled, bgGradient: 'from-violet-600 to-fuchsia-500', desc: 'Conducted interviews' },
               { label: 'Offers Made', value: placementFunnel.offersMade, bgGradient: 'from-[#10b981] to-[#34d399]', desc: 'Offers accepted' },
               { label: 'Avg. Salary', value: Number(placementFunnel.averagePlacementSalary) > 0 ? `₹${placementFunnel.averagePlacementSalary} LPA` : '—', bgGradient: 'from-[#f97316] to-[#fb923c]', desc: 'Average Package' }
            ].map((metric, i) => (
              <div key={i} className={`flex-1 p-5 rounded-none shadow-sm bg-gradient-to-br ${metric.bgGradient} text-white hover:shadow-md transition-all duration-300 flex flex-col justify-between`}>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/90">{metric.label}</span>
                    <span className="text-xs text-white/40 font-black">0{i+1}</span>
                  </div>
                  <p className="text-xl font-black tracking-tight mt-4 whitespace-nowrap text-white">{metric.value}</p>
                </div>
                <p className="text-[10px] text-white/80 mt-3 font-semibold">{metric.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recruiter Spotlight */}
      {recruiterSpotlight && recruiterSpotlight.length > 0 && (
        <div className="bg-white p-6 border border-slate-200 shadow-sm rounded-none">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center gap-2">
            <Building2 size={14} className="text-[#34b678]" /> Companies Engaging With Your Students
          </h3>
          <div className="flex flex-wrap gap-2.5">
            {recruiterSpotlight.map(r => (
              <div key={r._id || r.companyName} className="flex items-center gap-2 px-3 py-1.5 bg-slate-100/60 text-slate-700 text-xs font-medium">
                <span className="font-bold">{r.companyName || 'Unknown Company'}</span>
                <span className="text-[10px] text-slate-400 font-semibold">• {r.applicationCount} applications</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Department & Batch Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* By Department */}
        <div className="bg-white p-6 border border-slate-200 shadow-sm rounded-none">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-6 flex items-center gap-2">
            <BarChart2 size={14} className="text-[#34b678]" /> Students By Department
          </h3>
          {departments.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-4">No department data yet</p>
          ) : (
            <div className="space-y-4">
              {departments.map(dept => (
                <div key={dept.name} className="flex items-center justify-between group">
                  <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">{dept.name}</span>
                  <div className="flex items-center gap-4 w-1/2">
                    <div className="flex-1 h-1.5 bg-slate-100 overflow-hidden rounded-none">
                      <div
                        className="h-full bg-[#34b678] transition-all duration-1000 group-hover:opacity-80 rounded-none"
                        style={{ width: `${totalStudents > 0 ? (dept.count / totalStudents) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-xs font-black text-slate-500 w-8 text-right">{dept.count}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* By Batch Year */}
        <div className="bg-white p-6 border border-slate-200 shadow-sm rounded-none">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-6 flex items-center gap-2">
            <Award size={14} className="text-blue-500" /> By Batch Year
          </h3>
          {batches.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-4">No batch data yet</p>
          ) : (
            <div className="space-y-4">
              {batches.map(batch => (
                <div key={batch.year} className="flex items-center justify-between group">
                  <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Batch {batch.year}</span>
                  <div className="flex items-center gap-4 w-1/2">
                    <div className="flex-1 h-1.5 bg-slate-100 overflow-hidden rounded-none">
                      <div
                        className="h-full bg-blue-500 transition-all duration-1000 group-hover:opacity-80 rounded-none"
                        style={{ width: `${totalStudents > 0 ? (batch.count / totalStudents) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-xs font-black text-slate-500 w-8 text-right">{batch.count}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <MilestonesCard token={token} />

      {/* Recent Students */}
      <div className="bg-white p-6 border border-slate-200 shadow-sm rounded-none">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
            <UserCheck size={14} className="text-[#34b678]" /> Recent Registrations
          </h3>
          <button onClick={() => navigate('/college/students')} className="text-xs font-bold text-[#34b678] hover:text-[#2da36a] flex items-center gap-1 cursor-pointer border-none bg-transparent">
            View All <ArrowRight size={12} />
          </button>
        </div>
        {recentStudents.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-4">No students registered yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left py-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Student</th>
                  <th className="text-left py-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Department</th>
                  <th className="text-left py-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Status</th>
                  <th className="text-left py-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Registered</th>
                </tr>
              </thead>
              <tbody>
                {recentStudents.map(s => (
                  <tr key={s._id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors cursor-pointer" onClick={() => navigate(`/college/students/${s._id}`)}>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-emerald-50 flex items-center justify-center text-emerald-600 font-bold text-xs border border-emerald-100/50">
                          {s.user?.name?.[0]?.toUpperCase() || '?'}
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 text-xs">{s.user?.name || 'Unknown'}</p>
                          <p className="text-[10px] text-slate-400">{s.user?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 font-medium">{s.department || '—'}</td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                        s.placementStatus === 'placed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                        s.placementStatus === 'interviewing' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
                        s.placementStatus === 'applied' ? 'bg-amber-50 text-amber-700 border border-amber-100' :
                        s.placementStatus === 'active' ? 'bg-purple-50 text-purple-700 border border-purple-100' :
                        'bg-slate-50 text-slate-600 border border-slate-100'
                      }`}>
                        {s.placementStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-400">{new Date(s.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};

export default CollegeDashboard;
