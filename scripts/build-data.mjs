// Genera public/assets/data.js: dati delle prove + hash delle risposte.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { ROUTES, ROOMS, ROLES, PHRASE, WARMUPS, expand } from '../src/data.mjs';

const PIN = process.env.ADMIN_PIN || 'OD2026';
const H = s => createHash('sha256').update('cr26:' + s).digest('hex').slice(0, 24);

// blocchi minimi (senza "ripeti") per raccogliere la parola: BFS su (r,c,dir,mask)
function minBlocks(map, word) {
  const R = map.length, C = map[0].length, D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const cells = []; map.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') cells.push([r, c]); }));
  const idx = (r, c) => cells.findIndex(x => x[0] === r && x[1] === c);
  const pop = m => m.toString(2).replace(/0/g, '').length;
  const seen = new Set(); let q = [[0, 0, 0, 0]], steps = 0;
  while (q.length) {
    const nq = [];
    for (const [r, c, d, m] of q) {
      if (pop(m) === word.length) return steps;
      const k = `${r},${c},${d},${m}`; if (seen.has(k)) continue; seen.add(k);
      const [dr, dc] = D[d];
      if (r + dr >= 0 && r + dr < R && c + dc >= 0 && c + dc < C) nq.push([r + dr, c + dc, d, m]);
      nq.push([r, c, (d + 1) % 4, m], [r, c, (d + 3) % 4, m]);
      const i = idx(r, c);
      if (i >= 0 && !(m >> i & 1) && map[r][c] === word[pop(m)]) nq.push([r, c, d, m | 1 << i]);
    }
    q = nq; steps++;
  }
  throw new Error('mappa irrisolvibile ' + word);
}

const routes = {};
for (const r of Object.keys(ROUTES)) {
  routes[r] = expand(r).map((x, i) => {
    const b = i + 1, k = s => `${r}:${b}:${s}`;
    return {
      ses: { c1: x.ses.c1, shift: x.ses.shift, c2: x.ses.c2, h1: H(k('ses.1:' + x.ses.a1)), h2: H(k('ses.2:' + x.ses.seal)) },
      tps: { n: x.tps.n, a: x.tps.a, b: x.tps.b, op: x.tps.op, h2: H(k('tps.2:' + x.tps.seal)) },
      inf: { map: x.inf.map, limit: minBlocks(x.inf.map, x.inf.seal) + 1, h: H(k('inf.1:' + x.inf.seal)) },
      fin: { bits: x.fin.bits, h1: H(k('fin.1:' + x.fin.key)), c2: x.fin.c2, h2: H(k('fin.2:' + x.fin.seal)), field: x.fin.field, limit: minBlocks(x.fin.field, x.fin.seal) + 1, h3: H(k('fin.3:' + x.fin.seal)) },
    };
  });
}

const out = {
  roles: ROLES,
  rooms: ROOMS.map(({ gate, ...r }) => r),
  gates: ROOMS.map((r, i) => H(`gate:${i}:${r.gate}`)),
  pin: H('pin:' + PIN.toUpperCase()),
  phraseLen: PHRASE.length,
  phraseH: H('phrase:' + PHRASE.join(' ')),
  warmups: Object.fromEntries(Object.entries(WARMUPS).map(([k, v]) => [k, { text: v.text, show: v.show }])),
  routes,
};
writeFileSync(new URL('../public/assets/data.js', import.meta.url),
  '// Generato da scripts/build-data.mjs — non modificare a mano.\nexport const DATA = ' + JSON.stringify(out) + ';\n');
console.log('data.js ok; limiti blocchi:', Object.fromEntries(Object.entries(routes).map(([r, v]) => [r, v.map(x => [x.inf.limit, x.fin.limit])])));
