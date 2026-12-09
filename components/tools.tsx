"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowDownToLine, Check, Plus, Trash2 } from "lucide-react";
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { euro, formulas, journal, parseNumber, simulate, type JournalLine } from "@/lib/calculations";
import { csvCell, download, exportOffice } from "@/lib/files";
import { dateLocal, italianDate, type Entry, type Save } from "@/lib/local";
import { dashboardDataSchema, type DashboardData } from "@/lib/contracts";
import { VisualBlock } from "./visuals";

export function Section({ title, children, description }: { title: string; children: ReactNode; description?: string }) {
  return <section className="section"><header className="panel-title"><h1>{title}</h1>{description && <p>{description}</p>}</header>{children}</section>;
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
export function Empty({ children }: { children: ReactNode }) { return <p className="empty">{children}</p>; }
export function Alert({ children }: { children: ReactNode }) { return children ? <p className="alert" role="alert">{children}</p> : null; }

export function Calculators({ initial, save, create }: { initial: string; save: Save; create: () => void }) {
  const nameAtStart = Object.hasOwn(formulas, initial) ? initial : "IVA";
  const [name, setName] = useState(nameAtStart);
  const [values, setValues] = useState(() => formulas[nameAtStart].fields.map(([, value]) => value));
  const [saved, setSaved] = useState(false);
  const definition = formulas[name];
  let result: ReturnType<typeof simulate> = [];
  let error = "";
  try { result = simulate(name, values); } catch (issue) { error = (issue as Error).message; }
  const exportResult = () => download("simulazione.csv", "\uFEFF" + result.map((row) => [csvCell(row.label), csvCell(row.value.replace(".", ","))].join(";")).join("\r\n"), "text/csv;charset=utf-8");
  return <Section title="Simulatori" description="Modifica le ipotesi e verifica i risultati con un calcolo deterministico.">
    <div className="actions"><button className="secondary" onClick={create}><Plus size={16}/> Crea nuovo simulatore</button></div>
    <div className="tool-grid"><div className="box">
      <Field label="Simulatore"><select value={name} onChange={(event) => {
        setName(event.target.value); setValues(formulas[event.target.value].fields.map(([, value]) => value)); setSaved(false);
      }}>{Object.keys(formulas).map((id) => <option key={id}>{id}</option>)}</select></Field>
      {definition.fields.map(([label], index) => <Field label={label} key={label}>
        <input inputMode="decimal" value={values[index]} onChange={(event) => {
          const value = event.target.value; setValues(values.map((old, i) => i === index ? value : old)); setSaved(false);
        }} /></Field>)}
      <p className="help">{definition.note}</p>
    </div><div className="box result-box"><h2>Risultato della simulazione</h2><p className="formula">{definition.formula}</p>
      <Alert>{error}</Alert>
      {result.map(({ label, value }) => <div key={label} className="result-row"><span>{label}</span><strong>{euro(value)}</strong></div>)}
      <div className="actions">
        <button className="secondary" disabled={!result.length} onClick={exportResult}><ArrowDownToLine size={16}/> CSV</button>
        <button className="primary" disabled={!result.length || saved} onClick={() => {
          setSaved(save({ title: name, kind: "Simulazione", body: [definition.formula, definition.note, ...definition.fields.map(([label], index) => label + " = " + values[index]), ...result.map(({ label, value }) => label + " = " + euro(value))].join("\n") }));
        }}>{saved ? "Salvata" : "Salva simulazione"}</button>
      </div>
    </div></div>
  </Section>;
}

const newLine = (): JournalLine => ({ account: "", debit: "", credit: "" });
export function Review({ ask }: { ask: (prompt: string) => void }) {
  const [lines, setLines] = useState([newLine(), newLine()]);
  const [outcome, setOutcome] = useState<ReturnType<typeof journal>>();
  const [error, setError] = useState("");
  function check(event: FormEvent) {
    event.preventDefault();
    try { setOutcome(journal(lines)); setError(""); }
    catch (issue) { setOutcome(undefined); setError((issue as Error).message); }
  }
  return <Section title="Controlla e verifica" description="Verifica il bilanciamento di una scrittura di prova.">
    <form className="box stack" onSubmit={check}>
      {lines.map((line, index) => <div key={index} className="journal-row">
        {([["account", "Conto"], ["debit", "Dare (€)"], ["credit", "Avere (€)"]] as const).map(([field, label]) => <Field key={field} label={label}>
          <input value={line[field]} maxLength={field === "account" ? 100 : 16} inputMode={field === "account" ? "text" : "decimal"} onChange={(event) => {
            const value = event.target.value; setLines(lines.map((item, i) => i === index ? { ...item, [field]: value } : item)); setOutcome(undefined); setError("");
          }}/></Field>)}
        <button className="icon-btn" type="button" disabled={lines.length <= 2} aria-label={"Rimuovi riga " + (index + 1)} onClick={() => { setLines(lines.filter((_, i) => i !== index)); setOutcome(undefined); setError(""); }}><Trash2 size={17}/></button>
      </div>)}
      <Alert>{error}</Alert>
      {outcome && <div className={outcome.balanced ? "notice" : "alert"} role="status"><strong>{outcome.balanced ? "Corretto · scrittura bilanciata" : "Errore matematicamente accertato · scrittura sbilanciata"}</strong><p>Dare € {euro(outcome.debit)} · Avere € {euro(outcome.credit)} · Differenza € {euro(outcome.difference)}</p></div>}
      <div className="actions"><button type="button" className="secondary" disabled={lines.length >= 50} onClick={() => { setLines([...lines, newLine()]); setOutcome(undefined); }}><Plus size={16}/> Riga</button><button type="submit" className="primary">Verifica bilanciamento</button></div>
    </form>
    <div className="box compact"><h2>Revisione assistita</h2><p>Chiedi un controllo qualitativo su un calcolo, una procedura o un allegato.</p><button className="secondary" onClick={() => ask("Controlla questo caso e classifica le anomalie. Caso da verificare: ")}>Apri l’assistente</button></div>
  </Section>;
}

const dashboardLabels = {
  Impresa: ["Ricavi", "Costi"],
  "Ente pubblico": ["Entrate riscosse", "Spese pagate"],
  Famiglia: ["Entrate", "Uscite"],
} as const;
type DashboardKind = DashboardData["kind"];
type Period = DashboardData["rows"][number];

export function Dashboard({ save, initial, draft }: { save: Save; initial: DashboardKind; draft: DashboardData | null }) {
  const [kind, setKind] = useState(draft?.kind ?? initial);
  const [rows, setRows] = useState<Period[]>(draft?.rows ?? []);
  const [year, setYear] = useState("");
  const [error, setError] = useState("");
  const [chart, setChart] = useState("Confronto mensile");
  const [forecast, setForecast] = useState("3");
  const filtered = rows.filter((row) => row.date.startsWith(year));
  const labels = dashboardLabels[kind];
  const values = filtered.map((row) => ({ period: row.date, [labels[0]]: Number(row.income), [labels[1]]: Number(row.cost) }));
  const totals = (field: "income" | "cost") => filtered.reduce((sum, record) => sum.plus(parseNumber(record[field])), parseNumber("0"));
  const budgetRows = filtered.filter((row) => row.budget !== undefined);
  const variance = budgetRows.reduce((total, row) => total.plus(parseNumber(row.cost).minus(row.budget!)), parseNumber("0"));
  const nets = filtered.map((row) => ({ label: row.date, value: Number(parseNumber(row.income).minus(row.cost).toFixed(2)) }));
  const expenses = filtered.filter((row) => Number(row.cost) > 0).map((row) => ({ label: row.date, value: Number(row.cost) }));
  const horizon = Number(forecast);
  const forecastValid = /^\d{1,2}$/.test(forecast) && horizon >= 1 && horizon <= 36;
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const date = String(data.get("period"));
    try {
      const budget = String(data.get("budget")).trim();
      const row = { date, income: parseNumber(String(data.get("income"))).toFixed(2), cost: parseNumber(String(data.get("cost"))).toFixed(2),
        budget: budget ? parseNumber(budget).toFixed(2) : undefined };
      const next = [...rows.filter((old) => old.date !== date), row].sort((a, b) => a.date.localeCompare(b.date));
      if (!dashboardDataSchema.safeParse({ kind, rows: next }).success) throw new Error("Controlla il mese e il limite di 120 periodi.");
      setRows(next); setError("");
    } catch (issue) { setError((issue as Error).message); }
  }
  return <Section title="Controllo di gestione" description="Inserisci gli importi mensili per costruire il grafico.">
    <div className="box stack">
      <div className="form-grid"><Field label="Contesto del grafico"><select value={kind} onChange={(event) => {
        if (rows.length && !window.confirm("Cambiare contesto e svuotare i dati aperti in questa dashboard?")) return;
        setKind(event.target.value as DashboardKind); setRows([]); setYear(""); setError("");
      }}>
        {Object.keys(dashboardLabels).map((key) => <option key={key}>{key}</option>)}
      </select></Field><Field label="Anno da visualizzare"><select value={year} onChange={(event) => setYear(event.target.value)}>
        <option value="">Tutti gli anni</option>{[...new Set(rows.map(({ date }) => date.slice(0, 4)))].map((item) => <option key={item}>{item}</option>)}</select></Field></div>
      <form className="form-grid" onSubmit={add}><Field label="Mese"><input required type="month" name="period" /></Field>
        <Field label={labels[0] + " (€)"}><input name="income" required inputMode="decimal"/></Field>
        <Field label={labels[1] + " (€)"}><input name="cost" required inputMode="decimal"/></Field>
        <Field label="Budget delle uscite (€), facoltativo"><input name="budget" inputMode="decimal"/></Field>
        <div className="actions"><button className="primary" type="submit">Salva mese</button></div>
      </form><Alert>{error}</Alert>
    </div>
    {filtered.length ? <div className="box stack">
      <div className="kpis"><div><span>{labels[0]}</span><strong>€ {euro(totals("income").toFixed(2))}</strong></div>
        <div><span>{labels[1]}</span><strong>€ {euro(totals("cost").toFixed(2))}</strong></div>
        <div><span>Saldo</span><strong>€ {euro(totals("income").minus(totals("cost")).toFixed(2))}</strong></div></div>
      <Field label="Visualizzazione dashboard"><select value={chart} onChange={(event) => setChart(event.target.value)}>
        {["Confronto mensile","Andamento del saldo","Flusso cumulato","Composizione delle uscite"].map((item) => <option key={item}>{item}</option>)}
      </select></Field>
      {chart === "Confronto mensile" ? <>
        <div className="bar-legend"><span>{labels[0]}</span><span>{labels[1]}</span></div>
        <div className="chart" role="img" aria-label={"Confronto mensile: " + labels.join(" e ")}><ResponsiveContainer width="100%" height="100%"><BarChart data={values}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="period"/><YAxis width={72}/><Tooltip formatter={(value) => "€ " + euro(String(value))}/><Bar dataKey={labels[0]} fill="#2c6856" radius={[4,4,0,0]}/><Bar dataKey={labels[1]} fill="#9eaa76" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>
      </> : chart === "Composizione delle uscite" ? expenses.length >= 2 ? <VisualBlock visual={{ type: "pie", basis: "Dati dell’utente", title: chart, unit: "€", points: expenses }}/> : <Empty>Servono almeno due mesi con uscite positive.</Empty>
      : <VisualBlock visual={{ type: chart === "Andamento del saldo" ? (nets.length > 1 ? "line" : "bar") : "waterfall", basis: "Dati dell’utente", title: chart, unit: "€", points: nets }}/>}
      {!!budgetRows.length && <p className="notice">Scostamento uscite · € {euro(variance.toFixed(2))} su {budgetRows.length} periodi con budget.</p>}
      <div className="actions"><Field label="Orizzonte previsione (mesi)"><input value={forecast} maxLength={2} inputMode="numeric" onChange={(event) => setForecast(event.target.value)}/></Field>
        {forecastValid && <p>Scenario con saldo medio mensile costante · € {euro(totals("income").minus(totals("cost")).div(filtered.length).mul(horizon).toFixed(2))}.</p>}
      </div>
      <div className="table-scroll"><table><thead><tr><th>Mese</th><th>{labels[0]}</th><th>{labels[1]}</th><th>Azioni</th></tr></thead><tbody>{filtered.map((row) => <tr key={row.date}>
        <td>{row.date}</td><td>€ {euro(row.income)}</td><td>€ {euro(row.cost)}</td><td><button className="icon-btn" aria-label={"Elimina " + row.date} onClick={() => {setRows(rows.filter((item) => item.date !== row.date)); setYear("");}}><Trash2 size={16}/></button></td></tr>)}</tbody></table></div>
      <button className="secondary" onClick={() => save({ kind: "Dashboard", title: "Dashboard " + kind + (year ? " " + year : ""), dashboardData: { kind, rows: filtered }, body: [labels.join(" · "), ...filtered.map((row) => [row.date, euro(row.income), euro(row.cost)].join(" · "))].join("\n") })}>Salva dashboard nell’archivio</button>
    </div> : <Empty>Aggiungi un mese per visualizzare gli indicatori.</Empty>}
  </Section>;
}

