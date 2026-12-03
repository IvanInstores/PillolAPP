# PillolAPP – Promemoria medicine

Sito: `https://ivaninstores.github.io/PillolAPP/` · Archivio: `IvanInstores/PillolAPP` · Nomi precedenti: MAMMAMED, pillolapp

**Maiuscole e minuscole contano**: l'indirizzo giusto è `/PillolAPP/`. I vecchi `/pillolapp/` e `/MAMMAMED/` danno errore 404. I link segreti sono `https://ivaninstores.github.io/PillolAPP/?k=<chiave>`.

App semplicissima: la mamma riceve l'avviso (nome, quantità, tipo, foto) e conferma con un tocco. Ivan gestisce tutto dal suo telefono.

## Come è fatta
| Pezzo | Dove | A cosa serve |
|---|---|---|
| `index.html`, `app.js`, `style.css` | GitHub Pages | L'app (stessa pagina per mamma e Ivan: cambia il link) |
| `sw.js` | GitHub Pages | Riceve gli avvisi anche ad app chiusa |
| `config.js` | GitHub Pages | Indirizzo del server |
| `version.json` | GitHub Pages | Numero di versione pubblicato (uguale a `VERSION` in `app.js`) |
| `cloudflare/` | Cloudflare (dal 03/12/2026) | Server (Worker `pillolapp`), database D1, controllo ogni minuto, prove |
| `supabase/` | Supabase (in pausa) | Server vecchio, solo come riferimento |

## Regole di funzionamento
- All'ora stabilita parte l'avviso sul telefono della mamma.
- Se non conferma, l'avviso si ripete (ogni 15 minuti, massimo 12 volte).
- Dopo 45 minuti senza conferma (modificabile) arriva un allarme a Ivan.
- Quando la mamma tocca **L'HO PRESA**, Ivan riceve la conferma.
- Fine terapia (facoltativa): dopo quella data, compresa, la medicina non manda più avvisi.
- Stessa medicina più volte al giorno: una riga per ogni assunzione, ognuna con il suo orario e la sua quantità.
- Cambio di indirizzo: aprendo l'app al nuovo indirizzo si spengono da soli gli avvisi rimasti legati a qualsiasi indirizzo vecchio (niente notifiche doppie).
- Senza connessione la schermata della mamma lo dice con un riquadro rosso ("Manca la connessione… Chiama Ivan.") e non afferma più che non c'è niente da prendere.
- Se la conferma non parte compare un errore a tutto schermo; con "HO CAPITO" si torna al tasto verde per riprovare.
- La scheda della medicina sta tutta nello schermo con il tasto verde sempre visibile: se serve si rimpiccioliscono la foto e poi le scritte.
- Elenco "Le medicine di oggi": verde "Presa", arancione "Da prendere" (solo se in alto c'è la scheda con il tasto verde), grigio "Più tardi", grigio "Non segnata" per una dose scaduta senza conferma.
- Icone: Lucide (lucide.dev, licenza ISC), copiate come SVG in `app.js`.
- **Pausa (interruttore):** con `self.PILLOLAPP_PAUSA = true;` in `config.js` l'app mostra «L'app è in pausa. Se ti serve, chiama Ivan.» e non chiama il server. Usata dal 03/12/2026 al trasloco; **tolta con la versione `2026-12-03.2`**, che punta al server Cloudflare.
- Server dal 03/12/2026: Cloudflare (Worker + D1). Chiavi nuove: i link vecchi danno «Il link non è giusto. Chiedi a Ivan.» e vanno riaperti quelli nuovi.
- Aggiornamento automatico: l'app controlla `version.json` e si ricarica da sola quando esce una versione nuova, mai mentre c'è una medicina da prendere sullo schermo. Versione attuale: `2026-12-03.2`.
- Fuso orario: Italia. Nessuna password: si entra con due link segreti (uno per Ivan, uno per la mamma).

## Installazione (una volta sola)
1. Cloudflare, dalla cartella `cloudflare/`: `npm install`, `npx wrangler d1 create pillolapp --location weur` (copiare l'identificativo in `wrangler.toml`), `npx wrangler d1 migrations apply pillolapp --remote`, `npx wrangler deploy`.
2. Scrivere in `config.js` l'indirizzo del Worker (`https://pillolapp.<sottodominio>.workers.dev`).
3. GitHub → Settings → Pages → pubblicare il ramo (cartella `/root`).
4. I link segreti sono nella tabella `config` del database D1 (`admin_token`, `mom_token`): `https://<sito>/?k=<token>`.
