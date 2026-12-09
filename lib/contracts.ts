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
  "Dashboard", "Verifica normativa", "Formazione", "Controlla e verifica", "Bozza di documento", "Definizione profilo",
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
