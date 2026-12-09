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
] as const;

export const sectors = ["Commercio","Grande distribuzione","Industria","Manifattura","Artigianato","Stampa 3D","Edilizia","Immobiliare","Agricoltura","Ristorazione","Turismo","Alberghi","Trasporti","Logistica","E-commerce","Marketplace","Informatica","Software","SaaS","Servizi professionali","Sanità","Farmacie","Assicurazioni","Banche","Energia","Telecomunicazioni","Istruzione","Terzo settore","Cooperative","Attività internazionali"];

export const examples = [
  "Mostrami una scrittura in partita doppia",
  "Spiegami lo scorporo dell’IVA",
  "Guidami in una riconciliazione bancaria",
];
