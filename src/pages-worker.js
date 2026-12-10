// Entry di Pages in "advanced mode": serve i file del sito (incorporati nel bundle)
// e l'API. Generato in dist/_worker.js da scripts/bundle.mjs.
import { onRequest } from '../functions/api/[[path]].js';
import { FILES } from '../dist/files.gen.js';

const CT = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', json: 'application/json', webmanifest: 'application/manifest+json',
  txt: 'text/plain; charset=utf-8',
};
const bin = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const cache = new Map();

function serve(path) {
  let f = FILES[path];
  if (!f && !path.includes('.')) f = FILES[path.replace(/\/$/, '') + '.html'] || FILES[path.replace(/\/?$/, '/index.html')];
  if (!f) return null;
  if (!cache.has(f.p)) cache.set(f.p, f.b ? bin(f.d) : f.d);
  const ext = f.p.split('.').pop();
  const h = { 'content-type': CT[ext] || 'application/octet-stream', 'x-content-type-options': 'nosniff' };
  h['cache-control'] = ext === 'html' ? 'no-cache' : f.p.startsWith('/assets/') ? 'public, max-age=300' : 'public, max-age=86400';
  if (f.p === '/admin.html') h['x-robots-tag'] = 'noindex';
  return new Response(cache.get(f.p), { headers: h });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const path = url.pathname.slice(5).split('/').filter(Boolean);
      return onRequest({ request, env, ctx, params: { path } });
    }
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/index.html';
    return serve(p) || new Response('Pagina non trovata', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};
