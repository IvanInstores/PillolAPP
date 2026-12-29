# CLAUDE.md – Regole permanenti del progetto PillolAPP

## All'inizio di ogni sessione
0. **PillolAPP è in STAND BY dal 30/12/2026 (decisione di Ivan):** non iniziare lavori nuovi finché Ivan non dice di riprendere. Vedi «Stato in breve» in `PASSAGGIO.md`.
1. Leggi `PASSAGGIO.md`: contiene cos'è il progetto, com'è fatto, lo stato del lavoro e le decisioni prese.
2. Lavora sul ramo `claude/medicine-reminder-app-q924p9` (è l'unico ramo ed è quello pubblicato come sito).

## A ogni novità
- Aggiorna `PASSAGGIO.md` nella stessa modifica: stato del lavoro (sezione 6), decisioni e perché (sezione 7), servizi esterni se cambiano (sezione 4).
- Se cambia il funzionamento visibile, aggiorna anche `README.md`.
- Un lavoro non è finito finché `PASSAGGIO.md` non lo racconta.

## ATTENZIONE: l'archivio è PUBBLICO
Chiunque può leggere ogni file e tutta la cronologia. Quindi mai, in nessun file, messaggio di commit o nome di ramo:
- chiavi e link segreti (`admin_token`, `mom_token`, link con `?k=...`);
- chiavi private (VAPID privata, chiave `service_role` di Supabase, password, token);
- dati personali: nomi di medicine reali della mamma, numeri di telefono, email, indirizzi, foto.

Regole pratiche:
- Le chiavi stanno solo nella tabella `config` del database (dal 03/12/2026 D1 `pillolapp` su Cloudflare; prima Supabase). Nei file si scrive `<chiave>` come segnaposto.
- Negli esempi e nelle prove usa dati finti (es. "PROVA", "Medicina A").
- Prima di ogni commit controlla che nel diff non ci sia nulla dell'elenco sopra.
- Se una chiave finisce per errore nell'archivio: cancellarla dal file non basta (resta nella cronologia). Va cambiata subito nella tabella `config` (D1 `pillolapp`) e vanno riaperti i link nuovi sui due telefoni.
- L'indirizzo del server in `config.js` è pubblico per natura e può restare.

## Come si pubblicano le modifiche
| Cosa modifichi | Come va online |
|---|---|
| App (`index.html`, `app.js`, `style.css`, `sw.js`, `version.json`, `manifest.webmanifest`, `icons/`) | `git commit` + `git push` sul ramo: GitHub Pages si aggiorna da solo in 1-2 minuti |
| **Numero di versione** | A ogni pubblicazione dell'app va cambiato in **due punti con lo stesso valore**: `VERSION` in `app.js` e `v` in `version.json` (formato `AAAA-MM-GG.n`). Senza, i telefoni con l'app aperta restano sulla versione vecchia. Dire sempre a Ivan il numero pubblicato |
| Server (`cloudflare/src/`), dal 03/12/2026 | Il push non basta: da `cloudflare/` si esegue `npx wrangler deploy` (Worker `pillolapp`, account Cloudflare condiviso con IDEAS) |
| Server vecchio (`supabase/functions/api/index.ts`) | Supabase in pausa: non si ripubblica |
| Database | Nuovo file numerato in `cloudflare/migrations/` (es. `0002_...sql`), poi `npx wrangler d1 migrations apply pillolapp --remote`. Mai modificare una migrazione già eseguita |

- Archivio: `IvanInstores/PillolAPP`. Sito: `https://ivaninstores.github.io/PillolAPP/` (i link segreti sono `https://ivaninstores.github.io/PillolAPP/?k=<chiave>`).
- **Maiuscole e minuscole contano** nell'indirizzo del sito: va scritto sempre `/PillolAPP/`. I vecchi `/pillolapp/` e `/MAMMAMED/` danno errore 404. Se l'archivio cambia ancora nome, cambia l'indirizzo e i telefoni vanno ricollegati.
- Si pubblica **solo** sul ramo `claude/medicine-reminder-app-q924p9`: mai pubblicare altri rami.
- Progetto Supabase: `mammamed`, codice `jqwtcbnfgbfazyjokuzs`.
- L'app si chiamava MAMMAMED. **Non rinominare i nomi tecnici rimasti**, altrimenti l'app smette di funzionare: `MAMMAMED_API` (in `config.js`, `app.js`, `sw.js`), la chiave salvata sul telefono `mammamed_k`, il job `mammamed-tick`, il progetto Supabase `mammamed`.
- File nell'archivio e versione online devono restare uguali: se cambi server o database su Supabase, salva la stessa modifica nei file, e viceversa.
- Il server è in uso reale (dal 03/12/2026 è in pausa, vedi sotto): una modifica sbagliata può far saltare un avviso di medicina. Prova prima in locale e dichiara cosa è stato verificato e cosa no.

## Regole di lavoro concordate con Ivan
- Rispondere in italiano, sintetico, con elenchi e tabelle.
- Guidare passo passo sulle cose tecniche, con sequenza completa e riepilogo finale.
- Registrare sempre decisioni e novità (in `PASSAGGIO.md` e nel `README.md`).
- Dire le cose come stanno, anche quando una scelta non convince, e proporre strade migliori.
- Cancellare dati solo su richiesta esplicita.

## Regole per i testi dell'app
- Sempre in italiano, linguaggio semplicissimo.
- Lato mamma: testi e immagini molto grandi e leggibili, pochi elementi, un solo tasto per confermare.
- Lato mamma: la mamma non scorre. Il tasto verde deve essere sempre visibile e nessuna parte della scheda deve finire sotto il tasto.
- Quando qualcosa non va, il messaggio dice cosa fare: di norma "Chiama Ivan."
- Lato mamma niente emoji: solo icone Lucide in SVG (in `ICONS` dentro `app.js`). La spunta vuol dire solo "medicina presa/segnata".
- L'app dice solo quello che sa: "Non segnata", non "Non presa".
- Modifiche grafiche: prima si mostrano a Ivan le schermate "prima e dopo" con dati finti (telefono piccolo e normale), si pubblica solo dopo il suo ok.

## Regole comuni tra le chat di Ivan (decise da Ivan il 02/12/2026, dopo la jam session) — FISSE
Le chat di Ivan sono: Hub, BankIA, MENTAT, IDEAS, PillolAPP.
- Ognuna fa il suo lavoro, anche se è un doppione.
- Nessuna attività compromette quella di un'altra (per esempio: non cancellare o spostare posta, file o dati che un'altra usa).
- Meglio attività che girano a PC spento.
- Le attività inutili, accese o spente, le elimina **solo Ivan**, dopo aver sentito tutte le chat. PillolAPP non elimina attività di nessuno.
- **Priorità**: Hub, MENTAT e BankIA vengono prima di IDEAS e PillolAPP. Se le idee contrastano e non si trova un accordo, decidono quelle tre.
- Il registro comune sta nella cartella della guida di Claude Code (non in questo archivio).

