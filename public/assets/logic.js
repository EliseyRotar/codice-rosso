// Logica di squadra condivisa: la usano il server di sync (Durable Object)
// e il browser in modalità senza rete. Funzioni pure su un oggetto "team".

export const ROOM_IDS = ['ses', 'tps', 'inf', 'fin'];
export const STAGES = {
  ses: ['ses.1', 'ses.2'],
  tps: ['tps.1', 'tps.2'],
  inf: ['inf.1'],
  fin: ['fin.1', 'fin.2', 'fin.3'],
};
export const SEAL_STAGE = { ses: 'ses.2', tps: 'tps.2', inf: 'inf.1', fin: 'fin.3' };

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeCode(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return s;
}

const blankPlayer = () => ({ done: {}, seal: {}, err: 0 });

export function newTeam({ code, name, route = 'A', size = 4 }, now = Date.now()) {
  return {
    code,
    name: String(name || 'Squadra').slice(0, 40),
    route: 'ABC'.includes(route) ? route : 'A',
    size: size === 3 ? 3 : 4,
    created: now,
    started: null,
    finished: null,
    names: { 1: { n: '', c: '' }, 2: { n: '', c: '' }, 3: { n: '', c: '' }, 4: { n: '', c: '' } },
    namesDone: false,
    ready: { 1: false, 2: false, 3: false, 4: false },
    gate: [false, false, false, false],
    door: [false, false, false, false],
    gateAt: [null, null, null, null],
    doorAt: [null, null, null, null],
    players: { 1: blankPlayer(), 2: blankPlayer(), 3: blankPlayer(), 4: blankPlayer() },
    log: [],
    v: 0,
  };
}

export const currentRoom = t => {
  const i = t.door.indexOf(false);
  return i < 0 ? 4 : i;
};

export function phaseLabel(t) {
  const NAMES = ['Lab SISTEMI', 'Lab TPSIT', 'Lab INFO', 'Presidenza'];
  if (!t.namesDone) return 'Registrazione badge';
  const r = currentRoom(t);
  if (r >= 4) return 'Finale ✔';
  return (t.gate[r] ? '' : 'Cancello · ') + NAMES[r];
}

export function progress(t) {
  // percentuale di prove risolte dalla squadra (solo badge in gioco)
  let tot = 0, done = 0;
  for (let b = 1; b <= t.size; b++) {
    for (const r of ROOM_IDS) for (const s of STAGES[r]) { tot++; if (t.players[b].done[s]) done++; }
  }
  if (t.finished) return 100;
  return Math.round((done / tot) * 100);
}

function log(t, m, now) {
  t.log.push({ t: now, m });
  if (t.log.length > 40) t.log.splice(0, t.log.length - 40);
}

// La porta non si apre da sola: ogni ragazzo, sul suo PC, scrive i sigilli di TUTTI i compagni
// (se li devono dire a voce). Si apre quando tutti hanno il sigillo e tutti li hanno scritti.
export const unlocked = (t, b, r) => !!(t.players[b].unlock && t.players[b].unlock[r]);
function checkDoor(t, r, now) {
  if (t.door[r]) return;
  for (let b = 1; b <= t.size; b++) if (!t.players[b].seal[ROOM_IDS[r]] || !unlocked(t, b, r)) return;
  t.door[r] = true; stamp(t, 'doorAt', r, now);
  log(t, `Porta aperta: ${['Lab SISTEMI', 'Lab TPSIT', 'Lab INFO', 'Presidenza'][r]}`, now);
  if (r === 3 && !t.finished) { t.finished = now; log(t, 'Registro ripristinato! 🎉', now); }
}

// Tutti i badge in gioco hanno premuto «Sono pronto»: si parte dopo il conto alla rovescia
export const COUNTDOWN = 4000;
export const readyCount = t => { let n = 0; for (let b = 1; b <= t.size; b++) if (t.ready && t.ready[b]) n++; return n; };
function checkStart(t, now) {
  if (t.namesDone || readyCount(t) < t.size) return;
  t.namesDone = true; t.namesDoneAt = now; t.startAt = now + COUNTDOWN;
  log(t, 'Tutti pronti: si parte!', now);
}

