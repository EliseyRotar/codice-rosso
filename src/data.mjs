// Dati in chiaro del gioco (soluzioni comprese). NON finisce in public/:
// lo legge lo script di build (che pubblica solo gli hash) e la Function
// che mostra le soluzioni alle guide dopo il PIN.

export const ROLES = [
  { id: 1, key: 'studioso', name: 'Studioso', art: 'lo Studioso', emoji: '🔍', color: '#51cf66',
    desc: "Sei curioso e metodico: quando qualcosa non ti torna, non ti fermi finché non l'hai capito." },
  { id: 2, key: 'rappresentante', name: 'Rappresentante', art: 'il Rappresentante', emoji: '🎒', color: '#ff6b6b',
    desc: 'Porti la voce del gruppo e sai mettere d\'accordo tutti: i problemi si risolvono insieme.' },
  { id: 3, key: 'sportivo', name: 'Sportivo', art: 'lo Sportivo', emoji: '⚽', color: '#f0b429',
    desc: 'Hai energia da vendere e non molli mai: anche quando la sfida si fa dura, tu resti in gioco.' },
  { id: 4, key: 'ribelle', name: 'Ribelle', art: 'il Ribelle', emoji: '😎', color: '#4dabf7',
    desc: "Non segui le regole solo perché esistono: guardi le cose da un'altra angolazione e trovi strade nuove." },
];

export const ROOMS = [
  { id: 'ses', name: 'Lab SISTEMI', icon: '🔐', topic: 'il cifrario di Cesare', gate: 'REGISTRO' },
  { id: 'tps', name: 'Lab TPSIT', icon: '💡', topic: 'il sistema binario', gate: '11' },
  { id: 'inf', name: 'Lab INFO', icon: '🤖', topic: 'la programmazione a blocchi', gate: 'CICLO' },
  { id: 'fin', name: 'Presidenza', icon: '🏛️', topic: 'tutto quello che avete imparato', gate: 'CURIOSO' },
];

export const PHRASE = ['CHI', 'RESTA', 'SEMPRE', 'CURIOSO'];

// Esercizi di riscaldamento (uguali per tutti i percorsi): la soluzione è la parola d'ordine.
export const WARMUPS = {
  ses: { text: 'Decifrate con il cifrario di Cesare (spostamento 3) la parola', show: 'UHJLVWUR', answer: 'REGISTRO' },
  tps: { text: 'Convertite in decimale il numero binario', show: '1011', answer: '11' },
  inf: { text: 'Come si chiama la struttura che fa ripetere i blocchi di un programma? (5 lettere)', show: 'C _ _ _ _', answer: 'CICLO' },
  fin: { text: 'Ultimo esercizio: lo spostamento è il numero binario 101. Decifrate con il cifrario di Cesare la parola', show: 'HZWNTXT', answer: 'CURIOSO' },
};

