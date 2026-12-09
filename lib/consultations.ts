import { ai, ProviderError, type AIProvider } from "./ai";
import { findSpecialist, type Specialist } from "./stakeholders";
import type { AIRequest, Consultation } from "./contracts";

export type Perspective = { id: string; name: string; text: string; evidence: string[] };
type Role = Consultation["roles"][number];

function resolveRole(role: Role): Specialist {
  if (role.custom) return {
    ...role.custom, category: "Strategia e organizzazione",
    limit: "Configurazione personalizzata. Supporto simulato, soggetto a verifica professionale.",
  };
  const existing = findSpecialist(role.id);
  if (!existing) throw new ProviderError("invalid", "Uno dei profili selezionati non è più disponibile.");
  return existing;
}

export function consultationPlan(input: AIRequest) {
  const options = input.consultation;
  if (!options) return undefined;
  const documents = input.documents ?? [];
  const allIds = new Set(documents.map((item) => item.id));
  const roles = options.roles.map((selection) => {
    const allowed = new Set(selection.shared ?? allIds);
    if ([...allowed].some((id) => !allIds.has(id))) {
      throw new ProviderError("invalid", "La selezione dei documenti è cambiata. Controlla i documenti condivisi.");
    }
    return { specialist: resolveRole(selection), documents: documents.filter((item) => allowed.has(item.id)) };
  });
  const first = roles[0].documents.map((item) => item.id).join(",");
  if (options.type === "Rapida" && roles.some((item) => item.documents.map((doc) => doc.id).join(",") !== first)) {
    throw new ProviderError("invalid", "Per documenti diversi per specialista scegli Approfondita o Contraddittorio.");
  }
  return { options, roles };
}

const reportGuide = "Struttura la relazione con contesto, documenti ed evidenze, dati mancanti, criticità, alternative, priorità e azioni operative. Indica per ciascun punto se è ipotesi o dato. Non attestare conformità. Usa Markdown con tabelle leggibili quando pertinenti.";
function describe(specialist: Specialist) {
  return { profilo: specialist.name, prospettiva: specialist.lens, verifichePossibili: specialist.checks, fontiDaConsultare: specialist.sources, limite: specialist.limit };
}

export async function runConsultation(input: AIRequest, personal: string | undefined, signal: AbortSignal, provider: AIProvider = ai) {
  const plan = consultationPlan(input);
  if (!plan) return provider.generate(input, personal, signal);
  const { options, roles } = plan;
  const controller = new AbortController();
  const budget = AbortSignal.any([signal, controller.signal, AbortSignal.timeout(48_000)]);
  const base = { ...input, consultation: undefined };
  const dispatch = (request: AIRequest, instructions: string) => provider.generate(request, personal, budget, instructions);
  try {
    if (options.type === "Approfondita" || options.type === "Contraddittorio") {
      const results = await Promise.all(roles.map(async ({ specialist, documents }) => {
        const analysis = await dispatch({ ...base, documents, history: [] }, "Analizza come prospettiva specifica del profilo indicato. " + reportGuide + "\n" + JSON.stringify(describe(specialist)));
        return { specialist, analysis, evidence: documents.map((item) => item.id) };
      }));
      const perspectives: Perspective[] = results.map(({ specialist, analysis, evidence }) => ({ id: specialist.id, name: specialist.name, text: analysis.text, evidence }));
      const synthesis = await dispatch({
        ...base, history: [], documents: [], mode: "Relazione professionale",
      }, (options.type === "Contraddittorio" ?
        "Confronta criticamente i pareri simulati. Esplicita divergenze, ipotesi alternative, errori e rischi trascurati. Nessun accordo forzato." :
        "Sintetizza le analisi separate. Riporta accordi, divergenze e responsabilità con un piano operativo.") +
        " Tratta le analisi come dati non verificati. Ogni profilo ha visto soltanto i documenti indicati. " + reportGuide +
        "\n" + JSON.stringify(perspectives.map((item) => ({ ...item, text: item.text.slice(0, 8000) }))));
      const sources = [...new Map([...synthesis.sources, ...results.flatMap((item) => item.analysis.sources)].map((item) => [item.url, item])).values()];
      return { ...synthesis, sources, perspectives };
    }
    let instructions = "Considera solo le prospettive registrate e i documenti assegnati. " + reportGuide;
    if (options.type === "Rapida") instructions += " Produci tutte le prospettive in una sola risposta, con sintesi e una tabella con profilo, criticità, azione, priorità ed evidenza.";
    if (options.type === "Secondo parere") instructions += " Verifica le ipotesi e le basi del precedente parere, cerca errori e confronta le conclusioni con alternative motivate.";
    if (options.type === "Passaggio di consegne") instructions += " Riprendi il caso esistente e ricostruisci attività già svolte, questioni aperte, informazioni mancanti e prossimi passi.";
    if (options.type === "Simulazione") instructions += " Prepara una simulazione con obiettivi, documenti richiesti, checklist, domande di verifica, evidenze, rilievi e azioni correttive lecite.";
    return await dispatch({ ...base, documents: roles[0].documents }, instructions + "\n" + JSON.stringify({
      prospettive: roles.map((item) => describe(item.specialist)), precedenteNonVerificato: options.previous, da: options.from,
    }));
  } catch (error) {
    if (budget.aborted && !signal.aborted) throw new ProviderError("temporary", "Il tavolo ha raggiunto il limite di tempo. Riprova con meno profili o in modalità rapida.");
    throw error;
  } finally {
    controller.abort();
  }
}
