import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8788';
const OUT = new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
// Funzioni di sync e regia: connessione, doppio badge, presenza, messaggi, timer, pausa,
// coda offline, porta animata, classifica, attestato, lezioni con presentatore.
import { execSync, spawn } from 'node:child_process';
const ROOT = new URL('..', import.meta.url).pathname;
const SYNC_PORT = process.env.SYNC_PORT || '8790';
const b = await chromium.launch();
const errs = [];
const ctxs = [];
const page = async (w = 1280, h = 900) => { const ctx = await b.newContext({ viewport: { width: w, height: h } }); ctxs.push(ctx); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/WebSocket|ERR_CONNECTION|Failed to load resource/.test(m.text()) && errs.push(m.text())); return p; };

await fetch(`${BASE}/api/admin`, { method: 'POST', headers: { 'x-pin': 'OD2026', 'content-type': 'application/json' }, body: JSON.stringify({ op: 'deleteAll' }) });
const adm = await page(1400, 1000);
await adm.goto(BASE + '/admin.html');
await adm.fill('#pin', 'OD2026'); await adm.click('text=Entra');
await adm.waitForSelector('#newt');
await adm.fill('#tn', 'Prova Regia'); await adm.click('#newt button');
await adm.waitForSelector('.tcard');
const code = await adm.$$eval('.tcard', els => els[els.length - 1].id.slice(3));

const p1 = await page();
await p1.goto(`${BASE}/?t=${code}&b=1`); await p1.waitForSelector('#ready');
ok(await p1.$eval('#conn', e => e.textContent.includes('online')), 'pallino connessione: online');

// doppio badge
const p1b = await page();
await p1b.goto(`${BASE}/?t=${code}&b=1`);
await p1b.waitForSelector('.dupfx', { timeout: 5000 }).catch(() => {});
ok(!!(await p1b.$('.dupfx')), 'secondo PC sullo stesso badge: avviso');
await p1b.screenshot({ path: OUT + 'f-dup.png' });
await p1b.close();

// presenza
await p1.fill('#nm-1-n', 'Ada');
await adm.waitForTimeout(800);
const doing = await adm.$eval(`#tc-${code} .doing`, e => e.textContent);
ok(/scrivendo|registra/.test(doing), 'presenza nel pannello: ' + doing);

// messaggio
await adm.fill('#btext', '5 minuti alla fine!'); await adm.click('#bcast button');
await p1.waitForSelector('.msgfx', { timeout: 5000 }).catch(() => {});
ok((await p1.$eval('.msgfx .text', e => e.textContent).catch(() => '')) === '5 minuti alla fine!', 'messaggio a schermo intero');
await p1.screenshot({ path: OUT + 'f-msg.png' });
await p1.click('.msgfx button');

// timer + pausa
await adm.fill('#tmin', '30'); await adm.click('#tgo');
await p1.fill('#tname', 'Prova Regia'); await p1.fill('#nm-2-n', 'Bo'); await p1.fill('#nm-3-n', 'Cy'); await p1.fill('#nm-4-n', 'Di'); await p1.waitForTimeout(800);
// gli altri PC non ci sono: la guida fa partire la squadra
await fetch(`${BASE}/api/admin`, { method: 'POST', headers: { 'x-pin': 'OD2026', 'content-type': 'application/json' }, body: JSON.stringify({ op: 'act', code, act: { a: 'names', done: true } }) });
await p1.waitForSelector('#enter'); await p1.click('#enter');
await p1.waitForTimeout(1200);
const clk = await p1.$eval('#clock', e => e.textContent);
ok(/29:5\d|30:00/.test(clk), 'timer globale sul PC: ' + clk);
await adm.click('#pause');
await p1.waitForSelector('.pausefx', { timeout: 5000 }).catch(() => {});
ok(!!(await p1.$('.pausefx')), 'pausa per tutti');
await p1.screenshot({ path: OUT + 'f-pause.png' });
await adm.waitForTimeout(1500);
const c1 = await p1.$eval('#clock', e => e.textContent); await p1.waitForTimeout(1500); const c2 = await p1.$eval('#clock', e => e.textContent);
ok(c1 === c2 && c1.includes('⏸'), 'timer fermo in pausa: ' + c2);
await adm.click('#pause');
await p1.waitForTimeout(800);
ok(!(await p1.$('.pausefx')), 'pausa tolta');

