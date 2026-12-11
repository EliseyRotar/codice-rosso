import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8788';
const OUT = new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
// Partita completa: guida + 3 giocatori, dal codice squadra alla classifica.
import { expand } from '../src/data.mjs';
const b = await chromium.launch();
const errs = [];
const page = async (w = 1280, h = 900) => { const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); return p; };

// admin
await fetch(`${BASE}/api/admin`, { method: 'POST', headers: { 'x-pin': 'OD2026', 'content-type': 'application/json' }, body: JSON.stringify({ op: 'deleteAll' }) });
const adm = await page(1300, 900);
await adm.goto(BASE + '/admin.html');
await adm.fill('#pin', 'od2026'); await adm.click('text=Entra');
await adm.waitForSelector('#newt');
await adm.selectOption('#tr', 'B');
await adm.click('#newt button');
await adm.waitForSelector('.tcard');
const code = await adm.$$eval('.tcard', els => els[els.length - 1].id.slice(3));
console.log('codice', code);
const SOL = expand('B');

// 3 giocatori
const P = [];
for (let i = 1; i <= 3; i++) {
  const p = await page();
  await p.goto(BASE + '/');
  await p.fill('#code', code.toLowerCase()); await p.click('#join button');
  await p.waitForSelector(`[data-b="${i}"]`); await p.click(`[data-b="${i}"]`);
  await p.waitForSelector('#ready');
  P.push(p);
}
await P[0].screenshot({ path: OUT + '01-names.png', fullPage: true });
// sono solo in 3: lo scelgono loro
await P[0].click('[data-size="3"]');
await P[2].waitForSelector('[data-size="3"].on', { timeout: 5000 }).catch(() => {});
ok(!!(await P[2].$('[data-size="3"].on')), 'squadra da 3 scelta dai ragazzi e sincronizzata');
// pronto senza nome: non si può
await P[1].click('#ready'); await P[1].waitForTimeout(300);
ok(/nome/.test(await P[1].textContent('#nmsg')), 'senza nomi «Sono pronto» non parte');
// il giocatore 1 scrive tutti i nomi
const NAMES = [['Giulia', 'Rossi'], ['Marco', 'Bianchi'], ['Sara', 'Verdi']];
await P[0].fill('#tname', 'I Bit Ribelli');
for (let i = 1; i <= 3; i++) { await P[0].fill(`#nm-${i}-n`, NAMES[i - 1][0]); await P[0].fill(`#nm-${i}-c`, NAMES[i - 1][1]); }
await P[1].waitForTimeout(900);
ok(await P[1].inputValue('#nm-1-n') === 'Giulia', 'nomi sincronizzati tra i PC');
ok(await P[2].inputValue('#tname') === 'I Bit Ribelli', 'nome della squadra scelto dai ragazzi e sincronizzato');
// ognuno preme «Sono pronto» sul suo PC
await P[0].click('#ready'); await P[1].click('#ready');
await P[2].waitForTimeout(600);
ok(/2 su 3/.test(await P[2].textContent('#rdycount')), 'pronti 2 su 3: si aspetta il terzo');
ok(!(await P[2].$('.countfx')), 'nessun conto alla rovescia finché non sono pronti tutti');
await P[2].screenshot({ path: OUT + '01b-pronti.png', fullPage: true });
await P[2].click('#ready');
const cf = await Promise.all(P.map(p => p.waitForSelector('.countfx', { timeout: 5000 }).then(() => true).catch(() => false)));
ok(cf.every(Boolean), 'tutti pronti: conto alla rovescia su tutti i PC');
await P[0].screenshot({ path: OUT + '01c-countdown.png' });
for (const p of P) { await p.waitForSelector('#enter'); await p.waitForSelector('.countfx', { state: 'detached', timeout: 8000 }); }
await P[0].screenshot({ path: OUT + '02-intro.png', fullPage: true });
for (const p of P) await p.click('#enter');

const solveAns = async (p, sid, v) => { const k = sid.replace('.', '-'); await p.fill(`#in-${k}`, String(v)); await p.click(`form[data-ans="${sid}"] button`); await p.waitForTimeout(250); };
const gate = async (p, w) => { await p.waitForSelector('#gatein'); await p.fill('#gatein', w); await p.click('#gatef button'); };

// Lab SISTEMI: un errore al cancello, poi giusto (apre per tutti)
await P[1].waitForSelector('#gatein'); await P[1].fill('#gatein', 'sbagliato'); await P[1].click('#gatef button'); await P[1].waitForTimeout(300);
await gate(P[1], 'registro');
for (const p of P) await p.waitForSelector('#st-ses-1');
await P[0].click('.cz [data-d="1"]');
await P[0].screenshot({ path: OUT + '03-ses.png', fullPage: true });
for (let i = 0; i < 3; i++) { await solveAns(P[i], 'ses.1', SOL[i].ses.a1.toLowerCase()); await solveAns(P[i], 'ses.2', SOL[i].ses.seal); }
await P[0].waitForTimeout(800);
await P[2].waitForSelector('#gatein', { timeout: 8000 }).catch(() => {});
ok(!!(await P[2].$('#gatein')), 'porta Lab SISTEMI aperta in automatico');

// Lab TPSIT
await gate(P[0], '11');
for (const p of P) await p.waitForSelector('#swtry');
for (let i = 0; i < 3; i++) {
  const bits = SOL[i].tps.nbits;
  for (let j = 0; j < 4; j++) if (bits[j] === '1') await P[i].click(`[data-sw="${j}"]`);
  await P[i].click('#swtry'); await P[i].waitForSelector('#in-tps-2');
  if (i === 0) await P[0].screenshot({ path: OUT + '04-tps.png', fullPage: true });
  await solveAns(P[i], 'tps.2', SOL[i].tps.seal);
}

