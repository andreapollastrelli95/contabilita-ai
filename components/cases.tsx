"use client";

import { useState, type FormEvent } from "react";
import { ArrowDownToLine, FolderOpen, Plus, Trash2 } from "lucide-react";
import { caseStates, italianDate, type Entry, type EntryDraft } from "@/lib/local";
import { dateLocal } from "@/lib/local";
import { documentAccept, download, readAttachment, type Attachment } from "@/lib/files";
import { archiveDocument, removeDocument } from "@/lib/document-library";
import type { Specialist } from "@/lib/stakeholders";
import { Alert, Empty, Field, Section } from "./tools";

type Props = {
  scope: string; records: Entry[]; selected: string; choose: (id: string) => void; documents: Attachment[];
  specialists: Specialist[];
  create: (record: EntryDraft) => string | undefined; update: (entry: Entry) => void; remove: (id: string) => void;
  refresh: () => Promise<void>; consult: (entry: Entry) => void; resume: (entry: Entry) => void;
};
const archiveName = (name: string) => name.replace(/[^\p{L}\p{N}._ -]/gu, "_").replace(/^\.+/, "").slice(0, 100) || "documento";

export function Cases({ scope, records, selected, choose, documents, specialists, create, update, remove, refresh, consult, resume }: Props) {
  const cases = records.filter((entry) => entry.kind === "Fascicolo");
  const current = cases.find((entry) => entry.id === selected);
  const related = records.filter((entry) => current && entry.caseId === current.id);
  const files = documents.filter((item) => current?.documentIds?.includes(item.id));
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [linked, setLinked] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  function saveCase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const title = String(values.get("title")).trim();
    if (!title) return;
    const stakeholders = values.getAll("specialists").map(String);
    if (current) update({ ...current, title, body: String(values.get("description")).trim(),
      tag: String(values.get("tag")).trim(), state: values.get("state") as Entry["state"], due: String(values.get("due")) || undefined, stakeholders });
    else {
      const id = create({ kind: "Fascicolo", title, body: String(values.get("description")).trim(), tag: String(values.get("tag")).trim(), state: "Da analizzare", documentIds: [], stakeholders });
      if (id) { form.reset(); choose(id); }
    }
  }

  async function addFiles(files: File[]) {
    if (!current || !files.length || uploading) return;
    setUploading(true); setError("");
    const messages = [];
    const ids = [...current.documentIds ?? []];
    try {
      if (ids.length + files.length > 50) throw new Error("Un fascicolo può contenere fino a 50 documenti.");
      for (const original of files) {
        try {
          const document = await readAttachment(original);
          await archiveDocument(scope, document);
          ids.push(document.id);
        } catch (issue) { messages.push(original.name + " · " + (issue as Error).message); }
      }
      update({ ...current, documentIds: ids });
      await refresh();
      setError(messages.join("\n"));
    } catch (issue) { setError((issue as Error).message); }
    finally { setUploading(false); }
  }

  async function exportCase() {
    if (!current) return;
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      zip.file("fascicolo.json", JSON.stringify({ fascicolo: current, cronologia: related }, null, 2));
      for (const [index, document] of files.entries()) {
        const name = "documenti/" + (index + 1) + "-" + archiveName(document.name);
        if (document.original) zip.file(name, await document.original.arrayBuffer());
        else if (document.excerpt) zip.file(name + ".txt", document.excerpt);
      }
      download(archiveName(current.title) + ".zip", await zip.generateAsync({ type: "blob" }));
    } catch { setError("Non è stato possibile esportare il fascicolo."); }
  }

  return <Section title="Fascicoli intelligenti" description="Raccogli documenti, consulenze e attività della stessa pratica. I file sono conservati in questo browser.">
    <div className="tool-grid">
      <section className="box stack">
        <div className="actions"><button className="secondary" onClick={() => choose("")} disabled={uploading}><Plus size={16}/> Nuovo fascicolo</button></div>
        <Field label="Cerca fascicoli"><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Titolo, descrizione o tag"/></Field>
        <Field label="Stato del fascicolo"><select value={state} onChange={(event) => setState(event.target.value)}><option value="">Tutti</option>{caseStates.map((item) => <option key={item}>{item}</option>)}</select></Field>
        {cases.filter((item) => (!state || item.state === state) && [item.title,item.body,item.tag].join(" ").toLowerCase().includes(query.toLowerCase())).map((item) =>
          <button type="button" className="case-row secondary" key={item.id} disabled={uploading} aria-pressed={selected === item.id} onClick={() => choose(item.id)}><FolderOpen size={18}/><span><strong>{item.title}</strong><small>{item.state ?? "Da analizzare"} · {italianDate(item.date)}</small></span></button>)}
        {!cases.length && <Empty>Nessun fascicolo per questo contesto.</Empty>}
      </section>
      <section className="box stack">
        <h2>{current ? current.title : "Crea fascicolo"}</h2>
        <form className="stack" key={current?.id ?? "new"} onSubmit={saveCase}>
          <Field label="Titolo del fascicolo"><input name="title" defaultValue={current?.title} maxLength={150} required disabled={uploading}/></Field>
          <Field label="Descrizione del caso"><textarea name="description" rows={3} defaultValue={current?.body} maxLength={7500} disabled={uploading}/></Field>
          <Field label="Tag"><input name="tag" defaultValue={current?.tag} maxLength={100} disabled={uploading}/></Field>
          <details><summary>Specialisti e interlocutori associati</summary>
            <fieldset className="stakeholder-picks"><legend>Profili della pratica</legend>{specialists.map((item) =>
              <label className="consent" key={item.id}><input type="checkbox" name="specialists" value={item.id} defaultChecked={current?.stakeholders?.includes(item.id)} disabled={uploading}/>{item.name}</label>)}</fieldset>
          </details>
          {current && <div className="form-grid">
            <Field label="Stato"><select name="state" defaultValue={current.state ?? caseStates[0]} disabled={uploading}>{caseStates.map((item) => <option key={item}>{item}</option>)}</select></Field>
            <Field label="Scadenza del fascicolo"><input name="due" type="date" defaultValue={current.due} disabled={uploading}/></Field>
          </div>}
          <button className="primary" type="submit" disabled={uploading}>{current ? "Salva modifiche" : "Crea fascicolo"}</button>
        </form>
        {current && <>
          <div className="actions"><button className="primary" onClick={() => consult(current)} disabled={uploading}>Consulta il fascicolo</button>
            <button className="secondary" onClick={() => void exportCase()} disabled={uploading}><ArrowDownToLine size={16}/> Esporta fascicolo</button>
            <button className="icon-btn" aria-label="Elimina fascicolo" disabled={uploading} onClick={() => {if (window.confirm("Eliminare il fascicolo? Le consulenze restano nell’archivio.")) { remove(current.id); choose(""); }}}><Trash2 size={17}/></button>
          </div>
          <Field label="Aggiungi documenti al fascicolo"><input type="file" accept={documentAccept} multiple disabled={uploading} onChange={(event) => {
            const files = Array.from(event.target.files ?? []); event.target.value = ""; void addFiles(files);
          }}/></Field>
          {uploading && <p className="help" role="status">Lettura e salvataggio dei documenti…</p>}
          <div className="actions">
            <Field label="Documenti già in archivio"><select value={linked} onChange={(event) => setLinked(event.target.value)} disabled={uploading}>
              <option value="">Seleziona documento</option>{documents.filter((item) => !current.documentIds?.includes(item.id)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></Field>
            <button className="secondary" disabled={!linked || uploading || (current.documentIds?.length ?? 0) >= 50} onClick={() => {
              update({ ...current, documentIds: [...new Set([...(current.documentIds ?? []), linked])] }); setLinked("");
            }}>Collega</button>
          </div>
          {files.map((item) => <div className="case-row" key={item.id}><span><strong>{item.name}</strong><small>{item.format} · {Math.ceil(item.size / 1000)} KB</small></span>
            <button className="quiet" onClick={() => item.original ? download(item.name, item.original) : download(item.name + ".txt", item.excerpt ?? "")}>Apri copia</button>
            <button className="quiet" disabled={uploading} onClick={() => update({ ...current, documentIds: current.documentIds?.filter((id) => id !== item.id) })}>Scollega</button>
          </div>)}
          {!!current.documentIds?.some((id) => !documents.some((item) => item.id === id)) && <p className="help">Alcuni originali non sono disponibili su questo dispositivo.</p>}
        </>}
        <Alert>{error}</Alert>
      </section>
    </div>
    {current && <section className="box stack">
      <h2>Attività e cronologia</h2>
      <p className="help">Apertura · {italianDate(current.date)}{current.due ? " · Scadenza " + italianDate(current.due) : ""}</p>
      <div className="actions">
        <button className="secondary" onClick={() => create({ kind: "Procedura", title: "Checklist · " + current.title, body: "", steps: [], caseId: current.id })}>Crea checklist</button>
        {current.due && <button className="secondary" disabled={related.some((item) => item.kind === "Scadenza" && item.due === current.due)} onClick={() => create({ kind: "Scadenza", title: current.title, due: current.due || dateLocal(), body: current.body, caseId: current.id })}>Aggiungi allo scadenzario</button>}
      </div>
      {related.map((item) => <div className="case-row" key={item.id}><span><strong>{item.title}</strong><small>{item.kind} · {italianDate(item.date)}</small></span>
        {item.kind === "Consulenza" && <button className="quiet" onClick={() => resume(item)}>Apri consulenza</button>}
        {item.kind === "Procedura" && <details><summary>Passaggi</summary>
          {item.steps?.map((step, index) => <label className="consent" key={index}><input type="checkbox" checked={step.done} onChange={(event) => update({ ...item, steps: item.steps?.map((old, i) => i === index ? { ...old, done: event.target.checked } : old) })}/>{step.label}</label>)}
          <form className="actions" onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("step")?.toString().trim();
            if (value) { update({ ...item, steps: [...item.steps ?? [], { label: value, done: false }] }); event.currentTarget.reset(); }
          }}><input name="step" aria-label="Nuovo passaggio" maxLength={300} required/><button className="secondary">Aggiungi passaggio</button></form>
        </details>}
      </div>)}
      <form className="actions" onSubmit={(event) => {
        event.preventDefault(); const value = new FormData(event.currentTarget).get("note")?.toString().trim();
        if (value) { create({ kind: "Appunto", title: value.slice(0, 70), body: value, caseId: current.id }); event.currentTarget.reset(); }
      }}><input name="note" aria-label="Appunto del fascicolo" maxLength={7500} required/><button className="secondary">Aggiungi appunto</button></form>
    </section>}
    {!current && documents.length > 0 && <section className="box stack"><h2>Archivio documenti</h2>{documents.map((item) => <div className="case-row" key={item.id}><span><strong>{item.name}</strong><small>{item.format} · {Math.ceil(item.size / 1000)} KB</small></span>
      <button className="quiet" onClick={() => item.original ? download(item.name, item.original) : download(item.name + ".txt", item.excerpt ?? "")}>Esporta</button>
      <button className="icon-btn" aria-label={"Elimina " + item.name} onClick={async () => {
        if (!window.confirm("Eliminare il documento dall’archivio locale?")) return;
        try {
          await removeDocument(scope, item.id);
          records.filter((record) => record.documentIds?.includes(item.id)).forEach((record) => update({ ...record, documentIds: record.documentIds?.filter((id) => id !== item.id) }));
          await refresh();
        } catch (issue) { setError((issue as Error).message); }
      }}><Trash2 size={16}/></button></div>)}</section>}
  </Section>;
}
