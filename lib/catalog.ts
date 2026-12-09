export const areas = [
  { title: "Contabilità", icon: "book", description: "Partita doppia, scritture e bilancio", category: "Attività", prompt: "Aiutami a registrare una fattura di acquisto in partita doppia." },
  { title: "Fiscalità", icon: "receipt", description: "IVA, imposte e adempimenti", category: "Attività", prompt: "Aiutami a inquadrare il trattamento IVA di un’operazione." },
  { title: "Amministrazione privata", icon: "briefcase", description: "Clienti, fornitori e gestione aziendale", category: "Attività", prompt: "Guidami nella gestione amministrativa di un nuovo fornitore." },
  { title: "Amministrazione pubblica", icon: "landmark", description: "Bilanci, atti e procedimenti", category: "Attività", prompt: "Spiegami le fasi di una spesa in un ente locale." },
  { title: "Settori economici", icon: "layers", description: "Adempimenti per settore di attività", category: "Attività", panel: "sectors" },
  { title: "Normativa", icon: "scale", description: "Consulta le fonti ufficiali", category: "Risorse", panel: "sources" },
  { title: "Personale e lavoro", icon: "users", description: "Contratti, buste paga e contributi", category: "Attività", prompt: "Quali voci devo controllare per leggere una busta paga?" },
  { title: "Documenti", icon: "files", description: "Analizza allegati e prepara bozze", category: "Strumenti", panel: "documents" },
  { title: "Controllo di gestione", icon: "chart", description: "Monitora ricavi, costi e margini", category: "Strumenti", panel: "dashboard" },
  { title: "Simulatori", icon: "calculator", description: "Calcoli con formule verificabili", category: "Strumenti", panel: "calculators" },
  { title: "Procedure operative", icon: "list", description: "Checklist e passaggi guidati", category: "Strumenti", panel: "procedures" },
  { title: "Scadenze", icon: "calendar", description: "Organizza i tuoi adempimenti", category: "Strumenti", panel: "calendar" },
  { title: "Formazione", icon: "school", description: "Impara con esempi ed esercizi", category: "Risorse", panel: "learn" },
  { title: "News e aggiornamenti", icon: "news", description: "Consulta gli aggiornamenti degli enti", category: "Risorse", panel: "news" },
  { title: "Archivio personale", icon: "folder", description: "Risposte, appunti e strumenti salvati", category: "Risorse", panel: "archive" },
  { title: "STAKEHOLDERS", icon: "users", description: "Specialisti, interlocutori e tavolo tecnico", category: "Attività", panel: "stakeholders" },
  { title: "Fascicoli intelligenti", icon: "folder", description: "Pratiche, documenti e consulenze", category: "Strumenti", panel: "cases" },
  { title: "Personalizzazione", icon: "sliders", description: "Crea strumenti per il tuo lavoro", category: "Strumenti", panel: "custom" },
] as const;

export const official = [
  ["Normattiva", "Legislazione italiana e versioni storiche", "https://www.normattiva.it/"],
  ["Gazzetta Ufficiale", "Atti pubblicati e serie ufficiali", "https://www.gazzettaufficiale.it/"],
  ["Agenzia delle Entrate", "Fisco, prassi e adempimenti", "https://www.agenziaentrate.gov.it/"],
  ["Ministero dell’Economia e delle Finanze", "Fiscalità e finanza pubblica", "https://www.mef.gov.it/"],
  ["Ragioneria Generale dello Stato", "Contabilità e bilanci pubblici", "https://www.rgs.mef.gov.it/"],
  ["Organismo Italiano di Contabilità", "Principi contabili nazionali", "https://www.fondazioneoic.eu/"],
  ["INPS", "Previdenza e lavoro", "https://www.inps.it/"],
  ["INAIL", "Assicurazione e sicurezza sul lavoro", "https://www.inail.it/"],
  ["ANAC", "Contratti pubblici e trasparenza", "https://www.anticorruzione.it/"],
  ["ARAN", "Contrattazione del pubblico impiego", "https://www.aranagenzia.it/"],
  ["EUR-Lex", "Diritto dell’Unione europea", "https://eur-lex.europa.eu/homepage.html?locale=it"],
  ["Commissione europea", "Politiche e aggiornamenti europei", "https://commission.europa.eu/index_it"],
  ["Ministero del Lavoro", "Lavoro e politiche sociali", "https://www.lavoro.gov.it/"],
  ["Unioncamere", "Informazioni per imprese e territori", "https://www.unioncamere.gov.it/"],
  ["ISTAT", "Statistiche e classificazione ATECO", "https://www.istat.it/"],
  ["Garante per la protezione dei dati personali", "Privacy e provvedimenti", "https://www.garanteprivacy.it/"],
  ["Ispettorato nazionale del lavoro", "Vigilanza, documenti e lavoro", "https://www.ispettorato.gov.it/"],
  ["Banca d’Italia", "Vigilanza, credito e statistiche", "https://www.bancaditalia.it/"],
  ["Guardia di Finanza", "Informazioni e attività istituzionali", "https://www.gdf.gov.it/"],
] as const;

