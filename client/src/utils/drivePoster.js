// Opens a print-ready A4 poster for a campus drive: big QR code, three steps, the join link.
// The college prints it and sticks it on the notice board. Nothing is saved or sent anywhere.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const buildPosterHtml = ({ title, qrCodeUrl, registrationUrl, driveCode }) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(title)} - join poster</title>
<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#10213d;text-align:center}
.band{background:#34b678;color:#fff;padding:18px 12px;border-radius:12px}
h1{font-size:40px;margin:0 0 6px}
.sub{font-size:20px;margin:0}
.qr{margin:28px auto 8px;width:420px;height:420px;border:4px solid #10213d;border-radius:16px;padding:12px}
.qr img{width:100%;height:100%;object-fit:contain}
.scan{font-size:26px;font-weight:700;margin:10px 0 18px}
ol{display:inline-block;text-align:left;font-size:22px;line-height:1.7;margin:0 0 18px;padding-left:28px}
.url{font-size:18px;word-break:break-all;margin:6px 24px}
.code{font-size:18px;margin-top:6px}
.foot{margin-top:22px;font-size:16px;color:#555}
</style></head><body>
<div class="band"><h1>Join your placement cell</h1><p class="sub">${esc(title)}</p></div>
<div class="qr">${qrCodeUrl ? `<img src="${esc(qrCodeUrl)}" alt="QR code" onload="window.__ready=true">` : ''}</div>
<p class="scan">Scan with your phone camera</p>
<ol><li>Enter your name and WhatsApp number</li><li>Take the free skill test</li><li>Get campus drive alerts</li></ol>
<p class="url">${esc(registrationUrl)}</p>
${driveCode ? `<p class="code">Drive code: <b>${esc(driveCode)}</b></p>` : ''}
<p class="foot">velaivaaipu.in - no password needed</p>
<script>
(function(){var go=function(){setTimeout(function(){window.print();},300);};
var img=document.querySelector('.qr img');
if(!img){go();return;}
if(img.complete){go();}else{img.addEventListener('load',go);img.addEventListener('error',go);}
})();
</script>
</body></html>`;

export const printDrivePoster = (drive) => {
  const w = window.open('', '_blank', 'width=900,height=1200');
  if (!w) return false; // pop-up blocked
  w.document.open();
  w.document.write(buildPosterHtml({
    title: drive?.title || 'Campus drive',
    qrCodeUrl: drive?.qrCodeUrl || '',
    registrationUrl: drive?.registrationUrl || '',
    driveCode: drive?.driveCode || '',
  }));
  w.document.close();
  return true;
};
