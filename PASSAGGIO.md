# PASSAGGIO – PillolAPP

Documento di consegna per chi riparte da zero, senza la conversazione in cui il progetto è nato.
Ultimo aggiornamento: 30 dicembre 2026.

## Stato in breve (30/12/2026): leggere per primo
- **STAND BY dal 30/12/2026 (decisione di Ivan): tutto il lavoro su PillolAPP è fermo** finché Ivan non lo riprende. Fermi: giro server (non costruito, solo progetto), campo inizio terapia nel pannello, collegamento del telefono della mamma. **Resta acceso così com'è** il server Cloudflare (controllo ogni minuto, esito «ok» al 30/12/2026 00:45; nessuna medicina attiva; collegato solo il telefono di Ivan): non costa e non manda avvisi senza medicine. Supabase resta in pausa (ripristino possibile fino al 2027-03-03). Alla ripresa: prima collegare il telefono della mamma, poi costruire il giro server in locale e mostrare le tavole.
- **App collegata a Cloudflare, pausa tolta: versione `2026-12-03.2`, pubblicata il 03/12/2026 alle 23:49 con il sì di Ivan** (nessuna dose in quel momento). GitHub ha completato la pubblicazione [V]. I link vecchi non valgono più: Ivan deve aprire i link nuovi sui due telefoni.
- **Il progetto Supabase `mammamed` è in pausa** (messo in pausa il 03/12/2026 con il sì di Ivan), **mai cancellato**. Il ripristino con un click vale **fino al 2027-03-03**. Il trasloco è fatto, quindi prima di quella data resta da decidere solo se lasciarlo scadere o cancellarlo (cancellarlo solo con ordine esplicito di Ivan). Non serve più all'app.
- **Nessuna cura attiva** e la mamma oggi non dipende da PillolAPP (verificato da Ivan il 03/12/2026; sul server nuovo 0 medicine attive al 30/12/2026).
- **Trasloco su Cloudflare: IN CORSO dal 03/12/2026 (via di Ivan).** Server (`pillolapp`, Worker + D1 + controllo ogni minuto) **pubblicato su Cloudflare** e provato in locale (42 prove). App pubblicata (versione `2026-12-03.2`). Telefono di Ivan collegato e prova avviso arrivata (03/12/2026). **Manca:** il telefono della mamma (sul server risulta solo quello di Ivan, ricontrollato il 30/12/2026). Dettagli: sezione 9, «Trasloco: cosa è stato fatto il 03/12/2026».
- **Nel server nuovo vanno costruiti:** inizio terapia (patch di riferimento in `in_attesa/`), momenti della giornata, finestra di ritardo per medicina, tasto HO SBAGLIATO. **Fino ad allora niente medicine nuove con più dosi al giorno.**
- **Regole fisse:** vedi `CLAUDE.md`. In breve: nessun push che pubblichi l'app senza il sì di Ivan sull'orario; prima le tavole «prima e dopo» con dati finti; documenti e codice in commit separati; mai chiavi o dati di salute nei file; mai cancellare Supabase.
- **Sicurezza dei dati:** la copia della configurazione Supabase del 03/12/2026 è andata persa con il vecchio contenitore (era prevista come non durevole). Le chiavi in uso ora sono quelle nuove, nella tabella `config` del database D1 `pillolapp`: lì Ivan le legge dalla console di Cloudflare. Dove tenerne una copia durevole lo sceglie Ivan.

---

## 1. Cos'è e a cosa serve

App semplicissima che ricorda a una persona anziana (la mamma di Ivan) quando prendere le medicine.

- **La mamma** riceve sul telefono un avviso con nome della medicina, quantità, tipo e foto della scatola. Conferma con un tocco sul tasto verde **L'HO PRESA** (anche direttamente dalla notifica, su Android).
- **Ivan** gestisce tutto dal suo telefono: medicine, orari, quantità, giorni, fine terapia, foto. Vede lo stato di oggi e riceve la conferma quando la mamma prende la medicina, oppure un allarme se non conferma.

Requisiti fissati da Ivan: linguaggio semplicissimo, tutto in italiano, testi e immagini molto grandi e leggibili sul lato mamma.

---

## 2. Dove sta il codice

| Cosa | Valore |
|---|---|
| Archivio GitHub | `IvanInstores/PillolAPP` (pubblico) |
| Sito | `https://ivaninstores.github.io/PillolAPP/` |
| **Maiuscole e minuscole contano** | L'indirizzo va scritto esattamente `/PillolAPP/`. Scritto in un altro modo dà errore 404 |
| Nomi precedenti | Prima MAMMAMED (`/MAMMAMED/`), poi `pillolapp` tutto minuscolo (`/pillolapp/`): entrambi i vecchi indirizzi danno errore 404 |
| Ramo con la versione più recente | `claude/medicine-reminder-app-q924p9` |
| Ramo `main` | Non esiste: l'unico ramo è quello sopra, ed è quello pubblicato |
| Altri rami | Le sessioni cloud di Claude possono creare un ramo di lavoro locale (es. `claude/clever-lamport-j4occ5`): **non va mai pubblicato né cancellato**. Si pubblica solo sul ramo sopra |

---

## 3. Com'è fatto

### Tecnologie
- **App**: una pagina web installabile (PWA) in HTML, CSS e JavaScript puri. Nessun framework, nessuna compilazione, nessuna dipendenza da installare.
- **Server**: una sola funzione Supabase (Edge Function, Deno/TypeScript) che fa da unica porta d'ingresso.
- **Database**: Postgres su Supabase.
- **Avvisi**: Web Push standard (libreria `web-push`), con chiavi VAPID generate dal server al primo avvio e salvate nel database.
- **Orologio**: `pg_cron` + `pg_net` chiamano il server ogni minuto.

### Cartelle e file
| File | A cosa serve |
|---|---|
| `index.html` | Unica pagina. La stessa per mamma e Ivan: cambia il link (la chiave `?k=`) |
| `app.js` | Tutta la logica dell'app: schermata mamma, pannello di Ivan, attivazione avvisi, suono |
| `style.css` | Stile. Sezione "MAMMA" con caratteri molto grandi, sezione "IVAN" per il pannello |
| `sw.js` | Service worker: riceve gli avvisi ad app chiusa e gestisce il tasto "L'HO PRESA" nella notifica |
| `config.js` | Indirizzo del server (già compilato) |
| `version.json` | Numero di versione pubblicato. Deve essere uguale a `VERSION` in `app.js`: l'app lo controlla per aggiornarsi da sola |
| `manifest.webmanifest`, `icons/` | Dati e icone per installare l'app sulla schermata Home |
| `supabase/functions/api/index.ts` | Il server: salva i dati, calcola gli avvisi, spedisce le notifiche |
| `supabase/migrations/001_init.sql` | Tabelle, chiavi segrete iniziali, funzioni `generate_doses` e `today_schedule` |
| `supabase/migrations/002_cron.sql` | Controllo automatico ogni minuto |
| `supabase/migrations/003_end_date.sql` | Fine terapia |
| `supabase/migrations/004_time_doses.sql` | Quantità diversa per ogni orario |
| `README.md` | Riassunto breve |
| `CLAUDE.md` | Regole permanenti del progetto per chi ci lavora con Claude |
| `PASSAGGIO.md` | Questo documento: va letto a inizio sessione e aggiornato a ogni novità |

