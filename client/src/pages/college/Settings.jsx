import { COLLEGE_TYPES } from '../../data/collegeTypes';
import React, { useState, useEffect } from 'react';
import PageSOPBanner from '@/components/common/PageSOPBanner';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'sonner';
import { Building2, ShieldCheck, Upload, FileText, CheckCircle2, AlertCircle, Clock, Save, GraduationCap, Plus, X } from 'lucide-react';
import PushSettings from '../../components/notifications/PushSettings';
import { Button } from '@/components/ui/button';

const API = import.meta.env.VITE_API_BASE_URL;

const antInputClass = "w-full h-9 px-3 text-xs bg-white border border-[#d9d9d9] rounded-none outline-none hover:border-[#39c884] focus:border-[#39c884] focus:shadow-[0_0_0_2px_rgba(57,200,132,0.2)] transition-all placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed mt-1";

const CollegeSettings = () => {
  const auth = useAuth();
  const token = auth?.token || localStorage.getItem('token');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [proofFile, setProofFile] = useState(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [newDept, setNewDept] = useState({ name: '', code: '' });
  const [savingDepts, setSavingDepts] = useState(false);

  const [form, setForm] = useState({
    name: '',
    code: '',
    university: '',
    location: '',
    principalName: '',
    principalEmail: '',
    collegeEmail: '',
    collegePhone: '',
    additionalReportRecipients: '',
    reportFormat: 'standard'
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await axios.get(`${API}/college/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProfile(res.data);
      setForm({
        name: res.data.name || '',
        code: res.data.code || '',
        university: res.data.university || '',
        location: res.data.location || '',
        principalName: res.data.principalName || '',
        principalEmail: res.data.principalEmail || '',
        collegeEmail: res.data.collegeEmail || '',
        collegePhone: res.data.collegePhone || '',
        additionalReportRecipients: (res.data.additionalReportRecipients || []).join(', '),
        reportFormat: res.data.reportFormat || 'standard'
      });
      setDepartments(res.data.departments || []);
    } catch (err) {
      toast.error('Failed to load college profile');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        additionalReportRecipients: form.additionalReportRecipients.split(',').map(e => e.trim()).filter(Boolean)
      };
      const res = await axios.put(`${API}/college/profile`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('College details updated successfully!');
      setProfile(res.data);
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const addDepartment = () => {
    const name = newDept.name.trim();
    const code = newDept.code.trim().toUpperCase();
    if (!name || !code) return toast.error('Enter both department name and code');
    if (departments.some(d => d.code === code)) return toast.error('A department with this code already exists');
    setDepartments(prev => [...prev, { name, code }]);
    setNewDept({ name: '', code: '' });
  };

  const removeDepartment = (code) => {
    setDepartments(prev => prev.filter(d => d.code !== code));
  };

  const saveDepartments = async () => {
    setSavingDepts(true);
    try {
      const res = await axios.put(`${API}/college/profile`, { departments }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProfile(res.data);
      setDepartments(res.data.departments || []);
      toast.success('Departments updated successfully!');
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Failed to update departments');
    } finally {
      setSavingDepts(false);
    }
  };

  const handleUploadProof = async () => {
    if (!proofFile) return toast.error('Please select an authorization document or AICTE/College proof');
    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append('proof', proofFile);
      const res = await axios.post(`${API}/college/proof-upload`, fd, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
      });
      toast.success('Proof document uploaded successfully!');
      fetchProfile();
      setProofFile(null);
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Failed to upload proof document');
    } finally {
      setUploadingProof(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin w-8 h-8 border-3 border-[#39c884] border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl animate-in fade-in slide-in-from-bottom-4 duration-700">
      <PageSOPBanner pageKey="collegeSettings" />
      <div>
        <h1 className="text-lg font-semibold text-slate-900 tracking-tight flex items-center gap-2">
          <Building2 size={18} className="text-[#39c884]" /> College Profile & Verification Settings
        </h1>
        <p className="text-xs text-slate-500 font-medium mt-1">
          Manage your institution details, upload verification proofs, and principal information.
        </p>
      </div>

      <PushSettings />

      {/* Verification Banner */}
      <div className={`p-5 rounded-none border flex items-start justify-between gap-4 shadow-sm ${
        profile?.verificationStatus === 'verified' ? 'bg-emerald-50/50 border-emerald-100 text-emerald-900' :
        profile?.verificationStatus === 'rejected' ? 'bg-rose-50/50 border-rose-100 text-rose-900' :
        'bg-amber-50/50 border-amber-100 text-amber-900'
      }`}>
        <div className="flex items-start gap-3">
          {profile?.verificationStatus === 'verified' ? (
            <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
          ) : profile?.verificationStatus === 'rejected' ? (
            <AlertCircle size={22} className="text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <Clock size={22} className="text-amber-600 shrink-0 mt-0.5" />
          )}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider">
              Status: {profile?.verificationStatus === 'verified' ? 'Verified Institution' :
                       profile?.verificationStatus === 'rejected' ? 'Verification Rejected' :
                       'Pending Verification'}
            </h3>
            <p className="text-xs mt-1 font-normal opacity-90 leading-relaxed">
              {profile?.verificationStatus === 'verified'
                ? 'Your college is officially verified. You have full access to campus drives and student management.'
                : profile?.verificationStatus === 'rejected'
                ? 'Your proof document was rejected. Please upload an official AICTE letter, College Principal authorization, or valid ID.'
                : 'Upload your college authorization document below so our Platform Admin can review and approve your account.'}
            </p>
          </div>
        </div>
      </div>

      {/* Proof Document Upload Card */}
      <div className="bg-white rounded-none border border-[#e8e8e8] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <ShieldCheck size={18} className="text-[#39c884]" />
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Verification Document Proof</h3>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          To prove authenticity, upload one official document: your university affiliation letter, UGC (2f or 12B) or AICTE approval, college registration certificate, or a letter from the Principal on the college letterhead. We usually verify within 2 working days. Prefer to talk first? Raise a ticket in Help & Support and our team will call you.
        </p>

        {profile?.proofDocumentUrl && (
          <div className="p-3 bg-slate-50 rounded-none border border-[#e8e8e8] flex items-center justify-between text-xs font-medium text-slate-700">
            <span className="flex items-center gap-2">
              <FileText size={16} className="text-[#39c884]" /> Document uploaded (`{profile.proofDocumentUrl.split('/').pop()}`)
            </span>
            <a
              href={profile.proofDocumentUrl.startsWith('http') ? profile.proofDocumentUrl : `${import.meta.env.VITE_API_DOMAIN}${profile.proofDocumentUrl}`}
              target="_blank"
              rel="noreferrer"
              className="text-[#39c884] hover:text-[#2ea86e] hover:underline font-bold"
            >
              View Document →
            </a>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <input
            type="file"
            accept=".pdf,.jpg,.png,.jpeg"
            onChange={e => setProofFile(e.target.files[0])}
            className="text-xs flex-1 w-full p-2 border border-[#d9d9d9] rounded-none bg-slate-50 font-normal text-slate-600 outline-none"
          />
          <Button
            onClick={handleUploadProof}
            disabled={uploadingProof || !proofFile}
            className="w-full sm:w-auto rounded bg-[#39c884] hover:bg-[#2ea86e] text-white text-xs font-medium gap-1 px-5 h-9 border-none cursor-pointer"
          >
            <Upload size={14} /> {uploadingProof ? 'Uploading...' : 'Upload Proof'}
          </Button>
        </div>
      </div>

      {/* Departments Card */}
      <div className="bg-white rounded-none border border-[#e8e8e8] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <GraduationCap size={18} className="text-[#39c884]" />
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Departments / Courses</h3>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          These departments appear as course options when students register, campus drives are created, and when filtering the student list.
        </p>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">Quick start: what kind of college are you?</p>
          <div className="flex flex-wrap gap-2">
            {COLLEGE_TYPES.map(t => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  if (departments.length && !window.confirm(`Replace your current list with the ${t.label} list? You can still add or remove courses, and nothing is saved until you press Save Departments.`)) return;
                  setDepartments(t.departments);
                }}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:border-[#39c884] hover:text-[#39c884] cursor-pointer"
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {departments.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No departments added yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {departments.map(d => (
              <span key={d.code} className="inline-flex items-center gap-2 pl-3 pr-2 py-1 bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 rounded-none">
                {d.name} <span className="text-slate-400">({d.code})</span>
                <button
                  type="button"
                  onClick={() => removeDepartment(d.code)}
                  className="text-slate-400 hover:text-red-600 transition-colors border-none bg-transparent cursor-pointer"
                  title="Remove department"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <input
            value={newDept.name}
            onChange={e => setNewDept(p => ({ ...p, name: e.target.value }))}
            placeholder="Department name (e.g. Computer Science)"
            className={antInputClass.replace('mt-1', '')}
          />
          <input
            value={newDept.code}
            onChange={e => setNewDept(p => ({ ...p, code: e.target.value.toUpperCase() }))}
            placeholder="Code (e.g. CS)"
            className={antInputClass.replace('mt-1', '') + " uppercase sm:w-32"}
          />
          <Button type="button" variant="outline" onClick={addDepartment} className="rounded border border-[#d9d9d9] hover:text-[#39c884] hover:border-[#39c884] hover:bg-white text-xs font-medium gap-1 shrink-0 h-9 px-4 cursor-pointer">
            <Plus size={14} /> Add
          </Button>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="button"
            onClick={saveDepartments}
            disabled={savingDepts}
            className="rounded bg-[#39c884] hover:bg-[#2ea86e] text-white text-xs font-medium gap-2 px-6 h-9 border-none cursor-pointer"
          >
            <Save size={14} /> {savingDepts ? 'Saving...' : 'Save Departments'}
          </Button>
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleUpdateProfile} className="bg-white rounded-none border border-[#e8e8e8] p-6 shadow-sm space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Institution & Principal Details</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">College Name *</label>
            <input
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              required
              className={antInputClass}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">College Code (e.g. SKCT) *</label>
            <input
              value={form.code}
              onChange={e => setForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
              required
              className={antInputClass + " uppercase"}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Affiliated University</label>
            <input
              value={form.university}
              onChange={e => setForm(p => ({ ...p, university: e.target.value }))}
              placeholder="e.g. Anna University"
              className={antInputClass}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Location (City / State)</label>
            <input
              value={form.location}
              onChange={e => setForm(p => ({ ...p, location: e.target.value }))}
              placeholder="e.g. Coimbatore, Tamil Nadu"
              className={antInputClass}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Principal Name</label>
            <input
              value={form.principalName}
              onChange={e => setForm(p => ({ ...p, principalName: e.target.value }))}
              placeholder="Dr. K. Sundar"
              className={antInputClass}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Principal Email (for Reports)</label>
            <input
              type="email"
              value={form.principalEmail}
              onChange={e => setForm(p => ({ ...p, principalEmail: e.target.value }))}
              placeholder="principal@yourcollege.edu"
              className={antInputClass}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">College Email</label>
            <input
              type="email"
              value={form.collegeEmail}
              onChange={e => setForm(p => ({ ...p, collegeEmail: e.target.value }))}
              placeholder="office@yourcollege.edu"
              className={antInputClass}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">College Phone</label>
            <input
              value={form.collegePhone}
              onChange={e => setForm(p => ({ ...p, collegePhone: e.target.value }))}
              placeholder="e.g. 044-12345678"
              className={antInputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Additional Report Recipients (comma-separated emails)</label>
            <input
              value={form.additionalReportRecipients}
              onChange={e => setForm(p => ({ ...p, additionalReportRecipients: e.target.value }))}
              placeholder="placement.head@yourcollege.edu, management@yourcollege.edu"
              className={antInputClass}
            />
            <p className="text-[10px] text-slate-400 mt-1">Placement reports are emailed to the Principal Email and everyone listed here.</p>
          </div>
          <div className="md:col-span-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Report format</label>
            <div className="mt-1 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Report format">
              {[['standard', 'Standard (PDF)'], ['naac', 'NAAC-format (Excel)'], ['both', 'Both']].map(([key, label]) => (
                <button key={key} type="button" role="radio" aria-checked={form.reportFormat === key}
                  onClick={() => setForm(p => ({ ...p, reportFormat: key }))}
                  className={`h-10 rounded-lg border text-xs font-bold ${form.reportFormat === key ? 'border-[#39c884] bg-emerald-50 text-slate-800' : 'border-slate-200 bg-white text-slate-500'}`}>
                  {label}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Used when a report is made and emailed. Paid colleges get reports on a schedule.</p>
          </div>
        </div>

        <div className="flex justify-end pt-3">
          <Button
            type="submit"
            disabled={saving}
            className="rounded bg-[#39c884] hover:bg-[#2ea86e] text-white text-xs font-medium gap-2 px-6 h-9 border-none cursor-pointer"
          >
            <Save size={14} /> {saving ? 'Saving...' : 'Save Profile Details'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default CollegeSettings;
