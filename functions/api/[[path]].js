// API del sito (Cloudflare Pages Function).
// Le soluzioni stanno qui, lato server: arrivano al browser solo dopo il PIN guida.
import { ROUTES, ROOMS, ROLES, WARMUPS, PHRASE, expand } from '../../src/data.mjs';
import { GUIDE } from '../../src/guide.mjs';

const json = (d, s = 200) => new Response(JSON.stringify(d), {
  status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const pinOk = (env, pin) => String(pin || '').trim().toUpperCase() === String(env.ADMIN_PIN || 'OD2026').toUpperCase();

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url);
  const path = '/' + [].concat(params.path || []).join('/');
  const hub = env.HUB ? env.HUB.get(env.HUB.idFromName('evento')) : null;
  const pin = request.headers.get('x-pin') || url.searchParams.get('pin');

  // Sync esterno (server Node su Render): giro tutta l'API lì, WebSocket compreso.
  if (env.SYNC_URL && !hub) {
    const target = new URL('/api' + path + url.search, env.SYNC_URL);
    if (request.headers.get('Upgrade') === 'websocket') return fetch(target.toString(), request);
    const init = { method: request.method, headers: { 'content-type': 'application/json' } };
    const xp = request.headers.get('x-pin'); if (xp) init.headers['x-pin'] = xp;
    if (request.method === 'POST') init.body = await request.text();
    try {
      const r = await fetch(target.toString(), init);
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    } catch {
      return json({ ok: false, sync: false, error: 'Server di sync non raggiungibile' }, 503);
    }
  }

  if (path === '/health') return json({ ok: true, sync: !!hub });

  if (path.startsWith('/admin')) {
    if (!pinOk(env, pin)) {
      await new Promise(r => setTimeout(r, 600));
      return json({ ok: false, error: 'PIN errato' }, 401);
    }
    if (path === '/admin/check') return json({ ok: true, sync: !!hub });
    if (path === '/admin/guide') {
      return json({
        ok: true, rooms: ROOMS, roles: ROLES, warmups: WARMUPS, phrase: PHRASE, guide: GUIDE,
        routes: Object.fromEntries(Object.keys(ROUTES).map(r => [r, expand(r)])),
      });
    }
  }

  if (!hub) return json({ ok: false, sync: false, error: 'Sync non attivo' }, 503);

  if (path === '/ws') {
    const u = new URL('https://hub/ws');
    for (const k of ['team', 'badge', 'board']) if (url.searchParams.has(k)) u.searchParams.set(k, url.searchParams.get(k));
    if (url.searchParams.get('admin') === '1') {
      if (!pinOk(env, pin)) return json({ ok: false, error: 'PIN errato' }, 401);
      u.searchParams.set('admin', '1');
    }
    return hub.fetch(new Request(u, request));
  }
  if (path === '/team') return hub.fetch('https://hub/team?code=' + encodeURIComponent(url.searchParams.get('code') || ''));
  if (path === '/board') return hub.fetch('https://hub/board');
  if (path === '/op' && request.method === 'POST') {
    return hub.fetch('https://hub/op', { method: 'POST', body: await request.text() });
  }
  if (path === '/admin' && request.method === 'POST') {
    return hub.fetch('https://hub/admin', { method: 'POST', body: await request.text() });
  }
  return json({ ok: false, error: 'not found' }, 404);
}
