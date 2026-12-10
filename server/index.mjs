// codice-rosso server di sync per Render (o qualsiasi host Node).
// Stessa API del Durable Object: /api/health, /api/admin/*, /api/team,
// /api/board, /api/op, /api/admin e il WebSocket /api/ws.
// Stato: in memoria + salvataggio su Redis/Key Value (REDIS_URL) o su file.
import http from 'node:http';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';
import { apply, newTeam, makeCode, progress, phaseLabel, currentRoom } from '../public/assets/logic.js';
import { ROUTES, ROOMS, ROLES, WARMUPS, PHRASE, expand } from '../src/data.mjs';
import { GUIDE } from '../src/guide.mjs';

const PORT = Number(process.env.PORT || 8790);
const PIN = String(process.env.ADMIN_PIN || 'OD2026').toUpperCase();
const FILE = process.env.DATA_FILE || '/tmp/codice-rosso-teams.json';
const pinOk = p => String(p || '').trim().toUpperCase() === PIN;

// ---- persistenza ----
let redis = null;
let teams = {};
async function load() {
  if (process.env.REDIS_URL) {
    try {
      const { createClient } = await import('redis');
      redis = createClient({ url: process.env.REDIS_URL });
      redis.on('error', e => console.error('redis', e.message));
      await redis.connect();
      const raw = await redis.get('codice-rosso:teams');
      if (raw) teams = JSON.parse(raw);
      console.log('stato da Redis:', Object.keys(teams).length, 'squadre');
      return;
    } catch (e) { console.error('Redis non disponibile, uso il file:', e.message); redis = null; }
  }
  try { teams = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { teams = {}; }
}
let saving = null;
function save() {
  const data = JSON.stringify(teams);
  if (redis) saving = redis.set('codice-rosso:teams', data).catch(e => console.error('save', e.message));
  else fs.writeFile(FILE, data, () => {});
}

// ---- socket ----
const sockets = new Set(); // ws con ws.meta = {kind:'admin'|'board'|'team', code, badge}
const send = (ws, d) => { try { if (ws.readyState === 1) ws.send(JSON.stringify(d)); } catch {} };
const online = code => [...new Set([...sockets].filter(w => w.meta.kind === 'team' && w.meta.code === code).map(w => w.meta.badge))];
const allOnline = () => Object.fromEntries(Object.keys(teams).map(c => [c, online(c)]));
const board = () => Object.values(teams).map(t => ({
  name: t.name, started: t.started, finished: t.finished, progress: progress(t), phase: phaseLabel(t), room: currentRoom(t),
}));
function pushAdmin() {
  const now = Date.now();
  let a, b;
  for (const ws of sockets) {
    if (ws.meta.kind === 'admin') send(ws, a ||= { type: 'teams', teams, online: allOnline(), now });
    else if (ws.meta.kind === 'board') send(ws, b ||= { type: 'board', board: board(), now });
  }
}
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
  if (body.op === 'list') return { ok: true, teams, online: allOnline(), now };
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
    return teams[code] ? json(res, { ok: true, team: teams[code], online: online(code) }) : json(res, { ok: false, error: 'Codice squadra non trovato' }, 404);
  }
  if (p === '/board') return json(res, { ok: true, board: board(), now: Date.now() });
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
    meta = { kind: 'team', code, badge };
  }
  wss.handleUpgrade(req, socket, head, ws => {
    ws.meta = meta; ws.alive = true; sockets.add(ws);
    if (meta.kind === 'admin') send(ws, { type: 'teams', teams, online: allOnline(), now: Date.now() });
    else if (meta.kind === 'board') send(ws, { type: 'board', board: board(), now: Date.now() });
    else push(meta.code);
    ws.on('pong', () => { ws.alive = true; });
    ws.on('message', raw => {
      ws.alive = true;
      const s = raw.toString();
      if (s === 'ping') { try { ws.send('pong'); } catch {} return; }
      let m; try { m = JSON.parse(s); } catch { return; }
      if (meta.kind === 'admin') { const r = adminOp(m); if (m.rid) send(ws, { type: 'res', rid: m.rid, ...r }); }
      else if (meta.kind === 'team') { playerAct(meta.code, meta.badge, m.act); if (m.rid) send(ws, { type: 'res', rid: m.rid, ok: true }); }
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
