# Stato del progetto

## Architettura e avvio

- Next.js App Router, TypeScript, React, CSS, Lucide, Recharts, Zod e Decimal.js. Node 24.
- Da clone pulito: `npm ci`, copia `.env.example` come `.env.local`, compila le variabili necessarie e avvia con `npm run dev`.
- `app/` contiene layout, manifest e API. `components/` contiene l’interfaccia. `lib/` contiene contratti, motori e cataloghi. `public/` contiene icone e service worker. `tests/` contiene verifiche automatiche.
- Accesso personale con `APP_ACCESS_KEY` di almeno 24 caratteri e `APP_SESSION_SECRET` di almeno 32. Usa valori casuali e conservali fuori da Git. Cookie firmato a durata limitata. Quote applicative e stato Gemini sono in memoria per istanza.
- `GEMINI_API_KEY_PRIMARY` e riserve sono lato server. `GEMINI_MODEL` è configurabile, predefinito `gemini-3.1-flash-lite`. Su Vercel il traffico Gemini resta disattivato finché `GEMINI_HOSTED_ENABLED` non è impostata esplicitamente a `true` con un progetto conforme. Google richiede Paid Services se il client API è reso disponibile a utenti nel SEE, in Svizzera o nel Regno Unito. Riferimenti: https://aistudio.google.com/docs/terms e https://aistudio.google.com/docs/rate-limits.
- Vercel Hobby è riservato all’uso personale non commerciale. Il progetto è destinato a un’anteprima personale. Niente piani o servizi a pagamento attivati.

## Implementato

- Homepage responsive con 16 aree, ricerca, profili operativi distinti, opzioni PWA e temi.
- Provider Gemini con retry limitato, timeout, failover su rifiuto della chiave e pausa su 429. Stato chiavi protetto e nessun dato riservato nei log applicativi. I contenuti privati non sono conservati in cache.
- Chat con modalità e profili, allegati PDF/JPEG/PNG e lettura locale di TXT, XML, CSV, DOCX e XLSX. Consenso prima dell’invio e mascheramento di identificativi testuali comuni. File massimo 1,5 MB. PDF e immagini richiedono un’eventuale redazione preventiva.
- 13 simulatori con formule, verifica Dare/Avere, grafico mensile con filtri e categorie per impresa, ente pubblico e famiglia.
- Checklist, note, bozza modificabile, formati Word/Excel/CSV/testo e stampa per PDF, scadenze manuali con ICS, elenco/mesi/settimane, primo quiz e flashcard, cataloghi di fonti e settori, collegamenti personali ai simulatori.
- Archivio, profili, esportazione e cancellazione locali. Il browser conserva i dati di questo dispositivo, senza sincronizzazione o cifratura applicativa. I documenti originali non vengono archiviati.

## Limiti e prossime operazioni

- Aggiungere recupero e datazione delle fonti normative, fonti storiche per articolo, news e calendario ufficiale. Al momento le risposte Gemini segnalano la mancanza di verifica e la sezione Normativa fornisce i portali.
- Ampliare simulatori, indicatori, strumenti strutturati, contenuti settoriali e didattici. Le bozze avanzate restano proposte dell’assistente.
- Aggiungere archiviazione privata sincronizzata con ripristino, rate limit e stato distribuiti. Il service worker serve la shell e i soli asset statici.
- Il progetto Vercel esiste. Il collegamento Git automatico è stato rifiutato dal servizio. Concedere all’integrazione l’accesso al repository prima di riprovare il collegamento.
- In questa fase: prima implementazione operativa e test sintetici. Confermato accesso al modello con tutte e tre le credenziali tramite endpoint di metadati. Test automatici di generazione mock, retry, failover, quota e calcoli passati. La generazione effettiva non è ancora testata.
- Su Windows ARM, se il sistema blocca il binario SWC, installare localmente con `npm install --no-save @next/swc-wasm-nodejs@16.5.1`, impostare `NEXT_TEST_WASM_DIR` sul percorso assoluto del pacchetto e usare `npx next build --webpack`. Per sviluppo usare `npx next dev --webpack` con la stessa configurazione.
