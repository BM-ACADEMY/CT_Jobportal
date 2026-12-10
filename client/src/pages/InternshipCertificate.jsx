import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { Loader2, Printer } from 'lucide-react';
import SEOHead from '../components/seo/SEOHead';

const API = import.meta.env.VITE_API_BASE_URL;
const logoUrl = (u) => (!u ? '' : u.startsWith('http') ? u : `${import.meta.env.VITE_API_DOMAIN}${u}`);
const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

const NAVY = '#0B1F3A';
const GOLD = '#B8892B';
const GREEN = '#2FA56A';
const serif = { fontFamily: "Georgia, 'Times New Roman', serif" };
const COLS = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4' };

// Print: one A4 landscape page with only the certificate. Everything that does not hold the certificate
// (site header, Print button, chat bubbles) is removed; the boxes around it lose their padding.
const PRINT_CSS = `
@media print {
  @page { size: A4 landscape; margin: 0; }
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  body *:not(:has(.cert-sheet)):not(.cert-sheet):not(.cert-sheet *) { display: none !important; }
  body *:has(.cert-sheet) { margin: 0 !important; padding: 0 !important; min-height: 0 !important; background: #fff !important; }
  .cert-sheet, .cert-sheet * { transition: none !important; animation: none !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .cert-sheet { width: 297mm !important; height: 209.5mm !important; max-width: none !important; margin: 0 !important; box-shadow: none !important; border-radius: 0 !important; aspect-ratio: auto !important; break-inside: avoid; }
}`;

// Small gold corner ornament inside the frame.
const Corner = ({ className }) => (
  <svg aria-hidden="true" viewBox="0 0 40 40" className={`pointer-events-none absolute h-7 w-7 md:h-9 md:w-9 ${className}`}>
    <path d="M2 38 V2 H38" fill="none" stroke={GOLD} strokeWidth="2.5" />
    <path d="M8 38 V8 H38" fill="none" stroke={GOLD} strokeWidth="1" opacity="0.6" />
    <rect x="12" y="12" width="6" height="6" fill={GOLD} transform="rotate(45 15 15)" />
  </svg>
);

// Round "recorded on Velaivaaipu" seal. It is a record mark, not a signature.
const Seal = () => (
  <svg aria-hidden="true" viewBox="0 0 100 100" className="h-[72px] w-[72px] shrink-0">
    <defs><path id="seal-ring" d="M50 50 m-36 0 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0" /></defs>
    <circle cx="50" cy="50" r="48" fill="#FFFDF7" stroke={GOLD} strokeWidth="2" />
    <circle cx="50" cy="50" r="44" fill="none" stroke={GOLD} strokeWidth="0.8" />
    <circle cx="50" cy="50" r="27" fill="none" stroke={GOLD} strokeWidth="0.8" />
    <text fontSize="8.6" fontWeight="700" letterSpacing="2" fill={NAVY}>
      <textPath href="#seal-ring" startOffset="0">RECORDED ON VELAIVAAIPU • VERIFIED •</textPath>
    </text>
    <image href="/velaivaaipu-mark.png" x="30" y="40" width="40" height="20" />
  </svg>
);