// coda offline: fermo il server, apro il cancello, riavvio
execSync("pkill -f 'node server/[i]ndex.mjs' || true");
await p1.waitForSelector('#connbanner', { timeout: 15000 }).catch(() => {});
ok(!!(await p1.$('#connbanner')), 'banner "connessione persa"');
await p1.fill('#gatein', 'registro'); await p1.click('#gatef button');
await p1.waitForTimeout(1500);
const pill = await p1.$eval('#conn', e => e.textContent);
ok(/in attesa/.test(pill), 'azione salvata in coda: ' + pill);
await p1.screenshot({ path: OUT + 'f-offline.png' });
const srv = spawn('node', ['server/index.mjs'], { cwd: ROOT, env: { ...process.env, PORT: SYNC_PORT }, detached: true, stdio: 'ignore' });
srv.unref();
await p1.waitForFunction(() => !document.getElementById('connbanner'), null, { timeout: 30000 }).catch(() => {});
await p1.waitForTimeout(1500);
const st = await (await fetch(`${BASE}/api/team?code=${code}`)).json();
ok(st.team && !!(st.team.players[1].gate && st.team.players[1].gate[0]), 'dopo la riconnessione il server ha la parola d\'ordine del badge');
await adm.waitForTimeout(4000);

// salto al finale per attestato; porta animata: apro la porta ses dalla guida
await adm.reload(); await adm.waitForSelector(`#tc-${code}`);
await (await fetch(`${BASE}/api/admin`, { method: 'POST', headers: { 'x-pin': 'OD2026', 'content-type': 'application/json' }, body: JSON.stringify({ op: 'act', code, act: { a: 'door', r: 0 } }) })).json();
await p1.waitForSelector('.doorfx', { timeout: 5000 }).catch(() => {});
ok(!!(await p1.$('.doorfx')), 'porta che si spalanca a schermo intero');
await p1.waitForTimeout(1100); await p1.screenshot({ path: OUT + 'f-door.png' });

// classifica
const lb = await page(1500, 900); await lb.goto(BASE + '/classifica.html'); await lb.waitForSelector('.rk');
await (await fetch(`${BASE}/api/admin`, { method: 'POST', headers: { 'x-pin': 'OD2026', 'content-type': 'application/json' }, body: JSON.stringify({ op: 'act', code, act: { a: 'door', r: 3 } }) })).json();
await lb.waitForSelector('.finfx', { timeout: 5000 }).catch(() => {});
ok(!!(await lb.$('.finfx')), 'classifica: festa quando la squadra finisce');
await lb.waitForTimeout(700); await lb.screenshot({ path: OUT + 'f-board.png' });
const pts = await lb.$eval('.rk .pts', e => e.textContent);
ok(/punti/.test(pts), 'punti in classifica: ' + pts);

// finale + attestato
await p1.waitForSelector('#cert .qr svg', { timeout: 8000 }).catch(() => {});
ok(!!(await p1.$('#cert .qr svg')), 'QR dell\'attestato');
const url = await p1.$eval('#cert a', a => a.href);
await p1.screenshot({ path: OUT + 'f-final.png', fullPage: true });
const at = await page(1200, 900); await at.goto(url); await at.waitForFunction(() => document.getElementById('img')?.src?.startsWith('data:image/png'), null, { timeout: 10000 }).catch(() => {});
ok(await at.$eval('#img', i => i.naturalWidth === 2000).catch(() => false), 'attestato disegnato (2000 px)');
await at.screenshot({ path: OUT + 'f-cert.png' });