export const TIME_REF = 60 * 60000;
// Punteggio: prove risolte, bonus per chi finisce (più veloce = più punti),
// meno punti per errori e aiuti delle guide.
// Il tempo in pausa (regia) non conta: t.pausedMs + l'eventuale pausa in corso (ev).
// Il tempo della squadra corre solo DENTRO le aule: dal cancello aperto alla porta aperta.
// Ai cancelli (spiegazione ed esercizio alla lavagna) il cronometro è fermo.
export function activeMs(t, from, to) {
  if (!t.started) return 0;
  const end = Math.min(to, t.finished || to);
  if (!t.gateAt) return Math.max(0, end - Math.max(from, t.started)); // squadre create prima di questa regola
  let s = 0;
  for (let r = 0; r < 4; r++) {
    const a = t.gateAt[r]; if (!a) continue;
    const z = Math.min(end, (t.doorAt && t.doorAt[r]) || end);
    s += Math.max(0, z - Math.max(from, a));
  }
  return s;
}
export const pauseOverlap = activeMs;
// sta giocando in un'aula (il cronometro corre)
export function inRoom(t) {
  if (!t.started || t.finished) return false;
  const r = currentRoom(t);
  return r < 4 && !!t.gate[r] && !t.door[r];
}
const stamp = (t, k, r, now) => { (t[k] ||= [null, null, null, null]); if (!t[k][r]) t[k][r] = now; };
export const gated = (t, b, r) => !!(t.players[b].gate && t.players[b].gate[r]);
export function score(t, now = Date.now(), ev = null) {
  let errors = 0;
  for (let b = 1; b <= t.size; b++) errors += t.players[b].errTot || 0;
  const helps = t.helps || 0;
  let ms = activeMs(t, 0, now) - (t.pausedMs || 0);
  if (ev && ev.paused && ev.pausedAt) ms -= activeMs(t, ev.pausedAt, now);
  ms = Math.max(0, ms);
  let points = progress(t) * 10;
  // più veloci = più punti: +1 punto ogni 2 secondi sotto i 60 minuti passati nelle aule
  const timeBonus = t.finished ? Math.max(0, Math.floor((TIME_REF - ms) / 2000)) : 0;
  if (t.finished) points += 500 + timeBonus;
  points -= errors * 10 + helps * 100;
  return { points: Math.max(0, points), errors, helps, ms, timeBonus };
}

const clean = s => String(s || '').replace(/[<>]/g, '').trim().slice(0, 30);