## Regole di PillolAPP verso le altre chat (02/12/2026) — FISSE
- **Nessuno tocca il progetto Supabase della mamma (`mammamed`) né i dati di salute.** Nemmeno le altre chat in sola lettura.
- **PillolAPP lascia Supabase** per liberare il posto gratuito a un progetto di MENTAT e va su Cloudflare (Worker + D1 + Cron Trigger). **Piano APPROVATO da Ivan il 02/12/2026** (vedi `PASSAGGIO.md`, sezione 9), ma **non si parte finché Ivan non lo dice**, dopo le cose dell'Hub. Primo passo: verificare account e limiti con IDEAS. Il trasloco deve tenere attivi gli allarmi della mamma: prove prima, pubblicazione in un momento senza dosi vicine, con il sì di Ivan sull'orario.
- ~~Riga «il controllo gira? sì/no» nel quadro di MENTAT~~: **annullata da Ivan il 04/12/2026** (messaggio di MENTAT). Non si fa la modifica alla chiave per MENTAT e MENTAT non chiama PillolAPP. L'indirizzo `/stato` del Worker resta (protetto da chiave, nessun dato di salute) ma nessuno lo usa.

## Regola «SALVA TUTTO» (uguale per tutte le chat di Ivan, 02/12/2026) — FISSA
- Quando Ivan scrive «salva tutto»: aggiorno i file di memoria (`CLAUDE.md`, `PASSAGGIO.md`, `README.md` se serve), li **rileggo** e confermo con una tabella: file, cosa è cambiato, salvato sì/no.
- Il messaggio per una chat nuova lo scrivo se Ivan lo chiede, oppure da sola quando il contesto è intorno al 40%: lo controllo alla fine di ogni lavoro. Non ho un misuratore preciso: se il lavoro è stato lungo e pieno di lettura di file, lo scrivo per prudenza.
- «Salvare» vuol dire anche pubblicare sul ramo, ma **mai** con dentro modifiche all'app o al server che non hanno il sì di Ivan: i documenti si salvano a parte, con commit di sola documentazione.

## Pubblicare sull'app: sempre con il sì di Ivan sull'orario (02/12/2026) — FISSA
- Ci sono di mezzo gli allarmi della mamma. Prima chiedo a Ivan **solo gli orari** delle dosi (mai i nomi delle medicine), poi aspetto il suo sì sull'orario scelto. Non leggo io le medicine dal database.
- Ordine sempre: database → server → app. Il numero di versione si cambia alla data della pubblicazione.

## Aggiunte di chiusura della jam (02/12/2026) — FISSE
- **Fino al trasloco su Cloudflare non si inseriscono medicine nuove con più dosi al giorno.** La finestra per segnare in ritardo, impostabile per medicina, arriva col trasloco. Se Ivan ne chiede una, glielo ricordo prima di procedere.
- **Trasloco partito il 03/12/2026** (via di Ivan, senza aspettare IDEAS). Verificato poi: l'account Cloudflare è lo stesso di IDEAS. **Mai toccare il Worker e il database `idee-promemoria` di IDEAS.**
- Nessuna attività di PillolAPP nel giro del mattino dell'Hub.
- Nessun commit o push che pubblichi l'app senza il sì di Ivan sull'orario. Documenti e codice si separano sempre in commit diversi.
- **Messaggio di pausa:** finché `self.PILLOLAPP_PAUSA = true;` è in `config.js` l'app non parla con il server (né la mamma né il pannello di Ivan). Toglierlo solo con il sì di Ivan, con un nuovo numero di versione.
- **Supabase (progetto della mamma): è IN PAUSA dal 03/12/2026 (fatta con il sì di Ivan). Mai cancellarlo.** Il ripristino con un click vale fino al 2027-03-03: prima di quella data si decide trasloco o ripristino. Riprenderlo, come ogni modifica al progetto, solo con il sì di Ivan.
- **Copie di chiavi o di configurazione tecnica:** mai in file dell'archivio, mai in messaggi o relazioni (si dice solo "controllate, impronte uguali"). La copia durevole la sceglie Ivan.
