import { z } from "zod";

export const profileFields = {
  name: "Nome del profilo", subject: "Tipo di soggetto", legal: "Forma giuridica",
  accounting: "Regime contabile", tax: "Regime fiscale", sector: "Settore",
  ateco: "Codice ATECO", size: "Dimensione", year: "Anno di riferimento", territory: "Territorio e giurisdizione", details: "Regimi speciali e procedure interne",
} as const;

export const context = z.object({
  name: z.string().trim().min(1).max(100),
  subject: z.string().max(120), legal: z.string().max(120), accounting: z.string().max(120),
  tax: z.string().max(120), sector: z.string().max(120), ateco: z.string().max(30),
  size: z.string().max(100), year: z.string().regex(/^(\d{4})?$/), territory: z.string().max(120).optional(), details: z.string().max(900),
});

export type Context = z.infer<typeof context>;
export type Profile = Context & { id: string; archived: boolean };

export const modes = [
  "Automatica", "Risposta rapida", "Spiegazione approfondita", "Procedura operativa", "Tabella comparativa",
  "Schema visivo", "Mappa mentale", "Calcolo", "Simulazione", "Analisi documentale",
  "Dashboard", "Verifica normativa", "Formazione", "Controlla e verifica", "Bozza di documento", "Definizione profilo", "Configurazione strumento",
  "Relazione professionale", "Analisi multidisciplinare", "Configurazione specialista",
] as const;

export const documentLimits = { files: 8, fileBytes: 1_500_000, requestBytes: 4_000_000, mediaBase64: 3_600_000, excerpt: 15_000 } as const;
export const mediaTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp", "audio/wav", "audio/webm", "audio/ogg", "audio/m4a"] as const;
export type MediaType = typeof mediaTypes[number];

export const documentSchema = z.discriminatedUnion("kind", [
  z.object({ id: z.string().regex(/^D[1-8]$/), kind: z.literal("text"), text: z.string().trim().min(1).max(documentLimits.excerpt) }),
  z.object({ id: z.string().regex(/^D[1-8]$/), kind: z.literal("media"), type: z.enum(mediaTypes), data: z.base64().min(8).max(2_000_004) }),
]);
export type RequestDocument = z.infer<typeof documentSchema>;

export const customSpecialistSchema = z.object({
  id: z.uuid(), name: z.string().trim().min(2).max(80), description: z.string().trim().min(5).max(240),
  lens: z.string().trim().min(5).max(1200), checks: z.array(z.string().trim().min(1).max(110)).max(6),
  sources: z.array(z.string().trim().min(1).max(120)).max(6), tools: z.array(z.string().max(80)).max(6),
});
export type CustomSpecialist = z.infer<typeof customSpecialistSchema>;
export const consultationModes = ["Individuale", "Rapida", "Approfondita", "Contraddittorio", "Secondo parere", "Passaggio di consegne", "Simulazione"] as const;
export const caseStates = ["Da analizzare", "In lavorazione", "In attesa di documenti", "Da verificare", "Completato", "Archiviato"] as const;
export const dashboardDataSchema = z.object({
  kind: z.enum(["Impresa", "Ente pubblico", "Famiglia"]),
  rows: z.array(z.object({
    date: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    income: z.string().regex(/^\d{1,12}\.\d{2}$/), cost: z.string().regex(/^\d{1,12}\.\d{2}$/),
    budget: z.string().regex(/^\d{1,12}\.\d{2}$/).optional(),
  })).max(120),
});
export type DashboardData = z.infer<typeof dashboardDataSchema>;
export const consultationSchema = z.object({
  type: z.enum(consultationModes),
  roles: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{2,36}$/), custom: customSpecialistSchema.optional(),
    shared: z.array(z.string().regex(/^D[1-8]$/)).max(documentLimits.files).optional() })).min(1).max(5),
  previous: z.string().max(6500).optional(),
  from: z.string().max(80).optional(),
}).superRefine(({ type, roles, previous }, validator) => {
  const maximum = type === "Rapida" ? 5 : type === "Approfondita" || type === "Contraddittorio" ? 3 : 1;
  const minimum = maximum === 1 ? 1 : 2;
  if (roles.length > maximum || roles.length < minimum || new Set(roles.map((role) => role.id)).size !== roles.length ||
    roles.some((role) => role.custom && role.custom.id !== role.id) ||
    ((type === "Secondo parere" || type === "Passaggio di consegne") && !previous?.trim())) {
    validator.addIssue({ code: "custom", path: ["roles"], message: "Selezione dei partecipanti o consulenza precedente non valida." });
  }
});
export type Consultation = z.infer<typeof consultationSchema>;