export function Documents({ ask, attach, save, initial, online }: { ask: (title: string) => void; attach: () => void; save: Save; initial: string; online: boolean }) {
  const [text, setText] = useState(initial);
  const [type, setType] = useState("Sollecito di pagamento");
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  async function office(format: "docx" | "xlsx") {
    setExporting(true); setError("");
    try { await exportOffice("BOZZA\n" + text, format); }
    catch { setError("Esportazione non riuscita."); }
    finally { setExporting(false); }
  }
  return <Section title="Documenti" description="Analizza un documento o prepara una bozza modificabile.">
    <div className="box compact"><h2>Analisi documentale</h2><p>Fino a otto allegati. Massimo 1,5 MB per file e limite totale per invio.</p><button className="secondary" onClick={attach}>Scegli i documenti</button></div>
    <div className="box stack print-draft"><h2>Editor di bozze</h2>
      <div className="actions"><Field label="Tipo di documento"><select value={type} onChange={(event) => setType(event.target.value)}>
        {["Sollecito di pagamento","Lettera commerciale","Verbale","Relazione","Preventivo","Determina","Delibera","Checklist","Procedura aziendale","Tabella contabile"].map((item) => <option key={item}>{item}</option>)}</select></Field>
        <button className="secondary" disabled={!online} onClick={() => ask("Prepara una bozza di " + type.toLowerCase() + ". Prima chiedimi i dati indispensabili.")}>Prepara con l’AI</button>
      </div><Field label="Testo della bozza"><textarea rows={10} value={text} onChange={(event) => setText(event.target.value)} placeholder="Scrivi o incolla qui il testo…" maxLength={30000}/></Field><pre className="print-content">BOZZA{"\n\n"}{text}</pre>
      <Alert>{error}</Alert>
      <div className="actions"><button className="primary" disabled={!text.trim()} onClick={() => save({ title: type, body: text, kind: "Bozza" })}>Archivia bozza</button>
        <button disabled={!text.trim()} className="secondary" onClick={() => download("bozza.txt", "BOZZA\n" + text)}>Testo</button>
        <button disabled={!text.trim()} className="secondary" onClick={() => download("bozza.csv", "\uFEFF" + ("BOZZA\n" + text).split(/\r?\n/).map(csvCell).join("\r\n"), "text/csv;charset=utf-8")}>CSV</button>
        <button disabled={!text.trim() || exporting} className="secondary" onClick={() => void office("docx")}>Word</button>
        <button disabled={!text.trim() || exporting} className="secondary" onClick={() => void office("xlsx")}>Excel</button>
        <button disabled={!text.trim()} className="secondary" onClick={() => window.print()}>Stampa / PDF</button>
      </div>
    </div>
  </Section>;
}

