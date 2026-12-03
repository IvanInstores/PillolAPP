# In attesa di pubblicazione: inizio terapia

Questa cartella **non fa parte dell'app**: i telefoni non la caricano e `version.json` non cambia.
Contiene il lavoro dell'inizio terapia, pronto e provato in locale ma **non ancora pubblicato**
(salvato il 02/12/2026 con il sì di Ivan, perché il codice stava solo nel contenitore di lavoro).

| File | Cosa contiene |
|---|---|
| `inizio_terapia_codice.patch` | `app.js`, `supabase/functions/api/index.ts`, `version.json` e la nuova migrazione `supabase/migrations/005_start_date.sql` |
| `inizio_terapia_documenti.patch` | Le note in `PASSAGGIO.md` e `README.md`. Può richiedere un ritocco a mano |

> **Aggiornamento del 03/12/2026:** Ivan ha lasciato cadere la pubblicazione su Supabase. Questa patch resta come riferimento: l'inizio terapia va costruito nel server nuovo (Cloudflare). La procedura qui sotto **non va più usata**.

## Come si sarebbe pubblicata (decisione superata, solo per riferimento)
1. Applicare il codice: `git apply in_attesa/inizio_terapia_codice.patch`.
2. Cambiare il numero di versione alla data di pubblicazione, **in due punti con lo stesso valore**: `VERSION` in `app.js` e `v` in `version.json`.
3. **Database**: eseguire `005_start_date.sql` su Supabase.
4. **Server**: ripubblicare la funzione `api` con la verifica JWT disattivata.
5. **App**: commit e push sul ramo `claude/medicine-reminder-app-q924p9`. Solo dopo i punti 3 e 4.
6. Verificare `version.json` sul sito, poi togliere questa cartella e aggiornare `PASSAGGIO.md` e `README.md`.

Nessun dato di salute, nessuna chiave in questi file.
