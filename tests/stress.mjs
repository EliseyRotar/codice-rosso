// Simulazione a livello di rete: tante squadre di "ragazzi robot" giocano insieme sul server di sync.
// Errori, disconnessioni, azioni via HTTP quando il socket è giù, badge doppi, comandi delle guide,
// pausa, timer, messaggi e un riavvio del server a metà partita.
// Uso: SYNC=http://localhost:8790 TEAMS=15 node tests/stress.mjs   (RESTART=1 riavvia il server locale)
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { currentRoom, ROOM_IDS, STAGES, SEAL_STAGE, score, unlocked, gated } from '../public/assets/logic.js';

const SYNC = process.env.SYNC || 'http://localhost:8790';
const WS = SYNC.replace(/^http/, 'ws');
const TEAMS = Number(process.env.TEAMS || 15);
const PIN = 'OD2026';
const RESTART = process.env.RESTART === '1';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const admin = body => fetch(`${SYNC}/api/admin`, { method: 'POST', headers: { 'x-pin': PIN, 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const getTeam = code => fetch(`${SYNC}/api/team?code=${code}`).then(r => r.json());

let paused = false;
const stats = { acts: 0, http: 0, drops: 0, dups: 0, msgs: 0, lat: [], gone: 0, events: 0 };

class Bot {
  constructor(code, badge, size) {
    this.code = code; this.badge = badge; this.size = size; this.cid = 'bot' + code + badge + Math.random().toString(36).slice(2, 6);
    this.team = null; this.queue = []; this.wait = new Map(); this.rid = 0; this.down = false; this.done = false;
  }
  connect() {
    return new Promise(res => {
      const ws = new WebSocket(`${WS}/api/ws?team=${this.code}&badge=${this.badge}&cid=${this.cid}`);
      this.ws = ws;
      ws.on('open', () => { this.down = false; res(); this.flush(); });
      ws.on('message', raw => {
        const s = raw.toString(); if (s === 'pong' || ws !== this.ws) return; // socket vecchio: ignorato, come nel gioco vero
        const m = JSON.parse(s);
        if (m.type === 'team') {
          // si confrontano solo i messaggi del socket (arrivano in ordine); lo stato preso via HTTP può essere più nuovo
          if (this.wsV != null && m.team.v < this.wsV && !this.reloaded) this.backwards = (this.backwards || 0) + 1;
          this.reloaded = false; this.wsV = m.team.v;
          this.team = m.team;
          const w = this.wait.get(m.team.v); // non usato: la latenza si misura sulla risposta
        }
        else if (m.type === 'res') { const f = this.wait.get(m.rid); if (f) { this.wait.delete(m.rid); f(m); } }
        else if (m.type === 'msg') stats.msgs++;
        else if (m.type === 'dup') stats.dups++;
        else if (m.type === 'gone') stats.gone++;
        else if (m.type === 'event') { stats.events++; paused = !!m.event.paused; }
      });
      ws.on('close', () => { this.down = true; res(); });
      ws.on('error', () => {});
    });
  }
  async act(a) { this.queue.push({ ...a, b: this.badge }); stats.acts++; await this.flush(); }
  async flush() {
    if (this.flushing) return; this.flushing = true;
    try {
      while (this.queue.length) {
        const x = this.queue[0]; let good = false; const t0 = Date.now();
        if (this.ws && this.ws.readyState === 1) {
          const rid = ++this.rid;
          const p = new Promise(r => { this.wait.set(rid, r); setTimeout(() => { if (this.wait.has(rid)) { this.wait.delete(rid); r(null); } }, 8000); });
          try { this.ws.send(JSON.stringify({ act: x, rid })); } catch {}
          good = !!(await p);
        } else {
          try {
            const r = await fetch(`${SYNC}/api/op`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ team: this.code, badge: this.badge, act: x }) });
            good = r.ok || r.status === 404; stats.http++;
            if (r.ok) { const j = await r.json(); if (!this.team || j.team.v >= this.team.v) this.team = j.team; }
          } catch { good = false; }
        }
        if (!good) { await sleep(500); continue; }
        stats.lat.push(Date.now() - t0);
        this.queue.shift();
      }
    } finally { this.flushing = false; }
  }
  drop() { stats.drops++; this.down = true; try { this.ws.terminate(); } catch {} }
  me() { return this.team.players[this.badge]; }
  async play() {
    await this.connect();
    while (!this.team) await sleep(50);
    for (let guard = 0; guard < 4000 && !this.done; guard++) {
      await sleep(rnd(40, 160));
      if (paused) continue;
      // ogni tanto il Wi-Fi cade: per qualche secondo si gioca via HTTP, poi si riconnette
      if (Math.random() < 0.006 && !this.down) { this.drop(); setTimeout(() => this.connect(), rnd(300, 2500)); }
      const t = this.team;
      if (this.badge > t.size) { this.done = true; break; }
      if (!t.namesDone) {
        // quanti sono: la squadra sceglie (il primo badge) la dimensione giusta
        if (this.badge === 1 && t.size !== this.size) { await this.act({ a: 'size', n: this.size }); continue; }
        if (this.badge > t.size) continue;
        const nm = { [this.badge]: { n: 'Bot' + this.badge, c: this.code } };
        if (this.badge === 1 && !t.nameSet) { await this.act({ a: 'names', names: nm, teamName: 'Robot ' + this.code }); continue; }
        if (!t.names[this.badge].n) { await this.act({ a: 'names', names: nm }); continue; }
        // a volte si preme «pronto» e poi lo si toglie
        if (Math.random() < 0.3) await this.act({ a: 'ready', on: !(t.ready && t.ready[this.badge]) });
        continue;
      }
      const r = currentRoom(t);
      if (r >= 4) { this.done = true; break; }
      // la porta non si apre da sola: quando tutti hanno il sigillo, ognuno scrive quelli di tutti
      if (t.gate[r] && !unlocked(t, this.badge, r)) {
        let all = true; for (let x = 1; x <= t.size; x++) if (!t.players[x].seal[ROOM_IDS[r]]) all = false;
        if (all) { await this.act({ a: 'door', r, manual: true }); continue; }
      }
      if (!t.gate[r]) {
        if (Math.random() < 0.25) await this.act({ a: 'err', s: 'gate.' + r });
        else if (Math.random() < 0.3 && !gated(t, this.badge, r)) await this.act({ a: 'gate', r });
        continue;
      }
      const id = ROOM_IDS[r];
      const next = STAGES[id].find(s => !this.me().done[s]);
      if (!next) continue; // sigillo pronto, aspetta i compagni
      if (Math.random() < 0.3) { await this.act({ a: 'err', s: next }); continue; }
      if (Math.random() < 0.4) await this.act({ a: 'solve', s: next, ...(SEAL_STAGE[id] === next ? { seal: 'S' + this.badge } : {}) });
    }
  }
}

