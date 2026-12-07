// Android app (Play Store wrapper of this site). Owner decision 7 Dec 2026: no buying inside the Android app,
// because Google Play requires its own billing for plans bought in an app. Purchases made on the website still
// work in the app. The app opens the site at /?source=twa (defaultUrl in android/app/build.gradle); ?source=android
// is also accepted.
//
// The flag lives in sessionStorage, not localStorage: the app shares Chrome's storage on the phone, so a
// lasting flag would also hide buying in the normal Chrome browser.
const KEY = 'android-app';

// Pages where something can be bought. In the app they show a short notice instead (NoBuyingInApp).
export const BUYING_PATHS = [
  '/plans',
  '/candidate/subscription',
  '/candidate/pay-per-features',
  '/company/subscription',
  '/college/subscription',
  '/company/unlocks',
];

// Only our own app. Links opened from other apps (WhatsApp, Gmail) also have an android-app:// referrer,
// and those people are on the normal website.
const APP_REFERRER = 'android-app://in.velaivaaipu.app';

// Pure check, kept separate so it is easy to test.
export const detectAndroidApp = ({ search = '', referrer = '', stored = false } = {}) => {
  const ref = String(referrer);
  return stored || ['twa', 'android'].includes(new URLSearchParams(search).get('source'))
    || ref === APP_REFERRER || ref.startsWith(`${APP_REFERRER}/`);
};

// Call once at start-up, before the router drops the ?source= query.
export const rememberAndroidApp = () => {
  try {
    if (detectAndroidApp({ search: window.location.search, referrer: document.referrer })) sessionStorage.setItem(KEY, '1');
  } catch { /* storage blocked: isAndroidApp falls back to the URL and referrer */ }
};

export const isAndroidApp = () => {
  let stored = false;
  try { stored = sessionStorage.getItem(KEY) === '1'; } catch { /* ignore */ }
  return detectAndroidApp({ search: window.location.search, referrer: document.referrer, stored });
};

// True when a link to this path should not be shown in the Android app.
export const hideInApp = (path) => BUYING_PATHS.includes(String(path || '').split('?')[0]) && isAndroidApp();
