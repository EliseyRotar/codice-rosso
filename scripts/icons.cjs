// Genera favicon.ico, icone PNG e og.png da favicon.svg / logo.svg (serve Playwright).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const pub = path.join(__dirname, '..', 'public');
(async () => {
  const b = await chromium.launch();
  const fav = fs.readFileSync(path.join(pub, 'favicon.svg'), 'utf8');
  const logo = fs.readFileSync(path.join(pub, 'logo.svg'), 'utf8');
  const shot = async (html, w, h, out) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
    await p.waitForTimeout(300);
    const buf = await p.screenshot({ omitBackground: true, type: 'png' });
    if (out) fs.writeFileSync(path.join(pub, out), buf);
    await p.close(); return buf;
  };
  const sq = (s, pad = 0, bg = '') => `<div style="width:${s}px;height:${s}px;display:grid;place-items:center;${bg}">${fav.replace('<svg ', `<svg width="${s - pad * 2}" height="${s - pad * 2}" `)}</div>`;
  await shot(sq(192), 192, 192, 'icon-192.png');
  await shot(sq(512), 512, 512, 'icon-512.png');
  await shot(sq(180, 0), 180, 180, 'apple-touch-icon.png');
  const p32 = await shot(sq(32), 32, 32);
  const p16 = await shot(sq(16), 16, 16);
  // ICO con PNG incorporati (16 e 32)
  const imgs = [[16, p16], [32, p32]];
  const head = Buffer.alloc(6 + 16 * imgs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
  let off = head.length;
  imgs.forEach(([s, buf], i) => {
    const o = 6 + 16 * i;
    head.writeUInt8(s, o); head.writeUInt8(s, o + 1); head.writeUInt8(0, o + 2); head.writeUInt8(0, o + 3);
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(buf.length, o + 8); head.writeUInt32LE(off, o + 12);
    off += buf.length;
  });
  fs.writeFileSync(path.join(pub, 'favicon.ico'), Buffer.concat([head, ...imgs.map(x => x[1])]));
  // immagine di anteprima per i link
  const og = `<style>body{margin:0}</style><link href="https://fonts.googleapis.com/css2?family=Kalam:wght@700&family=JetBrains+Mono:wght@700&display=swap" rel="stylesheet">
  <div style="width:1200px;height:630px;box-sizing:border-box;padding:70px 80px;display:flex;align-items:center;gap:60px;font-family:Kalam,cursive;color:#f3efe3;
    background:radial-gradient(900px 500px at 10% 0%,rgba(255,255,255,.08),transparent 60%),linear-gradient(180deg,#163f39,#10302c 45%,#0a211e)">
    <div style="width:380px;flex:none">${logo.replace('<svg ', '<svg width="380" ')}</div>
    <div><div style="font-size:112px;line-height:.95;font-weight:700">Codice <span style="color:#ff3d57">Rosso</span></div>
    <div style="margin-top:26px;font-size:38px"><span style="background:#ffe14d;color:#1b1b1b;padding:0 14px;border-radius:4px">Il registro è stato hackerato</span></div>
    <div style="margin-top:34px;font-family:'JetBrains Mono',monospace;font-size:26px;color:#8ce99a">Cesare · binario · blocchi_</div></div></div>`;
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(og, { waitUntil: 'networkidle' }).catch(() => {});
  await p.waitForTimeout(800);
  fs.writeFileSync(path.join(pub, 'og.png'), await p.screenshot({ type: 'png' }));
  await b.close();
  console.log('icone ok');
})();
