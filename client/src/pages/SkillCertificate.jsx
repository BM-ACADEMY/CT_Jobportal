import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Loader2, Printer, Download, Copy, Linkedin, MessageCircle, BadgeCheck } from 'lucide-react';
import SEOHead from '../components/seo/SEOHead';

const API = import.meta.env.VITE_API_BASE_URL;
const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const GREEN = '#20AF77';
const NAVY = '#091C3D';

const certName = (c) => `${c.skill} Skill Test (${c.band})`;
const certUrl = (c) => `${window.location.origin}/skill-certificate/${c.code}`;
const caption = (c) => `I passed the ${c.skill} skill test on Velaivaaipu (${c.band}). Check my certificate: ${certUrl(c)}\n\nTake a free skill test: ${window.location.origin}/free-assessment`;

const linkedInUrl = (c) => {
  const d = c.issuedOn ? new Date(c.issuedOn) : new Date();
  const q = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: certName(c),
    organizationName: 'Velaivaaipu',
    issueYear: String(d.getFullYear()),
    issueMonth: String(d.getMonth() + 1),
    certUrl: certUrl(c),
    certId: c.code,
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
};

// Draws a 1200x627 picture (the size LinkedIn and Instagram posts like) and downloads it.
const downloadImage = (c) => {
  const cv = document.createElement('canvas');
  cv.width = 1200; cv.height = 627;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1200, 627);
  g.strokeStyle = GREEN; g.lineWidth = 14; g.strokeRect(24, 24, 1152, 579);
  g.strokeStyle = NAVY; g.lineWidth = 2; g.strokeRect(44, 44, 1112, 539);
  g.textAlign = 'center';
  g.fillStyle = GREEN; g.font = 'bold 26px system-ui, sans-serif'; g.fillText('V E L A I V A A I P U', 600, 112);
  g.fillStyle = NAVY; g.font = 'bold 46px system-ui, sans-serif'; g.fillText('Skill Test Certificate', 600, 178);
  g.fillStyle = '#475569'; g.font = '26px system-ui, sans-serif'; g.fillText('This certifies that', 600, 244);
  g.fillStyle = '#0f172a'; g.font = 'bold 64px system-ui, sans-serif'; g.fillText(c.name || 'Candidate', 600, 322);
  g.fillStyle = '#475569'; g.font = '26px system-ui, sans-serif'; g.fillText('passed the skill test in', 600, 378);
  g.fillStyle = NAVY; g.font = 'bold 44px system-ui, sans-serif'; g.fillText(c.skill, 600, 440);
  g.fillStyle = GREEN; g.font = 'bold 30px system-ui, sans-serif'; g.fillText(c.band, 600, 488);
  g.fillStyle = '#64748b'; g.font = '20px system-ui, sans-serif';
  g.fillText(`${fmt(c.issuedOn)}   ·   ID ${c.code}   ·   Verify at velaivaaipu.in/skill-certificate/${c.code}`, 600, 552);
  cv.toBlob((blob) => {
    if (!blob) return toast.error('Could not make the picture');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `velaivaaipu-${c.code}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
};

const copy = async (text) => {
  try { await navigator.clipboard.writeText(text); toast.success('Copied'); }
  catch { toast.error('Could not copy. Select the text and copy it.'); }
};

const btn = 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-sm font-bold border cursor-pointer';

// /skill-certificate/:code - public. Anyone with the link can check it (it shows the name, skill, band and date only).
const SkillCertificate = () => {
  const { code } = useParams();
  const [state, setState] = useState({ loading: true, cert: null });

  useEffect(() => {
    setState({ loading: true, cert: null });
    axios.get(`${API}/certificates/skill/${encodeURIComponent(code)}`)
      .then((r) => setState({ loading: false, cert: r.data?.valid ? r.data.certificate : null }))
      .catch(() => setState({ loading: false, cert: null }));
  }, [code]);

  const { loading, cert } = state;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <SEOHead title="Skill test certificate | Velaivaaipu" description="Skill test certificate on Velaivaaipu." path={`/skill-certificate/${code}`} robots="noindex, nofollow" />
      <style>{`@media print { .no-print { display: none !important; } body { background: #fff !important; } .cert-sheet { box-shadow: none !important; } }`}</style>
      {loading ? (
        <div className="flex justify-center py-24"><Loader2 className="animate-spin text-emerald-600" /></div>
      ) : !cert ? (
        <div className="max-w-md mx-auto text-center bg-white rounded-2xl border border-slate-200 p-8">
          <h1 className="text-xl font-bold text-slate-900 m-0">Certificate not found</h1>
          <p className="text-sm text-slate-500 mt-2">We could not find a certificate with this code. Check the code and try again.</p>
          <Link to="/" className="inline-block mt-4 text-sm font-bold text-emerald-700 hover:underline">Go to Velaivaaipu</Link>
        </div>
      ) : (
        <>
          <div className="cert-sheet max-w-3xl mx-auto bg-white border-8 border-double border-emerald-600/80 rounded-md shadow-lg px-6 py-10 md:px-16 text-center">
            <p className="text-xs font-bold tracking-[0.3em] uppercase text-emerald-700 m-0">Velaivaaipu</p>
            <h1 className="text-3xl md:text-4xl font-bold text-[#091C3D] mt-3 mb-8">Skill Test Certificate</h1>
            <p className="text-slate-600 m-0">This certifies that</p>
            <p className="text-3xl md:text-4xl font-bold text-slate-900 my-3 break-words">{cert.name || 'The candidate'}</p>
            <p className="text-slate-600 m-0">passed the skill test in</p>
            <p className="text-2xl md:text-3xl font-bold text-[#091C3D] mt-2 mb-3">{cert.skill}</p>
            <p className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700 bg-emerald-50 rounded-full px-3 py-1 m-0"><BadgeCheck size={16} /> {cert.band}</p>
            <div className="mt-8 pt-5 border-t border-slate-200 text-xs text-slate-500 space-y-1">
              {cert.issuedOn && <p className="m-0">Date: <strong className="text-slate-700">{fmt(cert.issuedOn)}</strong></p>}
              <p className="m-0">Certificate ID: <span className="font-mono font-bold text-slate-800">{cert.code}</span></p>
              <p className="m-0">This records a passed online skill test on Velaivaaipu. It is not a degree or a qualification, and the test was not invigilated.</p>
            </div>
          </div>

          <div className="no-print max-w-3xl mx-auto mt-5 flex flex-wrap gap-2 justify-center">
            <a href={linkedInUrl(cert)} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#0A66C2] text-white border-transparent`}><Linkedin size={16} /> Add to LinkedIn</a>
            <a href={`https://wa.me/?text=${encodeURIComponent(caption(cert))}`} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#25D366] text-white border-transparent`}><MessageCircle size={16} /> Share on WhatsApp</a>
            <button type="button" onClick={() => copy(caption(cert))} className={`${btn} bg-white text-slate-700 border-slate-300`}><Copy size={16} /> Copy post text</button>
            <button type="button" onClick={() => downloadImage(cert)} className={`${btn} bg-white text-slate-700 border-slate-300`}><Download size={16} /> Download picture</button>
            <button type="button" onClick={() => window.print()} className={`${btn} bg-white text-slate-700 border-slate-300`}><Printer size={16} /> Print / PDF</button>
          </div>
          <p className="no-print max-w-3xl mx-auto mt-4 text-center text-xs text-slate-500">
            On LinkedIn the form opens already filled in; check it and press Save. <Link to="/free-assessment" className="font-bold text-emerald-700 hover:underline">Take another free skill test</Link>
          </p>
        </>
      )}
    </div>
  );
};

export default SkillCertificate;