const examples: Record<string, string[]> = {
  "Registrare una fattura passiva": ["Raccogli fattura e documenti dell’operazione", "Verifica anagrafica, date e importi", "Identifica il trattamento IVA applicabile", "Predisponi e bilancia la scrittura", "Collega la scrittura al documento e aggiorna le scadenze"],
  "Riconciliazione bancaria": ["Acquisisci estratto conto e mastro banca dello stesso periodo", "Abbina i movimenti per importo e data", "Individua operazioni in transito e differenze", "Verifica e documenta gli aggiustamenti", "Confronta i saldi riconciliati"],
  "Verificare una busta paga": ["Controlla periodo e dati contrattuali", "Confronta presenze e voci retributive", "Riconcilia contributi, trattenute e netto", "Raccogli le anomalie da verificare"],
};

export function Procedures({ items, save, update, remove, ask, initial }: { items: Entry[]; save: Save; update: (entry: Entry) => void; remove: (id: string) => void; ask: () => void; initial: string }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState(initial);
  const [editing, setEditing] = useState<Entry | null>(null);
  return <Section title="Procedure operative" description="Costruisci checklist e segui l’avanzamento delle attività.">
    <form className="box stack" onSubmit={(event) => {
      event.preventDefault();
      const labels = body.split("\n").map((label) => label.trim()).filter(Boolean).slice(0, 40);
      if (!title.trim() || !labels.length) return;
      const item = { title: title.trim(), body: labels.join("\n"), steps: labels.map((label) => ({ label, done: editing?.steps?.find((step) => step.label === label)?.done ?? false })) };
      if (editing) update({ ...editing, ...item }); else if (!save({ kind: "Procedura", ...item })) return;
      setTitle(""); setBody(""); setEditing(null);
    }}>
      <div className="actions">{Object.keys(examples).map((label) => <button type="button" className="chip" key={label} onClick={() => { setTitle(label); setBody(examples[label].join("\n")); setEditing(null); }}>{label}</button>)}</div>
      <Field label="Titolo"><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required/></Field>
      <Field label="Passaggi, uno per riga"><textarea rows={5} value={body} onChange={(event) => setBody(event.target.value)} required maxLength={8000}/></Field>
      <div className="actions"><button className="primary" type="submit">{editing ? "Aggiorna procedura" : "Salva procedura"}</button><button className="secondary" type="button" onClick={ask}>Genera con l’AI</button></div>
    </form>
    {items.map((item) => <article className="box stack" key={item.id}><h2>{item.title}</h2><progress aria-label="Avanzamento" max={item.steps?.length || 1} value={item.steps?.filter((step) => step.done).length ?? 0}/>
      <ol className="steps">{item.steps?.map((step, index) => <li key={index}><label><input type="checkbox" checked={step.done} onChange={() => update({ ...item, steps: item.steps?.map((old, i) => i === index ? { ...old, done: !old.done } : old) })}/>{step.label}</label></li>)}</ol>
      <div className="actions"><button className="secondary" onClick={() => { setEditing(item); setTitle(item.title); setBody(item.body); window.scrollTo({ top: 0 }); }}>Modifica</button>
        <button className="secondary" onClick={() => save({ kind: "Procedura", title: item.title + " (copia)", body: item.body, steps: item.steps?.map((step) => ({ ...step, done: false })) })}>Duplica</button>
        <button className="secondary" onClick={() => download("procedura.txt", item.title + "\n\n" + item.steps?.map((step, index) => (index + 1) + ". " + (step.done ? "[x] " : "[ ] ") + step.label).join("\n"))}>Esporta</button>
        <button className="icon-btn" aria-label={"Elimina " + item.title} onClick={() => remove(item.id)}><Trash2 size={16}/></button>
      </div></article>)}
  </Section>;
}

