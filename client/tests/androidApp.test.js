// No buying in the Android app (owner decision 7 Dec 2026). Run: node --test client/tests/androidApp.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { detectAndroidApp, BUYING_PATHS } from '../src/utils/androidApp.js';

test('the app is recognised by ?source=twa or android, the android-app referrer or the saved flag', () => {
  assert.equal(detectAndroidApp({ search: '?source=twa' }), true, 'the Play Store app opens /?source=twa');
  assert.equal(detectAndroidApp({ search: '?source=android' }), true);
  assert.equal(detectAndroidApp({ referrer: 'android-app://in.velaivaaipu.app/' }), true);
  assert.equal(detectAndroidApp({ referrer: 'android-app://in.velaivaaipu.app' }), true);
});

test('a link opened from WhatsApp or Gmail is the normal website, not our app', () => {
  assert.equal(detectAndroidApp({ referrer: 'android-app://com.whatsapp/' }), false);
  assert.equal(detectAndroidApp({ referrer: 'android-app://com.google.android.gm/' }), false);
  assert.equal(detectAndroidApp({ referrer: 'android-app://in.velaivaaipu.app.fake/' }), false);
  assert.equal(detectAndroidApp({ stored: true }), true);
});

test('the website and the installed web app are not the Android app', () => {
  assert.equal(detectAndroidApp({}), false);
  assert.equal(detectAndroidApp({ search: '?source=pwa', referrer: 'https://www.google.com/' }), false);
});

test('every buying page is wrapped in NoBuyingInApp', () => {
  const routes = fs.readFileSync(new URL('../src/routes/AppRoutes.jsx', import.meta.url), 'utf8');
  for (const path of BUYING_PATHS) {
    const at = routes.indexOf(`path="${path}"`);
    assert.ok(at > -1, `route ${path} exists`);
    const element = routes.slice(at, routes.indexOf('<Route', at)); // up to the next route
    assert.match(element, /<NoBuyingInApp>/, `${path} is wrapped`);
  }
});
