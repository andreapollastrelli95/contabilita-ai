# Stato del progetto

## Architettura e avvio

- Next.js App Router, TypeScript, React, CSS, Lucide, Recharts, Zod e Decimal.js. Node 24.
- Da clone pulito: `npm ci`, copia `.env.example` come `.env.local`, compila le variabili necessarie e avvia con `npm run dev`.
- Per uso personale avvia `npm run personal` oppure `Avvia CONTABILITA AI.cmd` su Windows. Il server ascolta solo su `127.0.0.1:3211`. Accedi e vai in Impostazioni → Sistema AI. Il launcher usa il fallback SWC se presente su Windows ARM.
- `app/` contiene layout, manifest e API. `components/` contiene l’interfaccia. `lib/` contiene contratti, motori e cataloghi. `public/` contiene icone e service worker. `tests/` contiene verifiche automatiche.
- Accesso personale con `APP_SESSION_SECRET` casuale di almeno 32 caratteri e `APP_ACCESS_KEY` come verificatore scrypt `scrypt:<sale esadecimale a 32 caratteri>:<digest esadecimale a 64 caratteri>`. Sono ancora supportati i codici casuali precedenti con almeno 24 caratteri. Conserva valori e credenziali fuori da Git. Il cookie ha durata limitata e la rotazione del codice invalida le sessioni precedenti. Quote applicative e stato Gemini sono in memoria per istanza.
- `GEMINI_API_KEY_PRIMARY` e riserve sono lato server. `GEMINI_MODEL` è configurabile, predefinito `gemini-3.1-flash-lite`. Per l’uso esclusivo del proprietario, confermato dall’utente, Vercel usa `GEMINI_API_KEY_PRIMARY` come segreto di produzione e `GEMINI_HOSTED_ENABLED=true`. La chiave è condivisa tra le sessioni autenticate dello stesso proprietario. Prima di aprire l’accesso ad altri utenti ricontrollare le condizioni di Google sul livello Paid Services nel SEE, in Svizzera e nel Regno Unito. Riferimenti ufficiali: https://aistudio.google.com/docs/terms e https://aistudio.google.com/docs/rate-limits.
- La chiave personale inserita nell’app locale ha precedenza per la sessione corrente. È cifrata in un cookie HttpOnly vincolato alla sessione e rimovibile dalle impostazioni. Il server accetta questa configurazione solo in modalità personale su loopback. Il sito usa il segreto di produzione condiviso con i dispositivi autenticati. Le chiavi sono escluse dai backup applicativi.
- Vercel Hobby è riservato all’uso personale non commerciale. Il progetto è destinato a un’anteprima personale.

## Implementato

- Homepage responsive con 18 aree, ricerca, profili distinti, opzioni PWA e temi.
- Provider Gemini con retry limitato, timeout, failover su rifiuto della chiave, pausa su 429 e cache delle sole richieste dimostrative predefinite. Stato chiavi protetto e nessun dato riservato nei log applicativi.
- Chat con modalità e profili, allegati PDF e immagini, estrazione locale di TXT, XML, CSV, DOCX e XLSX. Il nuovo lettore gestisce anche TSV, JSON, XLSM, PPTX, OpenDocument e l’estrazione parziale del contenuto da P7M CMS compatibile. Le note vocali richiedono un browser con MediaRecorder e microfono autorizzato. Consenso e controllo dei dati identificativi prima dell’invio. File massimo 1,5 MB.
- 20 simulatori con formule, verifica Dare/Avere, dashboard mensile con filtri per impresa, ente pubblico e famiglia, scostamenti dal budget e simulazione del saldo futuro. Le dashboard archiviate sono riapribili.
- Checklist, note, bozza modificabile, formati Word/Excel/CSV/testo e stampa per PDF, scadenze manuali con ICS, elenco/mesi/settimane, primi contenuti didattici, cataloghi di fonti e settori. Proposte AI strutturate per profili e per collegamenti a formule approvate dall’app.
- Feed della Gazzetta Ufficiale, schede di consultazione esplicitamente datate sul periodo disponibile e associazione delle schede pertinenti alle domande.
- Archivio, profili, esportazione, ripristino per unione e cancellazione locale. Il browser conserva i dati di questo dispositivo, senza sincronizzazione o cifratura applicativa. I documenti originali non vengono archiviati.

## Limiti e prossime operazioni