// Per badge (indice 0..3 = Studioso, Rappresentante, Sportivo, Ribelle)
// ses: [numero in chiaro, spostamento, sigillo]   chiave prova 2 = spostamento*2-1
// tps: [numero display, bits A, bits B, operazione]
// inf: [righe della mappa ('.' = vuoto), parola]
// fin: [bits chiave, parola, campo 5x5]
export const ROUTES = {
  A: {
    ses: [['SETTE', 7, 'LAVAGNA'], ['NOVE', 9, 'ZAINO'], ['DODICI', 12, 'QUADERNO'], ['TRE', 3, 'CAMPANELLA']],
    tps: [[13, '0011', '0101', 'somma'], [2, '0111', '0010', 'differenza'], [6, '0001', '0011', 'somma'], [11, '0011', '0100', 'somma']],
    inf: [[['.L..', '.OOP'], 'LOOP'], [['.B.', '.OT'], 'BOT'], [['.B..', '.YTE'], 'BYTE'], [['.C..', '.LIC'], 'CLIC']],
    fin: [
      ['1101', 'CHI', ['....H', 'I....', '.....', '.....', '...C.']],
      ['0101', 'RESTA', ['..R..', '.E...', '..A..', '...S.', '..T..']],
      ['1001', 'SEMPRE', ['.E.R.', '....P', 'E..M.', '.....', '..S..']],
      ['0011', 'CURIOSO', ['.O...', '....S', '.C.O.', '.I...', '.R..U']],
    ],
  },
  B: {
    ses: [['CINQUE', 5, 'MATITA'], ['OTTO', 8, 'ASTUCCIO'], ['UNDICI', 11, 'GOMMA'], ['SEI', 6, 'DIARIO']],
    tps: [[10, '1011', '0010', 'differenza'], [13, '0010', '0111', 'prodotto'], [1, '0101', '0110', 'somma'], [2, '0101', '0010', 'differenza']],
    inf: [[['.R..', '.ETE'], 'RETE'], [['.T..', '.OPO'], 'TOPO'], [['.L..', '.OOP'], 'LOOP'], [['.B..', '.YTE'], 'BYTE']],
    fin: [
      ['0111', 'CHI', ['.....', '.....', 'C.I.H', '.....', '.....']],
      ['1011', 'RESTA', ['..A..', '.....', '.....', '...SE', 'T...R']],
      ['0100', 'SEMPRE', ['.PM.R', '.S...', '...E.', '.....', '.E...']],
      ['0110', 'CURIOSO', ['..OO.', '.....', 'RC.SU', '.....', '....I']],
    ],
  },
  C: {
    ses: [['QUATTRO', 4, 'BANCO'], ['DIECI', 10, 'CATTEDRA'], ['DUE', 2, 'REGISTRO'], ['TREDICI', 13, 'CAMPANELLA']],
    tps: [[5, '0010', '0110', 'prodotto'], [4, '0111', '1000', 'somma'], [10, '0011', '0010', 'differenza'], [9, '0101', '0110', 'somma']],
    inf: [[['.R..', '.ETE'], 'RETE'], [['.T..', '.OPO'], 'TOPO'], [['.L..', '.OOP'], 'LOOP'], [['.B..', '.YTE'], 'BYTE']],
    fin: [
      ['1111', 'CHI', ['....C', '....I', '.....', '.....', '.H...']],
      ['1000', 'RESTA', ['..E..', '.....', 'R....', '.A.T.', '.S...']],
      ['1100', 'SEMPRE', ['..MSP', '.....', 'R....', '.EE..', '.....']],
      ['0101', 'CURIOSO', ['.S.O.', '...U.', '...I.', 'O....', 'C..R.']],
    ],
  },
};

export const caesar = (w, k) => w.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + k + 2600) % 26 + 65));
export const bin = s => parseInt(s, 2);
export const opRes = (a, b, op) => op === 'somma' ? a + b : op === 'prodotto' ? a * b : Math.abs(a - b);

// Campo 5×5 della Presidenza: le lettere della parola formano un serpente (una accanto
// all'altra, in ordine). Pixel parte da (0,0) rivolto a destra. Quattro forme diverse.
const SNAKES = [
  [[0, 1], [0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4]],
  [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [3, 4]],
  [[0, 1], [1, 1], [2, 1], [2, 2], [2, 3], [1, 3], [0, 3]],
  [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [2, 4], [3, 4]],
];
export function snakeField(word, shape) {
  const g = Array.from({ length: 5 }, () => ['.', '.', '.', '.', '.']);
  [...word].forEach((ch, i) => { const [r, c] = SNAKES[shape % SNAKES.length][i]; g[r][c] = ch; });
  return g.map(r => r.join(''));
}

// Ricava tutte le prove (in chiaro) di un percorso, per badge.
export function expand(route) {
  const R = ROUTES[route];
  return [0, 1, 2, 3].map(i => {
    const [num, sh, seal] = R.ses[i];
    const key2 = sh * 2 - 1;
    const [n, a, b, op] = R.tps[i];
    const [map, iword] = R.inf[i];
    const [kbits, fword] = R.fin[i];
    const field = snakeField(fword, i + 'ABC'.indexOf(route));
    const fkey = bin(kbits);
    return {
      ses: { c1: caesar(num, sh), shift: sh, a1: num, key2, c2: caesar(seal, key2), seal },
      tps: { n, nbits: n.toString(2).padStart(4, '0'), a, b, av: bin(a), bv: bin(b), op, seal: String(opRes(bin(a), bin(b), op)) },
      inf: { map, seal: iword },
      // prova 2 della Presidenza: cifrata con Cesare e poi scritta al contrario
      fin: { bits: kbits, key: fkey, c2: [...caesar(fword, fkey)].reverse().join(''), seal: fword, field },
    };
  });
}
