import { z } from "zod";

export const profileFields = {
  name: "Nome del profilo", subject: "Tipo di soggetto", legal: "Forma giuridica",
  accounting: "Regime contabile", tax: "Regime fiscale", sector: "Settore",
  ateco: "Codice ATECO", size: "Dimensione", year: "Anno di riferimento", details: "Regimi speciali e procedure interne",
} as const;

export const context = z.object({
  name: z.string().trim().min(1).max(100),
  subject: z.string().max(120), legal: z.string().max(120), accounting: z.string().max(120),
  tax: z.string().max(120), sector: z.string().max(120), ateco: z.string().max(30),
  size: z.string().max(100), year: z.string().regex(/^(\d{4})?$/), details: z.string().max(900),
});

export type Context = z.infer<typeof context>;
export type Profile = Context & { id: string; archived: boolean };

export const modes = [
  "Automatica", "Risposta rapida", "Spiegazione approfondita", "Procedura operativa", "Tabella comparativa",
  "Schema visivo", "Mappa mentale", "Calcolo", "Simulazione", "Analisi documentale",
  "Dashboard", "Verifica normativa", "Formazione", "Controlla e verifica", "Bozza di documento", "Definizione profilo", "Configurazione strumento",
] as const;

export const mediaTypes = ["application/pdf", "image/jpeg", "image/png"] as const;
export type MediaType = typeof mediaTypes[number];

export const requestSchema = z.object({
  prompt: z.string().trim().min(1).max(7500), mode: z.enum(modes),
  context: context.nullable(), consent: z.literal(true),
  history: z.array(z.object({ role: z.enum(["user", "model"]), text: z.string().max(3500) })).max(6).default([]),
  excerpt: z.string().max(15000).optional(),
  media: z.object({ type: z.enum(mediaTypes), data: z.base64().max(2_100_000) }).optional(),
  area: z.string().max(100).default(""),
});
export type AIRequest = z.infer<typeof requestSchema>;

const recordKinds = ["Risposta", "Appunto", "Procedura", "Scadenza", "Bozza", "Simulazione", "Settore", "Strumento", "Dashboard"] as const;
export const backupSchema = z.object({
  version: z.literal(1).optional(),
  profiles: z.array(context.extend({ id: z.uuid(), archived: z.boolean() })).max(250),
  entries: z.array(z.object({
    id: z.uuid(), title: z.string().min(1).max(255), body: z.string().max(80_000),
    kind: z.enum(recordKinds), scope: z.union([z.literal(""), z.uuid()]), date: z.iso.datetime(),
    steps: z.array(z.object({ label: z.string().max(8000), done: z.boolean() })).max(40).optional(),
    due: z.iso.date().optional(), tag: z.string().max(100).optional(),
    folder: z.string().max(100).optional(), tool: z.string().max(100).optional(),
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
