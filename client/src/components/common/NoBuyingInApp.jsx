import React from 'react';
import { Link } from 'react-router-dom';
import { isAndroidApp } from '../../utils/androidApp';

// Wraps a buying page. In the Android app it shows this notice instead (see utils/androidApp.js).
// Google Play does not allow pointing people to another way to pay, so the notice has no link or
// mention of the website.
const NoBuyingInApp = ({ children }) => {
  if (!isAndroidApp()) return children;
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full rounded-2xl bg-white ring-1 ring-slate-200 p-6 text-center space-y-3">
        <h1 className="text-lg font-bold text-slate-900">Not available in the app</h1>
        <p className="text-sm text-slate-600">Plans and extras cannot be bought in this app. Everything you already have works here as usual.</p>
        <Link to="/" className="inline-flex h-10 px-5 items-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm">Go to home</Link>
      </div>
    </div>
  );
};

export default NoBuyingInApp;
