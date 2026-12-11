// codice-rosso server di sync per Render (o qualsiasi host Node).
// Stessa API del Durable Object: /api/health, /api/admin/*, /api/team,
// /api/board, /api/op, /api/admin e il WebSocket /api/ws.
// Stato: in memoria + salvataggio su Redis/Key Value (REDIS_URL) o su file.
import http from 'node:http';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';
import { apply, newTeam, makeCode, progress, phaseLabel, currentRoom, score, pauseOverlap, inRoom } from '../public/assets/logic.js';
import { ROUTES, ROOMS, ROLES, WARMUPS, PHRASE, expand } from '../src/data.mjs';
import { GUIDE } from '../src/guide.mjs';

const PORT = Number(process.env.PORT || 8790);
const PIN = String(process.env.ADMIN_PIN || 'OD2026').toUpperCase();
const FILE = process.env.DATA_FILE || '/tmp/codice-rosso-teams.json';
const pinOk = p => String(p || '').trim().toUpperCase() === PIN;

// ---- persistenza ----
let redis = null;
let teams = {};
// regia: timer globale e pausa per tutti
let event = { timerEnd: null, timerLen: null, paused: false, pausedAt: null };
async function load() {
  if (process.env.REDIS_URL) {
    try {
      const { createClient } = await import('redis');
      redis = createClient({ url: process.env.REDIS_URL });
      redis.on('error', e => console.error('redis', e.message));
      await redis.connect();
      const raw = await redis.get('codice-rosso:teams');
      if (raw) teams = JSON.parse(raw);
      const ev = await redis.get('codice-rosso:event');
      if (ev) event = { ...event, ...JSON.parse(ev) };
      console.log('stato da Redis:', Object.keys(teams).length, 'squadre');
      return;
    } catch (e) { console.error('Redis non disponibile, uso il file:', e.message); redis = null; }
  }
  try { const d = JSON.parse(fs.readFileSync(FILE, 'utf8')); teams = d.teams || d; if (d.event) event = { ...event, ...d.event }; } catch { teams = {}; }
}
let saving = null;
function save() {
  if (redis) saving = redis.multi().set('codice-rosso:teams', JSON.stringify(teams)).set('codice-rosso:event', JSON.stringify(event)).exec().catch(e => console.error('save', e.message));
  else {
    // scrittura atomica: file temporaneo e poi rinomina (mai un file a metà)
    try { fs.writeFileSync(FILE + '.tmp', JSON.stringify({ teams, event })); fs.renameSync(FILE + '.tmp', FILE); } catch (e) { console.error('save', e.message); }
  }
}

// ---- socket ----
const sockets = new Set(); // ws con ws.meta = {kind:'admin'|'board'|'team', code, badge}
const send = (ws, d) => { try { if (ws.readyState === 1) ws.send(JSON.stringify(d)); } catch {} };
const online = code => [...new Set([...sockets].filter(w => w.meta.kind === 'team' && w.meta.code === code).map(w => w.meta.badge))];
const allOnline = () => Object.fromEntries(Object.keys(teams).map(c => [c, online(c)]));
// cosa sta facendo ogni badge: { CODE: { 1: 'testo', ... } }
const allDoing = () => {
  const o = {};
  for (const w of sockets) if (w.meta.kind === 'team' && w.meta.doing) (o[w.meta.code] ||= {})[w.meta.badge] = w.meta.doing;
  return o;
};
const board = (now = Date.now()) => Object.values(teams).map(t => ({
  code: t.code, name: t.name, started: t.started, finished: t.finished, progress: progress(t), phase: phaseLabel(t), room: currentRoom(t), running: inRoom(t), ...score(t, now, event),
}));
const teamsMsg = () => ({ type: 'teams', teams, online: allOnline(), doing: allDoing(), event, now: Date.now() });
function pushAdmin() {
  const now = Date.now();
  let a, b;
  for (const ws of sockets) {
    if (ws.meta.kind === 'admin') send(ws, a ||= teamsMsg());
    else if (ws.meta.kind === 'board') send(ws, b ||= { type: 'board', board: board(), event, now });
  }
}
let adminT = null;
const pushAdminSoon = () => { if (!adminT) adminT = setTimeout(() => { adminT = null; pushAdmin(); }, 300); };
const pushEvent = () => { const m = { type: 'event', event, now: Date.now() }; for (const ws of sockets) send(ws, m); };
function push(code) {
  const t = teams[code];
  const msg = t ? { type: 'team', team: t, online: online(code) } : { type: 'gone' };
  for (const ws of sockets) if (ws.meta.kind === 'team' && ws.meta.code === code) send(ws, msg);
  pushAdmin();
}

