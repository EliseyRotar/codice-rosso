// codice-rosso-sync: Worker che ospita il Durable Object "Hub".
// Un solo Hub ("evento") tiene tutte le squadre e smista gli aggiornamenti
// via WebSocket a giocatori e guide. Lo chiama solo la Function di Pages.
import { DurableObject } from 'cloudflare:workers';
import { apply, newTeam, makeCode, progress, phaseLabel, currentRoom } from '../public/assets/logic.js';

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.teams = {};
    ctx.blockConcurrencyWhile(async () => { this.teams = (await ctx.storage.get('teams')) || {}; });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async save() { await this.ctx.storage.put('teams', this.teams); }

  online(code) {
    const s = new Set();
    for (const ws of this.ctx.getWebSockets('t:' + code)) {
      const tag = this.ctx.getTags(ws).find(x => x.startsWith('b:'));
      if (tag) s.add(Number(tag.split(':')[2]));
    }
    return [...s];
  }

  allOnline() {
    const o = {};
    for (const c of Object.keys(this.teams)) o[c] = this.online(c);
    return o;
  }

  send(ws, d) { try { ws.send(JSON.stringify(d)); } catch {} }

  push(code) {
    const t = this.teams[code];
    const msg = t ? { type: 'team', team: t, online: this.online(code) } : { type: 'gone' };
    for (const ws of this.ctx.getWebSockets('t:' + code)) this.send(ws, msg);
    this.pushAdmin();
  }

  pushAdmin() {
    const admins = this.ctx.getWebSockets('admin');
    const boards = this.ctx.getWebSockets('board');
    if (admins.length) {
      const msg = { type: 'teams', teams: this.teams, online: this.allOnline(), now: Date.now() };
      for (const ws of admins) this.send(ws, msg);
    }
    if (boards.length) {
      const msg = { type: 'board', board: this.board(), now: Date.now() };
      for (const ws of boards) this.send(ws, msg);
    }
  }

  board() {
    return Object.values(this.teams).map(t => ({
      name: t.name, started: t.started, finished: t.finished, progress: progress(t), phase: phaseLabel(t), room: currentRoom(t),
    }));
  }

  async adminOp(body) {
    const now = Date.now();
    if (body.op === 'create') {
      let code; do { code = makeCode(); } while (this.teams[code]);
      this.teams[code] = newTeam({ code, name: body.name || `Squadra ${Object.keys(this.teams).length + 1}`, route: body.route, size: Number(body.size) }, now);
      await this.save(); this.pushAdmin();
      return { ok: true, code };
    }
    if (body.op === 'delete') {
      delete this.teams[body.code]; await this.save(); this.push(body.code);
      return { ok: true };
    }
    if (body.op === 'deleteAll') {
      const codes = Object.keys(this.teams);
      this.teams = {}; await this.save(); codes.forEach(c => this.push(c)); this.pushAdmin();
      return { ok: true };
    }
    if (body.op === 'act') {
      const t = this.teams[body.code];
      if (!t) return { ok: false, error: 'Squadra inesistente' };
      if (apply(t, body.act || {}, { now, admin: true })) { await this.save(); this.push(body.code); }
      return { ok: true };
    }
    if (body.op === 'list') return { ok: true, teams: this.teams, online: this.allOnline(), now };
    return { ok: false, error: 'op sconosciuta' };
  }

  async playerAct(code, badge, act) {
    const t = this.teams[code];
    if (!t || !act) return null;
    const a = { ...act, b: badge };
    if (apply(t, a, { now: Date.now(), admin: false })) { await this.save(); this.push(code); }
    return t;
  }

  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (p === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      let tags;
      if (url.searchParams.get('admin') === '1') tags = ['admin'];
      else if (url.searchParams.get('board') === '1') tags = ['board'];
      else {
        const code = (url.searchParams.get('team') || '').toUpperCase();
        const b = Number(url.searchParams.get('badge'));
        if (!this.teams[code] || !(b >= 1 && b <= 4)) { return new Response('squadra inesistente', { status: 404 }); }
        tags = ['t:' + code, `b:${code}:${b}`];
      }
      this.ctx.acceptWebSocket(server, tags);
      if (tags[0] === 'admin') this.send(server, { type: 'teams', teams: this.teams, online: this.allOnline(), now: Date.now() });
      else if (tags[0] === 'board') this.send(server, { type: 'board', board: this.board(), now: Date.now() });
      else { const code = tags[0].slice(2); this.push(code); }
      return new Response(null, { status: 101, webSocket: client });
    }
    if (p === '/team') {
      const code = (url.searchParams.get('code') || '').toUpperCase();
      const t = this.teams[code];
      return t ? json({ ok: true, team: t, online: this.online(code) }) : json({ ok: false, error: 'Codice squadra non trovato' }, 404);
    }
    if (p === '/op' && req.method === 'POST') {
      const body = await req.json().catch(() => ({}));
      const t = await this.playerAct(String(body.team || '').toUpperCase(), Number(body.badge), body.act);
      return t ? json({ ok: true, team: t, online: this.online(t.code) }) : json({ ok: false }, 404);
    }
    if (p === '/admin' && req.method === 'POST') {
      return json(await this.adminOp(await req.json().catch(() => ({}))));
    }
    if (p === '/board') return json({ ok: true, board: this.board(), now: Date.now() });
    return json({ ok: false, error: 'not found' }, 404);
  }

  async webSocketMessage(ws, raw) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const tags = this.ctx.getTags(ws);
    if (tags[0] === 'admin') {
      const res = await this.adminOp(m);
      if (m.rid) this.send(ws, { type: 'res', rid: m.rid, ...res });
      return;
    }
    if (tags[0].startsWith('t:')) {
      const [, code, b] = tags[1].split(':');
      await this.playerAct(code, Number(b), m.act);
      if (m.rid) this.send(ws, { type: 'res', rid: m.rid, ok: true });
    }
  }

  async webSocketClose(ws) {
    const tags = this.ctx.getTags(ws);
    if (tags[0] && tags[0].startsWith('t:')) {
      // la presenza si aggiorna dopo che il socket è uscito dalla lista
      const code = tags[0].slice(2);
      setTimeout(() => this.push(code), 50);
    }
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }
}

export default {
  fetch() { return new Response('codice-rosso-sync', { status: 404 }); },
};