### Tabelle del database
| Tabella | Contenuto |
|---|---|
| `config` | Chiavi segrete (`admin_token`, `mom_token`), chiavi VAPID, impostazioni (`mom_name`, `repeat_minutes`, `alert_minutes`) |
| `medicines` | Le medicine: nome, quantità, tipo, nota, foto, orari (`times`), quantità per orario (`time_doses`), giorni, fine terapia (`end_date`), attiva/in pausa |
| `doses` | Ogni singola assunzione generata: quando era prevista, se e quando è stata confermata, quanti avvisi sono partiti |
| `push_subs` | I telefoni collegati per le notifiche, con ruolo `mom` o `admin` |

Tutte le tabelle hanno la sicurezza a righe (RLS) attiva e nessuna regola: dall'esterno non si legge nulla, passa tutto dalla funzione `api`.

### Come gira un avviso
1. Ogni minuto `pg_cron` chiama la funzione `api` con azione `tick`.
2. `generate_doses()` crea le assunzioni di oggi arrivate all'orario (fuso orario Italia).
3. Per ogni assunzione non confermata parte la notifica alla mamma; si ripete ogni `repeat_minutes` (default 10), al massimo 12 volte.
4. Dopo `alert_minutes` (default 30) senza conferma parte un allarme a Ivan.
5. Quando la mamma conferma, parte la notifica di conferma a Ivan.
6. Un'assunzione non confermata resta "da prendere" per 12 ore, poi finisce tra le "non confermate" del pannello.

### Azioni del server
Tutte in `POST` sull'unico indirizzo, con corpo JSON `{ "action": "...", "k": "<chiave>" }`.

| Chi | Azioni |
|---|---|
| Nessuna chiave | `tick` |
| Mamma e Ivan | `hello`, `subscribe`, `state`, `confirm` |
| Solo Ivan | `overview`, `save_med`, `delete_med`, `unconfirm`, `save_settings`, `test_push` |

---

## 4. Servizi esterni

| Servizio | Cosa | Dettagli |
|---|---|---|
| **GitHub** | Codice | Archivio `IvanInstores/PillolAPP` |
| **GitHub Pages** | Pubblicazione del sito | Dal ramo `claude/medicine-reminder-app-q924p9`, cartella `/ (root)`. Indirizzo: `https://ivaninstores.github.io/PillolAPP/` (maiuscole e minuscole contano) |
| **Supabase** | Database e server | Progetto `mammamed`, codice `jqwtcbnfgbfazyjokuzs`, regione `eu-central-1`, organizzazione "Ivan Personale". Server: `https://jqwtcbnfgbfazyjokuzs.supabase.co/functions/v1/api`. **IN PAUSA dal 03/12/2026** (ripristinabile con un click fino al 2027-03-03) |
| **Cloudflare** (dal 03/12/2026) | Server, database, controllo ogni minuto | Account **condiviso con IDEAS** (verificato). Worker `pillolapp`: `https://pillolapp.idee-instores.workers.dev`. Database D1 `pillolapp` (Europa occidentale). Controllo ogni minuto: Cron Trigger `* * * * *`. Codice in `cloudflare/`. Accesso di Claude: token API salvato nell'ambiente cloud «SALUTE» (mai nei file) |
| **Servizi push dei browser** | Consegna notifiche | Google (Android/Chrome) e Apple (iPhone): nessun account da gestire |

### Chiavi di accesso (importante)
- Non ci sono password. Si entra con due **link segreti**: `https://ivaninstores.github.io/PillolAPP/?k=<chiave>` (partono da `/PillolAPP/`, con le maiuscole: i link salvati con `/pillolapp/` o `/MAMMAMED/` non funzionano più).
- Le chiavi **non sono in questo archivio**, perché è pubblico. Stanno nella tabella `config` di Supabase, righe `admin_token` (Ivan) e `mom_token` (mamma).
- Per leggerle: Supabase → progetto `mammamed` → Table Editor → `config`. **Dal 03/12/2026 il progetto è in pausa: prima va ripristinato** («Resume project»).
- Per cambiarle (se un link finisce in mani sbagliate): modifica il valore nella tabella. I vecchi link smettono di funzionare e vanno riaperti quelli nuovi su entrambi i telefoni.

---

## 5. Come si avvia

### Usare l'app (già online)
Dal 03/12/2026 l'app è in pausa: aprendo il link segreto si vede il messaggio di pausa. Prima non c'era niente da avviare: sito e server erano già pubblicati e bastava aprire il link segreto.

### Lavorarci dal PC
1. Scarica l'archivio: `git clone https://github.com/IvanInstores/PillolAPP.git`
2. Entra nella cartella e passa al ramo: `git checkout claude/medicine-reminder-app-q924p9`
3. Per vedere l'app in locale serve un piccolo server web (un service worker non funziona aprendo il file con doppio clic). Per esempio: `python -m http.server 8000`, poi apri `http://localhost:8000/?k=<chiave>`.
4. Fino al 03/12/2026 l'app in locale parlava con il server vero (le modifiche ai dati erano reali). **Oggi il server è in pausa**: per le prove in locale si usa un server finto, con dati finti, e `PILLOLAPP_PAUSA` tolto in una copia di lavoro.

### Pubblicare una modifica
| Cosa modifichi | Come va online |
|---|---|
| App (`index.html`, `app.js`, `style.css`, `sw.js`) | Cambia il numero di versione in `app.js` (`VERSION`) e in `version.json` (stesso valore), poi `git commit` + `git push` sul ramo: GitHub Pages si aggiorna da solo in 1-2 minuti e i telefoni si ricaricano da soli |
| Server (`supabase/functions/api/index.ts`) | Va ripubblicata la funzione `api` su Supabase, **con verifica JWT disattivata** (il server controlla da solo le chiavi) |
| Database | Nuovo file in `supabase/migrations/` da eseguire su Supabase (SQL Editor) |

### Rifare tutto da zero su un altro progetto Supabase
1. Esegui nell'ordine `001_init.sql`, `003_end_date.sql`, `004_time_doses.sql`.
2. Pubblica la funzione `api` senza verifica JWT.
3. In `002_cron.sql` sostituisci il codice progetto nell'indirizzo ed eseguilo.
4. Scrivi il nuovo indirizzo in `config.js`.
5. Leggi le nuove chiavi nella tabella `config`.

---

## 6. Stato del lavoro