- Aggiungere recupero e datazione di fonti normative oltre il catalogo, versioni storiche per articolo, calendario ufficiale, fonti news aggiuntive e interpretazione operativa verificata.
- Ampliare simulatori, indicatori, strumenti strutturati, contenuti settoriali e didattici. Le bozze avanzate restano proposte dell’assistente.
- Aggiungere archiviazione privata sincronizzata e stato di quota distribuito. Il service worker serve il layout pubblico e i soli asset statici.
- Produzione su https://contabilita-ai.vercel.app. Il collegamento Git automatico è stato rifiutato dal servizio. Concedere all’integrazione l’accesso al repository prima di riprovare il collegamento. Finora il deploy è stato eseguito da uno snapshot dei file Git.
- Confermato accesso al modello con tutte e tre le credenziali attraverso il controllo locale Sistema AI, che usa l’endpoint dei metadati. Generazione, retry, failover e quota hanno test simulati. La generazione effettiva non è ancora testata.
- Su Windows ARM con il binario SWC bloccato, installare il fallback con `npm install --prefix .vercel/wasm-support --no-save @next/swc-wasm-nodejs@16.5.1`, impostare `NEXT_TEST_WASM_DIR` sul percorso assoluto del pacchetto sotto quella cartella e usare `npx next build --webpack`. Per sviluppo usare `npx next dev --webpack` con la stessa variabile.

## Estensione postazione professionale

- Il registro `lib/stakeholders.ts` contiene 24 specialisti e 12 interlocutori. La directory, le postazioni, i preferiti, le configurazioni personalizzate e lo storico riutilizzano il compositore esistente. Il suggerimento immediato dei profili si basa su regole locali. Il Tavolo tecnico rapido usa una chiamata, mentre le modalità approfondita e contraddittorio usano fino a tre analisi separate più una sintesi. La sintesi riceve gli estratti delle analisi e nessun originale.
- Il compositore accetta 8 allegati con un massimo di 1,5 MB per file e una richiesta JSON fino a 4 MB. Il browser estrae testo da documenti Office compatibili. Il server valida firme dei media, richiede conferma per allegati sintetici o anonimizzati e blocca identificativi testuali che rileva. Il modello non esegue file, macro o istruzioni documentali. Per le immagini e i PDF serve una copia già anonimizzata o sintetica.
- I fascicoli, le consulenze e le scadenze sono associati al profilo attivo. Gli originali dei file salvati sono in IndexedDB e gli elementi dell’archivio in localStorage. L’esportazione ZIP del fascicolo comprende i file presenti in questo browser. Il backup JSON comprende i metadati degli elementi. L’archiviazione al momento è per dispositivo.
- I blocchi visivi opzionali Gemini sono validati da `lib/visuals.ts`. Un blocco rifiutato rimane testo, senza esecuzione. Per P7M il contenuto è estratto in un sottoinsieme CMS con XML o PDF incorporato. La verifica della firma digitale richiede un verificatore dedicato.
- Da estendere: ricerca normativa ufficiale a data specifica e scadenze di legge verificate, importazione di vecchi formati binari e archivi generici, indicizzazione dei documenti, prove su dispositivi nativi e sincronizzazione protetta tra dispositivi. Prossimo passo: definire lo storage privato e completare la ricerca documentale e normativa con fonti ufficiali.

## Ultima verifica

- 9 dicembre 2026. Build locale con Webpack e fallback SWC su Windows ARM completata. Build di produzione Vercel completata.
- `npm test`: 5 casi superati. `npm run test:e2e -- --workers=2`: 10 casi superati su Chromium desktop ed emulazione mobile. Coperti navigazione, PWA offline, allegato sintetico, consenso, profili, autenticazione, grafico, Dare/Avere, esportazioni, schede di consultazione, scadenzario e backup.
- Produzione HTTP verificata per homepage, manifest, protezione delle API, login e feed Gazzetta Ufficiale. `npm audit --omit=dev --audit-level=moderate` ha riportato 0 vulnerabilità.
- Ultimo codice distribuito: `9823b7a`. Il README contiene l’URL effettivo.
- Estensione chiave personale: 6 test unitari superati. Verificati in Chromium locale l’accesso, l’inserimento della chiave, la cifratura, il controllo dei metadati Gemini con la chiave configurata e la rimozione. Il launcher disattiva la riscrittura automatica di AGENTS.md mediante la configurazione Next.js.
- La chiave inserita dal proprietario è stata migrata nel segreto di produzione. Verificato l’accesso ai metadati del modello da due sessioni indipendenti in produzione e il rifiuto delle richieste anonime. Il deploy funziona con il server locale spento.
- Rotazione dell’accesso verificata su Vercel. Il nuovo codice è accettato, mentre codice e sessioni precedenti sono rifiutati. Configurazione Gemini presente e 7 test unitari superati.
- Estensione master prompt, 9 dicembre 2026: 12 test unitari e 16 test browser passati su Chromium desktop e mobile emulato. Verificati directory, preferiti, selezione del tavolo, filtri per documento, fascicoli, persistenza, ZIP, caricamento multiplo, estrazione di XLSX con più fogli e P7M sintetico. La registrazione è verificata con microfono ed encoder simulati. `npm audit --omit=dev --audit-level=moderate` riporta 0 vulnerabilità.
- Produzione Vercel READY. Verificati homepage, manifest, protezione delle API, login e Tavolo rapido con Gemini reale. Il modello ha letto il riferimento dentro un PDF raster sintetico usato insieme a un estratto testuale. Il collegamento automatico al repository è ancora rifiutato dall’integrazione Vercel. Deploy effettuato da snapshot Git verificato.