export const requestSchema = z.object({
  prompt: z.string().trim().min(1).max(7500), mode: z.enum(modes),
  context: context.nullable(), consent: z.literal(true),
  history: z.array(z.object({ role: z.enum(["user", "model"]), text: z.string().max(3500) })).max(6).default([]),
  documents: z.array(documentSchema).max(documentLimits.files).optional(),
  documentPrivacy: z.literal("synthetic-or-anonymized").optional(),
  area: z.string().max(100).default(""),
  consultation: consultationSchema.optional(),
}).superRefine((request, validator) => {
  const documents = request.documents ?? [];
  if (new Set(documents.map(({ id }) => id)).size !== documents.length ||
    documents.reduce((total, doc) => total + (doc.kind === "media" ? doc.data.length : 0), 0) > documentLimits.mediaBase64 ||
    (documents.length && !request.documentPrivacy)) {
    validator.addIssue({ code: "custom", path: ["documents"], message: "Allegati duplicati, dimensione eccessiva o anonimizzazione da confermare." });
  }
});
export type AIRequest = z.infer<typeof requestSchema>;

const recordKinds = ["Risposta", "Appunto", "Procedura", "Scadenza", "Bozza", "Simulazione", "Settore", "Strumento", "Dashboard", "Fascicolo", "Consulenza"] as const;
export const backupSchema = z.object({
  version: z.literal(1).optional(),
  profiles: z.array(context.extend({ id: z.uuid(), archived: z.boolean() })).max(250),
  customSpecialists: z.array(customSpecialistSchema).max(150).optional(),
  stakeholderFavorites: z.array(z.string().max(36)).max(186).optional(),
  entries: z.array(z.object({
    id: z.uuid(), title: z.string().min(1).max(255), body: z.string().max(80_000),
    kind: z.enum(recordKinds), scope: z.union([z.literal(""), z.uuid()]), date: z.iso.datetime(),
    steps: z.array(z.object({ label: z.string().max(8000), done: z.boolean() })).max(40).optional(),
    due: z.iso.date().optional(), tag: z.string().max(100).optional(),
    folder: z.string().max(100).optional(), tool: z.string().max(100).optional(),
    caseId: z.uuid().optional(), documentIds: z.array(z.uuid()).max(50).optional(),
    stakeholders: z.array(z.string().max(36)).max(36).optional(), question: z.string().max(7500).optional(),
    consultationType: z.enum(consultationModes).optional(), state: z.enum(caseStates).optional(),
    favorite: z.boolean().optional(),
    dashboardData: dashboardDataSchema.optional(),
  })).max(2500),
}).superRefine(({ profiles, entries }, ctx) => {
  const profileIds = new Set(profiles.map((profile) => profile.id));
  if (profileIds.size !== profiles.length || new Set(entries.map((entry) => entry.id)).size !== entries.length) {
    ctx.addIssue({ code: "custom", message: "Il backup contiene duplicati." });
  }
  if (entries.some((entry) => entry.scope && !profileIds.has(entry.scope))) {
    ctx.addIssue({ code: "custom", message: "Il backup contiene un profilo non riconosciuto." });
  }
});
