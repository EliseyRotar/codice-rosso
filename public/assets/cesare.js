// Ruota del cifrario di Cesare: trascinabile, con rotellina, frecce, scatto animato,
// finestra di lettura e anteprima della parola in chiaro.
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const STEP = 360 / 26;
const NS = 'http://www.w3.org/2000/svg';
const mod = (n, m = 26) => ((n % m) + m) % m;

/**
 * mountWheel(el, { cipher, k, onChange, preview: true, hint })
 * cipher: parola cifrata (lettere evidenziate); k: spostamento iniziale.
 * Restituisce { set(k), get() }.
 */
export function mountWheel(el, opts = {}) {
  const cipher = (opts.cipher || '').toUpperCase();
  // hits: false = nessuna lettera evidenziata (nel gioco: devono trovarle da soli)
  const hl = opts.hits === false ? '' : cipher;
  let k = mod(opts.k || 0);
  let angle = k * STEP; // angolo accumulato (non ridotto: niente "giri lunghi")
  const uid = 'w' + Math.random().toString(36).slice(2, 8);

  el.classList.add('cz');
  el.innerHTML = `
    ${opts.hint ? `<div class="cz-hint">${opts.hint}</div>` : ''}
    ${cipher && opts.preview !== false ? `<div class="cz-preview" aria-live="polite">
      <div class="cz-row"><span class="cz-lab">cifrato</span>${[...cipher].map(c => `<span class="cz-t c">${c}</span>`).join('')}</div>
      <div class="cz-row"><span class="cz-lab">in chiaro</span>${[...cipher].map(() => `<span class="cz-t p"><i></i></span>`).join('')}</div>
    </div>` : ''}
    <div class="cz-stage">
      <svg class="cz-svg" viewBox="0 0 320 320" role="slider" tabindex="0" aria-label="Ruota di Cesare: trascina o usa le frecce" aria-valuemin="0" aria-valuemax="25" aria-valuenow="${k}">
        <defs>
          <radialGradient id="${uid}g" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#1f4a43"/><stop offset="1" stop-color="#0d2925"/></radialGradient>
          <filter id="${uid}s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity=".45"/></filter>
        </defs>
        <circle cx="160" cy="160" r="156" fill="url(#${uid}g)" stroke="#1c2b55" stroke-width="5"/>
        <g class="cz-outer"></g>
        <g class="cz-inner" style="transform:rotate(${angle}deg)">
          <circle cx="160" cy="160" r="117" fill="#163a34" stroke="#071613" stroke-width="3" filter="url(#${uid}s)"/>
          <g class="cz-ticks"></g><g class="cz-in"></g>
        </g>
        <path class="cz-window" d="M147 6 h26 l-1 92 h-24 z" />
        <polygon class="cz-pin" points="152,0 168,0 160,12" />
        <circle cx="160" cy="160" r="76" fill="#fffdf6" stroke="#1c2b55" stroke-width="3"/>
        <text class="cz-k" x="160" y="152">${k}</text>
        <text class="cz-kl" x="160" y="186">posti</text>
      </svg>
      <div class="cz-read" aria-hidden="true"><b class="o">A</b><span>→</span><b class="i">A</b></div>
    </div>
    <div class="cz-ctl">
      <button type="button" class="btn sm" data-d="-1" aria-label="Indietro di un posto">◀ −1</button>
      <span class="cz-tip">trascina l'anello · ⟵ ⟶</span>
      <button type="button" class="btn sm" data-d="1" aria-label="Avanti di un posto">+1 ▶</button>
      <button type="button" class="btn ghost sm" data-zero aria-label="Torna a zero">⟲ 0</button>
    </div>
    <div class="cz-strip"><table>
      <tr class="c"><th>cifrato</th>${[...AZ].map(c => `<td class="${hl.includes(c) ? 'hit' : ''}">${c}</td>`).join('')}</tr>
      <tr class="p"><th>in chiaro</th>${[...AZ].map(() => '<td></td>').join('')}</tr>
    </table></div>`;

  const svg = el.querySelector('.cz-svg');
  const outerG = el.querySelector('.cz-outer'), innerG = el.querySelector('.cz-inner'), inG = el.querySelector('.cz-in'), ticks = el.querySelector('.cz-ticks');
  const pt = (i, r) => { const a = i * STEP * Math.PI / 180; return [160 + r * Math.sin(a), 160 - r * Math.cos(a)]; };
  const txt = (g, i, r, cls) => {
    const [x, y] = pt(i, r);
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', x.toFixed(2)); t.setAttribute('y', y.toFixed(2));
    t.setAttribute('transform', `rotate(${(i * STEP).toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})`);
    t.setAttribute('class', cls); t.textContent = AZ[i]; g.appendChild(t); return t;
  };
  const outerT = [...AZ].map((c, i) => txt(outerG, i, 138, 'cz-o' + (hl.includes(c) ? ' hit' : '')));
  const innerT = [...AZ].map((_, i) => txt(inG, i, 100, 'cz-i'));
  for (let i = 0; i < 26; i++) {
    const [x1, y1] = pt(i + 0.5, 117), [x2, y2] = pt(i + 0.5, 84);
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2); l.setAttribute('class', 'cz-tick');
    ticks.appendChild(l);
  }
  const kText = el.querySelector('.cz-k');
  const stripP = [...el.querySelectorAll('.cz-strip tr.p td')];
  const prevT = [...el.querySelectorAll('.cz-t.p')];
  const read = el.querySelector('.cz-read');

  function paint(fromUser) {
    svg.setAttribute('aria-valuenow', k);
    if (kText.textContent !== String(k)) {
      kText.textContent = k;
      kText.classList.remove('pop');
      requestAnimationFrame(() => kText.classList.add('pop'));
    }
    // lettere interne evidenziate: quelle che stanno sotto le lettere cifrate
    innerT.forEach((t, j) => t.classList.toggle('hit', hl.includes(AZ[mod(j + k)])));
    stripP.forEach((td, i) => { td.textContent = AZ[mod(i - k)]; });
    read.querySelector('.o').textContent = 'A'; read.querySelector('.i').textContent = AZ[mod(-k)];
    prevT.forEach((s, i) => {
      const ch = AZ[mod(AZ.indexOf(cipher[i]) - k)];
      const inner = s.firstChild;
      if (inner.textContent !== ch) {
        inner.textContent = ch;
        s.classList.remove('flip'); void s.offsetWidth; s.classList.add('flip');
      }
    });
    if (fromUser && opts.onChange) opts.onChange(k);
  }

  function setAngle(a, snap) {
    angle = a;
    innerG.style.transition = snap ? 'transform .45s cubic-bezier(.34,1.56,.64,1)' : 'none';
    innerG.style.transform = `rotate(${angle}deg)`;
  }

  function go(newK, fromUser = true) {
    // ruota nel verso più corto verso newK
    const cur = Math.round(angle / STEP);
    let d = mod(newK - mod(cur));
    if (d > 13) d -= 26;
    k = mod(newK);
    setAngle((cur + d) * STEP, true);
    paint(fromUser);
  }

  // ---- trascinamento
  let drag = null;
  const angAt = e => {
    const r = svg.getBoundingClientRect();
    return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI;
  };
  svg.addEventListener('pointerdown', e => {
    svg.setPointerCapture(e.pointerId);
    drag = { a0: angAt(e), start: angle };
    el.classList.add('dragging');
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    let d = angAt(e) - drag.a0;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    drag.a0 += d; drag.start += d;
    setAngle(drag.start, false);
    const nk = mod(Math.round(angle / STEP));
    if (nk !== k) { k = nk; paint(true); }
  });
  const end = () => {
    if (!drag) return;
    drag = null; el.classList.remove('dragging');
    setAngle(Math.round(angle / STEP) * STEP, true);
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => { e.preventDefault(); go(k + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });
  svg.addEventListener('keydown', e => {
    const m = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (m) { e.preventDefault(); go(k + m); }
  });
  el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => go(k + Number(b.dataset.d)));
  el.querySelector('[data-zero]').onclick = () => go(0);

  paint(false);
  return { set: n => go(n, false), get: () => k };
}
