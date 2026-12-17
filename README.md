<div align="center">

<img src="public/logo.svg" width="150" alt="Logo Codice Rosso: campanella rossa tra parentesi graffe">

# Codice Rosso

**Escape room di informatica per la masterclass dell'ITIS Dalmine.**
Cifrario di Cesare, sistema binario e programmazione a blocchi, giocati in squadra e sincronizzati su più PC.

[![Sito](https://img.shields.io/badge/gioca-codice--rosso.pages.dev-ff3d57?style=for-the-badge)](https://codice-rosso.pages.dev)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-f38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://pages.cloudflare.com) [![Render](https://img.shields.io/badge/Render-sync%20WebSocket-46e3b7?style=for-the-badge&logo=render&logoColor=white)](https://render.com)
[![Licenza MIT](https://img.shields.io/badge/licenza-MIT-51cf66?style=for-the-badge)](LICENSE) [![Build e test](https://github.com/EliseyRotar/codice-rosso/actions/workflows/build.yml/badge.svg)](https://github.com/EliseyRotar/codice-rosso/actions/workflows/build.yml)

<img src="docs/demo.gif" width="820" alt="Partita di prova: codice squadra, nomi, cancello, ruota di Cesare, porta che si apre, finale con attestato">

</div>

---

## La storia

> Lunedì, ore 7:58. Suona la campanella, ma i monitor restano neri e il registro elettronico non risponde.
> Sullo schermo della segreteria lampeggia un solo messaggio: *«Il futuro dell'informatica lo scrive…»*

I ragazzi formano una squadra di 3 o 4, ognuno con un **badge** (🔍 Studioso, 🎒 Rappresentante, ⚽ Sportivo, 😎 Ribelle), e attraversano la scuola aula dopo aula per rimettere online il registro. In Presidenza scoprono chi l'ha spento: **Marconius**, un'intelligenza artificiale creata da un ex studente per trovare gli informatici del futuro. La frase ricomposta dalla squadra è il suo messaggio: **«Chi resta sempre curioso»**.

## Come si gioca

Ogni aula segue lo stesso schema, come proposto per la masterclass:

1. **Spiegazione** dell'argomento da parte degli studenti-guida (con la pagina *Lezione* sul proiettore).
2. **Esercizio di riscaldamento** fatto insieme: la soluzione è la parola d'ordine che apre l'aula.
3. **Prove individuali**: ognuno risolve le sue sul proprio PC e ottiene un *sigillo*.
4. **La porta** si apre da sola su tutti i PC quando l'ultimo della squadra ha il sigillo.

| Aula | Argomento | Prove |
|---|---|---|
| 🔐 Lab SISTEMI | Cifrario di Cesare | parola-numero con la ruota, poi un indovinello che dà la chiave (n × 2 − 1) |
| 💡 Lab TPSIT | Sistema binario | interruttori 8-4-2-1 per sbloccare il display, poi due quadri di lampadine e un'operazione |
| 🤖 Lab INFO | Programmazione a blocchi | programmare il robot **Pixel** (avanti, gira, raccogli, ripeti) con blocchi contati |
| 🏛️ Presidenza | Tutto insieme | lampadine → chiave → Cesare → gioco di Pixel: ogni badge ricava una parola della frase finale |

Ci sono **tre percorsi (A, B, C)** con gli stessi passaggi ma dati diversi, così squadre nella stessa aula non si copiano. Durata: circa 75 minuti.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/cesare.png" alt="Ruota di Cesare"><br><sub><b>Ruota di Cesare</b>: si trascina col dito o col mouse, gira con la rotellina e le frecce, scatta sulla lettera e mostra la parola in chiaro in tempo reale.</sub></td>
<td width="50%"><img src="docs/screenshots/pixel.png" alt="Robot Pixel a blocchi"><br><sub><b>Pixel</b>: programma a blocchi con il ciclo «ripeti», esecuzione animata passo per passo e numero di blocchi limitato.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/binario.png" alt="Lampadine binarie"><br><sub><b>Binario</b>: interruttori e quadri di lampadine.</sub></td>
<td><img src="docs/screenshots/porta.png" alt="Porta sincronizzata"><br><sub><b>La porta</b>: si vede chi ha già il sigillo e chi è connesso.</sub></td>
</tr>
</table>

## Funzionalità

- **Un solo sito per tutti i badge**: il ragazzo scrive il codice squadra (4 caratteri) e sceglie il badge.
- **Sincronizzazione in tempo reale** (WebSocket, server Node su Render): nomi dei badge, cancelli, porte e finale compaiono su tutti i PC della squadra.
  - **Pallino di connessione** sempre visibile in alto a destra; se la rete cade compare «riconnessione…» e ogni risposta resta **in coda su quel PC** finché il server non la conferma: non si perde niente.
  - **Un PC per badge**: se lo stesso badge si apre su un secondo PC, quel PC viene avvisato.
  - **La porta si spalanca a schermo intero** su tutti i PC della squadra nello stesso istante, con la campanella.
- **Modalità locale** se la rete manca: ogni PC gioca da solo e la porta si apre scrivendo a mano i sigilli dei compagni.
- **Suoni** sintetizzati (niente file): click dei blocchi, «bonk» del robot contro il muro, campanella della porta, fanfara finale. Pulsante 🔊/🔇.
- **Attestato di squadra** alla fine: nomi, tempo, punti, con QR da inquadrare col telefono; si scarica come immagine o si stampa (`/attestato.html`).
- **Pannello guide** (`/admin.html`, protetto da PIN):
  - dashboard live di tutte le squadre: aula, prove fatte, chi è connesso e **cosa sta facendo** ogni badge («al cancello», «Lab TPSIT · prova 2», «sta scrivendo»), errori, punti, cronometro;
  - **regia**: messaggio a schermo intero a una squadra o a tutte («5 minuti alla fine!»), **timer globale** visibile su ogni PC e in classifica, **pausa per tutti** (il timer si ferma);
  - comandi a distanza: apri cancello o porta, salta a una fase, sblocca una prova a un badge, cambia percorso o numero di giocatori, azzera, elimina;
  - soluzioni per percorso, copione da recitare, indizi da dare a voce, tempi e checklist;
  - classifica.
- **Lezioni a slide** (`/lezione.html?r=ses|tps|inf|fin`) da proiettare, con strumenti interattivi e l'esercizio di riscaldamento. Frecce per avanzare, **F** per lo schermo intero.
  - **Modalità presentatore** (`&p=1`): sul PC della guida slide corrente, note, prossima slide e cronometro; il proiettore segue, anche la ruota e gli interruttori (stesso PC, funziona anche senza rete).
- **Classifica live** (`/classifica.html`) per il proiettore: barre che avanzano, sorpassi animati, punti, timer globale e festa a schermo intero quando una squadra finisce.
- **Punteggio**: 10 punti per ogni % di avanzamento, +500 a chi finisce, **bonus tempo** di +1 punto ogni 2 secondi sotto i 60 minuti passati nelle aule (più veloci = più punti; al cancello il cronometro è fermo), −10 per ogni errore, −100 per ogni aiuto delle guide.
- **Anti-tentativi**: dopo 3 errori di fila il badge si blocca per 10, 20, 30, 40 secondi.
- **Pannello d'emergenza** nel gioco: 5 clic sul logo + PIN.
- Responsive (anche da telefono), accessibile da tastiera, `prefers-reduced-motion` rispettato.
- Logo, favicon (SVG + ICO), icone per la home del telefono, manifest e anteprima per i link.

<table>
<tr>
<td width="60%"><img src="docs/screenshots/admin.png" alt="Pannello guide"></td>
<td width="40%"><img src="docs/screenshots/mobile.png" alt="Versione telefono" width="260"></td>
</tr>
</table>

## Per le guide: il giorno della masterclass

1. Aprite `/admin.html` ed entrate con il PIN.
2. Create una squadra per gruppo (o «Crea 3 squadre (A, B, C)»).
3. Date ai ragazzi il **codice squadra**, oppure copiate dal pannello il link diretto di ogni badge (🔗).
4. Uno della squadra scrive i nomi di tutti: compaiono subito sugli altri PC.
5. In ogni aula: pagina *Lezione* sul proiettore → spiegazione → esercizio → parola d'ordine al cancello.
6. Se una squadra si blocca: indizi dalla scheda *Copione*, oppure ⏭ per sbloccare una prova o «Vai» per saltare fase.
7. Alla fine: `/classifica.html` sul proiettore.

> **Prima di iniziare:** il server di sync è sul piano gratuito di Render e dopo 15 minuti senza traffico va in pausa. Aprite `/admin.html` 5 minuti prima: il primo avvio può impiegare circa un minuto (il sito mostra «avvio del server…»). Poi resta sveglio da solo finché il pannello guide o la classifica sono aperti.

Parole d'ordine dei cancelli (uguali per tutti i percorsi): `REGISTRO` · `11` · `CICLO` · `CURIOSO`.
PIN guide: `OD2026` (anche parola d'ordine di emergenza ai cancelli).

## Test

`npm test` avvia server di sync e sito in locale e gioca davvero con Playwright:

- **partita completa**: guida + 3 giocatori, nomi sincronizzati, cancelli, porte automatiche, robot (anche contro il muro e con il ripeti), finale, classifica;
- **sync e regia**: pallino di connessione, doppio badge, presenza, messaggio, timer, pausa, server spento e riacceso con la risposta in coda, porta animata, festa in classifica, attestato, presentatore che guida il proiettore.

- **25 squadre di robot** (`tests/stress.mjs`): 100 PC sul server di sync con errori, Wi-Fi che cade, risposte via HTTP, badge doppi, comandi delle guide, pausa, timer e (con `RESTART=1`) il server riavviato a metà partita; alla fine ogni PC deve vedere lo stesso stato del server.
- **una classe intera nel browser** (`tests/classe.mjs`, `TEAMS=6` per 23 ragazzi): ognuno sul suo PC scrive il proprio nome nello stesso momento, sbaglia risposte, si blocca per troppi errori, perde il Wi-Fi, ricarica la pagina, chiude la scheda e usa «Riprendi»; le guide mettono pausa, timer e messaggi. Controlla nomi, errori contati, punteggi e classifica.

Gli stessi test girano su GitHub Actions a ogni push (gli screenshot restano negli artifact).

## Architettura

```
Browser (index / admin / lezione / classifica)
   │  HTTPS + WebSocket
   ▼
Cloudflare Pages ── _worker.js (pagine incorporate + API /api/*)
   │  inoltra /api/* e il WebSocket a SYNC_URL
   ▼
Render: codice-rosso-sync ── server/index.mjs (Node + ws): stato di tutte le squadre
   │
   ▼
Render Key Value (Redis) ── salvataggio dello stato
```

In alternativa al server Node c'è anche la versione Durable Object in `worker/` (binding `HUB` su Pages): la Function usa quella se il binding esiste, altrimenti `SYNC_URL`. La versione Durable Object copre il gioco base; regia, presenza e avviso doppio badge sono solo nel server Node. Senza nessuno dei due il gioco funziona in **modalità locale** (porte aperte a mano con i sigilli).

- `public/assets/logic.js` contiene le regole del gioco (azioni, porte, salti di fase) ed è **la stessa** usata dal server e dal browser in modalità locale.
- Il browser non riceve le soluzioni in chiaro: `scripts/build-data.mjs` pubblica solo gli hash SHA-256 delle risposte. Le soluzioni in chiaro arrivano al pannello guide solo dopo il PIN.

```
codice-rosso/
├─ public/                 sito statico
│  ├─ index.html           gioco dei ragazzi
│  ├─ admin.html           pannello guide
│  ├─ lezione.html         lezioni da proiettare
│  ├─ classifica.html      classifica live
│  ├─ logo.svg, favicon.*  identità grafica e icone
│  └─ assets/
│     ├─ game.js           schermate, prove, porta, finale
│     ├─ cesare.js         ruota di Cesare (trascinabile e animata)
│     ├─ logic.js          regole condivise client/server
│     ├─ sound.js          effetti sonori Web Audio
│     ├─ attestato.js      attestato disegnato su canvas
│     ├─ vendor/qrcode.js  generatore di QR (MIT)
│     ├─ admin.js · lezione.js · classifica.js · util.js
│     ├─ data.js           generato: dati delle prove + hash delle risposte
│     └─ app.css           stile lavagna + quaderno
├─ src/
│  ├─ data.mjs             percorsi A/B/C con le soluzioni
│  ├─ guide.mjs            copione, indizi, tempi, checklist
│  └─ pages-worker.js      entry di Pages (serve file e API)
├─ functions/api/[[path]].js   API (health, team, op, ws, admin, board)
├─ server/index.mjs        server di sync Node (Render): squadre, presenza, regia
├─ tests/                  test end-to-end con Playwright (npm test)
├─ worker/                 alternativa: Worker + Durable Object
├─ render.yaml             configurazione del servizio Render
├─ scripts/                build dati, icone, bundle, deploy
└─ docs/screenshots/
```

## Sviluppo in locale

Serve Node.js 20 o più recente.

```bash
npm install
npm run build
```

Avviate il server di sync e il sito in due terminali:

```bash
npm run dev:sync
```

```bash
npm run dev
```

Poi aprite http://localhost:8788 (gioco) e http://localhost:8788/admin.html (guide).

## Pubblicazione

**Sito (Cloudflare Pages):**

```bash
CLOUDFLARE_ACCOUNT_ID=<id> CLOUDFLARE_API_TOKEN=<token> scripts/deploy.sh main
```

Il token deve avere il permesso **Cloudflare Pages: Edit**.

**Sync (Render):** servizio web Node collegato a questo repo (`render.yaml`): build `npm ci --omit=dev`, avvio `node server/index.mjs`. Variabili: `REDIS_URL` (URL interno del Key Value), `ADMIN_PIN`. Ogni push su `main` lo ripubblica da solo.

Nel progetto Pages impostate la variabile `SYNC_URL=https://codice-rosso-sync.onrender.com`, rifate il deploy e controllate che `/api/health` risponda `"sync": true`.

### Cambiare il PIN

Impostate `ADMIN_PIN` nelle variabili del progetto Pages, del servizio Render **e** quando lanciate la build (l'hash del PIN finisce nel gioco per il pannello d'emergenza):

```bash
ADMIN_PIN=NUOVOPIN scripts/deploy.sh main
```

### Modificare le prove

Tutto è in `src/data.mjs`: parole, spostamenti, numeri binari, mappe di Pixel e campi 5×5. La build verifica che ogni mappa sia risolvibile e calcola da sola il numero di blocchi concessi (minimo + 1).

## Crediti

- Idea e attività della masterclass: **prof. Andrea Maffi**, ITIS Dalmine.
- Gioco originale *Codice Rosso* (versione a file HTML) e «Guida per le guide», da cui è partito questo sito.
- [PixelRun](https://dogo2009yt.github.io/PixelRun/), usato per spiegare la programmazione a blocchi, è di un ragazzo di un'altra classe.
- QR dell'attestato: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) di Kazuhiko Arase (MIT).
- Font: [Kalam](https://fonts.google.com/specimen/Kalam), [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible), [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono).

## Licenza

[MIT](LICENSE)
