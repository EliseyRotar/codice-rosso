// Copione, indizi e tempi per le guide (HTML). Servito solo dopo il PIN.
export const GUIDE = {
  story: `<p>Il registro elettronico della scuola si è spento: chi l'ha bloccato non lascia tracce fisiche, vive dentro i computer e ha coperto i monitor con parole cifrate. I ragazzi formano una squadra, uno per badge, e devono ricomporre il suo messaggio passando dal <b>Lab SISTEMI</b> (cifrario di Cesare), dal <b>Lab TPSIT</b> (binario) e dal <b>Lab INFO</b> (programmazione a blocchi). Alla fine, in <b>Presidenza</b>, si scopre chi ha spento il registro: <b>Marconius</b>, un'intelligenza artificiale creata da un ex studente per trovare gli informatici del futuro.</p>`,

  setup: `<ol>
<li>Dal pannello admin create una squadra per gruppo: nome, percorso (A, B o C: gruppi nella stessa aula su percorsi diversi) e dimensione (3 o 4).</li>
<li>Ogni ragazzo apre il sito sul suo PC, scrive il <b>codice squadra</b> e sceglie il suo badge. In alternativa copiate dal pannello il link diretto di ogni badge.</li>
<li>Uno qualsiasi scrive i nomi di tutti sui badge: compaiono in tempo reale sugli altri PC. Si scrivono <b>all'inizio</b>, servono per la firma finale.</li>
<li>Prima di ogni aula c'è un cancello: la parola d'ordine è la soluzione dell'esercizio alla lavagna. <b>Ognuno la scrive sul proprio PC</b> e l'aula si apre quando l'hanno scritta tutti. Al cancello il <b>cronometro della squadra è fermo</b>: il tempo conta solo dentro le aule, quindi una spiegazione più lunga non penalizza nessuno.</li>
<li>Dentro l'aula ognuno risolve le sue prove da solo. Alla fine ognuno ottiene un <b>sigillo</b> (in Presidenza una parola). La <b>porta non si apre da sola</b>: <b>ognuno, sul proprio PC, deve scrivere i sigilli di tutti i compagni</b>, quindi devono dirseli a voce. Si apre quando l'hanno fatto tutti. Nel pannello vedete chi manca (🚪 Porta: x su y · mancano: …).</li>
<li>Il PIN guida funziona anche come parola d'ordine di emergenza a ogni cancello. Dopo 3 errori di fila il badge si blocca per qualche secondo (10 s, poi 20, 30, 40).</li>
<li><b>Punteggio</b>: 10 punti per ogni % di avanzamento, +500 a chi finisce e <b>bonus tempo</b> (+1 punto ogni 2 secondi sotto i 60 minuti passati nelle aule: più veloci = più punti); −10 per ogni errore, −100 per ogni aiuto delle guide. Ditelo ai ragazzi all'inizio!</li>
<li>Senza rete il sito passa in <b>modalità locale</b>: ogni PC va per conto suo e la porta si apre scrivendo a mano i sigilli dei compagni.</li>
</ol>`,

  script: [
    ['Prima di far entrare la squadra (tra guide)', `«Un PC per badge, tutti con lo stesso codice squadra. Con una squadra da 3 il Ribelle non gioca. Parole d'ordine a portata di mano, PIN per le emergenze.»`],
    ['Accoglienza', `«Benvenuti! Questa non è una lezione: è un'<b>escape room</b>. Suona la campanella ma il registro elettronico della scuola è spento: qualcuno ha lasciato ovunque indizi cifrati. Voi siete la squadra che lo rimette online.»<br><br>«Ognuno di voi ha un badge con un ruolo: Studioso, Rappresentante, Sportivo, Ribelle. Ognuno risolve le prove <b>da solo</b>, ma la porta di ogni aula si apre solo quando <b>tutti</b> hanno il loro sigillo. Prima di tutto registrate i nomi sui badge, poi si parte.»`],
    ['In ogni aula (Lab SISTEMI, Lab TPSIT, Lab INFO)', `«Questa è l'<b>[aula]</b>. Vi spiego in due minuti come funziona <b>[argomento]</b>, poi facciamo insieme un esercizio di riscaldamento: la sua soluzione è la parola d'ordine che apre l'aula. Dentro trovate le prove: ognuno risolve le proprie in autonomia. La porta si apre quando tutti hanno il sigillo.»<br><br>Se si bloccano: «Non date la risposta: fate la domanda giusta. "Quale numero hai letto tu?", "Torna indietro di quanto?", "Qual è la prossima lettera lungo il percorso?"»`],
    ['Alla Presidenza', `«Eccoci alla <b>Presidenza</b>. Prima di entrare vi racconto il finale: non c'era nessun ladro. Il blocco l'ha messo <b>Marconius</b>, un'intelligenza artificiale creata da un ex studente della scuola per trovare gli informatici del futuro: ragazzi curiosi e determinati. La parola d'ordine è <b>CURIOSO</b>.»<br><br>«Qui ognuno completa le sue tre prove da solo: prima la chiave, poi la parola, poi la raccolta delle lettere nel gioco di Pixel. Quando tutti hanno la loro parola, la frase finale compare da sola.»`],
    ['Finale e ringraziamenti', `«Registro ripristinato! Leggiamo insieme la frase che avete ricomposto: <b>"Chi resta sempre curioso"</b>. Il futuro dell'informatica lo scrivete voi. Complimenti e benvenuti nell'indirizzo Informatica!»`],
  ],

  lessons: {
    ses: `<p><b>Cosa dire:</b> «Il cifrario di Cesare sposta ogni lettera di un certo numero di posti nell'alfabeto. Con spostamento 3, la A diventa D, la B diventa E. Per leggere si torna indietro dello stesso numero di posti.»</p><p>Mostrate la ruota (pagina <i>Lezione</i>): l'anello esterno è il testo cifrato, quello interno (che gira) il testo in chiaro. È lo stesso strumento che troveranno nell'aula.</p>`,
    tps: `<p><b>Cosa dire:</b> «Il computer conta con due sole cifre, 0 e 1: acceso vuol dire 1, spento vuol dire 0. Quattro posizioni in fila formano un numero: da sinistra valgono 8, 4, 2 e 1. Il numero si legge sommando i valori delle posizioni accese.»</p><p>Esempio: 0100 = 4. Si va nei due sensi: dalle luci al numero e dal numero agli interruttori.</p>`,
    inf: `<p><b>Cosa dire:</b> «Il robot Pixel esegue i programmi una istruzione dopo l'altra. Per non ripetere cento volte la stessa cosa si usa il ciclo: "ripeti N volte" esegue N volte i blocchi che contiene.»</p><p>Le rotazioni non contano come passi: conta solo quante volte il robot va avanti. Esempio: «ripeti 3 volte { avanti, avanti, ruota }» = 3 × 2 = 6 passi.</p><p>Per spiegare potete usare <a href="https://dogo2009yt.github.io/PixelRun/" target="_blank" rel="noopener">PixelRun</a>, fatto da un ragazzo di un'altra classe.</p>`,
    fin: `<p><b>Cosa dire:</b> «Prima di aprire la porta della Presidenza vi racconto due righe di storia: il registro è spento per colpa di Marconius, un'IA creata da un ex studente per trovare gli informatici del futuro. Per entrare risolvete l'ultimo esercizio sulla slide.»</p><p>Sull'ultima slide: spostamento = binario 101 = <b>5</b>; HZWNTXT decifrato = <b>CURIOSO</b> (parola d'ordine). Alla fine ognuno scopre una parola (CHI · RESTA · SEMPRE · CURIOSO): devono dirsele e scriverle tutte nel terminale finale, il registro non si riaccende da solo.</p>`,
  },

  hints: [
    ['Il sistema binario', `<p>Sul display c'è un numero in cifre normali: impostate i quattro interruttori perché lo rappresentino in binario (non compare il valore decimale: devono saper leggere il binario; pesi 8-4-2-1 da sinistra).</p><p>Sbloccato il display, compaiono due quadri di lampadine: accesa = 1, spenta = 0. Convertite i due numeri e fate l'operazione indicata dal terminale (la differenza è sempre il più grande meno il più piccolo).</p>`],
    ['Il cifrario di Cesare', `<p><b>Prova 1</b>: lo spostamento è indicato; girate la ruota e leggete la parola: è un numero scritto a parole (es. «TRE»).</p><p><b>Prova 2</b>: la chiave è quel numero × 2 − 1. Domanda che sblocca: «Quale numero hai letto tu?» e poi «Raddoppiato e meno uno, quanto fa?».</p>`],
    ['La programmazione a blocchi', `<p>Le lettere formano un percorso a serpentina; Pixel parte dalla casella vuota in alto a sinistra, rivolto a destra. Avanzate, girate quando serve e usate «raccogli» sopra la lettera. Sui tratti dritti conviene il «ripeti».</p><p>I blocchi sono limitati. Se Pixel sbatte contro il muro, «Riporta Pixel all'inizio» e correggete. Domanda che sblocca: «Qual è la prossima lettera lungo il percorso?».</p>`],
    ['Presidenza: messaggio e programma di Pixel', `<p><b>Prova 2</b>: la parola è cifrata con Cesare (chiave = numero letto nella prova 1) <b>e scritta al contrario</b>. Domanda che sblocca: «Avete provato a leggerla da destra a sinistra?».</p><p><b>Prova 3</b>: sul campo 5×5 le lettere della parola decifrata formano un serpente (una accanto all'altra): Pixel deve raccoglierle in ordine, come nel Lab INFO. Blocchi limitati: con «ripeti» sui tratti dritti ne servono meno.</p><p><b>Finale</b>: il registro non si accende da solo; ognuno detta la sua parola e uno le scrive tutte nel terminale.</p>`],
  ],

  times: [
    ['Accoglienza, codice squadra e badge', '2′'],
    ['Registrazione dei nomi', '5′'],
    ['Aula 1 · Lab SISTEMI (spiegazione + esercizio + 2 prove)', '16′'],
    ['Aula 2 · Lab TPSIT (idem)', '16′'],
    ['Aula 3 · Lab INFO (spiegazione + esercizio + 1 prova)', '11′'],
    ['Presidenza (storia, 3 prove, frase finale)', '12′'],
    ['Spostamenti e attese', '10′'],
    ['Ringraziamenti e saluti', '3′'],
  ],

  checklist: `<ul>
<li>Squadre create nel pannello admin, con percorso e dimensione giusti.</li>
<li>Un PC per badge, ognuno sul sito con il codice della sua squadra (pallino verde = connesso).</li>
<li>Parole d'ordine dei cancelli, uguali per tutti: <b>REGISTRO</b> · <b>11</b> · <b>CICLO</b> · <b>CURIOSO</b>.</li>
<li>Tra un gruppo e l'altro: nel pannello «Azzera» la squadra (o createne una nuova).</li>
<li>Pagine <i>Lezione</i> aperte sul proiettore di ogni aula; classifica pronta per la fine.</li>
</ul>`,
};