function adminOp(body) {
  const now = Date.now();
  if (body.op === 'create') {
    let code; do { code = makeCode(); } while (teams[code]);
    teams[code] = newTeam({ code, name: body.name || `Squadra ${Object.keys(teams).length + 1}`, route: body.route, size: Number(body.size) }, now);
    if (body.name) teams[code].nameSet = true; // nome dato dalla guida: i ragazzi lo trovano già scritto
    save(); pushAdmin();
    return { ok: true, code };
  }
  if (body.op === 'delete') { delete teams[body.code]; save(); push(body.code); return { ok: true }; }
  if (body.op === 'deleteAll') {
    const codes = Object.keys(teams); teams = {}; save(); codes.forEach(push); pushAdmin();
    return { ok: true };
  }
  if (body.op === 'act') {
    const t = teams[body.code];
    if (!t) return { ok: false, error: 'Squadra inesistente' };
    if (apply(t, body.act || {}, { now, admin: true })) { save(); push(body.code); }
    return { ok: true };
  }
  if (body.op === 'list') return { ok: true, ...teamsMsg() };
  if (body.op === 'broadcast') {
    const text = String(body.text || '').trim().slice(0, 300);
    if (!text) return { ok: false, error: 'Messaggio vuoto' };
    const to = body.code ? String(body.code).toUpperCase() : null;
    if (to && !teams[to]) return { ok: false, error: 'Squadra inesistente' };
    const m = { type: 'msg', text, to, t: now };
    let n = 0;
    for (const ws of sockets) if ((ws.meta.kind === 'team' && (!to || ws.meta.code === to)) || (ws.meta.kind === 'board' && !to)) { send(ws, m); if (ws.meta.kind === 'team') n++; }
    if (to) { teams[to].log.push({ t: now, m: 'Messaggio guide: ' + text }); save(); pushAdmin(); }
    return { ok: true, sent: n };
  }
  if (body.op === 'timer') {
    const min = Number(body.minutes);
    if (min > 0 && min <= 240) event = { ...event, timerLen: min * 60000, timerEnd: now + min * 60000, pausedAt: event.paused ? now : null };
    else event = { ...event, timerEnd: null, timerLen: null };
    save(); pushEvent(); pushAdmin();
    return { ok: true, event };
  }
  if (body.op === 'pause') {
    const on = !!body.on;
    if (on === event.paused) return { ok: true, event };
    if (on) event = { ...event, paused: true, pausedAt: now };
    else {
      // il timer resta fermo durante la pausa
      if (event.timerEnd && event.pausedAt) event.timerEnd += now - event.pausedAt;
      // il tempo di gioco delle squadre non conta la pausa
      if (event.pausedAt) for (const t of Object.values(teams)) { const d = pauseOverlap(t, event.pausedAt, now); if (d) t.pausedMs = (t.pausedMs || 0) + d; }
      event = { ...event, paused: false, pausedAt: null };
    }
    save(); pushEvent(); pushAdmin();
    return { ok: true, event };
  }
  return { ok: false, error: 'op sconosciuta' };
}
function playerAct(code, badge, act) {
  const t = teams[code];
  if (!t || !act) return null;
  if (apply(t, { ...act, b: badge }, { now: Date.now(), admin: false })) { save(); push(code); }
  return t;
}

