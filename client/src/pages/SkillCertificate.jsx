import React, { useEffect, useState } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
// lucide-react 1.x has no brand icons (no Linkedin), so the LinkedIn button uses the share icon.
import { Loader2, Printer, Download, Copy, Share2, MessageCircle, Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import SEOHead from '../components/seo/SEOHead';
import { TEXT, SKILL_TA, TAMIL_APPROVED } from '../data/certificateText';

const API = import.meta.env.VITE_API_BASE_URL;
const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const GREEN = '#20AF77';
const NAVY = '#091C3D';
// Each industry gets its own accent colour and icon (24x24 paths, drawn as strokes). Unknown industries use the brand green.
const THEMES = {
  'Office, IT and finance': { accent: '#1D4ED8', icon: 'M3 5h18v11H3z M8 20h8 M12 16v4' },
  'Sales, retail and customer service': { accent: '#C2410C', icon: 'M5 8h14l-1 12H6z M9 8a3 3 0 0 1 6 0' },
  Healthcare: { accent: '#0F766E', icon: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
  Hospitality: { accent: '#9D174D', icon: 'M4 17h16 M6 17a6 6 0 0 1 12 0 M12 8V6 M10 6h4' },
  'Logistics and warehouse': { accent: '#0369A1', icon: 'M2 7h11v9H2z M13 10h5l3 3v3h-8z M7 18.5a1.5 1.5 0 1 0 0.01 0 M17 18.5a1.5 1.5 0 1 0 0.01 0' },
  'Manufacturing and safety': { accent: '#475569', icon: 'M3 20V10l6 4V10l6 4V6h3v14z' },
  Education: { accent: '#6D28D9', icon: 'M2 9l10-5 10 5-10 5z M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5' },
  Construction: { accent: '#B45309', icon: 'M3 17h18 M5 17a7 7 0 0 1 14 0 M12 6v5' },
};
const themeOf = (c) => THEMES[c?.industry] || { accent: GREEN, icon: 'M5 12l5 5 9-11' };
const PAPER = '#FFFEFA';
const GOLD = '#B8860B';
const GOLD_LIGHT = '#F5D76E';
const isTop = (c) => c?.band === 'Distinction';
const photoUrl = (c) => (!c?.photo ? '' : c.photo.startsWith('http') ? c.photo : `${import.meta.env.VITE_API_DOMAIN}${c.photo}`);
const SERIF = "Georgia, 'Times New Roman', 'Noto Serif Tamil', 'Noto Sans Tamil', 'Nirmala UI', Latha, serif";

const skillIn = (c, lang) => (lang === 'ta' ? SKILL_TA[c.skillKey] || c.skill : c.skill);
const certName = (c) => `${c.skill} Skill Test (${c.band})`;
const certUrl = (c, lang) => `${window.location.origin}/skill-certificate/${c.code}${lang === 'ta' ? '?lang=ta' : ''}`;
const caption = (c, lang) => `I passed the ${c.skill} skill test on Velaivaaipu (${c.band}). Check my certificate: ${certUrl(c, lang)}\n\nTake a free skill test: ${window.location.origin}/free-assessment`;

const linkedInUrl = (c) => {
  const d = c.issuedOn ? new Date(c.issuedOn) : new Date();
  const q = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: certName(c),
    organizationName: 'Velaivaaipu',
    issueYear: String(d.getFullYear()),
    issueMonth: String(d.getMonth() + 1),
    certUrl: certUrl(c, 'en'),
    certId: c.code,
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
};

const loadImage = (src, cors) => new Promise((resolve) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });

// Draws a 1200x627 picture (the size LinkedIn and Instagram posts like) and downloads it.
const downloadImage = async (c, lang) => {
  const t = TEXT[lang];
  const th = themeOf(c);
  const logo = await loadImage('/velaivaaipu-mark.png');
  const photo = photoUrl(c) ? await loadImage(photoUrl(c), true) : null; // skipped quietly if it cannot load
  const top = isTop(c);
  const cv = document.createElement('canvas');
  cv.width = 1200; cv.height = 627;
  const g = cv.getContext('2d');
  const sans = "system-ui, -apple-system, 'Segoe UI', 'Noto Sans Tamil', sans-serif";
  g.fillStyle = PAPER; g.fillRect(0, 0, 1200, 627);
  g.strokeStyle = NAVY; g.lineWidth = 8; g.strokeRect(20, 20, 1160, 587);
  g.strokeStyle = top ? GOLD : th.accent; g.lineWidth = top ? 4 : 2; g.strokeRect(38, 38, 1124, 551);
  if (top) { const gr = g.createLinearGradient(38, 0, 1162, 0); gr.addColorStop(0, GOLD); gr.addColorStop(0.5, GOLD_LIGHT); gr.addColorStop(1, GOLD); g.fillStyle = gr; } else g.fillStyle = th.accent;
  g.fillRect(38, 38, 1124, 10);
  // header: logo left, label right
  if (logo) g.drawImage(logo, 70, 66, 92, Math.round(92 * logo.height / logo.width));
  g.textAlign = 'right'; g.fillStyle = top ? GOLD : th.accent; g.font = `bold 20px ${sans}`; g.fillText(top ? 'T O P   P E R F O R M E R   ·   V E R I F I E D' : 'V E R I F I E D   S K I L L   C E R T I F I C A T E', 1130, 98);
  g.textAlign = 'center';
  g.fillStyle = NAVY; g.font = `bold 34px ${SERIF}`; g.fillText(t.title, 600, 172);
  g.fillStyle = '#475569'; g.font = `italic 24px ${SERIF}`; g.fillText(t.certify, 600, 220);
  g.fillStyle = '#0f172a'; g.font = `bold 70px ${SERIF}`; g.fillText(c.name || t.candidate, 600, 300);
  g.fillStyle = th.accent; g.fillRect(360, 318, 480, 3);
  g.fillStyle = '#475569'; g.font = `italic 24px ${SERIF}`; g.fillText(t.passed, 600, 362);
  g.fillStyle = NAVY; g.font = `bold 50px ${SERIF}`; g.fillText(skillIn(c, lang), 600, 424);
  // band pill
  const band = `${t.bands[c.band] || c.band}`.toUpperCase();
  g.font = `bold 24px ${sans}`;
  const pw = g.measureText(band).width + 56;
  g.fillStyle = th.accent;
  g.beginPath(); g.roundRect ? g.roundRect(600 - pw / 2, 442, pw, 42, 21) : g.rect(600 - pw / 2, 442, pw, 42); g.fill();
  g.fillStyle = '#ffffff'; g.fillText(band, 600, 471);
  // themed icon badge (left) and seal (right)
  g.beginPath(); g.arc(150, 330, 62, 0, Math.PI * 2); g.fillStyle = th.accent; g.fill();
  g.save(); g.translate(150 - 36, 330 - 36); g.scale(3, 3);
  g.strokeStyle = '#ffffff'; g.lineWidth = 1.7; g.lineCap = 'round'; g.lineJoin = 'round';
  g.stroke(new Path2D(th.icon)); g.restore();
  if (photo) {
    // candidate photo, round, cropped to fill
    g.save(); g.beginPath(); g.arc(1050, 330, 66, 0, Math.PI * 2); g.clip();
    const s = Math.min(photo.width, photo.height);
    g.drawImage(photo, (photo.width - s) / 2, (photo.height - s) / 2, s, s, 984, 264, 132, 132); g.restore();
    g.beginPath(); g.arc(1050, 330, 66, 0, Math.PI * 2); g.strokeStyle = top ? GOLD : th.accent; g.lineWidth = 6; g.stroke();
    g.beginPath(); g.arc(1100, 384, 20, 0, Math.PI * 2); g.fillStyle = NAVY; g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(1091, 384); g.lineTo(1098, 391); g.lineTo(1110, 376); g.stroke();
  } else {
    g.beginPath(); g.arc(1050, 330, 66, 0, Math.PI * 2); g.fillStyle = top ? GOLD : NAVY; g.fill();
    g.beginPath(); g.arc(1050, 330, 56, 0, Math.PI * 2); g.strokeStyle = top ? GOLD_LIGHT : th.accent; g.lineWidth = 4; g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(1026, 332); g.lineTo(1044, 350); g.lineTo(1076, 310); g.stroke();
  }
  if (top) {
    // gold ribbon under the seal
    g.fillStyle = GOLD; g.beginPath(); g.moveTo(1010, 396); g.lineTo(1090, 396); g.lineTo(1090, 446); g.lineTo(1050, 428); g.lineTo(1010, 446); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.font = `bold 11px ${sans}`; g.fillText('DISTINCTION', 1050, 416);
  }
  // small print
  g.fillStyle = '#64748b'; g.font = `17px ${SERIF}`;
  g.fillText(`${t.issued}: ${fmt(c.issuedOn)}   ·   ${t.id}: ${c.code}`, 600, 508);
  // call to action band
  g.fillStyle = NAVY; g.fillRect(38, 522, 1124, 67);
  g.fillStyle = '#ffffff'; g.font = `bold 27px ${sans}`;
  g.fillText('Want your own certificate?  Take a free skill test', 600, 554);
  g.fillStyle = '#9FE1CB'; g.font = `bold 19px ${sans}`;
  g.fillText(`${window.location.host}/free-assessment`, 600, 580);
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
  const [params, setParams] = useSearchParams();
  const lang = TAMIL_APPROVED && params.get('lang') === 'ta' ? 'ta' : 'en';
  const t = TEXT[lang];
  const pickLang = (l) => setParams(l === 'ta' ? { lang: 'ta' } : {}, { replace: true });
  const [state, setState] = useState({ loading: true, cert: null });
  const { user } = useAuth();
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    setState({ loading: true, cert: null });
    axios.get(`${API}/certificates/skill/${encodeURIComponent(code)}`)
      .then((r) => setState({ loading: false, cert: r.data?.valid ? r.data.certificate : null }))
      .catch(() => setState({ loading: false, cert: null }));
  }, [code]);

  const { loading, cert } = state;
  const theme = themeOf(cert);
  const top = isTop(cert);
  const accent = top ? GOLD : theme.accent;
  const togglePhoto = async () => {
    setPhotoBusy(true);
    try {
      const show = !cert.photo;
      await axios.put(`${API}/skill-tests/certificate-photo`, { skill: cert.skillKey, show });
      // reload to get the photo (or lack of it) the same way the public sees it
      const r = await axios.get(`${API}/certificates/skill/${encodeURIComponent(code)}`);
      setState({ loading: false, cert: r.data?.valid ? r.data.certificate : cert });
      toast.success(show ? 'Your photo is now shown' : 'Your photo is hidden');
    } catch { toast.error('Could not change this. Please log in as the owner of this certificate.'); }
    setPhotoBusy(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <SEOHead title="Skill test certificate | Velaivaaipu" description="Skill test certificate on Velaivaaipu." path={`/skill-certificate/${code}`} robots="noindex, nofollow" />
      <style>{`@media print { @page { size: A4 landscape; margin: 10mm; } .no-print { display: none !important; } body { background: #fff !important; } .cert-sheet { box-shadow: none !important; } }`}</style>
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
          {TAMIL_APPROVED && <div className="no-print max-w-4xl mx-auto mb-3 flex justify-end gap-1" role="group" aria-label="Language">
            {[['en', 'English'], ['ta', 'தமிழ்']].map(([l, label]) => (
              <button key={l} type="button" onClick={() => pickLang(l)} aria-pressed={lang === l}
                className={`h-8 px-3 rounded-lg text-sm font-bold border cursor-pointer ${lang === l ? 'bg-[#091C3D] text-white border-transparent' : 'bg-white text-slate-700 border-slate-300'}`}>{label}</button>
            ))}
          </div>}
          <div className="cert-sheet max-w-4xl mx-auto shadow-lg" style={{ background: PAPER, border: `5px solid ${NAVY}`, padding: 8, fontFamily: SERIF }}>
            <div style={{ border: `1.5px solid ${accent}`, borderTop: `8px solid ${accent}` }} className="px-5 py-8 md:px-14 md:py-12 text-center relative">
              {top && <p className="absolute top-3 right-3 m-0 px-2.5 py-1 rounded-full text-[10px] md:text-xs font-bold tracking-widest text-white" style={{ background: GOLD }}>TOP PERFORMER</p>}
              <img src="/velaivaaipu-mark.png" alt="Velaivaaipu" className="mx-auto h-10 md:h-12 w-auto" />
              <h1 className="mt-4 mb-0 text-xl md:text-3xl font-bold tracking-wide" style={{ color: NAVY }}>{t.title}</h1>
              <div className="mx-auto mt-2 mb-4 h-0.5 w-24" style={{ background: theme.accent }} />
              <p className="mt-4 mb-1 italic text-slate-600 text-sm md:text-base">{t.certify}</p>
              <p className="m-0 text-3xl md:text-5xl font-bold break-words" style={{ color: '#0f172a' }}>{cert.name || t.candidate}</p>
              <div className="mx-auto mt-2 mb-3 h-0.5 w-3/4 max-w-md" style={{ background: theme.accent }} />
              <p className="mt-3 mb-1 italic text-slate-600 text-sm md:text-base">{t.passed}</p>
              <p className="m-0 text-2xl md:text-4xl font-bold" style={{ color: NAVY }}>{skillIn(cert, lang)}</p>
              <p className="mt-3 mb-0 text-base md:text-xl font-bold" style={{ color: accent }}>{t.performance}: {t.bands[cert.band] || cert.band}</p>

              <div className="mt-8 flex items-end justify-between gap-3 text-left text-xs md:text-sm text-slate-600">
                <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
                  <circle cx="32" cy="32" r="31" fill={theme.accent} />
                  <g transform="translate(16 16) scale(1.333)" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={theme.icon} /></g>
                </svg>
                <div className="min-w-0 flex-1">
                  {cert.issuedOn && <p className="m-0">{t.issued}: <strong className="text-slate-800">{fmt(cert.issuedOn)}</strong></p>}
                  <p className="m-0 mt-1">{t.id}: <span className="font-bold text-slate-800" style={{ fontFamily: 'ui-monospace, monospace' }}>{cert.code}</span></p>
                  <p className="m-0 mt-1 break-all">{t.verify}: {window.location.host}/skill-certificate/{cert.code}</p>
                </div>
                {photoUrl(cert) ? (
                  <img src={photoUrl(cert)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} className="shrink-0 w-[84px] h-[84px] rounded-full object-cover" style={{ border: `4px solid ${accent}` }} />
                ) : (
                  <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true" className="shrink-0">
                    <circle cx="42" cy="42" r="40" fill={top ? GOLD : NAVY} />
                    <circle cx="42" cy="42" r="33" fill="none" stroke={top ? GOLD_LIGHT : theme.accent} strokeWidth="2" />
                    <path d="M27 43l10 10 20-23" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              <p className="mt-6 mb-0 text-[11px] md:text-xs text-slate-500 border-t border-slate-200 pt-3">
                {t.disclaimer}
              </p>
            </div>
          </div>

          <div className="no-print max-w-4xl mx-auto mt-5 rounded-xl p-5 text-center text-white" style={{ background: NAVY }}>
            <p className="m-0 text-lg md:text-xl font-bold">Want a certificate like this?</p>
            <p className="m-0 mt-1 text-sm text-slate-200">Take a free skill test on Velaivaaipu. Pass it and get your own certificate to share on LinkedIn.</p>
            <Link to="/free-assessment" className="inline-block mt-3 h-11 leading-[2.75rem] px-6 rounded-xl text-sm font-bold no-underline" style={{ background: GREEN, color: '#fff' }}>Take a free skill test</Link>
          </div>
          <div className="no-print max-w-4xl mx-auto mt-5 flex flex-wrap gap-2 justify-center">
            <a href={linkedInUrl(cert)} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#0A66C2] text-white border-transparent`}><Share2 size={16} /> Add to LinkedIn</a>
            <a href={`https://wa.me/?text=${encodeURIComponent(caption(cert, lang))}`} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#25D366] text-white border-transparent`}><MessageCircle size={16} /> Share on WhatsApp</a>
            <button type="button" onClick={() => copy(caption(cert, lang))} className={`${btn} bg-white text-slate-700 border-slate-300`}><Copy size={16} /> Copy post text</button>
            <button type="button" onClick={() => downloadImage(cert, lang)} className={`${btn} bg-white text-slate-700 border-slate-300`}><Download size={16} /> Download picture</button>
            {user?.avatar && user?.role === 'jobseeker' && (
              <button type="button" onClick={togglePhoto} disabled={photoBusy} className={`${btn} bg-white text-slate-700 border-slate-300`}><Camera size={16} /> {cert.photo ? 'Hide my photo' : 'Show my photo'}</button>
            )}
            {user && user.role === 'jobseeker' && !user.avatar && (
              <Link to="/candidate" className={`${btn} bg-amber-50 text-amber-800 border-amber-300 no-underline`}><Camera size={16} /> Add a profile photo for your certificate</Link>
            )}
            <button type="button" onClick={() => window.print()} className={`${btn} bg-white text-slate-700 border-slate-300`}><Printer size={16} /> Print / PDF</button>
          </div>
          <p className="no-print max-w-4xl mx-auto mt-4 text-center text-xs text-slate-500">
            On LinkedIn the form opens already filled in; check it and press Save.
          </p>
        </>
      )}
    </div>
  );
};

export default SkillCertificate;