const ics = (content: string) => content.replaceAll("\\", "\\\\").replace(/\r?\n/g, "\\n").replaceAll(";", "\\;").replaceAll(",", "\\,");
export function Calendar({ items, save, remove }: { items: Entry[]; save: Save; remove: (id: string) => void }) {
  const [view, setView] = useState("Elenco");
  const [focus, setFocus] = useState(dateLocal);
  const [tag, setTag] = useState("");
  const focusDate = new Date(focus + "T12:00:00");
  const weekday = (focusDate.getDay() + 6) % 7;
  const monday = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate() - weekday);
  const first = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const total = new Date(focusDate.getFullYear(), focusDate.getMonth() + 1, 0).getDate();
  const end = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const visible = items.filter(({ tag: itemTag, due }) => due && (!tag || tag === itemTag) && (view === "Elenco" || (view === "Mese" ? due.startsWith(focus.slice(0, 7)) : due >= dateLocal(monday) && due <= dateLocal(end)))).sort((a, b) => a.due!.localeCompare(b.due!));
  function exportCalendar() {
    const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
    const body = visible.flatMap((item) => ["BEGIN:VEVENT", "UID:" + item.id + "@contabilita-ai", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + item.due!.replaceAll("-", ""), "SUMMARY:" + ics(item.title), "DESCRIPTION:" + ics(item.body), "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:" + ics(item.title), "END:VALARM", "END:VEVENT"]);
    download("scadenze.ics", ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Contabilita AI//Scadenze//IT", ...body, "END:VCALENDAR", ""].join("\r\n"), "text/calendar;charset=utf-8");
  }
  return <Section title="Scadenze" description="Organizza le scadenze che inserisci e aggiungi promemoria al tuo calendario.">
    <form className="box form-grid" onSubmit={(event) => {
      event.preventDefault(); const data = new FormData(event.currentTarget); const title = String(data.get("title")).trim();
      if (!title) return;
      if (save({ title, due: String(data.get("date")), tag: String(data.get("type")), body: String(data.get("notes")), kind: "Scadenza" })) event.currentTarget.reset();
    }}>
      <Field label="Scadenza"><input name="title" required maxLength={120}/></Field>
      <Field label="Data"><input name="date" type="date" required/></Field>
      <Field label="Categoria"><select name="type">{["Personalizzata","Fiscale","Contabile","Amministrativa","Personale","Pagamenti","Contratti"].map((value) => <option key={value}>{value}</option>)}</select></Field>
      <Field label="Note"><input name="notes" maxLength={300}/></Field>
      <button className="primary" type="submit">Aggiungi scadenza</button>
    </form>
    <div className="box stack">
      <div className="form-grid"><Field label="Visualizzazione"><select value={view} onChange={(event) => setView(event.target.value)}>{["Elenco","Settimana","Mese"].map((item) => <option key={item}>{item}</option>)}</select></Field>
        {view !== "Elenco" && <Field label="Data di riferimento"><input type="date" value={focus} onChange={(event) => setFocus(event.target.value || dateLocal())}/></Field>}
        <Field label="Categoria"><select value={tag} onChange={(event) => setTag(event.target.value)}><option value="">Tutte</option>{[...new Set(items.map((item) => item.tag).filter(Boolean))].map((item) => <option key={item}>{item}</option>)}</select></Field>
      </div>
      {view === "Mese" && <div className="month" aria-label="Calendario mensile">{["Lun","Mar","Mer","Gio","Ven","Sab","Dom"].map((day) => <strong key={day}>{day}</strong>)}
        {Array.from({ length: offset + total }, (_, index) => {
          const day = index - offset + 1;
          const dayDate = dateLocal(new Date(first.getFullYear(), first.getMonth(), day));
          const count = visible.filter((item) => item.due === dayDate).length;
          return <span key={index} className={count ? "has-event" : ""} title={count ? count + " scadenze" : undefined}>{day > 0 ? day : ""}{day > 0 && count > 0 && <small>{count}</small>}</span>;
        })}</div>}
      {visible.length ? visible.map((item) => <div className="list-row" key={item.id}><div><strong>{item.title}</strong><span>{italianDate(item.due!)} · {item.tag}</span></div><button className="icon-btn" aria-label={"Elimina " + item.title} onClick={() => remove(item.id)}><Trash2 size={16}/></button></div>) : <Empty>Nessuna scadenza per i filtri selezionati.</Empty>}
      <button className="secondary" disabled={!visible.length} onClick={exportCalendar}><ArrowDownToLine size={16}/> Esporta ICS con promemoria</button>
    </div>
  </Section>;
}