// Lab INFO
await gate(P[2], 'ciclo');
function plan(map, word) {
  const R = map.length, C = map[0].length, D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const cells = []; map.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') cells.push([r, c]); }));
  const idx = (r, c) => cells.findIndex(x => x[0] === r && x[1] === c);
  const pop = m => m.toString(2).replace(/0/g, '').length;
  const seen = new Set(); let q = [[0, 0, 0, 0, []]];
  while (q.length) { const nq = [];
    for (const [r, c, d, m, path] of q) {
      if (pop(m) === word.length) return path;
      const k = `${r},${c},${d},${m}`; if (seen.has(k)) continue; seen.add(k);
      const [dr, dc] = D[d];
      if (r + dr >= 0 && r + dr < R && c + dc >= 0 && c + dc < C) nq.push([r + dr, c + dc, d, m, [...path, 'fw']]);
      nq.push([r, c, (d + 1) % 4, m, [...path, 'tr']], [r, c, (d + 3) % 4, m, [...path, 'tl']]);
      const i = idx(r, c); if (i >= 0 && !(m >> i & 1) && map[r][c] === word[pop(m)]) nq.push([r, c, d, m | 1 << i, [...path, 'pk']]);
    } q = nq; }
}
for (let i = 0; i < 3; i++) {
  const p = P[i]; await p.waitForSelector('#prun');
  // prima un programma sbagliato (sbatte contro il muro) per testare l'errore
  if (i === 0) { await p.click('[data-add="tl"]'); await p.click('[data-add="fw"]'); await p.click('#prun'); await p.waitForTimeout(1200); ok(/muro/.test(await p.textContent('#msg-inf-1')), 'Pixel sbatte contro il muro'); await p.click('#pclear'); }
  if (i === 1) { // usa un ripeti
    await p.click('[data-add="fw"]'); await p.click('[data-add="pk"]'); await p.click('[data-add="tr"]'); await p.click('[data-add="fw"]'); await p.click('[data-add="pk"]'); await p.click('[data-add="tl"]');
    await p.click('[data-add="rp"]'); await p.click('[data-add="fw"]'); await p.click('[data-add="pk"]'); await p.click('[data-inc]');
    await p.screenshot({ path: OUT + '05-inf.png', fullPage: true });
    console.log('ripeti n=3?', await p.textContent('.rpbox .n'));
    // TOPO: T(0,1) O(1,1) P(1,2) O(1,3) -> ripeti 2 basta: riporta a 2
    await p.click('[data-dec]');
  } else for (const a of plan(SOL[i].inf.map, SOL[i].inf.seal)) await p.click(`[data-add="${a}"]`);
  await p.click('#prun');
  await p.waitForFunction(() => /sigillo|giusta/.test(document.querySelector('#msg-inf-1')?.textContent || '') || !document.querySelector('#prun'), null, { timeout: 15000 });
  ok(!(await p.$('#msg-inf-1')) || /sigillo/.test(await p.textContent('#msg-inf-1')), 'Pixel raccoglie il sigillo, badge ' + (i + 1));
}
await P[0].waitForTimeout(2000);

// Presidenza
await gate(P[0], 'curioso');
for (let i = 0; i < 3; i++) {
  const p = P[i]; await p.waitForSelector('#in-fin-1');
  await solveAns(p, 'fin.1', SOL[i].fin.key);
  await solveAns(p, 'fin.2', SOL[i].fin.seal.toLowerCase());
  await p.waitForSelector('[data-ck]');
  if (i === 0) await p.screenshot({ path: OUT + '06-fin.png', fullPage: true });
  const word = SOL[i].fin.seal, field = SOL[i].fin.field;
  const used = new Set();
  for (const ch of word) {
    let pos; field.forEach((row, r) => [...row].forEach((c, cc) => { if (c === ch && !used.has(r + '-' + cc) && !pos) pos = r + '-' + cc; }));
    used.add(pos); await p.click(`[data-ck="${pos}"]`);
  }
  if (i === 1) { await p.waitForTimeout(400); await adm.screenshot({ path: OUT + '07-admin.png', fullPage: true }); }
}
// il registro non si riaccende da solo: i ragazzi si dicono le parole e uno le scrive tutte
await P[0].waitForTimeout(800);
ok(!(await P[0].$('.final')), 'finale: con tutte le parole pronte il registro non si accende da solo');
for (let i = 0; i < P.length; i++) await P[0].fill(`#ds-${i + 1}`, SOL[i].fin.seal.toLowerCase());
await P[0].click('#doorf button');
for (const p of P) await p.waitForSelector('.final', { timeout: 8000 });
ok(true, 'finale raggiunto su tutti i PC (parole di tutti scritte insieme)');
await P[0].waitForTimeout(1500);
await P[0].screenshot({ path: OUT + '08-final.png', fullPage: true });
await adm.waitForTimeout(800);
await adm.screenshot({ path: OUT + '09-admin-done.png', fullPage: true });
await adm.click('[data-tab="soluzioni"]'); await adm.waitForTimeout(300); await adm.screenshot({ path: OUT + '10-sol.png', fullPage: true });
const lb = await page(1400, 800); await lb.goto(BASE + '/classifica.html'); await lb.waitForTimeout(1200); await lb.screenshot({ path: OUT + '11-board.png' });
const rank = (await lb.textContent('#rank')).replace(/\s+/g, ' ');
ok(/🥇.*I Bit Ribelli.*Finale/.test(rank), 'classifica: ' + rank);
ok(!errs.length, 'nessun errore in console ' + JSON.stringify(errs));
await b.close();
process.exit(fails ? 1 : 0);