### Funziona (provato)
- Pannello di Ivan e schermata della mamma: provati in locale con un server finto (inserimento, più orari, quantità diverse per orario, fine terapia, conferma, annulla).
- Server vero: salvataggio di una medicina, generazione dell'assunzione all'orario esatto, invio dell'avviso, rifiuto dei link sbagliati.
- Sito pubblicato e telefono di Ivan collegato alle notifiche (visto dal database il 23/11/2026).
- Ivan ha inserito la prima medicina vera.
- Il 23/11/2026 il telefono di Ivan era stato ricollegato a `/pillolapp/` (vecchia icona tolta, app installata da quel link) e la notifica di prova "Manda una prova a me" era arrivata **una sola volta**: la pulizia automatica degli avvisi del vecchio indirizzo `/MAMMAMED/` funzionava. Quel collegamento è stato poi sostituito da quello a `/PillolAPP/` (riga sotto).
- Pulizia allargata (23/11/2026): `app.js` ora spegne gli avvisi legati a qualsiasi indirizzo diverso da quello attuale, quindi anche `/pillolapp/`. Provata in locale con un browser automatico (un indirizzo vecchio finto viene spento, quello attuale resta).
- **Telefono della mamma collegato il 25/11/2026** (il giorno del suo compleanno): Ivan l'ha provato con lei, "funziona alla grande". Da qui in poi gli avvisi le arrivano davvero.
- Telefono di Ivan ricollegato a `/PillolAPP/` (23/11/2026, sera): vecchia icona tolta, app installata dal nuovo indirizzo, "Manda una prova a me" arrivata **una sola volta**. La pulizia allargata funziona anche sul telefono.
- **Primo giro di miglioramenti alla schermata della mamma (24/11/2026, versione `2026-11-24.1`)**, solo app, server non toccato:
  - riquadro rosso "Manca la connessione… Chiama Ivan." quando l'aggiornamento non riesce; in quel caso sparisce "Adesso non devi prendere niente";
  - con una medicina da prendere: ora e data piccole su una riga, titolo su una riga, tasto verde sempre visibile; la scheda si adatta allo schermo (prima rimpicciolisce la foto, poi le scritte) così nulla finisce sotto il tasto;
  - errore a tutto schermo "Non è stata segnata" se la conferma non parte; "HO CAPITO" riporta al tasto verde;
  - nome della prossima medicina nella schermata tranquilla; testi di aiuto che finiscono con "Chiama Ivan."; niente trattino nei nomi lunghi;
  - aggiornamento automatico con `version.json`.
  - Provato in locale con browser automatico e server finto su schermi 360×640 e 412×892 (anche con nome su tre righe e nota su due). **Non provato su un telefono vero né sul sito vero.**
