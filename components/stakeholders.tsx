"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowRight, BookOpen, BriefcaseBusiness, Building2, ClipboardCheck, Landmark, Scale, Search, Star, Users } from "lucide-react";
import { type Attachment, download } from "@/lib/files";
import { customSpecialistSchema, type Consultation, type CustomSpecialist } from "@/lib/contracts";
import { type Entry, italianDate } from "@/lib/local";
import { categories, simulations, suggestSpecialists, type Specialist } from "@/lib/stakeholders";
import { official } from "@/lib/catalog";
import { formulas } from "@/lib/calculations";
import { Alert, Empty, Field, Section } from "./tools";

export type ConsultationDraft = {
  type: Consultation["type"]; roles: string[]; shared?: Record<string, string[]>; previous?: string; from?: string; caseId?: string;
};
type Props = {
  all: Specialist[]; selected: ConsultationDraft | null; configure: (draft: ConsultationDraft | null, prompt?: string) => void;
  composer: ReactNode; favorites: string[]; toggleFavorite: (id: string) => void;
  customs: CustomSpecialist[]; changeCustoms: (list: CustomSpecialist[]) => void;
  proposal: CustomSpecialist | null; propose: () => void;
  history: Entry[]; cases: Entry[]; attachments: Attachment[]; useCase: (id: string) => void;
  resume: (entry: Entry) => void; update: (entry: Entry) => void; remove: (id: string) => void;
  reuse: (entry: Entry, type: "Secondo parere" | "Passaggio di consegne" | "Rapida") => void;
  launch: (name: string) => void; openSources: () => void; openReview: () => void; simulation: (title: string, id: string) => void;
};
const tabs = ["Specialisti AI", "Interlocutori e istituzioni", "Tavolo tecnico AI", "Secondo parere e contraddittorio", "Simulazioni e verifiche", "Storico consulenze"] as const;
type Tab = typeof tabs[number];
const categoryIcons = [BookOpen, BriefcaseBusiness, Scale, ClipboardCheck, Landmark, Building2];
const comparable = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const groups = ["Rapida", "Approfondita", "Contraddittorio"] as const;
const isGroup = (type: ConsultationDraft["type"]) => type === "Rapida" || type === "Approfondita" || type === "Contraddittorio";

