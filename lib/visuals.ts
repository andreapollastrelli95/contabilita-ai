import { z } from "zod";

const label = z.string().trim().min(1).max(100);
const base = { title: label, basis: z.enum(["Dati dell’utente", "Ipotesi", "Simulazione"]) };
const point = z.object({ label, value: z.number().finite().min(-1e12).max(1e12) });
const levels = z.number().int().min(1).max(5);
const visualSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("bar"), points: z.array(point).min(1).max(20), unit: z.string().max(15).optional() }),
  z.object({ ...base, type: z.literal("line"), points: z.array(point).min(2).max(20), unit: z.string().max(15).optional() }),
  z.object({ ...base, type: z.literal("pie"), points: z.array(point.extend({ value: z.number().finite().positive().max(1e12) })).min(2).max(8), unit: z.string().max(15).optional() }),
  z.object({ ...base, type: z.literal("waterfall"), points: z.array(point).min(2).max(16), unit: z.string().max(15).optional() }),
  z.object({ ...base, type: z.literal("kpi"), points: z.array(point).min(1).max(6), unit: z.string().max(15).optional() }),
  z.object({ ...base, type: z.literal("table"), headers: z.array(label).min(2).max(6), rows: z.array(z.array(z.string().max(260)).min(2).max(6)).min(1).max(20) }),
  z.object({ ...base, type: z.literal("risk"), risks: z.array(z.object({ label, probability: levels, impact: levels, action: z.string().max(240) })).min(1).max(16) }),
  z.object({ ...base, type: z.enum(["flow", "timeline", "map"]), steps: z.array(z.object({ label, detail: z.string().max(220) })).min(2).max(12) }),
]).superRefine((item, ctx) => {
  if (item.type === "table" && item.rows.some((row) => row.length !== item.headers.length)) {
    ctx.addIssue({ code: "custom", message: "La tabella deve avere lo stesso numero di celle per riga." });
  }
});
export type Visual = z.infer<typeof visualSchema>;
type Chart = Extract<Visual, { points: unknown }>;

export function splitVisuals(source: string) {
  const visuals: Visual[] = [];
  const text = source.replace(/^```visual[\t ]*\r?\n([\s\S]*?)^\s*```\s*$/gm, (full, raw: string) => {
    if (visuals.length >= 3 || raw.length > 12000) return full;
    try {
      const result = visualSchema.safeParse(JSON.parse(raw));
      if (result.success) { visuals.push(result.data); return ""; }
    } catch { /* Leave unrecognized snippets visible as text. */ }
    return full;
  });
  return { text, visuals };
}

export function plotData(points: Chart["points"]) {
  let total = 0;
  return points.map((point) => {
    const start = total;
    total += point.value;
    return { ...point, range: [start, total].sort((a, b) => a - b), total };
  });
}