// Applica un'azione. Restituisce true se lo stato è cambiato.
// admin=true abilita i comandi delle guide.
export function apply(t, act, { now = Date.now(), admin = false } = {}) {
  const a = act && act.a;
  const b = Number(act.b);
  const okBadge = b >= 1 && b <= 4;
  switch (a) {
    case 'names': {
      // dopo «Registra» per 15 s arrivano ancora le lettere di chi stava finendo di scrivere
      const late = t.namesDone && !admin && !act.force;
      if (late && !(now - (t.namesDoneAt || 0) < 15000)) return false;
      if (typeof act.teamName === 'string' && act.teamName.trim()) { t.name = clean(act.teamName); t.nameSet = true; }
      for (const k of ['1', '2', '3', '4']) {
        const x = act.names && act.names[k];
        if (x) t.names[k] = { n: clean(x.n), c: clean(x.c) };
      }
      // partenza forzata solo per le guide (o un PC da solo in modalità locale): i ragazzi usano «Sono pronto»
      if (act.done && !t.namesDone && (admin || t.code === 'LOCALE')) { t.namesDone = true; t.namesDoneAt = now; log(t, 'Badge registrati', now); }
      break;
    }
    case 'size': {
      // quanti sono nella squadra: lo scelgono i ragazzi prima di partire (le guide sempre)
      const n = Number(act.n);
      if ((t.namesDone && !admin) || (n !== 3 && n !== 4) || t.size === n) return false;
      t.size = n;
      t.ready ||= {};
      if (n === 3) t.ready[4] = false;
      log(t, `Squadra da ${n}`, now);
      checkStart(t, now);
      break;
    }
    case 'ready': {
      if (t.namesDone || !okBadge || b > t.size) return false;
      const on = !!act.on;
      t.ready ||= {};
      if (!!t.ready[b] === on) return false;
      // pronto solo con il proprio nome scritto e il nome della squadra scelto
      if (on && (!String((t.names[b] || {}).n || '').trim() || !t.nameSet || String(t.name || '').trim().length < 2)) return false;
      t.ready[b] = on;
      checkStart(t, now);
      break;
    }
    case 'gate': {
      const r = Number(act.r);
      if (!(r >= 0 && r < 4) || t.gate[r]) return false;
      if (currentRoom(t) !== r && !admin) return false;
      if (!admin) {
        // ognuno scrive la parola d'ordine sul suo PC: l'aula si apre quando l'hanno scritta tutti
        if (!okBadge || b > t.size || gated(t, b, r)) return false;
        (t.players[b].gate ||= {})[r] = now;
        let all = true; for (let x = 1; x <= t.size; x++) if (!gated(t, x, r)) all = false;
        if (!all) { log(t, `Badge ${b}: parola d'ordine inserita (${['Lab SISTEMI', 'Lab TPSIT', 'Lab INFO', 'Presidenza'][r]})`, now); break; }
      }
      t.gate[r] = true; stamp(t, 'gateAt', r, now);
      if (!t.started) t.started = now;
      log(t, `Cancello aperto: ${['Lab SISTEMI', 'Lab TPSIT', 'Lab INFO', 'Presidenza'][r]}${okBadge ? ` (badge ${b})` : ''}`, now);
      break;
    }
    case 'solve': {
      if (!okBadge || typeof act.s !== 'string') return false;
      const room = act.s.split('.')[0];
      const r = ROOM_IDS.indexOf(room);
      if (r < 0 || !STAGES[room].includes(act.s)) return false;
      const p = t.players[b];
      if (p.done[act.s]) return false;
      p.done[act.s] = now;
      p.err = 0;
      if (SEAL_STAGE[room] === act.s) {
        p.seal[room] = clean(act.seal) || '✔';
        log(t, `Badge ${b}: sigillo ${['Lab SISTEMI', 'Lab TPSIT', 'Lab INFO', 'Presidenza'][r]}`, now);
        checkDoor(t, r, now);
      }
      break;
    }
    case 'err': {
      if (!okBadge) return false;
      t.players[b].err = (t.players[b].err || 0) + 1;
      t.players[b].errTot = (t.players[b].errTot || 0) + 1;
      break;
    }
    case 'door': {
      // apertura manuale (sigilli digitati a mano, modalità senza rete) o comando guida
      const r = Number(act.r);
      if (!(r >= 0 && r < 4) || t.door[r]) return false;
      if (!admin && !act.manual) return false;
      if (!admin) {
        // un ragazzo ha scritto i sigilli di tutti: segna il suo PC e apre solo quando l'hanno fatto tutti
        if (!okBadge || unlocked(t, b, r)) return false;
        (t.players[b].unlock ||= {})[r] = now;
        log(t, `Badge ${b}: sigilli di tutti inseriti (${['Lab SISTEMI', 'Lab TPSIT', 'Lab INFO', 'Presidenza'][r]})`, now);
        checkDoor(t, r, now);
        break;
      }
      for (let i = 0; i <= r; i++) { t.gate[i] = true; t.door[i] = true; stamp(t, 'gateAt', i, now); stamp(t, 'doorAt', i, now); }
      if (!t.started) t.started = now;
      if (admin) t.helps = (t.helps || 0) + 1;
      log(t, `Porta aperta ${admin ? 'dalla guida' : 'con i sigilli'}: ${['Lab SISTEMI', 'Lab TPSIT', 'Lab INFO', 'Presidenza'][r]}`, now);
      if (r === 3 && !t.finished) { t.finished = now; log(t, 'Registro ripristinato! 🎉', now); }
      break;
    }
    case 'jump': {
      // salta a una fase: r = 0..3 (step 'gate' o 'room'), r = 4 = finale
      if (!admin) return false;
      const r = Math.max(0, Math.min(4, Number(act.r) || 0));
      t.namesDone = true;
      for (let i = 0; i < 4; i++) {
        t.door[i] = i < r;
        t.gate[i] = i < r || (i === r && act.step === 'room');
        t.gateAt ||= [null, null, null, null]; t.doorAt ||= [null, null, null, null];
        if (t.gate[i]) stamp(t, 'gateAt', i, now); else t.gateAt[i] = null;
        if (t.door[i]) stamp(t, 'doorAt', i, now); else t.doorAt[i] = null;
      }
      if (r === 4 && !t.finished) t.finished = now;
      if (r < 4) t.finished = null;
      if (!t.started && (r > 0 || act.step === 'room')) t.started = now;
      if (act.help) t.helps = (t.helps || 0) + 1;
      log(t, `Guida: salto a ${r >= 4 ? 'Finale' : (act.step === 'room' ? 'aula ' : 'cancello ') + ['Lab SISTEMI', 'Lab TPSIT', 'Lab INFO', 'Presidenza'][r]}`, now);
      break;
    }
    case 'unlock': {
      // la guida segna come risolta una prova di un badge
      if (!admin || !okBadge || !act.s) return false;
      const room = act.s.split('.')[0];
      if (!STAGES[room]) return false;
      const idx = STAGES[room].indexOf(act.s);
      for (let i = 0; i <= idx; i++) t.players[b].done[STAGES[room][i]] = t.players[b].done[STAGES[room][i]] || now;
      if (SEAL_STAGE[room] === act.s) { t.players[b].seal[room] = clean(act.seal) || '✔'; checkDoor(t, ROOM_IDS.indexOf(room), now); }
      t.helps = (t.helps || 0) + 1;
      log(t, `Guida: prova ${act.s} sbloccata per il badge ${b}`, now);
      break;
    }
    case 'resetBadge': {
      if (!admin || !okBadge) return false;
      t.players[b] = blankPlayer();
      log(t, `Guida: badge ${b} azzerato`, now);
      break;
    }
    case 'reset': {
      if (!admin) return false;
      const keep = { code: t.code, name: t.name, route: t.route, size: t.size, created: t.created };
      const fresh = newTeam(keep, now);
      if (act.keepNames) { fresh.names = t.names; fresh.namesDone = t.namesDone; }
      Object.keys(t).forEach(k => delete t[k]);
      Object.assign(t, fresh);
      log(t, 'Guida: squadra azzerata', now);
      break;
    }
    case 'edit': {
      if (!admin) return false;
      if (act.name) { t.name = String(act.name).slice(0, 40); t.nameSet = true; }
      if (act.route && 'ABC'.includes(act.route) && act.route.length === 1) {
        if (t.route !== act.route) log(t, `Guida: percorso ${act.route}`, now);
        t.route = act.route;
      }
      if (act.size === 3 || act.size === 4) {
        t.size = act.size;
        const r = currentRoom(t);
        if (r < 4) checkDoor(t, r, now);
        // al cancello: se ora l'hanno scritta tutti quelli rimasti, si apre
        if (r < 4 && !t.gate[r] && t.namesDone) {
          let all = true; for (let x = 1; x <= t.size; x++) if (!gated(t, x, r)) all = false;
          if (all) { t.gate[r] = true; stamp(t, 'gateAt', r, now); if (!t.started) t.started = now; }
        }
      }
      break;
    }
    default:
      return false;
  }
  t.v = (t.v || 0) + 1;
  return true;
}