async function main() {
  let server = null;
  const startServer = async () => {
    server = spawn('node', ['server/index.mjs'], { env: { ...process.env, PORT: new URL(SYNC).port }, stdio: ['ignore', 'pipe', 'pipe'] });
    server.stderr.on('data', d => { const s = String(d); if (!/redis/.test(s)) { console.log('SERVER ERR', s); serverErrors++; } });
    for (let i = 0; i < 50; i++) { try { if ((await fetch(SYNC + '/api/health')).ok) return; } catch {} await sleep(100); }
  };
  let serverErrors = 0;
  if (RESTART) { try { await fetch(SYNC + '/api/health'); console.log('c\'è già un server: niente riavvio'); } catch { await startServer(); } }

  await admin({ op: 'deleteAll' });
  await admin({ op: 'timer', minutes: 0 }); await admin({ op: 'pause', on: false });
  const codes = [];
  for (let i = 0; i < TEAMS; i++) {
    const size = i % 5 === 4 ? 3 : 4;
    const r = await admin({ op: 'create', route: 'ABC'[i % 3], ...(i % 4 === 0 ? { name: 'Nome guida ' + i } : {}) });
    codes.push({ code: r.code, size });
  }
  ok(codes.every(c => c.code), `${TEAMS} squadre create`);
  const bots = [];
  for (const { code, size } of codes) for (let b = 1; b <= 4; b++) bots.push(new Bot(code, b, size));

  // un PC in più sullo stesso badge della prima squadra: deve ricevere l'avviso
  const extra = new Bot(codes[0].code, 2, 4); extra.cid = 'altro-pc';

  const t0 = Date.now();
  const playing = bots.map(b => b.play());
  await sleep(300); await extra.connect(); await sleep(300);
  ok(stats.dups >= 1, 'badge doppio su un altro PC: avviso "dup"');
  extra.ws.close();

  // regia delle guide durante la partita
  const regia = (async () => {
    await sleep(1500); await admin({ op: 'broadcast', text: 'Messaggio a tutti' });
    await admin({ op: 'timer', minutes: 60 });
    await sleep(1000); await admin({ op: 'pause', on: true });
    const ev1 = (await admin({ op: 'list' })).event;
    await sleep(1500); await admin({ op: 'pause', on: false });
    const ev2 = (await admin({ op: 'list' })).event;
    ok(ev2.timerEnd - ev1.timerEnd >= 1400, `in pausa il timer resta fermo (+${ev2.timerEnd - ev1.timerEnd} ms)`);
    await admin({ op: 'broadcast', text: 'Solo voi', code: codes[1].code });
    await admin({ op: 'act', code: codes[2].code, act: { a: 'unlock', b: 1, s: 'ses.1' } });
    if (RESTART && server) {
      await sleep(2500);
      console.log('…riavvio del server a metà partita');
      for (const b of bots) b.reloaded = true;
      server.kill('SIGTERM'); await new Promise(r => server.once('exit', r));
      await sleep(800);
      await startServer();
      // i bot si riconnettono da soli
      for (const b of bots) if (b.down) b.connect();
    }
  })();
  // riconnessione dei bot caduti (come fa Live nel browser)
  const reconn = setInterval(() => { for (const b of bots) if (b.down && !b.connecting && !b.done) { b.connecting = true; b.connect().then(() => { b.connecting = false; }); } }, 700);

  await regia;
  const res = await Promise.race([Promise.all(playing).then(() => 'ok'), sleep(240000).then(() => 'timeout')]);
  clearInterval(reconn);
  ok(res === 'ok', `tutti i bot hanno finito (${Math.round((Date.now() - t0) / 1000)} s)`);
  await sleep(800);
  for (const b of bots) await b.flush();

  // verifiche finali
  const list = await admin({ op: 'list' });
  const T = list.teams;
  ok(Object.keys(T).length === TEAMS, 'nessuna squadra persa');
  ok(Object.values(T).every(t => t.finished), 'tutte le squadre al finale: ' + Object.values(T).filter(t => !t.finished).map(t => t.code + ':' + currentRoom(t)).join(' '));
  let incoherent = 0;
  for (const b of bots) {
    if (b.down) await b.connect();
  }
  await sleep(800);
  for (const b of bots) { const s = T[b.code]; if (!b.team || b.team.v !== s.v) incoherent++; }
  ok(incoherent === 0, `ogni PC vede la stessa versione del server (${incoherent} diversi)`);
  ok(bots.every(b => !b.backwards), 'nessun PC ha visto lo stato tornare indietro');
  const named = Object.values(T).filter(t => /^Robot /.test(t.name) || /^Nome guida/.test(t.name)).length;
  ok(named === TEAMS, `nome di squadra presente su tutte (${named}/${TEAMS})`);
  const board = await fetch(SYNC + '/api/board').then(r => r.json());
  ok(board.board.length === TEAMS && board.board.every(x => x.points > 0 && x.progress === 100), 'classifica completa, punti > 0, 100%');
  const sc = Object.values(T).map(t => score(t));
  ok(sc.every(s => s.errors >= 0 && s.ms > 0), 'punteggio coerente');
  ok(T[codes[2].code].helps >= 1, 'aiuto della guida contato nel punteggio');
  ok(Object.values(T).every((t, i) => t.size === codes.find(c => c.code === t.code).size), 'ogni squadra gioca con il numero di ragazzi scelto (3 o 4)');
  ok(Object.values(T).every(t => t.startAt && t.namesDoneAt && t.startAt > t.namesDoneAt), 'ogni squadra è partita con «tutti pronti» e conto alla rovescia');
  ok(stats.msgs >= bots.length, `messaggi delle guide arrivati (${stats.msgs})`);
  ok(serverErrors === 0, 'nessun errore nel server');
  const lat = stats.lat.sort((a, b) => a - b);
  console.log(`azioni ${stats.acts}, via HTTP ${stats.http}, cadute Wi-Fi ${stats.drops}, latenza mediana ${lat[lat.length >> 1]} ms, 99° ${lat[Math.floor(lat.length * 0.99)]} ms`);

  for (const b of bots) try { b.ws.close(); } catch {}
  if (process.env.KEEP !== '1') await admin({ op: 'deleteAll' });
  await admin({ op: 'timer', minutes: 0 });
  if (server) server.kill('SIGTERM');
  console.log(fails ? `\n${fails} controlli FALLITI` : '\nTutto OK');
  process.exit(fails ? 1 : 0);
}
main();