// ---- HTTP ----
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-pin', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
function json(res, d, s = 200) {
  res.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS });
  res.end(JSON.stringify(d));
}
const body = req => new Promise(r => { let s = ''; req.on('data', c => { s += c; if (s.length > 1e5) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(s)); } catch { r({}); } }); });
const path = u => u.pathname.replace(/^\/api/, '') || '/';

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = path(u);
  const pin = req.headers['x-pin'] || u.searchParams.get('pin');
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  if (p === '/' ) return json(res, { ok: true, service: 'codice-rosso-sync' });
  if (p === '/health') return json(res, { ok: true, sync: true, teams: Object.keys(teams).length });
  if (p.startsWith('/admin/') || (p === '/admin' && req.method === 'POST')) {
    if (!pinOk(pin)) { await new Promise(r => setTimeout(r, 600)); return json(res, { ok: false, error: 'PIN errato' }, 401); }
    if (p === '/admin/check') return json(res, { ok: true, sync: true });
    if (p === '/admin/guide') return json(res, {
      ok: true, rooms: ROOMS, roles: ROLES, warmups: WARMUPS, phrase: PHRASE, guide: GUIDE,
      routes: Object.fromEntries(Object.keys(ROUTES).map(r => [r, expand(r)])),
    });
    if (p === '/admin') return json(res, adminOp(await body(req)));
  }
  if (p === '/team') {
    const code = (u.searchParams.get('code') || '').toUpperCase();
    return teams[code] ? json(res, { ok: true, team: teams[code], online: online(code), event }) : json(res, { ok: false, error: 'Codice squadra non trovato' }, 404);
  }
  if (p === '/board') return json(res, { ok: true, board: board(), event, now: Date.now() });
  if (p === '/op' && req.method === 'POST') {
    const b = await body(req);
    const t = playerAct(String(b.team || '').toUpperCase(), Number(b.badge), b.act);
    return t ? json(res, { ok: true, team: t, online: online(t.code) }) : json(res, { ok: false }, 404);
  }
  json(res, { ok: false, error: 'not found' }, 404);
});

const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const u = new URL(req.url, 'http://x');
  if (path(u) !== '/ws') return socket.destroy();
  let meta;
  if (u.searchParams.get('admin') === '1') {
    if (!pinOk(u.searchParams.get('pin'))) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); return socket.destroy(); }
    meta = { kind: 'admin' };
  } else if (u.searchParams.get('board') === '1') meta = { kind: 'board' };
  else {
    const code = (u.searchParams.get('team') || '').toUpperCase();
    const badge = Number(u.searchParams.get('badge'));
    if (!teams[code] || !(badge >= 1 && badge <= 4)) { socket.write('HTTP/1.1 404 Not Found\r\n\r\n'); return socket.destroy(); }
    meta = { kind: 'team', code, badge, cid: String(u.searchParams.get('cid') || '').slice(0, 40), dev: String(u.searchParams.get('dev') || '').slice(0, 40) };
  }
  wss.handleUpgrade(req, socket, head, ws => {
    ws.meta = meta; ws.alive = true; sockets.add(ws);
    if (meta.kind === 'admin') send(ws, teamsMsg());
    else if (meta.kind === 'board') send(ws, { type: 'board', board: board(), event, now: Date.now() });
    else {
      // stesso badge già aperto su un altro PC (con un altro id): avviso solo il nuovo.
      // Stesso browser (scheda chiusa e riaperta, «Riprendi»): nessun avviso, è lo stesso ragazzo.
      const other = [...sockets].some(w => w !== ws && w.meta.kind === 'team' && w.meta.code === meta.code && w.meta.badge === meta.badge && w.meta.cid !== meta.cid && !(meta.dev && w.meta.dev === meta.dev));
      send(ws, { type: 'event', event, now: Date.now() });
      if (other) send(ws, { type: 'dup', badge: meta.badge });
      push(meta.code);
    }
    ws.on('pong', () => { ws.alive = true; });
    ws.on('message', raw => {
      ws.alive = true;
      const s = raw.toString();
      if (s === 'ping') { try { ws.send('pong'); } catch {} return; }
      let m; try { m = JSON.parse(s); } catch { return; }
      if (meta.kind === 'admin') { const r = adminOp(m); if (m.rid) send(ws, { type: 'res', rid: m.rid, ...r }); }
      else if (meta.kind === 'team') {
        if (typeof m.presence === 'string') { const d = m.presence.slice(0, 80); if (d !== meta.doing) { meta.doing = d; pushAdminSoon(); } }
        if (m.act) playerAct(meta.code, meta.badge, m.act);
        if (m.rid) send(ws, { type: 'res', rid: m.rid, ok: true });
      }
    });
    const bye = () => { if (sockets.delete(ws) && meta.kind === 'team') push(meta.code); };
    ws.on('close', bye); ws.on('error', bye);
  });
});
// socket morti fuori
setInterval(() => { for (const ws of sockets) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch {} } }, 30000);

await load();
server.listen(PORT, () => console.log('codice-rosso-sync su porta', PORT));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { save(); await saving; process.exit(0); });
