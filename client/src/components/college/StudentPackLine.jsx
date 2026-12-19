import React from 'react';
import { GraduationCap } from 'lucide-react';

// College student pack: "+250 students ₹4,999 + 18% GST" with a Request button.
// Shown only on the College tab of the public Plans page and of /college/subscription.
// A pack is requested, not bought here: our team sends payment details and records it by hand
// (UPI or bank, no Razorpay), so the button always says "Request".
// The 18% matches GST_RATE that the server uses for the pack total.
const StudentPackLine = ({ pack, onRequest, disabled = false, hint }) => {
  if (!pack?.students || !pack?.price) return null;
  return (
    <div id="student-pack" className="mx-auto max-w-3xl mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-10 h-10 shrink-0 rounded-xl bg-white text-[#34B678] flex items-center justify-center shadow-sm"><GraduationCap size={20} /></span>
        <div className="min-w-0">
          <p className="m-0 text-base font-bold text-[#10213D]">
            Student pack: +{pack.students} students ₹{Number(pack.price).toLocaleString('en-IN')} + 18% GST
          </p>
          {hint && <p className="m-0 mt-0.5 text-xs text-zinc-500">{hint}</p>}
        </div>
      </div>
      <button
        type="button"
        onClick={onRequest}
        disabled={disabled}
        className="shrink-0 inline-flex items-center justify-center h-10 px-6 rounded-xl text-sm font-bold bg-[#10213D] text-white border-none cursor-pointer hover:bg-[#0b1830] disabled:bg-zinc-300 disabled:text-zinc-500 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#34B678]/30"
      >
        Request
      </button>
    </div>
  );
};

export default StudentPackLine;