// /certificate/:code - printable internship completion certificate (use Print, then Save as PDF).
// The same page is the public check: it opens only for a real code and shows only what the company's completion
// record holds. It says nothing about skills, marks or performance.
const InternshipCertificate = () => {
  const { code } = useParams();
  const [state, setState] = useState({ loading: true, cert: null });

  useEffect(() => {
    setState({ loading: true, cert: null });
    axios.get(`${API}/certificates/verify/${encodeURIComponent(code)}`)
      .then((r) => setState({ loading: false, cert: r.data?.valid ? r.data.certificate : null }))
      .catch(() => setState({ loading: false, cert: null }));
  }, [code]);

  const { loading, cert } = state;
  const college = cert?.college;
  const verifyUrl = cert ? (cert.verifyUrl || `${typeof window !== 'undefined' ? window.location.origin : ''}/certificate/${cert.code}`) : '';
  // Department, college and batch year, from the college's own student record. Missing parts are left out.
  const studentLine = college ? [college.department, college.name, college.batchYear ? `Batch of ${college.batchYear}` : ''].filter(Boolean).join('  ·  ') : '';
  const details = cert ? [
    ['Company', cert.company],
    ['Internship', cert.role],
    ['Applied on', fmt(cert.appliedOn)],
    ['Completed on', fmt(cert.completedOn)],
  ].filter(([, v]) => v) : [];

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-8 md:px-6 md:py-10">
      <SEOHead title="Internship certificate | Velaivaaipu" description="Internship completion certificate on Velaivaaipu." path={`/certificate/${code}`} robots="noindex, nofollow" />
      <style>{PRINT_CSS}</style>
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
          <div className="no-print max-w-[1040px] mx-auto mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm font-semibold text-emerald-800">This certificate is genuine. It is recorded on Velaivaaipu.</p>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-emerald-600 text-white text-sm font-bold border-none cursor-pointer">
              <Printer size={15} /> Print / Save as PDF
            </button>
          </div>

          {/* Landscape shape from 1024 px; the sheet still grows if its content needs more room (no clipping). */}
          <div className="cert-sheet relative mx-auto w-full max-w-[1040px] lg:aspect-[297/210] rounded-sm bg-[#FFFDF7] text-slate-700 shadow-xl">
            {/* Frame: navy band, gold double line, corner ornaments, faint logo watermark */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 border-[8px] md:border-[14px]" style={{ borderColor: NAVY }} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-[13px] md:inset-[22px] border-2" style={{ borderColor: GOLD }} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-[18px] md:inset-[28px] border" style={{ borderColor: `${GOLD}66` }} />
            <Corner className="left-[18px] top-[18px] md:left-[28px] md:top-[28px]" />
            <Corner className="right-[18px] top-[18px] md:right-[28px] md:top-[28px] rotate-90" />
            <Corner className="right-[18px] bottom-[18px] md:right-[28px] md:bottom-[28px] rotate-180" />
            <Corner className="left-[18px] bottom-[18px] md:left-[28px] md:bottom-[28px] -rotate-90" />
            <img aria-hidden="true" src="/velaivaaipu-mark.png" alt="" className="pointer-events-none absolute left-1/2 top-1/2 w-[46%] -translate-x-1/2 -translate-y-1/2 opacity-[0.045]" />

            <div className="relative flex h-full flex-col px-7 pt-10 pb-8 md:px-[76px] md:pt-[54px] md:pb-[46px]">
              {/* Issuer: Velaivaaipu on the left, the student's college on the right when known */}
              <header className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img src="/velaivaaipu-mark.png" alt="" className="h-9 md:h-11 w-auto" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  <div className="leading-tight">
                    <p className="m-0 text-lg md:text-xl font-bold" style={{ color: NAVY }}>Velaivaaipu</p>
                    <p className="m-0 text-[11px] text-slate-500">velaivaaipu.in</p>
                  </div>
                </div>
                {college && (
                  <div className="flex items-center gap-3 md:text-right">
                    <div className="min-w-0 leading-tight">
                      <p className="m-0 text-sm md:text-base font-bold" style={{ color: NAVY }}>{college.name}</p>
                      {college.university && <p className="m-0 mt-0.5 text-[11px] text-slate-500">{college.university}</p>}
                    </div>
                    {college.logo && (
                      <img src={logoUrl(college.logo)} alt={`${college.name} logo`} className="h-12 md:h-14 w-auto max-w-[120px] object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    )}
                  </div>
                )}
              </header>

              {/* Main text */}
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center md:py-2">
                <p className="m-0 text-[11px] md:text-xs font-bold uppercase tracking-[0.35em]" style={{ color: GREEN }}>Certificate of</p>
                <h1 className="m-0 mt-2 text-3xl md:text-[46px] font-bold leading-tight" style={{ ...serif, color: NAVY }}>Internship Completion</h1>
                <div aria-hidden="true" className="mt-3 flex items-center gap-2">
                  <span className="h-px w-16 md:w-24" style={{ background: GOLD }} />
                  <span className="h-2 w-2 rotate-45" style={{ background: GOLD }} />
                  <span className="h-px w-16 md:w-24" style={{ background: GOLD }} />
                </div>
                <p className="m-0 mt-5 text-sm md:text-base text-slate-600">This is to record that</p>
                <p className="m-0 mt-2 min-w-[60%] border-b-2 px-6 pb-2 text-3xl md:text-[42px] font-bold leading-tight text-slate-900" style={{ ...serif, borderColor: `${GOLD}99` }}>{cert.name || 'The intern'}</p>
                {studentLine && <p className="m-0 mt-3 text-sm md:text-base font-semibold" style={{ color: NAVY }}>{studentLine}</p>}
                <p className="m-0 mt-4 max-w-[660px] text-sm md:text-base leading-relaxed text-slate-600">
                  was marked by the company as having completed the internship{cert.role ? <> <strong style={{ color: NAVY }}>{cert.role}</strong></> : null}
                  {cert.company ? <> at <strong style={{ color: NAVY }}>{cert.company}</strong></> : null}
                  {cert.completedOn ? <> on <strong style={{ color: NAVY }}>{fmt(cert.completedOn)}</strong></> : null}.
                </p>
              </div>

              {/* Facts strip */}
              {details.length > 0 && (
                <dl className={`m-0 grid ${details.length % 2 === 0 ? 'grid-cols-2' : 'grid-cols-1'} ${COLS[details.length]} gap-px overflow-hidden rounded border text-left`} style={{ borderColor: `${GOLD}55`, background: `${GOLD}55` }}>
                  {details.map(([label, value]) => (
                    <div key={label} className="bg-[#FFFDF7] px-4 py-2.5">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</dt>
                      <dd className="m-0 mt-0.5 text-sm font-bold break-words" style={{ color: NAVY }}>{value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {/* QR to the check page, the note, the seal and the certificate number */}
              <footer className="mt-6 grid grid-cols-1 items-center gap-5 md:grid-cols-2 lg:grid-cols-[auto_1fr_auto]">
                <div className="flex items-center gap-3">
                  {cert.qr && <img src={cert.qr} alt="QR code: scan to verify this certificate" className="h-[88px] w-[88px] shrink-0 rounded border border-slate-200 bg-white p-1" />}
                  <div className="text-[11px] leading-snug">
                    <p className="m-0 font-bold" style={{ color: NAVY }}>Scan to verify</p>
                    <p className="m-0 text-slate-500">Opens this certificate<br />on velaivaaipu.in</p>
                  </div>
                </div>
                <p className="m-0 mx-auto max-w-[400px] text-center text-[10.5px] leading-snug text-slate-500 md:order-last md:col-span-2 lg:order-none lg:col-span-1">
                  The completion was recorded by the company on Velaivaaipu. This certificate does not describe skills, marks or performance.
                </p>
                <div className="flex items-center gap-3 md:justify-end">
                  <Seal />
                  <div className="min-w-0 text-[11px] leading-snug md:text-right">
                    <p className="m-0 text-slate-500">Certificate no.</p>
                    <p className="m-0 font-mono text-sm font-bold" style={{ color: NAVY }}>{cert.code}</p>
                    <p className="m-0 break-all text-slate-500">{verifyUrl.replace(/^https?:\/\//, '')}</p>
                  </div>
                </div>
              </footer>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default InternshipCertificate;