export const references = [
  {
    title: "Fatturazione delle operazioni",
    keywords: /\b(fattur\w*|dpr\s*633|art(?:icolo)?\.?\s*21)\b/i,
    act: "D.P.R. 26 ottobre 1972, n. 633 · art. 21",
    source: "Normattiva", checked: "9 dicembre 2026",
    period: "Versione dal 21 aprile al 31 dicembre 2026",
    body: "Consulta le indicazioni richieste in fattura e le regole di emissione. Verifica prima la data dell’operazione, il soggetto che emette il documento e l’eventuale applicazione di una disciplina particolare.",
    url: "https://www.normattiva.it/atto/caricaDettaglioAtto?atto.articolo.numero=21&atto.articolo.sottoArticolo=1&atto.articolo.tipoArticolo=0&atto.codiceRedazionale=072U0633&atto.dataPubblicazioneGazzetta=1972-11-11",
  },
  {
    title: "Scritture contabili dell’impresa",
    keywords: /\b(2214|libro giornale|libro degli inventari|libri obbligatori)\b/i,
    act: "Codice civile · art. 2214",
    source: "Normattiva", checked: "9 dicembre 2026",
    period: "Testo del Codice civile consultato al 18 gennaio 2026",
    body: "Per individuare i libri obbligatori, verifica la natura commerciale dell’impresa e l’eventuale qualifica di piccolo imprenditore. Il testo consultato è una versione storica.",
    url: "https://www.normattiva.it/eli/id/1942/04/04/042U0262/CONSOLIDATED/20260118",
  },
  {
    title: "Quota annua di trattamento di fine rapporto",
    keywords: /\b(tfr|2120|trattamento di fine rapporto)\b/i,
    act: "Codice civile · art. 2120, come sostituito dalla legge 29 maggio 1982, n. 297",
    source: "Normattiva", checked: "9 dicembre 2026",
    period: "Testo della legge sostitutiva e consultazione multivigente",
    body: "Il simulatore calcola la quota teorica annua dividendo la retribuzione utile per 13,5. Per il TFR effettivo verifica il periodo, la retribuzione rilevante, le componenti contrattuali, la rivalutazione e gli eventuali conguagli.",
    url: "https://www.normattiva.it/atto/caricaDettaglioAtto?atto.codiceRedazionale=082U0297&atto.dataPubblicazioneGazzetta=1982-05-31&tipoDettaglio=multivigenza",
  },
  {
    title: "Fasi della gestione della spesa degli enti locali",
    keywords: /\b(tuel|182|liquidazione della spesa|fasi (?:della|di gestione della) spesa)\b/i,
    act: "D.Lgs. 18 agosto 2000, n. 267 · art. 182",
    source: "Normattiva", checked: "9 dicembre 2026",
    period: "Testo dell’articolo consultato sul portale ufficiale",
    body: "Per una spesa di un ente locale, individua la fase in cui si trova il procedimento: impegno, liquidazione, ordinazione o pagamento. Consulta anche le disposizioni specifiche per la singola fase.",
    url: "https://www.normattiva.it/atto/caricaDettaglioAtto?atto.articolo.numero=182&atto.codiceRedazionale=000G0304&atto.dataPubblicazioneGazzetta=2000-09-28",
  },
  {
    title: "Armonizzazione contabile degli enti territoriali",
    keywords: /\b(118\/2011|contabilit\w* armonizzat\w*|bilanci\w* (?:comunal\w*|regionale))\b/i,
    act: "D.Lgs. 23 giugno 2011, n. 118",
    source: "Gazzetta Ufficiale", checked: "9 dicembre 2026",
    period: "Pubblicazione originale del 26 luglio 2011",
    body: "Per inquadrare bilanci e schemi di un ente territoriale, identifica il tipo di ente e verifica gli allegati e le modifiche applicabili all’esercizio.",
    url: "https://www.gazzettaufficiale.it/eli/id/2011/07/26/011G0160/sg",
  },
] as const;

export type SourceReference = Omit<typeof references[number], "keywords" | "body">;

export function referenceContext(query: string) {
  const plain = query.normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return references.filter((item) => item.keywords.test(plain)).map(({ keywords: _keywords, ...item }) => item);
}

export const sectors = ["Commercio","Grande distribuzione","Industria","Manifattura","Artigianato","Stampa 3D","Edilizia","Immobiliare","Agricoltura","Ristorazione","Turismo","Alberghi","Trasporti","Logistica","E-commerce","Marketplace","Informatica","Software","SaaS","Servizi professionali","Sanità","Farmacie","Assicurazioni","Banche","Energia","Telecomunicazioni","Istruzione","Terzo settore","Cooperative","Attività internazionali"];

export const examples = [
  "Mostrami una scrittura in partita doppia",
  "Spiegami lo scorporo dell’IVA",
  "Guidami in una riconciliazione bancaria",
];