export function Stakeholders(props: Props) {
  const { all, selected, configure, favorites, toggleFavorite, customs, history, cases, attachments } = props;
  const [tab, setTab] = useState<Tab>(() => selected && isGroup(selected.type) ? "Tavolo tecnico AI" : "Specialisti AI");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [finding, setFinding] = useState(false);
  const [suggestion, setSuggestion] = useState<ReturnType<typeof suggestSpecialists>>();
  const [editing, setEditing] = useState<CustomSpecialist | "new" | null>(props.proposal);
  const [error, setError] = useState("");
  const [historyProfile, setHistoryProfile] = useState("");
  const [historyText, setHistoryText] = useState("");
  const [archived, setArchived] = useState(false);
  const [historyId, setHistoryId] = useState("");
  const selectedHistory = history.find((item) => item.id === historyId);
  const directory = all.filter((profile) => (tab === "Interlocutori e istituzioni") === (profile.category === "Interlocutori e istituzioni"))
    .filter((profile) => (!category || category === profile.category || tab === "Interlocutori e istituzioni") &&
      (!onlyFavorites || favorites.includes(profile.id)) && comparable([profile.name, profile.description, profile.lens].join(" ")).includes(comparable(query)));
  const active = selected && !isGroup(selected.type) ? all.find((item) => item.id === selected.roles[0]) : undefined;
  const shownHistory = history.filter((record) => (archived || record.state !== "Archiviato") && (!historyProfile || record.stakeholders?.includes(historyProfile))
    && comparable([record.title, record.body, record.consultationType, record.tag].join(" ")).includes(comparable(historyText)));

  function changeTab(next: Tab) {
    configure(null);
    setTab(next); setCategory(""); setQuery(""); setEditing(null); setSuggestion(undefined);
    if (next === "Tavolo tecnico AI") configure({ type: "Rapida", roles: [] });
  }

  function customSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const list = (name: string) => String(data.get(name) ?? "").split("\n").map((item) => item.trim()).filter(Boolean);
    const candidate = customSpecialistSchema.safeParse({
      id: !editing || editing === "new" ? crypto.randomUUID() : editing.id, name: data.get("name"),
      description: data.get("description"), lens: data.get("lens"), checks: list("checks"), sources: list("sources"),
      tools: data.getAll("tools"),
    });
    if (!candidate.success || candidate.data.tools.some((name) => !Object.hasOwn(formulas, name))) { setError("Controlla i campi e il limite di sei voci per elenco."); return; }
    props.changeCustoms([...customs.filter((profile) => profile.id !== candidate.data.id), candidate.data]);
    setEditing(null); setError(""); setTab("Specialisti AI");
  }

  function switchRole(id: string) {
    if (!selected) return;
    if (!selected.roles.includes(id)) {
      const capacity = selected.type === "Rapida" ? 5 : 3;
      if (selected.roles.length >= capacity) return;
    }
    configure({ ...selected, roles: selected.roles.includes(id) ? selected.roles.filter((item) => item !== id) : [...selected.roles, id] });
  }
  function pickDocuments(id: string, file: string) {
    if (!selected) return;
    const permitted = selected.shared?.[id] ?? attachments.map((item) => item.id);
    configure({ ...selected, shared: { ...selected.shared, [id]: permitted.includes(file) ? permitted.filter((item) => item !== file) : [...permitted, file] } });
  }

  const editor = editing && <form className="box stack" onSubmit={customSubmit}>
    <h2>{editing === "new" ? "Crea specialista" : "Modifica specialista"}</h2>
    <div className="form-grid">
      <Field label="Nome"><input name="name" required maxLength={80} defaultValue={editing === "new" ? "" : editing.name}/></Field>
      <Field label="Competenze"><input name="description" required maxLength={240} placeholder="Per esempio: fiscalità e-commerce" defaultValue={editing === "new" ? "" : editing.description}/></Field>
    </div>
    <Field label="Prospettiva e istruzioni di analisi"><textarea name="lens" maxLength={1200} required rows={3} defaultValue={editing === "new" ? "" : editing.lens}/></Field>
    <div className="form-grid">
      <Field label="Domande suggerite, una per riga"><textarea name="checks" maxLength={660} defaultValue={editing === "new" ? "" : editing.checks.join("\n")}/></Field>
      <Field label="Fonti da consultare, una per riga"><textarea name="sources" maxLength={720} defaultValue={editing === "new" ? "" : editing.sources.join("\n")}/></Field>
    </div>
    <Field label="Simulatori associati"><select name="tools" multiple defaultValue={editing === "new" ? [] : editing.tools}>
      {Object.keys(formulas).map((tool) => <option key={tool}>{tool}</option>)}
    </select></Field>
    <Alert>{error}</Alert>
    <div className="actions"><button className="primary" type="submit">Salva specialista</button><button type="button" className="secondary" onClick={() => setEditing(null)}>Annulla</button></div>
  </form>;

  if (selected && !isGroup(selected.type)) {
    const custom = customs.find((item) => item.id === active?.id);
    return <Section title={active?.name ?? selected.type} description={active?.description ?? "Scegli una prospettiva per analizzare la consulenza precedente."}>
      <div className="actions">
        <button className="secondary" onClick={() => configure(null)}><ArrowLeft size={16}/> Torna a STAKEHOLDERS</button>
        {active && <button className="secondary" onClick={() => toggleFavorite(active.id)} aria-pressed={favorites.includes(active.id)}><Star size={16}/> {favorites.includes(active.id) ? "Nei preferiti" : "Aggiungi ai preferiti"}</button>}
        {active && <button className="secondary" onClick={() => {setTab("Tavolo tecnico AI"); configure({ ...selected, type: "Rapida", roles: [active.id] });}}>Convoca tavolo tecnico</button>}
      </div>
      {(selected.type === "Secondo parere" || selected.type === "Passaggio di consegne") && <div className="box stack">
        <Field label="Specialista destinatario"><select value={selected.roles[0] ?? ""} onChange={(event) => configure({ ...selected, roles: event.target.value ? [event.target.value] : [] })}>
          <option value="">Seleziona specialista</option>{all.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></Field>
        <p className="help">Il testo della consulenza precedente sarà condiviso dopo la tua conferma. Seleziona nel compositore gli originali che vuoi aggiungere.</p>
      </div>}
      {active && <div className="box stack">
        <p>{active.lens}</p><p className="help">{active.limit}</p>
        <div className="actions">{active.checks.map((check) => <button className="chip" key={check} onClick={() => configure(selected, check + ". Caso: ")}>{check}</button>)}</div>
        <div className="actions">{active.tools.filter((name) => Object.hasOwn(formulas, name)).map((tool) => <button className="secondary" key={tool} onClick={() => props.launch(tool)}>{tool}</button>)}
          <button className="secondary" onClick={props.openReview}>Controllo deterministico</button><button className="secondary" onClick={props.openSources}>Consulta normativa</button>
        </div>
        <details><summary>Fonti prioritarie da consultare</summary><ul>{active.sources.map((name) => {
          const source = official.find((item) => item[0] === name);
          return <li key={name}>{source ? <a href={source[2]} target="_blank" rel="noreferrer">{name}</a> : name}</li>;
        })}</ul></details>
        {custom && <div className="actions"><button className="quiet" onClick={() => setEditing(custom)}>Modifica specialista</button><button className="quiet" onClick={() => props.changeCustoms([...customs, { ...custom, id: crypto.randomUUID(), name: (custom.name + " (copia)").slice(0, 80) }])}>Duplica</button>
          <button className="quiet" onClick={() => {if (window.confirm("Eliminare lo specialista personalizzato?")) {props.changeCustoms(customs.filter((item) => item.id !== custom.id)); configure(null);}}}>Elimina</button></div>}
      </div>}
      {editor}
      {props.composer}
      {!!active && history.some((item) => item.stakeholders?.includes(active.id)) && <div className="box stack"><h2>Ultime consulenze</h2>{history.filter((item) => item.stakeholders?.includes(active.id)).slice(0, 4).map((item) => <button key={item.id} className="secondary" onClick={() => props.resume(item)}>{item.title}</button>)}</div>}
    </Section>;
  }

  return <Section title="STAKEHOLDERS" description="Il tuo studio professionale multidisciplinare AI">
    <div className="stakeholder-tabs" aria-label="Sezioni STAKEHOLDERS">{tabs.map((item) => <button key={item} type="button" className={"chip" + (item === tab ? " selected" : "")} aria-pressed={item === tab} onClick={() => changeTab(item)}>{item}</button>)}</div>
    {editor}
    {(tab === "Specialisti AI" || tab === "Interlocutori e istituzioni") && <>
      <div className="box stack stakeholder-controls">
        <div className="form-grid">
          <Field label="Cerca professionista o istituzione"><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Per esempio: bilanci, appalti o lavoro"/></Field>
          {tab === "Specialisti AI" && <Field label="Categoria"><select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Tutte le categorie</option>{categories.map((item) => <option key={item}>{item}</option>)}
          </select></Field>}
        </div>
        <div className="actions"><button className="secondary" onClick={() => setOnlyFavorites(!onlyFavorites)} aria-pressed={onlyFavorites}><Star size={16}/> Preferiti</button>
          <button className="secondary" onClick={() => setFinding(!finding)} aria-expanded={finding}><Search size={16}/> Trova lo specialista</button>
          <button className="primary" onClick={() => { setEditing("new"); setError(""); }}>Crea specialista</button>
          <button className="secondary" onClick={props.propose}>Crea con Gemini</button>
        </div>
        {finding && <form className="stack" onSubmit={(event) => {event.preventDefault(); const text = new FormData(event.currentTarget).get("problem")?.toString().trim(); if (text) setSuggestion(suggestSpecialists(text));}}>
          <Field label="Descrivi il problema"><input name="problem" required maxLength={2000}/></Field>
          <button className="secondary">Suggerisci specialisti</button>
          {suggestion && <div className="stack"><p>{suggestion.reason}</p><div className="actions">{suggestion.ids.map((id) => <button className="chip" type="button" key={id} onClick={() => configure({ type: "Individuale", roles: [id] })}>{all.find((item) => item.id === id)?.name}</button>)}
            <button type="button" className="primary" onClick={() => {setTab("Tavolo tecnico AI"); configure({ type: "Rapida", roles: suggestion.ids });}}>Apri il tavolo suggerito</button></div></div>}
        </form>}
      </div>
      {tab === "Interlocutori e istituzioni" && <p className="notice">Prospettive simulate, senza affiliazione con gli enti o le organizzazioni citate.</p>}
      <div className="area-grid stakeholder-grid">{directory.map((item) => {
        const Icon = categoryIcons[categories.indexOf(item.category as typeof categories[number])] ?? Users;
        return <article className="stakeholder-card" key={item.id}>
          <button type="button" className="area-card" onClick={() => configure({ type: "Individuale", roles: [item.id] })}>
            <span className="card-icon"><Icon size={20}/></span><strong>{item.name}</strong><span>{item.description}</span>
          </button>
          <button type="button" className={"favorite icon-btn" + (favorites.includes(item.id) ? " selected" : "")} aria-label={"Preferito: " + item.name} aria-pressed={favorites.includes(item.id)} onClick={() => toggleFavorite(item.id)}><Star size={18}/></button>
        </article>;
      })}</div>
      {!directory.length && <Empty>Nessun profilo corrisponde ai filtri scelti.</Empty>}
      {!!history.length && <div className="box stack"><h2>Ultime consulenze</h2>{history.slice(0, 3).map((item) => <button key={item.id} className="secondary" onClick={() => props.resume(item)}>{item.title}</button>)}</div>}
    </>}
    {tab === "Tavolo tecnico AI" && selected && isGroup(selected.type) && <>
      <div className="box stack">
        <h2>Tavolo tecnico AI</h2>
        <p>Le prospettive provengono dallo stesso modello AI. Per confrontare documenti diversi per persona usa una modalità con analisi separate.</p>
        <div className="form-grid">
          <Field label="Modalità del tavolo"><select value={selected.type} onChange={(event) => {
            const type = event.target.value as ConsultationDraft["type"];
            configure({ ...selected, type, roles: selected.roles.slice(0, type === "Rapida" ? 5 : 3) });
          }}>{groups.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Fascicolo del tavolo"><select value={selected.caseId ?? ""} onChange={(event) => props.useCase(event.target.value)}>
            <option value="">Senza fascicolo</option>{cases.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
          </select></Field>
        </div>
        <p className="help">{selected.type === "Rapida" ? "Una richiesta Gemini. Seleziona da 2 a 5 profili." : "Da 2 a 3 profili. Una richiesta per profilo, più una per la sintesi."}</p>
        <form className="actions" onSubmit={(event) => {
          event.preventDefault();
          const problem = String(new FormData(event.currentTarget).get("problem")).trim(); if (!problem) return;
          const result = suggestSpecialists(problem);
          configure({ ...selected, roles: result.ids.slice(0, selected.type === "Rapida" ? 5 : 3) }, problem);
        }}><input aria-label="Caso per la selezione automatica" name="problem" maxLength={2000} required/><button className="secondary">Seleziona automaticamente</button></form>
        <fieldset className="stakeholder-picks"><legend>Partecipanti</legend>{all.map((item) => <label className="consent" key={item.id}><input type="checkbox" checked={selected.roles.includes(item.id)} disabled={!selected.roles.includes(item.id) && selected.roles.length >= (selected.type === "Rapida" ? 5 : 3)} onChange={() => switchRole(item.id)}/>{item.name}</label>)}</fieldset>
        {attachments.length > 0 && selected.type !== "Rapida" && selected.roles.map((id) => <fieldset className="stakeholder-picks" key={id}><legend>Documenti per {all.find((item) => item.id === id)?.name}</legend>
          {attachments.map((item, index) => <label className="consent" key={item.id}><input type="checkbox" checked={!selected.shared?.[id] || selected.shared[id].includes(item.id)} onChange={() => pickDocuments(id, item.id)}/>D{index + 1} · {item.name}</label>)}</fieldset>)}
      </div>
      {props.composer}
    </>}
    {tab === "Secondo parere e contraddittorio" && <div className="box stack">
      <h2>Riparti da una consulenza</h2><p className="help">Scegli una relazione salvata per richiedere un secondo parere, trasferire il caso o convocare un tavolo con analisi separate.</p>
      {!history.length && <Empty>Non ci sono ancora consulenze salvate in questo contesto.</Empty>}
      {history.map((item) => <div className="case-row" key={item.id}><span>{item.title}</span><div className="actions">
        <button className="secondary" onClick={() => props.reuse(item, "Secondo parere")}>Secondo parere</button><button className="secondary" onClick={() => props.reuse(item, "Passaggio di consegne")}>Passaggio di consegne</button>
      </div></div>)}
      <button className="primary" onClick={() => {setTab("Tavolo tecnico AI"); configure({ type: "Contraddittorio", roles: [] });}}>Avvia contraddittorio</button>
    </div>}
    {tab === "Simulazioni e verifiche" && <div className="area-grid stakeholder-grid">{simulations.map(([title, id]) => <button key={title} className="area-card" onClick={() => props.simulation(title, id)}><span className="card-icon"><ClipboardCheck size={19}/></span><strong>{title}</strong><span>Apri simulazione</span></button>)}</div>}
    {tab === "Storico consulenze" && <div className="box stack">
      <div className="form-grid">
        <Field label="Cerca nello storico"><input type="search" value={historyText} onChange={(event) => setHistoryText(event.target.value)}/></Field>
        <Field label="Filtra per specialista"><select value={historyProfile} onChange={(event) => setHistoryProfile(event.target.value)}><option value="">Tutti</option>{all.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field>
      </div>
      <label className="consent"><input type="checkbox" checked={archived} onChange={(event) => setArchived(event.target.checked)}/>Mostra anche archiviate</label>
      {shownHistory.map((item) => <div className="case-row" key={item.id}><span><strong>{item.title}</strong><small>{italianDate(item.date)} · {item.consultationType ?? "Consulenza"}{item.state === "Archiviato" ? " · Archiviata" : ""}</small></span><div className="actions">
        <button className="quiet" onClick={() => setHistoryId(item.id)}>Gestisci</button><button className="secondary" onClick={() => props.resume(item)}>Riprendi <ArrowRight size={14}/></button>
      </div></div>)}
      {!shownHistory.length && <Empty>Nessuna consulenza corrisponde alla ricerca.</Empty>}
      {selectedHistory && <div className="attachment stack">
        <form className="actions" key={selectedHistory.id} onSubmit={(event) => {event.preventDefault(); const title = String(new FormData(event.currentTarget).get("title")).trim(); if (title) props.update({ ...selectedHistory, title });}}>
          <Field label="Titolo consulenza"><input name="title" defaultValue={selectedHistory.title} maxLength={150} required/></Field><button className="secondary">Rinomina</button>
        </form>
        <div className="actions"><button className="quiet" onClick={() => props.update({ ...selectedHistory, favorite: !selectedHistory.favorite })} aria-pressed={selectedHistory.favorite ?? false}>Preferito</button>
          <button className="quiet" onClick={() => props.update({ ...selectedHistory, state: selectedHistory.state === "Archiviato" ? undefined : "Archiviato" })}>{selectedHistory.state === "Archiviato" ? "Ripristina" : "Archivia consulenza"}</button>
          <button className="quiet" onClick={() => download("consulenza.md", selectedHistory.body)}><ArrowDownToLine size={16}/> Esporta</button>
          <button className="quiet" onClick={() => props.reuse(selectedHistory, "Rapida")}>Convoca tavolo</button>
          <button className="quiet" onClick={() => props.reuse(selectedHistory, "Secondo parere")}>Secondo parere</button>
          <button className="quiet" onClick={() => props.reuse(selectedHistory, "Passaggio di consegne")}>Passaggio di consegne</button>
          <button className="quiet" onClick={() => {if (window.confirm("Eliminare la consulenza salvata?")) {props.remove(selectedHistory.id);setHistoryId("");}}}>Elimina</button>
        </div>
      </div>}
    </div>}
  </Section>;
}
