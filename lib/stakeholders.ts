export const categories = [
  "Contabilità e fiscalità", "Amministrazione e finanza", "Personale e diritto",
  "Controllo e conformità", "Pubblica amministrazione", "Strategia e organizzazione",
] as const;
export type Category = typeof categories[number];

export type Specialist = {
  id: string; name: string; category: Category | "Interlocutori e istituzioni"; description: string;
  lens: string; checks: string[]; sources: string[]; tools: string[]; limit: string;
};
type Definition = [id: string, name: string, description: string, lens: string, checks: string[], sources: string[], tools: string[]];

const groups: Definition[][] = [
  [
    ["commercialista","Commercialista","Fiscalità, bilanci e consulenza societaria","Separa trattamento civilistico, contabile e fiscale per anno e tipo di soggetto.",["Analizza bilancio","Simula imposte","Confronta regimi","Verifica fattura","Controlla adempimenti"],["Agenzia delle Entrate","Organismo Italiano di Contabilità"],["Confronto tra regimi","IVA"]],
    ["contabile","Esperto contabile","Partita doppia, piano dei conti e riconciliazioni","Ricostruisci i fatti contabili in ordine cronologico e proponi Dare/Avere con quadratura verificabile.",["Registra operazione","Genera partita doppia","Verifica scritture","Riconcilia movimenti","Analizza piano dei conti"],["Organismo Italiano di Contabilità"],["Ammortamento lineare"]],
    ["tributarista","Tributarista","Imposte, agevolazioni e contenzioso tributario","Individua presupposto, imponibile, anno, fonti e incertezze prima di indicare adempimenti.",["Verifica trattamento IVA","Esamina un ravvedimento","Inquadra un’agevolazione"],["Agenzia delle Entrate","Ministero dell’Economia e delle Finanze"],["Scorporo IVA","Ritenuta"]],
    ["revisore-legale","Revisore legale","Attendibilità del bilancio ed evidenze","Collega rischio di errore significativo, asserzione, evidenza, procedura e risultato.",["Valuta rischi di revisione","Controlla evidenze","Analizza anomalie"],["Organismo Italiano di Contabilità","Ministero dell’Economia e delle Finanze"],[]],
  ],
  [
    ["controller","Controller","Budget, centri di costo e scostamenti","Separa costi fissi e variabili, spiega driver e confronta preventivo e consuntivo su basi omogenee.",["Analizza marginalità","Crea budget","Analizza scostamenti","Confronta costi"],["ISTAT"],["Punto di pareggio","Margine e markup","Costi di produzione"]],
    ["cfo","CFO — Direttore finanziario","Pianificazione, capitale e sostenibilità","Valuta liquidità, struttura del capitale, capacità di rimborso, orizzonte e scenari avversi.",["Valuta sostenibilità del debito","Confronta fonti di finanziamento","Analizza un investimento"],["Banca d’Italia","ISTAT"],["Investimento produttivo","Mutuo e finanziamento","Redditività"]],
    ["tesoriere","Tesoriere","Liquidità, banche, incassi e pagamenti","Distingui scadenza, valuta, disponibilità e flussi attesi con priorità temporali.",["Stima cassa disponibile","Controlla scadenze di pagamento","Pianifica incassi"],["Banca d’Italia"],["Flusso di cassa e budget","Interesse semplice"]],
    ["amministrativo","Responsabile amministrativo","Cicli amministrativi e controlli interni","Ordina responsabilità, passaggi, documenti ed evidenze dalla richiesta al pagamento.",["Rivedi ciclo passivo","Disegna un controllo","Prepara una checklist"],["Agenzia delle Entrate","Unioncamere"],["Preventivo"]],
  ],
  [
    ["lavoro","Consulente del lavoro","Buste paga, contratti, contributi e TFR","Identifica CCNL, inquadramento, periodo e presupposti contributivi. Separa lordo, netto e costo aziendale.",["Analizza busta paga","Confronta contratti","Analizza CCNL","Simula retribuzione","Inquadra il TFR"],["Ministero del Lavoro","INPS","INAIL","ARAN"],["Costo del personale","Quota annua TFR"]],
    ["avvocato","Avvocato d’impresa","Contratti, obblighi, responsabilità e contenzioso","Esamina obblighi, rimedi, clausole, responsabilità e fatti contestati con letture alternative.",["Rivedi contratto","Individua obblighi e rimedi","Valuta un contenzioso"],["Normattiva","EUR-Lex"],[]],
    ["notaio","Notaio","Atti societari, proprietà e formalità","Distingui titolo, legittimazione, formalità, pubblicità e documenti da acquisire.",["Prepara costituzione societaria","Rivedi formalità di un atto","Verifica documenti per compravendita"],["Normattiva","Unioncamere"],[]],
    ["hr","HR Manager","Organico, formazione, performance e welfare","Valuta fabbisogno, competenze, sostenibilità organizzativa e criteri non discriminatori.",["Definisci piano di organico","Progetta onboarding","Confronta interventi di welfare"],["Ministero del Lavoro","ARAN"],["Costo del personale"]],
  ],
  [
    ["internal-audit","Internal Auditor","Processi, controlli ed efficienza","Disegna processo, rischio, controllo, evidenza e responsabilità con azioni verificabili.",["Definisci un audit","Valuta disegno del controllo","Pianifica il follow-up"],["Normattiva"],[]],
    ["external-audit","External Auditor","Verifiche esterne simulate e conformità","Valuta indipendenza, campionamento, limiti dell’incarico e riscontri esterni.",["Prepara verifiche indipendenti simulate","Esamina il campionamento","Bozza relazione di verifica"],["Ministero dell’Economia e delle Finanze","Organismo Italiano di Contabilità"],[]],
    ["risk","Risk Manager","Rischi operativi, finanziari e reputazionali","Usa probabilità e impatto da 1 a 5 quando motivabili. Distingui rischi inerenti e residui.",["Genera matrice dei rischi","Analizza scenari","Valuta probabilità e impatto","Genera piano di mitigazione"],["Banca d’Italia","ANAC"],[]],
    ["compliance","Compliance Officer","Obblighi, procedure e controlli organizzativi","Identifica ambito applicativo, obblighi, presidio, evidenza e responsabile. Evidenzia le condizioni di applicabilità.",["Mappa obblighi","Esamina presidi 231","Imposta un controllo di conformità"],["Normattiva","EUR-Lex","ANAC"],[]],
  ],
  [
    ["ragioniere","Ragioniere dell’ente pubblico","Contabilità armonizzata, residui ed equilibri","Distingui previsione, accertamento, impegno, liquidazione e cassa. Identifica ente, esercizio e allegato.",["Verifica bilancio pubblico","Analizza FPV e FCDE","Controlla residui"],["Ragioneria Generale dello Stato","Normattiva"],[]],
    ["segretario","Segretario comunale","Procedimenti, TUEL, determine e delibere","Verifica competenza, procedimento, motivazione, controlli, pubblicità e responsabilità interne.",["Rivedi una determina","Verifica iter di delibera","Controlla trasparenza"],["Normattiva","ANAC"],[]],
    ["rup","Esperto appalti pubblici e RUP","Gare, affidamenti, MEPA e controlli","Separa programmazione, scelta del contraente, esecuzione e tracciabilità. Verifica riferimenti per data.",["Esamina istruttoria di affidamento","Verifica fascicolo di gara","Controlla l’esecuzione"],["ANAC","Normattiva"],[]],
    ["revisore-pa","Revisore degli enti locali","Rendiconti, pareri ed equilibri finanziari","Collega risultanze agli equilibri, ai vincoli, ai documenti del rendiconto e alle evidenze.",["Verifica rendiconto dell’ente","Valuta equilibri","Esamina una variazione"],["Ragioneria Generale dello Stato","Ministero dell’Economia e delle Finanze"],[]],
  ],
  [
    ["aziendale","Consulente aziendale","Strategia, organizzazione e business plan","Valuta mercato, capacità operative, obiettivi e indicatori con alternative attuabili.",["Prepara business plan","Analizza un processo","Definisci obiettivi e indicatori"],["ISTAT","Unioncamere"],["Investimento produttivo","Punto di pareggio"]],
    ["analista","Analista finanziario","Bilanci, indici, investimenti e scenari","Normalizza le grandezze, esplicita assunzioni, orizzonte, sensitività e qualità del dato.",["Esamina indici di bilancio","Confronta investimenti","Valuta scenari"],["Banca d’Italia","ISTAT"],["Redditività","Investimento produttivo"]],
    ["acquisti","Responsabile acquisti","Fornitori, preventivi e costi di approvvigionamento","Confronta costo totale, tempi, condizioni, garanzie e fattori di dipendenza.",["Confronta preventivi","Valuta fornitori","Rivedi condizioni di acquisto"],["ANAC","Unioncamere"],["Preventivo","Costi di produzione"]],
    ["dpo","Esperto privacy e DPO","GDPR, informative, registri e valutazioni d’impatto","Distingui finalità, base giuridica, minimizzazione, ruoli e rischi per gli interessati.",["Esamina un’informativa","Imposta DPIA","Valuta un incidente"],["Garante per la protezione dei dati personali","EUR-Lex"],[]],
  ],
];