- **Secondo giro di miglioramenti alla schermata della mamma (24/11/2026, versione `2026-11-24.2`)**, solo app, server non toccato:
  - icone Lucide (SVG copiati in `app.js`, licenza ISC) al posto delle emoji, lato mamma: spunta sul tasto verde, faccina piena verde nella schermata tranquilla, spunta verde su disco bianco dopo "L'HO PRESA", triangolo di avviso pieno, campanella piena;
  - elenco "Le medicine di oggi" a riquadri colorati: verde "Presa", arancione "Da prendere", grigio "Più tardi", grigio "Non segnata";
  - regola dell'elenco: arancione "Da prendere" solo se in alto c'è la scheda con il tasto verde; una dose scaduta (non più in attesa) è "Non segnata"; una dose mai avvisata (medicina aggiunta o modificata dopo quell'orario) non compare;
  - niente sfarfallio: l'ora si aggiorna da sola, il resto della schermata (foto compresa) si ridisegna solo se cambia.
  - Provato in locale con browser automatico e server finto su schermi 360×640 e 412×892. **Non provato su un telefono vero né sul sito vero.**
  - Non toccati: il pannello di Ivan (ha ancora le emoji) e il tasto "✅ L'HO PRESA" dentro la notifica di sistema (lì le icone SVG non si possono usare).

### In corso
- **Trasloco su Cloudflare:** server e app pubblicati il 03/12/2026 (versione `2026-12-03.2`); mancano i link nuovi sui telefoni e la prova di un avviso vero. Prossimi passi nella sezione 9, «Trasloco: cosa è stato fatto il 03/12/2026».
- **Messaggio di pausa:** visto da Ivan sul suo telefono (03/12/2026, sera). **Non ancora confermato sul telefono della mamma**: se vede ancora «Manca la connessione», basta che chiuda e riapra l'app.
- **Promemoria proposto, non creato:** a metà febbraio 2027, per ricordare la scadenza del 2027-03-03.

### Non ancora provato
- Tasto "L'HO PRESA" dentro la notifica di sistema (Android), senza aprire l'app: non risulta provato in modo specifico.
- Giro completo sul server vero con quantità diverse per orario e con fine terapia scaduta (le modifiche sono caricate senza errori, ma verificate solo in locale).
- Comportamento su iPhone.
- Costo del progetto Supabase: superato, dal 03/12/2026 il progetto è in pausa e non costa (dalla documentazione di Supabase).

### Manca / idee proposte e non fatte
- **PROSSIMO LAVORO: "giro server" (progettato e approvato da Ivan il 24/11/2026, NON ancora fatto) — da costruire nel server nuovo su Cloudflare, non più su Supabase (decisione del 03/12/2026).** Le tre novità qui sotto più l'**inizio terapia** (patch di riferimento in `in_attesa/`; la pubblicazione su Supabase è stata annullata). Si parte quando lo dice Ivan, dopo le cose dell'Hub e dopo la conferma dell'account Cloudflare con IDEAS. Prima di pubblicare: prove in locale e tavole definitive "prima e dopo" a Ivan, poi il suo ok. **Fino ad allora niente medicine nuove con più dosi al giorno.** Le note sul database sono scritte in termini Postgres: vanno adattate al database nuovo.
  1. **Momenti della giornata.** Nel pannello Ivan imposta 4 momenti fissi con l'orario del pasto: Colazione 08:00, Pranzo 12:30, Cena 19:30, Prima di dormire 22:00 (orari modificabili, **niente orari diversi nel fine settimana**). Ogni volta al giorno di una medicina è legata a un momento (Prima di / A / Dopo colazione, pranzo, cena; oppure Prima di dormire) **oppure** a un orario preciso, come oggi. "Prima di…" arriva **15 minuti prima** del pasto, "A…" all'ora del pasto, "Dopo…" **30 minuti dopo** (15 e 30 modificabili nel pannello). La mamma vede in grande il momento ("Dopo colazione") invece dell'ora; il titolo dell'avviso diventa il momento.
  2. **Finestra per segnare in ritardo, per ogni medicina.** Scelta nel modulo: 30 minuti, 1 ora, 2 ore, 4 ore, 8 ore, "fino alla dose successiva (massimo 12 ore)". **Si chiude comunque all'orario della dose successiva della stessa medicina.** Medicine nuove: **2 ore** (è anche quando finiscono i 12 avvisi ripetuti ogni 10 minuti). Medicine già inserite: restano a 12 ore (con la chiusura alla dose successiva) finché Ivan non imposta i valori giusti **dopo aver sentito il medico**. L'allarme a Ivan deve partire anche se la finestra è più corta dei 30 minuti.
  3. **Tasto HO SBAGLIATO.** Nella schermata "Brava!" (che diventa "Brava! Medicina A segnata" e resta circa 10 secondi) compare **in basso, dopo 1,5 secondi**, il tasto "HO SBAGLIATO – non l'ho presa": **bianco con bordo, ben distinto dal tasto verde** (il ritardo evita il doppio tocco per errore, perché sta dove prima c'era il tasto verde). Vale solo per la mamma, solo sulla sua conferma, solo entro 2 minuti. Riporta la dose a "da prendere" e **fa ripartire gli avvisi**; sul telefono di Ivan la notifica "ha preso la medicina" viene sostituita da "Mamma ha tolto la conferma" (stesso `tag`). Nel pannello la dose mostra "La mamma ha tolto la conferma alle hh:mm".
  4. **Più medicine nello stesso momento**: schede compatte (foto piccola a sinistra, nome e quantità, tasto verde sotto), così tutti i tasti verdi stanno nello schermo anche sul telefono piccolo.
  - **Database (progetto in termini Postgres; da adattare al database nuovo di Cloudflare):** tabella `moments` (chiave, nome, orario, pasto sì/no, ordine) con i 4 momenti; in `config` i due valori 15 e 30; in `medicines` le colonne `slots` (per ogni volta: orario preciso **oppure** momento + prima/a/dopo, e quantità) e `late_minutes`; in `doses` le colonne `slot`, `label` (es. "Dopo colazione", salvata quando parte l'avviso), `late_until` (fino a quando si può segnare) e `undone_at`; un vincolo "al massimo una dose al giorno per medicina e momento" (così spostare un momento dopo che l'avviso è partito non manda un secondo avviso); `generate_doses` e `today_schedule` riscritte. Nel server `PENDING_HOURS` viene sostituito da `late_until`; nuove azioni per salvare i momenti e per HO SBAGLIATO.
  - **Compatibilità:** ogni medicina esistente viene convertita in "orario preciso" con gli stessi orari e quantità: per la mamma non cambia nulla finché Ivan non lega una medicina a un momento. Le colonne vecchie `times` e `time_doses` restano e il server le tiene aggiornate (l'app vecchia funziona finché non si aggiorna da sola, e si può tornare indietro). Ordine di pubblicazione: database → server → app, ogni passo compatibile con il precedente.
  - **Prove obbligatorie prima di pubblicare:** HO SBAGLIATO riporta la dose a "da prendere" **e fa ripartire l'avviso**; HO SBAGLIATO dopo 2 minuti viene rifiutato; finestra che si chiude alla dose successiva; finestra più corta dei 30 minuti con allarme a Ivan; momento spostato dopo che l'avviso è partito (nessun doppio avviso); medicine esistenti invariate dopo la conversione.
  - Effetto collaterale accettato: nell'elenco di oggi le righe legate a un momento sono più alte, quindi sul telefono piccolo se ne vedono meno.
- Pannello di Ivan con le icone Lucide al posto delle emoji (proposto, non deciso).
- Scartato da Ivan: lettura vocale e uso da tastiera.
- Riepilogo settimanale via email (prese e dimenticate).
- Avviso "scorta in esaurimento" con conteggio delle compresse.
- Un secondo familiare che riceve gli allarmi.
- Inizio terapia: va nel server nuovo (patch di riferimento in `in_attesa/`).
- Prove automatiche salvate nell'archivio (quelle fatte finora erano script temporanei, non conservati).

### Limiti noti
- Su schermi molto piccoli (320×568) con nome lungo e nota lunga insieme, l'ultima riga della nota finisce sotto il tasto verde. Meglio tenere le note brevi.
- Con due medicine alla stessa ora, solo la prima scheda sta tutta nello schermo: la seconda si vede scorrendo.
- Aggiornamento automatico: il telefono può tenere i file vecchi per circa 10 minuti (memoria di GitHub Pages), quindi la versione nuova arriva entro 10-40 minuti dalla pubblicazione, non subito.
- L'avviso arriva solo se il telefono è acceso e connesso. Su Samsung e Xiaomi il risparmio batteria può ritardare le notifiche.
- Non è un dispositivo medico: l'allarme a Ivan è una rete di sicurezza, non una garanzia.
- Se si modifica una medicina, gli orari già passati di quel giorno non generano più avvisi fino al giorno dopo.
- Eliminare una medicina cancella anche il suo storico. Per fermarla senza perdere lo storico: metterla in pausa o impostare la fine terapia.
- Un'assunzione a ridosso della mezzanotte può saltare se il controllo automatico perde quel minuto.
- Il progetto Supabase è in pausa dal 03/12/2026 (volontaria, non per inattività): il ripristino con un click scade il 2027-03-03.

---

## 7. Decisioni prese e perché

| Decisione | Perché |
|---|---|
| App web installabile invece di app da negozio | Nessuna pubblicazione su Play Store/App Store, funziona su Android e iPhone, si aggiorna da sola |
| Nessuna password, solo due link segreti | Massima semplicità per la mamma: apre l'app ed è già dentro |
| Una sola pagina per mamma e Ivan | Meno codice da mantenere: il server riconosce il ruolo dalla chiave |
| Tutto passa da una sola funzione server | Il database resta chiuso verso l'esterno; un solo punto da controllare |
| Nome cambiato da MAMMAMED a PillolAPP (23/11/2026) | Scelta di Ivan. Cambiati nome visibile, archivio e indirizzo del sito |
| Archivio rinominato una seconda volta, da `pillolapp` a `PillolAPP` con le maiuscole (23/11/2026) | Scelta di Ivan. Cambia di nuovo l'indirizzo del sito (maiuscole e minuscole contano) e i telefoni vanno ricollegati |
| La pulizia in `app.js` spegne gli avvisi di qualsiasi indirizzo diverso da quello attuale, non di un elenco di nomi vecchi (23/11/2026) | Richiesta di Ivan: evita notifiche doppie anche a un prossimo cambio nome. Attenzione: vale per tutto `ivaninstores.github.io`, quindi spegnerebbe anche gli avvisi di un'eventuale altra app con notifiche pubblicata sullo stesso account GitHub. Oggi non ce ne sono; se ne nasce una, la pulizia va ristretta |
| Nomi tecnici lasciati com'erano (`MAMMAMED_API`, `mammamed_k`, `mammamed-tick`, progetto Supabase `mammamed`, commenti nelle migrazioni e nel server) | Rinominarli non porta nulla all'utente e rischia di rompere l'app: la chiave salvata sui telefoni andrebbe persa e il server andrebbe ripubblicato |
| Progetto Supabase separato (`mammamed`) | Scelta di Ivan: non mescolare con il progetto esistente "bilancio" |
| Chiavi fuori dall'archivio | L'archivio è pubblico (necessario per GitHub Pages gratuito) |
| Foto ridotta e salvata nel database | Semplicità: nessun servizio di archiviazione in più |
| Avviso ripetuto ogni 10 min, allarme a Ivan dopo 30 | Valori iniziali ragionevoli, modificabili dal pannello |
| Fine terapia: data compresa, facoltativa | Richiesta di Ivan; l'ultimo giorno scelto ha ancora gli avvisi |
| Più assunzioni al giorno: una riga per assunzione con orario e quantità propri | Richiesta di Ivan: la stessa medicina può avere dosi diverse (es. 1 compressa al mattino, mezza alla sera) |
| Conferma anche dal tasto dentro la notifica (Android) | "Un clic" come richiesto; se la chiamata fallisce si apre l'app |
| Ivan può segnare o annullare una conferma dal pannello | Per correggere errori o registrare una conferma avuta al telefono |
| L'app si ricarica da sola quando `version.json` cambia (24/11/2026) | Un'app installata può restare aperta per giorni e non prendere mai la versione nuova. Non si ricarica mentre c'è una medicina da prendere, un messaggio a schermo o il modulo medicina aperto: aspetta che la schermata torni tranquilla |
| Con una medicina da prendere la scheda si adatta allo schermo invece di far scorrere (24/11/2026) | Richiesta di Ivan: la mamma non scorre, e la nota è un'istruzione su come prendere la medicina |
| Errore di conferma a tutto schermo con tasto "HO CAPITO" (24/11/2026) | Una scritta piccola che sparisce da sola lei non la vede |
| Modifiche grafiche: prima le schermate "prima e dopo" con dati finti, poi l'ok di Ivan, poi la pubblicazione (24/11/2026) | Il ramo è anche il sito in uso: pubblicare è mandare la modifica sui telefoni |
| Icone Lucide in SVG, niente emoji lato mamma (24/11/2026) | Scelta di Ivan: le emoji non gli piacciono e cambiano aspetto da telefono a telefono. Nessuno strumento da installare: gli SVG sono copiati in `app.js` |
| La spunta vuol dire solo "medicina presa/segnata"; la schermata tranquilla usa la faccina (24/11/2026) | Per non usare lo stesso simbolo con due significati |
| Nell'elenco: "Da prendere" solo se c'è la scheda con il tasto verde; scaduta = "Non segnata" grigia; mai avvisata = non compare (24/11/2026) | Evita la contraddizione con "Adesso non devi prendere niente". "Non segnata" e non "Non presa": l'app sa solo che il tasto non è stato toccato. Grigia e non rossa per non spingerla a prendere tardi una dose vecchia |
| Medicine legate a momenti della giornata (Colazione, Pranzo, Cena, Prima di dormire) oltre che a orari precisi (24/11/2026, da fare) | Idea di Ivan: la mamma ragiona per pasti, non per orari. "Prima di" 15 minuti prima e "Dopo" 30 minuti dopo: altrimenti prima e dopo arriverebbero alla stessa ora. 4 momenti fissi, uguali tutti i giorni, per semplicità |
| Finestra per segnare in ritardo impostabile per medicina, chiusa al più tardi alla dose successiva; 2 ore per le medicine nuove (24/11/2026, da fare) | Con le 12 ore fisse, in una medicina con due dosi al giorno quella del mattino resta confermabile fino all'ora di quella della sera. I valori definitivi li decide Ivan con il medico |
| HO SBAGLIATO in basso, bianco con bordo, visibile dopo 1,5 secondi, valido 2 minuti (24/11/2026, da fare) | Rimedia a un tocco per errore su "L'HO PRESA" senza rischiare un secondo tocco accidentale; la dose torna "da prendere" e gli avvisi ripartono |
| Server e database si cambiano tutti insieme in un "giro server", in un pomeriggio senza dosi vicine, dopo aver collegato il telefono della mamma (24/11/2026) | Il server è in uso reale: meno pubblicazioni e lontane dagli orari delle medicine riducono il rischio di far saltare un avviso |
| Supabase in pausa e trasloco su Cloudflare (02-03/12/2026) | Serve il posto gratuito per un progetto di MENTAT. Pausa e non cancellazione: reversibile e a costo zero; il ripristino con un click scade il 2027-03-03. Server nuovo: Cloudflare, come IDEAS |
| Messaggio di pausa acceso da un'impostazione in `config.js`, non da un errore del server (03/12/2026) | L'app non può distinguere un server in pausa da una rete assente: così il messaggio è chiaro e l'app smette di chiamare il server, ma cerca ancora le versioni nuove |
| Si pubblica solo su `claude/medicine-reminder-app-q924p9`; il ramo locale della sessione cloud resta locale (23/11/2026) | Scelta di Ivan: un solo ramo su GitHub, che è anche quello del sito |

---

## 8. Regole di lavoro concordate con Ivan

- Rispondere in italiano, sintetico, con elenchi e tabelle.
- Guidare passo passo sulle cose tecniche, con sequenza completa e riepilogo finale.
- Registrare sempre decisioni e novità (in questo file e nel `README.md`).
- Dire le cose come stanno, anche quando una scelta non convince.
- Cancellare dati solo su richiesta esplicita.

---

## 9. Coordinamento con le altre chat di Ivan (02/12/2026)

Dopo una "jam session" tra le chat di Ivan (Hub, BankIA, MENTAT, IDEAS, PillolAPP), Ivan ha deciso. Le regole fisse sono in `CLAUDE.md`; qui il promemoria di cosa comportano per PillolAPP.

| Decisione di Ivan | Cosa comporta per PillolAPP |
|---|---|
| Ognuna fa il suo lavoro, anche se è un doppione; nessuna compromette le altre; meglio a PC spento | Il controllo ogni minuto gira già a PC spento (pg_cron nel cloud). PillolAPP non tocca dati o attività delle altre chat |
| Le attività inutili le elimina solo Ivan, dopo aver sentito tutte | PillolAPP non ha attività pianificate di Claude: oggi nulla da eliminare |
| Priorità a Hub, MENTAT e BankIA rispetto a IDEAS e PillolAPP | In caso di contrasto senza accordo decidono quelle tre |
| Nessuno tocca il progetto Supabase della mamma né i dati di salute | Vale per tutte le altre chat |
| **PillolAPP lascia Supabase** per liberare il posto gratuito a un progetto di MENTAT, andando su Cloudflare come IDEAS | **Piano APPROVATO il 02/12/2026**, vedi sotto. Si parte dopo le cose dell'Hub, **quando lo dice Ivan**. Il "giro server" (momenti, finestra di ritardo, HO SBAGLIATO) si costruisce direttamente sulla piattaforma nuova, non su Supabase |
| La riga «il controllo ogni minuto gira? sì/no» va nel riepilogo di MENTAT (quando ci sarà), non in quello dell'Hub | Va previsto un controllo di stato senza dati di salute: solo ora dell'ultimo controllo ed esito (proposta nel messaggio del 02/12/2026; da progettare con il trasloco) |

Nel cloud di claude.ai non ci sono promemoria di PillolAPP. Proposto (non deciso): un promemoria per quando Ivan avrà sentito il medico, per impostare la finestra di ritardo di ogni medicina (parte del "giro server").

### Piano di trasloco da Supabase a Cloudflare (approvato da Ivan il 02/12/2026, NON ancora iniziato)

**Quando.** Dopo le cose dell'Hub, quando lo dice Ivan. **Primo passo obbligatorio**, prima di scrivere codice: verificare con IDEAS (tramite la guida) se l'account Cloudflare è lo stesso e quali limiti si condividono (numero di controlli pianificati, chiamate al giorno, database D1). La documentazione di Cloudflare non era raggiungibile dalla sessione del 02/12/2026: **tutti i numeri su Cloudflare di questo piano sono supposti**.

| Pezzo | Oggi (verificato) | Dopo (supposto) |
|---|---|---|
| Sito dell'app | GitHub Pages | **Resta GitHub Pages**, stesso indirizzo: i telefoni non vanno ricollegati |
| Server | Funzione `api` su Supabase | Cloudflare Worker |
| Database | PostgreSQL su Supabase | Cloudflare D1 |
| Controllo ogni minuto | pg_cron su Supabase | Cron Trigger di Cloudflare ogni minuto (da verificare che il piano gratuito lo permetta) |

**Dati: opzione A (decisa da Ivan).** Si copia solo la configurazione tecnica (chiavi dei link, chiavi degli avvisi, telefoni collegati, impostazioni); **le medicine le reinserisce Ivan** dal pannello nuovo (circa 10-15 minuti). Lo storico delle dosi non si trasferisce: Ivan può scaricarlo da Supabase prima della pausa. Nessun dato di salute passa da Claude. Le chiavi non vanno mai in un file dell'archivio.

**Rischi per gli allarmi della mamma e come si evitano**
| Rischio | Peso | Rimedio |
|---|---|---|
| Le chiavi degli avvisi cambiano e i telefoni smettono di ricevere | Alto | Si copiano identiche; prova con un avviso al telefono di Ivan |
| La libreria che spedisce gli avvisi non funziona su Cloudflare | Alto, il rischio tecnico più grosso | Si prova per prima, prima di tutto il resto |
| Tempo di calcolo del piano gratuito superato con più avvisi insieme | Medio (supposto) | Prova con più avvisi; se non basta, avvisi in più giri o piano a pagamento (circa 5 dollari al mese, supposto) |
| Limiti condivisi con IDEAS | Medio | Da verificare con IDEAS prima di partire |
| Avvisi doppi o saltati nel minuto del passaggio | Medio | Si spegne Supabase e si accende Cloudflare nello stesso minuto, lontano dalle dosi; gli avvisi si ripetono comunque ogni 10 minuti |
| Il tasto "L'HO PRESA" nella notifica chiama il vecchio indirizzo finché il telefono non si aggiorna | Basso | Il server Supabase resta acceso, senza controllo, per qualche giorno; se fallisce si apre l'app |
| Tornare indietro | — | In circa 2 minuti: si riaccende il controllo Supabase e si ripubblica l'indirizzo vecchio |

**Prove prima di pubblicare:** (1) in locale con il simulatore di Cloudflare e dati finti, tutti i casi di oggi (orari, quantità per orario, inizio e fine terapia, ripetizioni, allarme a Ivan, mezzanotte); (2) avviso di prova vero solo al telefono di Ivan; (3) due giorni "a vuoto" in parallelo, in cui il Worker calcola le dosi ma non manda avvisi, confrontando solo quante e a che ora, senza nomi; (4) tavole a Ivan se cambia qualcosa di visibile.

**Quando si pubblica:** in una finestra di almeno 2 ore senza dosi, di pomeriggio, con il sì di Ivan sull'orario (a Ivan si chiedono solo gli orari). Sequenza, circa 20 minuti: ultima copia della configurazione, spegnere il controllo Supabase e accendere quello Cloudflare, pubblicare l'app con l'indirizzo nuovo del server, avvisi di prova a Ivan e alla mamma, controllo del Worker la prima ora e alla prima dose vera. Dopo qualche giorno senza problemi Supabase va in pausa; si cancella solo con l'ok esplicito di Ivan.

**Telefoni:** probabilmente nulla da rifare (stesso sito, stesse chiavi); se un telefono non riceve, aprire l'app una volta e, se serve, ritoccare "Attiva gli avvisi".

**Stato del servizio per MENTAT (da costruire con il trasloco):** a ogni giro il Worker salva solo ora dell'ultimo giro, esito ed errori; un indirizzo `/stato` con una chiave dedicata, valida solo per lo stato, lo restituisce. MENTAT lo legge senza vedere medicine, dosi o conferme. "Sì" se l'ultimo giro è di meno di 5 minuti fa, altrimenti "NO". Il controllo deve partire da fuori, perché se il Worker si ferma non può avvisare nessuno da solo.

**Da portare nel Worker:** inizio e fine terapia, momenti della giornata, finestra di ritardo per medicina, HO SBAGLIATO (progetto del giro server, sezione 6).

**Tempi (supposti):** circa 1,5-2 giorni di lavoro di Claude, 30-45 minuti di Ivan più il reinserimento delle medicine, circa una settimana di calendario compresi i 2 giorni a vuoto.

### Inizio terapia: pubblicazione su Supabase ANNULLATA il 03/12/2026 (va nel server nuovo)
**Aggiornamento del 03/12/2026:** Ivan ha deciso di lasciar cadere la pubblicazione su Supabase: l'inizio terapia va costruito direttamente nel server nuovo (Cloudflare). La patch in `in_attesa/` resta come riferimento. Il testo sotto descrive la vecchia decisione del 02/12/2026.
La modifica è pronta e provata in locale ma **non è su GitHub né su Supabase**. Va pubblicata in un pomeriggio senza dosi vicine. Si chiedono a Ivan **solo gli orari** delle dosi e si aspetta il suo **sì sull'orario scelto**: non si leggono le medicine dal database. Ordine: migrazione `005_start_date.sql` sul database, poi ripubblicazione della funzione `api` (verifica JWT disattivata), poi commit e push dell'app con il numero di versione cambiato alla data della pubblicazione (in `app.js` e `version.json`). **Il codice è salvato (02/12/2026, con il sì di Ivan) nella cartella `in_attesa/` del ramo**, come due file di patch con un `LEGGIMI.md` che spiega come applicarli: la cartella non fa parte dell'app, i telefoni non la caricano e `version.json` non cambia. Com'è fatto, in breve: (1) database: colonna `start_date` (data, facoltativa) su `medicines`, vincolo "inizio non dopo la fine", e in `generate_doses` e `today_schedule` una riga in più che esclude i giorni prima dell'inizio (identiche alla migrazione `004` per il resto); (2) server: `saveMed` salva `start_date` solo se l'app lo manda (un'app vecchia non lo cancella) e rifiuta una fine prima dell'inizio; (3) app: campo "Inizio terapia (facoltativo)" sopra la fine, tasto "Da subito", nell'elenco una medicina non ancora iniziata è sbiadita con "INIZIA il …". Provato in locale: migrazioni 001→005 su PostgreSQL 16 con dati finti, server con database finto, pannello con browser automatico. La logica dell'inizio terapia andrà poi portata nel Worker.

### Decisioni di chiusura della jam (Ivan, 02/12/2026, seconda parte)

| Decisione | Cosa comporta |
|---|---|
| Piano Cloudflare approvato ma **non parte** finché Ivan non lo dice, dopo le cose dell'Hub | Nessun lavoro sul trasloco prima. Nessuna attività di PillolAPP nel giro del mattino dell'Hub |
| **Fino al trasloco, niente medicine nuove con più dosi al giorno.** La finestra per segnare in ritardo, impostabile per medicina, arriva col trasloco | Fino ad allora vale la finestra fissa di 12 ore. Le medicine già inserite non cambiano. Questo risolve il conflitto di priorità segnalato il 02/12: il "giro server" non si fa su Supabase |
| Inizio terapia: restano da avere gli orari e il sì di Ivan; ordine database, server, app, in un pomeriggio senza dosi vicine | Vedi la sezione "Inizio terapia" sopra. Nessun commit o push che pubblichi l'app senza il sì di Ivan |
| **Non iniziare il trasloco finché la guida non conferma se l'account Cloudflare è lo stesso di quello di IDEAS** | Condizione per partire, oltre al via di Ivan |

**Numeri di IDEAS** (riferiti dalla guida, ricavati dalle statistiche di Cloudflare di IDEAS; non verificati da PillolAPP): 1 controllo pianificato usato su 5 consentiti; circa 1.440 richieste al giorno su 100.000; database D1 quasi vuoto. Limiti dalla documentazione ufficiale di Cloudflare, che PillolAPP non ha potuto leggere. **Stima di PillolAPP (supposta):** se l'account fosse lo stesso, il controllo ogni minuto di PillolAPP aggiungerebbe 1.440 richieste al giorno e un secondo controllo pianificato (2 su 5); le chiamate dei telefoni aperti (l'app si aggiorna ogni 30 secondi, verificato nel codice) potrebbero arrivare a circa 2.900 al giorno per telefono; in tutto circa 7.000 al giorno su 100.000, a patto che i controlli pianificati contino come richieste.

**Salvare il codice dell'inizio terapia senza cambiare ciò che arriva sui telefoni (fatto il 02/12/2026, con il sì di Ivan):** salvato sul ramo come file di patch nella cartella `in_attesa/`, che l'app non carica. I telefoni caricano solo i file citati da `index.html`, più `sw.js` e `version.json`: un file in una cartella non citata non cambia ciò che vedono, e `version.json` resta `2026-11-24.2`. Server e migrazioni dell'archivio restano uguali a quelli online. Alla pubblicazione si applica la patch, si cambia la versione e si procede nell'ordine database, server, app. Alternativa: un ramo separato, ma Ivan ha detto di non pubblicare altri rami.

**Account Cloudflare (02/12/2026):** Ivan ritiene che sia lo stesso di IDEAS, ma **non è verificato**. Si può pianificare, ma il trasloco non inizia finché non lo dice Ivan. Gli orari delle dosi e il sì per pubblicare l'inizio terapia li darà Ivan più tardi.

### Decisioni del 03/12/2026 (Ivan e MENTAT, dopo il messaggio sul Drive personale e su Supabase)

**1. Cure e dipendenza.** Ivan ha guardato l'elenco "Medicine" nel pannello: **nessuna cura attiva**, e la mamma **oggi non dipende da PillolAPP**.

**2. Copia della configurazione tecnica: fatta e controllata il 03/12/2026.** Copiate solo le tabelle `config` (7 impostazioni, tra cui i due link segreti e la coppia di chiavi degli avvisi) e `push_subs` (2 telefoni collegati: uno di Ivan e uno della mamma, collegati il 25/11/2026). **Nessuna medicina e nessuna dose è stata letta.**
- Controlli [V]: lunghezze e impronte di ogni valore uguali a quelle calcolate dal database prima della copia; formato giusto di ogni chiave; la chiave pubblica degli avvisi risulta calcolata dalla privata (quindi la coppia copiata è coerente); i due link sono diversi. Il controllo ogni minuto risultava attivo, 1.440 giri nelle ultime 24 ore e nessuno fallito.
- **Dove sta la copia:** in una cartella privata del contenitore di lavoro (permessi 600), **fuori dall'archivio e dalle pagine pubbliche**. **Non è un posto durevole**: se il contenitore viene riciclato va rifatta. Dove tenere una copia durevole lo sceglie Ivan; le chiavi non vanno mai in un file dell'archivio. Se la copia andasse persa, l'originale resta nel progetto Supabase (anche in pausa, restaurabile per 90 giorni) e come ripiego si cambiano i due link e si riaprono sui due telefoni.
- **Impostazioni attuali (verificate il 03/12/2026):** l'avviso si ripete ogni **15** minuti e l'allarme a Ivan parte dopo **45**. I valori 10 e 30 scritti altrove in questo documento sono solo quelli iniziali.

**3. Pausa di Supabase: NON fatta.** Si fa solo dopo, con un sì separato di Ivan. Non si cancella mai. Dalla documentazione di Supabase [V]: il piano gratuito dà 2 progetti attivi e quelli in pausa non contano; il progetto in pausa si riprende con un click entro 90 giorni (dopo, si scarica il backup e lo si ripristina in un progetto nuovo); in pausa non costa. Alternativa a pagamento (non decisa): Pro, circa 45 dollari al mese per 3 progetti. Con la pausa smettono di funzionare avvisi, allarme, conferme e pannello.

**4. Inizio terapia su Supabase: lasciato cadere.** Va nel server nuovo. Vedi la sezione "Inizio terapia" sopra.

**5. Messaggio «L'app è in pausa. Se ti serve, chiama Ivan.»: approvato da Ivan sulle tavole e PUBBLICATO il 03/12/2026 (versione `2026-12-03.1`), con l'impostazione acceso.** Come è fatto nel prototipo (provato in locale): un'impostazione `PILLOLAPP_PAUSA` in `config.js` fa mostrare la schermata di pausa senza chiamare il server (0 chiamate invece di una ogni 5 secondi) e **continua a cercare le versioni nuove** (se non lo facesse, in pausa i telefoni non si aggiornerebbero più da soli); tolta l'impostazione, l'app torna normale (provato). Lo stesso messaggio compare anche sul telefono di Ivan, perché senza server non si sa chi sta aprendo l'app.
- **Ordine il giorno della pausa:** (1) sì di Ivan; (2) pubblicare l'app con `PILLOLAPP_PAUSA` acceso e il numero di versione cambiato; (3) aspettare almeno 15 minuti, perché GitHub tiene i file in memoria circa 10 minuti; (4) mettere in pausa Supabase; (5) controllare il messaggio sul telefono. Per togliere la pausa: ripristinare Supabase dal pannello (o trasloco completato) e togliere l'impostazione dall'app.
- Nel trasloco su Cloudflare l'impostazione si toglie nella stessa pubblicazione che punta al server nuovo.

**Stato dopo la pubblicazione del 03/12/2026 (versione `2026-12-03.1`).** Con l'impostazione accesa, **la mamma e il pannello di Ivan vedono il messaggio di pausa e l'app non chiama il server**: il pannello non è utilizzabile finché l'impostazione resta accesa. (Aggiornamento: Supabase è stato messo in pausa lo stesso giorno, vedi «Pausa di Supabase» in fondo.) Al momento della pubblicazione il controllo ogni minuto girava e non c'erano cure attive. I telefoni prendono la versione nuova da soli (all'apertura o dopo al massimo circa 40 minuti: GitHub tiene i file in memoria circa 10 minuti, più il controllo ogni 30); chi ha l'app aperta può chiuderla e riaprirla.
- **Pausa di Supabase: fatta il 03/12/2026, con il sì separato di Ivan** (dopo che Ivan ha visto il messaggio sul suo telefono). Mai cancellarlo.
- **Per togliere la pausa:** cancellare la riga `self.PILLOLAPP_PAUSA = true;` da `config.js` e pubblicare con un nuovo numero di versione (in `app.js` e `version.json`). Nel trasloco su Cloudflare si toglie nella stessa pubblicazione che punta al server nuovo.
- **Verificato da Ivan sul suo telefono (03/12/2026, sera): vede il messaggio di pausa.** Non ancora confermato sul telefono della mamma, e non verificato da Claude sul sito (la sessione non lo raggiunge). Provato in locale con i file veri: pausa accesa, 0 chiamate al server, aggiornamento automatico che funziona; pausa spenta, la schermata della mamma e il pannello di Ivan funzionano come prima.
- **Archivio personale (messaggio di MENTAT, 03/12/2026):** Ivan ha scelto Google Drive personale al posto di Dropbox. Non cambia niente per PillolAPP, che non lo usa. La copia durevole della configurazione tecnica non va comunque nell'archivio generale: la sceglie Ivan.

### Pausa di Supabase (03/12/2026, sera): FATTA
Ivan ha dato il sì dopo aver visto il messaggio di pausa sul suo telefono. Il progetto `mammamed` è stato messo in pausa con lo strumento di Supabase e lo stato è passato da attivo a «in pausa» (verificato, dopo qualche minuto). **Non è stato cancellato niente.**
- **Cosa non funziona più [V]:** controllo ogni minuto, avvisi, allarme, conferme, funzione `api`, pannello. L'app mostra il messaggio di pausa e non chiama più il server. Non c'erano cure attive (verificato da Ivan), quindi nessun avviso è andato perso.
- **Posto gratuito:** libero per il progetto di MENTAT. Dalla documentazione di Supabase [V]: i progetti in pausa non contano nel limite dei 2 gratuiti, e non costano.
- **Scadenza: il ripristino con un click vale fino al 2027-03-03** (90 giorni dalla pausa, dalla documentazione). Dopo, si scarica il backup dalla pagina del progetto e lo si ripristina in un progetto nuovo. **Il trasloco su Cloudflare, o il ripristino, vanno decisi prima di quella data.** Proposto, non fatto: un promemoria a metà febbraio 2027.
- **Come si riprende:** dal pannello di Supabase, progetto `mammamed`, «Resume project» (Ivan), oppure con lo strumento di ripristino (Claude, con il sì di Ivan). Poi, per togliere il messaggio dall'app: cancellare `self.PILLOLAPP_PAUSA = true;` da `config.js` e pubblicare con un nuovo numero di versione. **[S]** Il controllo ogni minuto è dentro il database, quindi dovrebbe ripartire da solo: da verificare al ripristino.
- **Cosa resta salvato:** il progetto Supabase, in pausa, con tutti i dati. La copia della configurazione tecnica fatta il 03/12 sta solo nel contenitore di lavoro (non durevole), quindi **l'originale in pausa è la copia vera**.
- **Dopo il ripristino i telefoni** potrebbero dover riaprire l'app per rinnovare il collegamento agli avvisi: **[S]** da verificare.

### Trasloco: cosa è stato fatto il 03/12/2026 (via di Ivan)

**Decisioni di Ivan (03/12/2026)**
| Decisione | Perché / cosa comporta |
|---|---|
| Supabase resta **in pausa, non si tocca** | Per «pulirlo» andrebbe ripreso, e rioccuperebbe il posto gratuito di MENTAT. È la rete di sicurezza finché Cloudflare non va. Cancellarlo resta vietato salvo ordine esplicito di Ivan |
| Ramo automatico `claude/epic-ride-d2ljbp` da togliere | Online non esisteva già più; tolta la copia locale |
| Hub a posto; **si parte senza aspettare IDEAS** | Poi verificato da Claude: **l'account Cloudflare è lo stesso di IDEAS** (c'è il loro Worker `idee-promemoria`, con 1 controllo ogni minuto). Con PillolAPP i controlli pianificati sono 2 |
| **Chiavi nuove** (link e avvisi) e ricollegamento dei 2 telefoni | La copia della configurazione del 03/12 era nel vecchio contenitore ed è persa; recuperarla voleva dire riprendere Supabase |
| Niente «2 giorni a vuoto» in parallelo | Nessuna cura attiva: basta la prova in locale più un avviso vero |

**Fatto [V]**
- Codice del server in `cloudflare/`: `src/index.js` (stesse azioni del vecchio server: l'app cambia solo indirizzo), `src/webpush.js` (avvisi scritti con WebCrypto, perché la libreria di prima non gira su Cloudflare), `migrations/0001_init.sql` (database), `test/` (prove).
- Già dentro il server nuovo: **inizio terapia** (`start_date`, si salva solo se l'app lo manda; il pannello di oggi non ha ancora il campo), stato per MENTAT, dosi delle 23:xx che non si perdono dopo mezzanotte.
- Prove in locale con dati finti, **42 su 42 superate**: ore italiane (inverno, estate, giorni del cambio d'ora, mezzanotte), chiavi, avvisi cifrati e decifrati da un finto telefono, ripetizione ogni 15 minuti, allarme a Ivan dopo 45 una volta sola, nessun doppione, conferma, annulla, inizio e fine terapia, medicina spenta, cancellazione, impostazioni, telefono scollegato tolto, stato per MENTAT senza dati di salute. App vera (pannello e schermata mamma) collegata al server locale: si apre senza errori.
- Su Cloudflare: database `pillolapp` creato in **Europa occidentale** (un primo database creato in America, vuoto, è stato cancellato subito), struttura caricata, Worker pubblicato, controllo ogni minuto acceso. Chiavi nuove create dal database: `admin_token`, `mom_token`, `status_token` (per MENTAT); la coppia di chiavi degli avvisi nasce al primo uso. Impostazioni: ripetizione 15 minuti, allarme 45.
- **Controllo ogni minuto su Cloudflare: gira** (primo giro registrato il 03/12/2026 alle 23:44 ora italiana, esito «ok»; letto dalla tabella `stato`, senza dati di salute).

**Non ancora provato**
- Avviso vero su un telefono (Google/Apple) partito da Cloudflare.
- Tempo di calcolo del piano gratuito con più avvisi insieme.
- Indirizzo del Worker chiamato da fuori: questa sessione non lo raggiunge (rete limitata); verificato solo dal database.

**Prossimi passi (in ordine)**
1. ~~Sì di Ivan sull'orario~~ e 2. ~~pubblicazione dell'app~~: **fatti il 03/12/2026, versione `2026-12-03.2`** (indirizzo nuovo in `config.js`, tolta la riga della pausa).
3. Ivan legge il **suo** link nuovo: Cloudflare → Storage & Databases → D1 → `pillolapp` → Console → `SELECT value FROM config WHERE key = 'admin_token';` e apre `https://ivaninstores.github.io/PillolAPP/?k=<chiave>` sul suo telefono. Claude non la scrive mai, né in chat né nei file.
4. Dal pannello: «Attiva gli avvisi», prova avviso a Ivan; poi il link della mamma (lo mostra il pannello) aperto sul telefono della mamma, «Attiva gli avvisi», prova avviso.
5. ~~Stato per MENTAT~~: **annullato da Ivan il 04/12/2026**, la riga nel quadro di MENTAT non serve più. `/stato?k=<chiave di stato>` resta nel Worker ma non è usato. Conseguenza: **nessuno controlla da fuori che il controllo ogni minuto giri**; da riparlarne quando ripartono le cure (proposta: un controllo esterno che avvisi Ivan solo in caso di «NO»).
5b. **Aperto (04/12/2026):** il telefono della mamma **non risulta collegato** (sul server 1 telefono «Ivan», 0 «mamma»). Le due prove del 03/12 arrivate a Ivan sono probabilmente finite entrambe sul suo telefono (un telefono vale un solo ruolo: l'ultimo link aperto vince). Da rifare: link della mamma sul suo telefono, «Attiva gli avvisi», poi il link di Ivan sul suo, poi le due prove.
6. Dopo qualche giorno senza problemi: decidere con Ivan cosa fare di Supabase (resta in pausa; ripristino possibile fino al 2027-03-03).
7. Poi, con le tavole «prima e dopo»: campo inizio terapia nel pannello, momenti della giornata, finestra di ritardo per medicina, tasto HO SBAGLIATO.

**Come si pubblica il server su Cloudflare:** dalla cartella `cloudflare/`: `npx wrangler deploy` (con il token nell'ambiente). Le modifiche al database: nuovo file numerato in `cloudflare/migrations/` e `npx wrangler d1 migrations apply pillolapp --remote`. Mai modificare una migrazione già eseguita.