export function Learn({ ask }: { ask: (prompt: string) => void }) {
  const [level, setLevel] = useState("Principiante");
  const [topic, setTopic] = useState("Partita doppia");
  const [answer, setAnswer] = useState("");
  const [flipped, setFlipped] = useState(false);
  const [term, setTerm] = useState("");
  const glossary = [
    ["Dare", "Colonna sinistra di un conto in partita doppia. Il significato dell’aumento dipende dal tipo di conto."],
    ["Avere", "Colonna destra di un conto. Ogni registrazione in partita doppia ha totali Dare e Avere uguali."],
    ["Competenza economica", "Attribuzione dei costi e dei ricavi all’esercizio a cui si riferiscono."],
    ["Imponibile", "Base su cui si applica un’imposta, determinata secondo la disciplina pertinente."],
    ["Liquidità", "Disponibilità immediata di mezzi di pagamento, come cassa e saldi bancari disponibili."],
    ["Margine di contribuzione", "Differenza tra ricavi e costi variabili. Contribuisce alla copertura dei costi fissi."],
    ["Riconciliazione bancaria", "Confronto tra movimenti contabili e bancari per spiegare le differenze di periodo o di rilevazione."],
  ];
  return <Section title="Impara" description="Scegli un argomento e il tuo livello per costruire una lezione.">
    <form className="box form-grid" onSubmit={(event) => { event.preventDefault(); ask("Crea una lezione di livello " + level + " su " + topic + " con un caso pratico, un quiz e una mappa concettuale testuale."); }}>
      <Field label="Argomento"><input value={topic} onChange={(event) => setTopic(event.target.value)} required maxLength={200}/></Field>
      <Field label="Livello"><select value={level} onChange={(event) => setLevel(event.target.value)}>{["Principiante","Intermedio","Avanzato"].map((value) => <option key={value}>{value}</option>)}</select></Field>
      <button className="primary" type="submit">Apri richiesta di lezione</button>
    </form>
    <div className="tool-grid"><div className="box stack"><h2>Quiz · Partita doppia</h2><p>Acquisti una merce con pagamento immediato in banca. Escludendo l’IVA, quale conto è in Avere?</p>
      {["Merci c/acquisti","Banca c/c"].map((value) => <button className={answer === value ? "chip selected" : "chip"} key={value} onClick={() => setAnswer(value)}>{value}</button>)}
      {answer && <p className={answer === "Banca c/c" ? "notice" : "alert"}>{answer === "Banca c/c" ? "Corretto. L’uscita riduce la disponibilità bancaria." : "Riprova. Il costo di acquisto si rileva in Dare."}</p>}
    </div><div className="box stack"><h2>Flashcard · Competenza</h2><p>{flipped ? "Attribuisce costi e ricavi all’esercizio a cui si riferiscono, indipendentemente da quando si paga o si incassa." : "Che cosa indica la competenza economica?"}</p><button className="secondary" onClick={() => setFlipped(!flipped)}>{flipped ? "Mostra la domanda" : "Mostra la definizione"}</button></div></div>
    <div className="box stack"><h2>Dalla fattura alla scrittura</h2>
      <ol className="flow"><li>Verifica il documento</li><li>Individua i conti</li><li>Assegna Dare e Avere</li><li>Controlla i totali</li></ol>
    </div>
    <div className="box stack"><h2>Glossario</h2><Field label="Cerca una definizione"><input type="search" value={term} onChange={(event) => setTerm(event.target.value)} /></Field>
      {glossary.filter(([label]) => label.toLowerCase().includes(term.trim().toLowerCase())).map(([label, definition]) => <details className="reference" key={label}><summary>{label}</summary><p>{definition}</p></details>)}
      {!glossary.some(([label]) => label.toLowerCase().includes(term.trim().toLowerCase())) && <Empty>Nessuna definizione per questa ricerca.</Empty>}
    </div>
  </Section>;
}

