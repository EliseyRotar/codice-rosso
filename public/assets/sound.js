// Effetti sonori sintetizzati con Web Audio: niente file da scaricare.
// Pulsante muto condiviso (localStorage "cr.mute").
let ctx = null;
const KEY = 'cr.mute';
export const isMuted = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export function setMuted(m) { try { localStorage.setItem(KEY, m ? '1' : '0'); } catch {} }

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// i browser fanno partire l'audio solo dopo un gesto dell'utente
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => ac(), { once: true, capture: true });

function tone(freq, dur, { type = 'sine', vol = 0.18, at = 0, to = null, attack = 0.005 } = {}) {
  const c = ac(); if (!c || isMuted()) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(dur, { vol = 0.25, at = 0, freq = 400 } = {}) {
  const c = ac(); if (!c || isMuted()) return;
  const t0 = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(t0);
}

const S = {
  click: () => tone(880, 0.05, { type: 'square', vol: 0.06 }),
  tick: () => tone(1400, 0.025, { type: 'triangle', vol: 0.05 }),
  step: () => tone(520, 0.06, { type: 'triangle', vol: 0.07 }),
  pick: () => { tone(988, 0.08, { type: 'square', vol: 0.07 }); tone(1319, 0.12, { type: 'square', vol: 0.07, at: 0.07 }); },
  bonk: () => { tone(160, 0.25, { type: 'sawtooth', vol: 0.2, to: 60 }); noise(0.18, { vol: 0.35, freq: 300 }); },
  err: () => { tone(220, 0.14, { type: 'square', vol: 0.08 }); tone(185, 0.22, { type: 'square', vol: 0.08, at: 0.13 }); },
  ok: () => { [660, 880, 1175].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.13, at: i * 0.08 })); },
  // campanella: armoniche non intere, come una campana vera
  bell: () => {
    [[1, 0.2], [2.76, 0.08], [5.4, 0.05], [8.93, 0.03]].forEach(([m, v]) => tone(784 * m, 2.2, { vol: v, attack: 0.003 }));
    [[1, 0.16], [2.76, 0.06]].forEach(([m, v]) => tone(659 * m, 2, { vol: v, at: 0.45, attack: 0.003 }));
  },
  msg: () => { tone(740, 0.12, { type: 'triangle', vol: 0.14 }); tone(988, 0.25, { type: 'triangle', vol: 0.14, at: 0.12 }); },
  fanfare: () => {
    const n = [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [784, 0.62], [1047, 0.76]];
    n.forEach(([f, at], i) => tone(f, i === n.length - 1 ? 0.9 : 0.18, { type: 'square', vol: 0.09, at }));
    n.forEach(([f, at], i) => tone(f / 2, i === n.length - 1 ? 0.9 : 0.18, { type: 'triangle', vol: 0.1, at }));
  },
  // tocco leggero su ogni pulsante
  tap: () => tone(1100, 0.03, { type: 'triangle', vol: 0.035 }),
  // un compagno ha il suo sigillo
  seal: () => { tone(1568, 0.09, { type: 'sine', vol: 0.12 }); tone(2093, 0.22, { type: 'sine', vol: 0.1, at: 0.08 }); },
  // badge registrati / ingresso a scuola
  enter: () => { [392, 523, 659].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.12, at: i * 0.1 })); },
  whoosh: () => noise(0.35, { vol: 0.18, freq: 1200 }),
  // troppi errori: sistema bloccato
  lock: () => { tone(110, 0.5, { type: 'sawtooth', vol: 0.12 }); tone(98, 0.5, { type: 'square', vol: 0.06, at: 0.05 }); },
  unlock: () => { tone(523, 0.08, { type: 'triangle', vol: 0.1 }); tone(784, 0.14, { type: 'triangle', vol: 0.1, at: 0.08 }); },
  // rete
  down: () => { tone(660, 0.12, { type: 'triangle', vol: 0.1 }); tone(440, 0.2, { type: 'triangle', vol: 0.1, at: 0.12 }); },
  up: () => { tone(440, 0.1, { type: 'triangle', vol: 0.1 }); tone(660, 0.16, { type: 'triangle', vol: 0.1, at: 0.1 }); },
  // regia
  pause: () => { [784, 587, 392].forEach((f, i) => tone(f, 0.25, { type: 'sine', vol: 0.14, at: i * 0.16 })); },
  resume: () => { [392, 587, 784].forEach((f, i) => tone(f, 0.2, { type: 'sine', vol: 0.14, at: i * 0.12 })); },
  warn: () => { for (let i = 0; i < 3; i++) tone(988, 0.12, { type: 'square', vol: 0.07, at: i * 0.22 }); },
  timeup: () => { for (let i = 0; i < 6; i++) { tone(880, 0.16, { type: 'square', vol: 0.09, at: i * 0.3 }); tone(660, 0.14, { type: 'square', vol: 0.09, at: i * 0.3 + 0.15 }); } },
  // conto alla rovescia prima di partire
  count: () => tone(660, 0.18, { type: 'square', vol: 0.08 }),
  go: () => { tone(1320, 0.5, { type: 'square', vol: 0.09 }); tone(660, 0.5, { type: 'triangle', vol: 0.1 }); },
  // classifica: sorpasso / porta aperta da una squadra
  up2: () => { tone(784, 0.07, { type: 'triangle', vol: 0.08 }); tone(1047, 0.1, { type: 'triangle', vol: 0.08, at: 0.06 }); },
};

// lo stesso suono richiesto due volte di fila (es. dal PC e dal server) suona una volta sola
const last = {};
export const sfx = Object.fromEntries(Object.entries(S).map(([k, f]) => [k, () => {
  const n = performance.now();
  if (n - (last[k] || -1e9) < 250) return;
  last[k] = n; f();
}]));

// tocco su tutti i pulsanti (le azioni importanti hanno poi il loro suono)
addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button, .btn, summary, [role=tab]');
  if (b && !b.disabled && !b.classList.contains('mute') && !b.matches('[data-sw],[data-add],.cell.click')) sfx.tap();
}, true);

// Pulsante 🔊/🔇 da mettere nelle intestazioni.
export function muteButton() {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'mute';
  const paint = () => { b.textContent = isMuted() ? '🔇' : '🔊'; b.title = isMuted() ? 'Suoni disattivati: clicca per attivarli' : 'Suoni attivi: clicca per disattivarli'; b.setAttribute('aria-pressed', String(isMuted())); };
  b.onclick = () => { setMuted(!isMuted()); paint(); if (!isMuted()) sfx.click(); };
  paint();
  return b;
}