// stesso browser, più schede: badge diversi e squadre diverse
const { code: code2 } = await (await fetch(`${BASE}/api/admin`, { method: 'POST', headers: { 'x-pin': 'OD2026', 'content-type': 'application/json' }, body: JSON.stringify({ op: 'create', route: 'B' }) })).json();
const bctx = await b.newContext({ viewport: { width: 1100, height: 800 } }); ctxs.push(bctx);
const tabs = [];
for (let i = 1; i <= 4; i++) {
  const t = await bctx.newPage(); t.on('pageerror', e => errs.push(e.message));
  await t.goto(BASE + '/'); await t.fill("#code", code2); await t.click('#join button');
  await t.waitForSelector(`[data-b="${i}"]`); await t.click(`[data-b="${i}"]`); await t.waitForSelector('#ready');
  tabs.push(t);
}
await tabs[0].waitForTimeout(1200);
const on2 = (await (await fetch(`${BASE}/api/team?code=${code2}`)).json()).online || [];
ok(on2.length === 4, '4 schede dello stesso browser = 4 badge connessi: ' + JSON.stringify(on2));
ok(!(await tabs[3].$('.dupfx')), 'nessun falso avviso di badge doppio tra schede diverse');
await tabs[0].reload(); await tabs[0].waitForSelector('#ready');

ok(await tabs[0].$eval('.bcard .tag', e => e.textContent) === 'sei tu', 'ricaricando la scheda il badge resta il suo');
tabs[3].on('dialog', d => d.accept());
await tabs[3].click('#exit'); await tabs[3].waitForSelector('#code');
await tabs[3].fill('#code', code); await tabs[3].click('#join button');
ok(!!(await tabs[3].waitForSelector('[data-b="2"]', { timeout: 5000 }).catch(() => null)), 'pulsante Esci: si può entrare in un\'altra squadra');
await tabs[3].click('[data-b="2"]'); await tabs[3].waitForSelector('.final, #gatein, #ready, #enter').catch(() => {});
const fresh = await bctx.newPage(); await fresh.goto(BASE + '/'); await fresh.waitForSelector('#code');
await fresh.waitForSelector('#resume .resume', { timeout: 5000 }).catch(() => {});
ok(!!(await fresh.$('#resume .resume')), 'scheda nuova: home con codice libero + «Riprendi»');
await fresh.screenshot({ path: OUT + 'f-resume.png' });

// lezioni: presentatore guida il proiettore
const lctx = await b.newContext({ viewport: { width: 1400, height: 850 } }); ctxs.push(lctx);
const proj = await lctx.newPage(); proj.on('pageerror', e => errs.push(e.message));
await proj.goto(BASE + '/lezione.html?r=tps');
const pres = await lctx.newPage(); pres.on('pageerror', e => errs.push(e.message));
await pres.goto(BASE + '/lezione.html?r=tps&p=1');
await pres.keyboard.press('ArrowRight'); await pres.keyboard.press('ArrowRight');
await proj.waitForTimeout(600);
ok(await proj.$eval('.sl-head span:last-child', e => e.textContent) === '3 / 4', 'il proiettore segue il presentatore');
await pres.click('#sws [data-i="0"]'); await pres.click('#sws [data-i="3"]');
await proj.waitForTimeout(400);
ok(await proj.$eval('#dv', e => e.textContent) === '9', 'interruttori sincronizzati (1001 = 9)');
await pres.screenshot({ path: OUT + 'f-pres.png' });
await proj.screenshot({ path: OUT + 'f-proj.png' });

await (await fetch(`${BASE}/api/admin`, { method: 'POST', headers: { 'x-pin': 'OD2026', 'content-type': 'application/json' }, body: JSON.stringify({ op: 'timer', minutes: 0 }) })).json();
ok(!errs.length, 'nessun errore in console ' + JSON.stringify(errs));
await b.close();
process.exit(fails ? 1 : 0);