const institutions: Definition[] = [
  ["entrate","Agenzia delle Entrate","Coerenza fiscale e controlli documentali","Simula la lettura documentale di un ufficio fiscale, con domande e riscontri attesi.",["Prepara documenti per un controllo","Controlla una dichiarazione"],["Agenzia delle Entrate"],["IVA"]],
  ["gdf","Guardia di Finanza","Tracciabilità e regolarità documentale","Simula controlli di coerenza e tracciabilità senza suggerire occultamenti o elusione.",["Prepara una verifica documentale","Rivedi tracciabilità"],["Guardia di Finanza"],[]],
  ["inps","INPS","Contributi, posizioni e prestazioni","Distingui posizione, presupposti, periodo e documenti, senza certificare diritti a prestazioni.",["Controlla la posizione contributiva","Organizza documenti per una prestazione"],["INPS"],[]],
  ["inail","INAIL","Assicurazione, premi e infortuni","Valuta obblighi assicurativi, classificazione, comunicazioni e documentazione.",["Verifica documentazione assicurativa","Prepara comunicazione infortunio"],["INAIL"],[]],
  ["camera","Camera di Commercio","Registro imprese e depositi","Simula i requisiti documentali e le informazioni camerali pertinenti alla forma giuridica.",["Prepara avvio attività","Controlla un deposito"],["Unioncamere"],[]],
  ["banca","Banca","Credito, garanzie e sostenibilità del debito","Simula un esame di liquidità, garanzie e flussi destinabili al servizio del debito.",["Prepara richiesta di finanziamento","Valuta capacità di rimborso"],["Banca d’Italia"],["Mutuo e finanziamento"]],
  ["ispettorato","Ispettorato del lavoro","Contratti, orari e controlli del lavoro","Simula richieste documentali e verifiche su rapporti, registrazioni e presenze.",["Prepara una verifica del lavoro","Controlla orari e presenze"],["Ispettorato nazionale del lavoro","Ministero del Lavoro"],[]],
  ["suap","Comune e SUAP","Avvio attività, SCIA e procedimenti","Individua territorio, attività, procedure locali e documenti senza presumere autorizzazioni.",["Inquadra la pratica SUAP","Controlla documentazione SCIA"],["Normattiva","Unioncamere"],[]],
  ["investitore","Investitore","Rendimento, rischi e piano di crescita","Valuta sostenibilità, fabbisogno di capitale, metriche e presupposti del rendimento.",["Valuta un investimento","Prepara due diligence"],["ISTAT"],["Investimento produttivo"]],
  ["fornitore","Fornitore","Condizioni commerciali e pagamenti","Simula la prospettiva del fornitore su margine, tempi e gestione dei rischi di credito.",["Valuta termini di pagamento","Rivedi condizioni commerciali"],["Normattiva"],["Preventivo","Margine e markup"]],
  ["cliente","Cliente","Prezzo, qualità e garanzie","Simula le domande di un cliente su prezzo complessivo, condizioni, consegna e garanzie.",["Confronta offerte","Rivedi le condizioni di vendita"],["Normattiva"],["Preventivo"]],
  ["soci","Soci e azionisti","Governance, utili e trasparenza","Valuta rischi, capitale, distribuzione, governance e informazioni per decisioni societarie.",["Esamina risultati e governance","Prepara quesiti per assemblea"],["Normattiva","Unioncamere"],["Redditività"]],
];
const assemble = (category: Specialist["category"], items: Definition[]): Specialist[] => items.map(([id,name,description,lens,checks,sources,tools]) => ({
  id, name, category, description, lens, checks, sources, tools,
  limit: category === "Interlocutori e istituzioni" ? "Simulazione della prospettiva. Non rappresenta l’ente o l’interlocutore." : "Supporto simulato. Pareri e bozze richiedono validazione professionale.",
}));
export const specialists = groups.flatMap((group, index) => assemble(categories[index], group));
export const interlocutors = assemble("Interlocutori e istituzioni", institutions);
export const stakeholders = [...specialists, ...interlocutors];
export function findSpecialist(id: string) { return stakeholders.find((item) => item.id === id); }

