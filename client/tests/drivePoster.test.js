// Print poster for a campus drive. Run: node --test client/tests/drivePoster.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPosterHtml } from '../src/utils/drivePoster.js';

test('poster shows the QR, the link, the drive code and the steps', () => {
  const html = buildPosterHtml({ title: 'Batch 2027 drive', qrCodeUrl: 'https://x.test/qr.png', registrationUrl: 'https://velaivaaipu.in/join/abc', driveCode: 'ABC123' });
  assert.match(html, /Join your placement cell/);
  assert.match(html, /src="https:\/\/x\.test\/qr\.png"/);
  assert.match(html, /velaivaaipu\.in\/join\/abc/);
  assert.match(html, /ABC123/);
  assert.match(html, /window\.print/);
});

test('titles with markup are escaped, so a drive name cannot inject script', () => {
  const html = buildPosterHtml({ title: '<img src=x onerror=alert(1)>"', qrCodeUrl: '', registrationUrl: '', driveCode: '' });
  assert.ok(!html.includes('<img src=x'));
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;&quot;/);
});

test('a drive with no QR still prints the poster and does not wait for an image', () => {
  const html = buildPosterHtml({ title: 'T', qrCodeUrl: '', registrationUrl: 'u', driveCode: '' });
  assert.ok(!html.includes('<img src="'));
  assert.match(html, /if\(!img\)\{go\(\);return;\}/);
});