export function Archive({ items, save, update, remove, open }: { items: Entry[]; save: Save; update: (entry: Entry) => void; remove: (id: string) => void; open: (entry: Entry) => void }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const entry = items.find((item) => item.id === selected);
  const filtered = items.filter((item) => [item.title,item.kind,item.folder,item.tag,item.body].join(" ").toLowerCase().includes(query.toLowerCase()));
  return <Section title="Il mio spazio" description="I dati di questo profilo sono salvati nel browser in uso.">
    <div className="tool-grid">
      <div className="box stack"><Field label="Cerca nel profilo"><input type="search" value={query} onChange={(event) => setQuery(event.target.value)}/></Field>
        {filtered.length ? filtered.map((item) => <div className="list-row" key={item.id}><button className="quiet" onClick={() => setSelected(item.id)}><strong>{item.title}</strong><span>{[item.kind, item.folder, item.tag, italianDate(item.date)].filter(Boolean).join(" · ")}</span></button></div>) : <Empty>Non ci sono elementi per questa ricerca.</Empty>}
        <button className="secondary" disabled={!items.length} onClick={() => download("archivio.json", JSON.stringify(items, null, 2), "application/json")}>Esporta archivio del profilo</button>
      </div>
      {entry ? <div className="box stack"><h2>{entry.title}</h2><p className="plain">{entry.body}</p>
        <form className="stack" key={entry.id} onSubmit={(event) => {
          event.preventDefault(); const data = new FormData(event.currentTarget);
          update({ ...entry, folder: String(data.get("folder")).trim(), tag: String(data.get("tag")).trim() });
        }}><Field label="Cartella"><input name="folder" defaultValue={entry.folder} maxLength={50}/></Field><Field label="Tag"><input name="tag" defaultValue={entry.tag} maxLength={50}/></Field><button className="secondary"><Check size={16}/> Salva cartella e tag</button></form>
        <div className="actions">{(["Bozza", "Strumento", "Fascicolo", "Consulenza"].includes(entry.kind) || entry.dashboardData) && <button className="primary" onClick={() => open(entry)}>Apri</button>}<button className="secondary" onClick={() => download("elemento.txt", entry.title + "\n\n" + entry.body)}>Esporta testo</button><button className="icon-btn" aria-label="Elimina elemento" onClick={() => { if (entry.kind === "Fascicolo" && !window.confirm("Eliminare il fascicolo mantenendo i documenti nell’archivio?")) return; remove(entry.id); setSelected(""); }}><Trash2 size={17}/></button></div>
      </div> : <form className="box stack" onSubmit={(event) => {
        event.preventDefault(); const data = new FormData(event.currentTarget);
        const title = String(data.get("title")).trim(); const body = String(data.get("body")).trim();
        if (title && body) { save({ kind: "Appunto", title, body }); event.currentTarget.reset(); }
      }}><h2>Nuovo appunto</h2><Field label="Titolo"><input name="title" required maxLength={100}/></Field><Field label="Testo"><textarea name="body" required rows={5} maxLength={20000}/></Field><button className="primary">Salva appunto</button></form>}
    </div>
  </Section>;
}