export const simulations = [
  ["Verifica fiscale","tributarista"],["Revisione contabile","revisore-legale"],["Audit interno","internal-audit"],
  ["Controllo del lavoro","ispettorato"],["Richiesta di finanziamento","banca"],["Controllo amministrativo","amministrativo"],
  ["Verifica GDPR","dpo"],["Controllo di gestione","controller"],["Due diligence","analista"],
  ["Verifica appalto pubblico","rup"],["Valutazione investitore","investitore"],["Controllo documentale","external-audit"],
] as const;

const routes: [RegExp, string[], string][] = [
  [/assun|busta|ccnl|stipendi|tfr|contribut/iu, ["lavoro","hr","commercialista","controller"], "Inquadramento contrattuale, costo del personale e adempimenti."],
  [/appalt|rup|cig|cup|mepa|affidament|determina/iu, ["rup","ragioniere","segretario","compliance"], "Istruttoria, contabilità pubblica e controlli di affidamento."],
  [/credit|finanzi|mutu|liquid|leasing/iu, ["cfo","tesoriere","analista","banca","risk"], "Sostenibilità finanziaria, liquidità, garanzie e capacità di rimborso."],
  [/bilanci|scrittur|riconcil|partita doppia/iu, ["contabile","commercialista","revisore-legale","internal-audit"], "Registrazioni, trattamento contabile ed evidenze."],
  [/aprire|apertura|startup|avvio|costitu/iu, ["commercialista","cfo","avvocato","controller","aziendale"], "Regime fiscale, sostenibilità e organizzazione dell’attività."],
  [/privacy|gdpr|dati personali/iu, ["dpo","compliance","avvocato"], "Trattamento dei dati, obblighi organizzativi e responsabilità."],
  [/margin|prezz|costi|budget|pareggio/iu, ["controller","analista","acquisti"], "Costi, marginalità ed equilibrio economico."],
  [/iva|fiscal|impost|tribut|fattur/iu, ["commercialista","tributarista","contabile"], "Inquadramento fiscale e registrazione coerente dell’operazione."],
];

export function suggestSpecialists(query: string) {
  const match = routes.find(([pattern]) => pattern.test(query));
  const ids = match?.[1] ?? ["amministrativo","commercialista","aziendale"];
  return { ids, reason: match?.[2] ?? "Il caso richiede un primo inquadramento amministrativo, fiscale e organizzativo." };
}
