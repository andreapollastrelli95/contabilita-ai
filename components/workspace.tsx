"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowDownToLine, ArrowLeft, ArrowUp, BookOpen, BookOpenCheck, BriefcaseBusiness, Calculator, CalendarDays, Camera, ChartNoAxesCombined, Check, ChevronDown, ChevronRight, ClipboardCheck, ClipboardList, Copy, Files, FolderOpen, GraduationCap, House, Landmark, Layers3, LayoutGrid, LockKeyhole, LogOut, Menu, Mic, Moon, Newspaper, Paperclip, Plus, ReceiptText, Scale, Search, Settings2, SlidersHorizontal, Sparkles, Sun, Users, X } from "lucide-react";
import { areas, examples, official, references, sectors, type SourceReference } from "@/lib/catalog";
import { backupSchema, consultationSchema, context as profileSchema, customSpecialistSchema, documentLimits, profileFields, modes, type Context, type CustomSpecialist, type DashboardData, type Profile } from "@/lib/contracts";
import { documentAccept, download, prepareDocuments, readAttachment, type Attachment } from "@/lib/files";
import { formulas } from "@/lib/calculations";
import { emptyProfile, useLocal, type Entry, type EntryDraft, type Panel, type Save } from "@/lib/local";
import { archiveDocuments, clearDocuments, listDocuments } from "@/lib/document-library";
import { anonymize } from "@/lib/document-safety";
import { stakeholders, type Specialist } from "@/lib/stakeholders";
import type { Perspective } from "@/lib/consultations";
import { Alert, Archive, Calculators, Calendar, Dashboard, Documents, Empty, Field, Learn, Procedures, Review, Section } from "./tools";
import { News } from "./news";
import { AttachmentList, DocumentConsent } from "./attachment-list";
import { Cases } from "./cases";
import { Stakeholders, type ConsultationDraft } from "./stakeholders";
import { splitVisuals } from "@/lib/visuals";
import { VisualBlock } from "./visuals";
import { AudioNote } from "./audio-note";

const icons = { book: BookOpen, receipt: ReceiptText, briefcase: BriefcaseBusiness, landmark: Landmark, layers: Layers3, scale: Scale, users: Users, files: Files, chart: ChartNoAxesCombined, calculator: Calculator, list: ClipboardList, calendar: CalendarDays, school: GraduationCap, news: Newspaper, folder: FolderOpen, sliders: SlidersHorizontal };
type Area = typeof areas[number];
type Mode = typeof modes[number];
type Message = { role: "user" | "model"; text: string; mode: Mode; sources?: SourceReference[]; perspectives?: Perspective[]; consultation?: ConsultationDraft; documents?: Attachment[] };
type KeyCheck = { state: string; at: string | null };
type AIStatus = { model: string; hosted: boolean; hostedDisabled: boolean; pausedUntil: string | null; keys: KeyCheck[]; personal: KeyCheck | null; personalAvailable: boolean };
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Speech = { start(): void; onresult: ((event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => void) | null; onerror: (() => void) | null; lang: string };
const json = { "Content-Type": "application/json" };
const shortcuts: { panel: Panel; label: string; Icon: typeof House }[] = [
  { panel: "home", label: "Panoramica", Icon: House }, { panel: "calculators", label: "Simulatori", Icon: Calculator },
  { panel: "documents", label: "Documenti", Icon: Files }, { panel: "procedures", label: "Procedure operative", Icon: ClipboardList },
  { panel: "calendar", label: "Scadenze", Icon: CalendarDays }, { panel: "review", label: "Controlla e verifica", Icon: ClipboardCheck },
  { panel: "stakeholders", label: "STAKEHOLDERS", Icon: Users },
  { panel: "archive", label: "Il mio spazio", Icon: FolderOpen }, { panel: "cases", label: "Fascicoli intelligenti", Icon: BriefcaseBusiness }, { panel: "profiles", label: "Profili operativi", Icon: Users },
];
const normal = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
function SafeMarkdown({ text }: { text: string }) {
  const parsed = splitVisuals(text);
  return <><ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{ a: ({ children }) => <span>{children}</span>, img: () => null }}>{parsed.text}</ReactMarkdown>
    {parsed.visuals.map((visual, index) => <VisualBlock key={index} visual={visual}/>)}</>;
}
const profileDefaults: Record<string, Partial<Context>> = {
  "SRL commerciale": { subject: "Impresa", legal: "SRL", accounting: "Ordinaria", sector: "Commercio" },
  "Professionista forfettario": { subject: "Professionista", legal: "Persona fisica", tax: "Forfettario", sector: "Servizi professionali" },
  "Comune": { subject: "Ente pubblico", legal: "Comune", accounting: "Contabilità armonizzata" },
  "Famiglia privata": { subject: "Famiglia", legal: "Persona fisica" },
};

function Profiles({ profiles, update, choose, ask, draft }: { profiles: Profile[]; update: (items: Profile[]) => void; choose: (id: string) => void; ask: () => void; draft: Context | null }) {
  const [values, setValues] = useState<Context>(draft ?? emptyProfile);
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    const result = profileSchema.safeParse(values);
    if (!result.success) { setError("Controlla il titolo, i campi e il formato dell’anno."); return; }
    const previous = profiles.find((item) => item.id === id);
    const item = { ...result.data, id: id || crypto.randomUUID(), archived: previous?.archived ?? false };
    update(previous ? profiles.map((profile) => profile.id === id ? item : profile) : [...profiles, item]);
    if (!item.archived) choose(item.id);
    setValues(emptyProfile); setId(""); setError("");
  }
  return <Section title="Profili operativi" description="Seleziona un profilo per contestualizzare le risposte e tenere separati i contenuti.">
    <div className="box stack"><div className="actions"><button className="secondary" onClick={() => choose("")}>Usa contesto automatico</button><button className="secondary" onClick={ask}>Descrivi un profilo all’AI</button></div>
      {profiles.map((item) => <div className="list-row" key={item.id}><div><strong>{item.name}</strong><span>{[item.subject,item.legal,item.accounting,item.tax,item.year,item.archived ? "Archiviato" : ""].filter(Boolean).join(" · ")}</span></div>
        <div className="actions">
          <button className="quiet" disabled={item.archived} onClick={() => choose(item.id)}>Usa</button>
          <button className="quiet" onClick={() => {setValues(item); setId(item.id);}}>Modifica</button>
          <button className="quiet" onClick={() => update([...profiles, { ...item, name: item.name.slice(0, 90) + " (copia)", id: crypto.randomUUID(), archived: false }])}>Duplica</button>
          <button className="quiet" onClick={() => update(profiles.map((profile) => profile.id === item.id ? { ...profile, archived: !item.archived } : profile))}>{item.archived ? "Ripristina" : "Archivia"}</button>
        </div></div>)}
    </div>
    <form className="box stack" onSubmit={submit}><h2>{id ? "Modifica profilo" : "Nuovo profilo"}</h2>
      <div className="actions">{Object.keys(profileDefaults).map((name) => <button type="button" className="chip" key={name} onClick={() => {setId(""); setValues({ ...emptyProfile, name, ...profileDefaults[name] });}}>{name}</button>)}</div>
      <div className="form-grid">{(Object.keys(profileFields) as (keyof Context)[]).map((key) => <Field label={profileFields[key]} key={key}><input value={values[key]} required={key === "name"} inputMode={key === "year" ? "numeric" : "text"} maxLength={key === "year" ? 4 : key === "ateco" ? 30 : key === "details" ? 900 : key === "name" || key === "size" ? 100 : 120} onChange={(event) => setValues({ ...values, [key]: event.target.value })}/></Field>)}</div>
      <Alert>{error}</Alert><div className="actions"><button className="primary" type="submit">Salva profilo</button>{id && <button className="secondary" type="button" onClick={() => {setId(""); setValues(emptyProfile);}}>Annulla modifica</button>}</div>
    </form>
  </Section>;
}

function Sources() {
  const [query, setQuery] = useState("");
  const sources = official.filter((item) => normal(item.join(" ")).includes(normal(query)));
  const acts = references.filter((item) => normal(item.title + " " + item.act + " " + item.body).includes(normal(query)));
  return <Section title="Normativa" description="Cerca per ente o materia e verifica il testo applicabile sul portale ufficiale.">
    <div className="box stack"><Field label="Cerca una fonte"><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Per esempio: principi contabili"/></Field>
      {acts.length > 0 && <><h2>Schede di consultazione</h2>{acts.map((item) => <details className="reference" key={item.title}>
        <summary>{item.title}<small>{item.act}</small></summary><p>{item.body}</p><p className="help">{item.period} · Verifica del riferimento {item.checked}</p><a href={item.url} target="_blank" rel="noreferrer">Apri su {item.source}</a>
      </details>)}</>}
      {sources.length > 0 && <><h2>Portali ufficiali</h2>{sources.map(([label, description, url]) => <a className="source-row" key={label} href={url} target="_blank" rel="noreferrer"><span className="card-icon"><Landmark size={18}/></span><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={17}/></a>)}</>}
      {!acts.length && !sources.length && <Empty>Nessuna fonte trovata.</Empty>}
    </div>
  </Section>;
}

function Custom({ save, launch, ask, items, draft, update }: { save: Save; launch: (name: string) => void; ask: () => void; items: Entry[]; draft: { name: string; formula: string } | null; update: (entry: Entry) => void }) {
  const [name, setName] = useState(draft?.name ?? "");
  const [tool, setTool] = useState(draft?.formula ?? "IVA");
  const [editing, setEditing] = useState<Entry | null>(null);
  return <Section title="Crea nuovo strumento" description="Salva un collegamento personale a un simulatore con formula verificata.">
    <form className="box stack" onSubmit={(event) => {
      event.preventDefault(); if (!name.trim()) return;
      const item = { title: name.trim(), tool, body: formulas[tool].formula };
      if (editing) update({ ...editing, ...item }); else save({ ...item, kind: "Strumento" });
      setName(""); setEditing(null);
    }}>
      <Field label="Nome dello strumento"><input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required/></Field>
      <Field label="Formula di base"><select value={tool} onChange={(event) => setTool(event.target.value)}>{Object.keys(formulas).map((item) => <option key={item}>{item}</option>)}</select></Field>
      <p className="formula">{formulas[tool].formula}</p><div className="actions"><button className="primary" type="submit">{editing ? "Aggiorna strumento" : "Aggiungi alla homepage"}</button><button className="secondary" type="button" onClick={ask}>Descrivi uno strumento all’AI</button></div>
    </form>
    {items.map((item) => <div className="box list-row" key={item.id}><div><strong>{item.title}</strong><span>{item.body}</span></div><div className="actions"><button className="secondary" onClick={() => launch(item.tool!)}>Apri</button><button className="secondary" onClick={() => {setName(item.title); setTool(item.tool!); setEditing(item);}}>Modifica</button></div></div>)}
  </Section>;
}

export default function Workspace() {
  const [profiles, setProfiles] = useLocal<Profile[]>("profiles", []);
  const [selected, setSelected] = useLocal("context", "");
  const [entries, setEntries] = useLocal<Entry[]>("entries", []);
  const [customSpecialists, setCustomSpecialists] = useLocal<CustomSpecialist[]>("specialists", []);
  const [stakeholderFavorites, setStakeholderFavorites] = useLocal<string[]>("stakeholder-favorites", []);
  const [dark, setDark] = useLocal("dark", false);
  const [panel, setPanel] = useState<Panel>("home");
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [access, setAccess] = useState<boolean | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [target, setTarget] = useState<Panel | null>(null);
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [checkError, setCheckError] = useState("");
  const [checking, setChecking] = useState(false);
  const [changingKey, setChangingKey] = useState(false);
  const [online, setOnline] = useState(true);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filter, setFilter] = useState("Tutte");
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<Mode>("Automatica");
  const [area, setArea] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [documentsApproved, setDocumentsApproved] = useState(false);
  const [loadingFile, setLoadingFile] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [working, setWorking] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [documentText, setDocumentText] = useState("");
  const [profileDraft, setProfileDraft] = useState<Context | null>(null);
  const [procedureDraft, setProcedureDraft] = useState("");
  const [toolDraft, setToolDraft] = useState<{ name: string; formula: string } | null>(null);
  const [simulator, setSimulator] = useState("IVA");
  const [sectorSearch, setSectorSearch] = useState("");
  const [newSector, setNewSector] = useState("");
  const [consultation, setConsultation] = useState<ConsultationDraft | null>(null);
  const [specialistProposal, setSpecialistProposal] = useState<CustomSpecialist | null>(null);
  const [dashboardDraft, setDashboardDraft] = useState<{ id: string; data: DashboardData } | null>(null);
  const [caseSelection, setCaseSelection] = useState("");
  const [library, setLibrary] = useState<Attachment[]>([]);
  const [libraryPicker, setLibraryPicker] = useState(false);
  const [savingReply, setSavingReply] = useState(false);
  const [audioSession, setAudioSession] = useState(0);
  const composer = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const capture = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const fileLoad = useRef<symbol | null>(null);
  const login = useRef<HTMLDialogElement>(null);
  const sessionVersion = useRef(0);
  const active = signedIn ? profiles.find((item) => item.id === selected && !item.archived) : undefined;
  const scope = active?.id ?? "";
  const currentScope = useRef(scope);
  currentScope.current = scope;
  const scoped = signedIn ? entries.filter((item) => item.scope === scope) : [];
  const caseEntries = scoped.filter((item) => item.kind === "Fascicolo");
  const profilesForConsultation: Specialist[] = [...stakeholders, ...customSpecialists.map((item): Specialist => ({
    ...item, category: "Strategia e organizzazione", limit: "Specialista configurato nel tuo spazio. Supporto simulato.",
  }))];
  const searchResults = areas.filter((item) => query.trim() && normal(item.title + " " + item.description).includes(normal(query.trim())));
  const activeKeys = status?.personal ? [status.personal] : status?.keys;
  const assistantOnline = online && activeKeys?.some((key) => key.state === "Disponibile") && !status?.pausedUntil;
  const statusText = !online ? "Offline" : !signedIn ? "Accesso personale" : status?.hostedDisabled ? "Gemini in locale" : status?.pausedUntil ? "Quota in pausa" : assistantOnline ? "Gemini disponibile" : activeKeys?.some((key) => key.state !== "Assente") ? "Gemini configurato" : "Gemini da configurare";

  useEffect(() => {
    setReady(true);
    const controller = new AbortController();
    fetch("/api/session", { signal: controller.signal }).then((response) => response.json()).then((data) => {
      setSignedIn(data.signedIn === true); setAccess(data.configured === true);
    }).catch(() => undefined);
    const sync = () => setOnline(navigator.onLine);
    const installReady = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent); };
    const storageError = () => setToast("Salvataggio locale non riuscito. Esporta i dati prima di chiudere.");
    sync();
    window.addEventListener("online", sync); window.addEventListener("offline", sync);
    window.addEventListener("beforeinstallprompt", installReady);
    window.addEventListener("contabilita-storage-error", storageError);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then((registration) => {
        const urls = performance.getEntriesByType("resource").map((item) => new URL(item.name)).filter((url) => url.origin === location.origin && url.pathname.startsWith("/_next/static/")).map((url) => url.pathname + url.search);
        registration.active?.postMessage({ type: "CACHE_SHELL", urls });
      }).catch(() => undefined);
    }
    return () => {
      controller.abort();
      window.removeEventListener("online", sync); window.removeEventListener("offline", sync);
      window.removeEventListener("beforeinstallprompt", installReady);
      window.removeEventListener("contabilita-storage-error", storageError);
    };
  }, []);
  useEffect(() => {
    if (!signedIn || !online) return;
    const controller = new AbortController();
    fetch("/api/ai", { signal: controller.signal }).then((response) => response.json()).then((data) => { if (!data.error) setStatus(data); }).catch(() => undefined);
    return () => controller.abort();
  }, [signedIn, online]);
  useEffect(() => {
    let active = true;
    setLibrary([]);
    if (signedIn) void listDocuments(scope).then((files) => {if (active) setLibrary(files);}).catch(() => undefined);
    return () => {active = false;};
  }, [scope, signedIn]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; }, [dark]);
  useEffect(() => {
    const dialog = login.current;
    if (showLogin && dialog && !dialog.open) dialog.showModal();
    else if (!showLogin && dialog?.open) dialog.close();
  }, [showLogin]);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 3800);
    return () => clearTimeout(timeout);
  }, [toast]);

  function clearConversation() {
    request.current?.abort(); request.current = null; fileLoad.current = null; setLoadingFile(false);
    setWorking(false); setMessages([]); changeAttachments([]); setError(""); setPrompt(""); setMode("Automatica"); setArea("");
    setConsultation(null); setLibraryPicker(false);
    setAudioSession((value) => value + 1);
  }
  function chooseProfile(id: string) {
    if (selected !== id) { sessionVersion.current++; clearConversation(); setDocumentText(""); setProcedureDraft(""); setToolDraft(null); setCaseSelection(""); setDashboardDraft(null); setSelected(id); }
  }
  function navigate(next: Panel) {
    setMenu(false); setSearchOpen(false); setQuery("");
    if (!signedIn && (["profiles", "archive", "custom", "cases", "stakeholders"] as Panel[]).includes(next)) {
      setTarget(next); setShowLogin(true); return;
    }
    if (next === "home" && consultation) clearConversation();
    setPanel(next); window.scrollTo({ top: 0 });
  }
  function ask(value: string, style: Mode = "Automatica", topic = "") {
    clearConversation(); setPrompt(value); setMode(style); setArea(topic); navigate("home");
    requestAnimationFrame(() => { composer.current?.focus(); });
  }
  function launch(name: string) { setSimulator(name); navigate("calculators"); }
  function openArea(item: Area) {
    if ("panel" in item) {
      if (item.panel === "calculators") setSimulator("IVA");
      if (item.panel === "dashboard") setDashboardDraft(null);
      navigate(item.panel);
    }
    else ask(item.prompt, "Automatica", item.title);
  }
  function createEntry(item: EntryDraft) {
    if (!signedIn) { setTarget(panel); setShowLogin(true); return undefined; }
    const entry = { ...item, scope, id: crypto.randomUUID(), date: new Date().toISOString() };
    setEntries((old) => [entry, ...old]);
    setToast("Salvato nell’archivio.");
    return entry.id;
  }
  const save: Save = (item) => !!createEntry(item);
  function updateEntry(entry: Entry) { if (signedIn && entry.scope === scope) setEntries((items) => items.map((item) => item.id === entry.id ? entry : item)); }
  function removeEntry(id: string) { if (signedIn) setEntries((items) => items.filter((item) => item.id !== id || item.scope !== scope)); }
  function resetPrivate() {
    sessionVersion.current++;
    clearConversation(); setSignedIn(false); setStatus(null); setPanel("home"); setDocumentText(""); setProfileDraft(null); setProcedureDraft(""); setToolDraft(null); setCaseSelection(""); setDashboardDraft(null); setSpecialistProposal(null);
  }
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const key = new FormData(form).get("key");
    try {
      const response = await fetch("/api/session", { method: "POST", headers: json, body: JSON.stringify({ key }) });
      const data = await response.json();
      if (!response.ok) { setLoginError(data.error); return; }
      setSignedIn(true); setAccess(true); setLoginError(""); setShowLogin(false); form.reset();
      if (target) { setPanel(target); setTarget(null); }
    } catch { setLoginError("Il server non è raggiungibile."); }
  }
  async function signOut() {
    try {
      const response = await fetch("/api/session", { method: "DELETE", headers: json });
      if (!response.ok) throw new Error();
      resetPrivate(); setToast("Sessione chiusa.");
    } catch { setToast("Disconnessione non riuscita. Riprova con una connessione attiva."); }
  }
  async function verify() {
    if (!signedIn) { setTarget("settings"); setShowLogin(true); return; }
    setChecking(true); setCheckError("");
    try {
      const response = await fetch("/api/ai", { method: "POST", headers: json, body: JSON.stringify({ verify: true }) });
      const data = await response.json();
      if (data.model) setStatus(data);
      if (response.status === 401) { resetPrivate(); setShowLogin(true); }
      else if (!response.ok) setCheckError(data.error ?? "Verifica non riuscita.");
    } catch { setCheckError("Verifica non riuscita. Controlla la rete."); }
    finally { setChecking(false); }
  }
  async function changePersonalKey(form?: HTMLFormElement) {
    const key = form ? new FormData(form).get("gemini-key") : undefined;
    setCheckError(""); setChangingKey(true);
    try {
      const response = await fetch("/api/ai", { method: form ? "PUT" : "DELETE", headers: json, body: form ? JSON.stringify({ key }) : undefined });
      const data = await response.json();
      if (response.status === 401) { resetPrivate(); setShowLogin(true); return; }
      if (!response.ok) { setCheckError(data.error ?? "Impostazione della chiave non riuscita."); return; }
      setStatus(data);
      setConsent(false);
      form?.reset();
      setToast(form ? "Chiave personale salvata per questa sessione." : "Chiave personale rimossa.");
    } catch { setCheckError("Impostazione della chiave non riuscita. Controlla la rete."); }
    finally { setChangingKey(false); }
  }
  function changeAttachments(files: Attachment[]) {
    setAttachments(files); setConsent(false); setDocumentsApproved(false);
  }
  function attach(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    void addFiles(files);
  }
  async function addFiles(files: File[]) {
    if (!files.length || fileLoad.current || request.current) return;
    if (files.length + attachments.length > documentLimits.files) {
      setError("Puoi selezionare fino a " + documentLimits.files + " allegati."); return;
    }
    const loadId = Symbol();
    fileLoad.current = loadId;
    setError(""); setLoadingFile(true);
    try {
      const next = await Promise.allSettled(files.map(readAttachment));
      if (fileLoad.current !== loadId) return;
      const errors: string[] = [];
      const accepted = [...attachments];
      let total = accepted.reduce((sum, item) => sum + (item.media?.data.length ?? 0), 0);
      next.forEach((result, index) => {
        if (result.status === "rejected") errors.push(files[index].name + " · " + (result.reason as Error).message);
        else {
          total += result.value.media?.data.length ?? 0;
          if (total <= documentLimits.mediaBase64) accepted.push(result.value);
          else {
            total -= result.value.media?.data.length ?? 0;
            errors.push(files[index].name + " · il totale dei file supera la capacità dell’invio.");
          }
        }
      });
      changeAttachments(accepted); if (mode === "Automatica") setMode("Analisi documentale"); if (panel !== "stakeholders") navigate("home");
      setError(errors.join("\n"));
    } finally { if (fileLoad.current === loadId) { fileLoad.current = null; setLoadingFile(false); } }
  }
  function voice() {
    const features = window as Window & { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };
    const Recognition = features.SpeechRecognition ?? features.webkitSpeechRecognition;
    if (!Recognition) { setError("La dettatura non è supportata da questo browser."); return; }
    if (!window.confirm("Il browser può inviare l’audio al servizio di riconoscimento vocale. Avviare la dettatura?")) return;
    const speech = new Recognition();
    speech.lang = "it-IT";
    speech.onresult = (event) => { const transcript = event.results[0][0].transcript; setPrompt((value) => (value + " " + transcript).trim().slice(0, 7500)); setConsent(false); setToast("Dettatura aggiunta."); };
    speech.onerror = () => setError("Dettatura non disponibile. Controlla le autorizzazioni del microfono.");
    try { speech.start(); setToast("Microfono attivo."); } catch { setError("Il microfono non può essere avviato."); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (working || request.current || loadingFile) return;
    if (!signedIn) { setTarget(null); setShowLogin(true); return; }
    if (!online) { setError("Per usare l’assistente serve una connessione."); return; }
    if (!consent) { setError("Conferma l’invio a Google Gemini."); return; }
    if (attachments.length && !documentsApproved) { setError("Conferma l’anonimizzazione degli allegati."); return; }
    const refs = new Map(attachments.map((item, index) => [item.id, index]));
    const documents = prepareDocuments(attachments, refs);
    const documentRefs = new Set(documents.map((item) => item.id));
    const plan = consultation && consultationSchema.safeParse({
      type: consultation.type, previous: consultation.previous, from: consultation.from,
      roles: consultation.roles.map((id) => ({
        id, custom: customSpecialists.find((item) => item.id === id),
        shared: consultation.shared?.[id]?.flatMap((fileId) => documentRefs.has("D" + ((refs.get(fileId) ?? -1) + 1)) ? ["D" + (refs.get(fileId)! + 1)] : []),
      })),
    });
    if (plan && !plan.success) { setError("Completa la selezione dei partecipanti prima di avviare la consulenza."); return; }
    const value = prompt.trim() || (documents.length ? "Analizza gli allegati, confrontali dove possibile, indica le evidenze e le informazioni mancanti." : "");
    if (!value) return;
    const controller = new AbortController();
    request.current = controller;
    setWorking(true); setError("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST", headers: json, signal: controller.signal,
        body: JSON.stringify({ prompt: mode === "Configurazione strumento" || mode === "Configurazione specialista" ? value.slice(0, 6500) + "\nFormule disponibili: " + Object.keys(formulas).join(", ") : value, context: active ?? null, area, mode, consent: true, history: messages.slice(-6).map(({role, text}) => ({ role, text: text.slice(0, 3500) })), documents, documentPrivacy: documents.length ? "synthetic-or-anonymized" : undefined, consultation: plan?.data }),
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (response.status === 401) { resetPrivate(); setShowLogin(true); return; }
      if (!response.ok) { if (data.model) setStatus(data); setError(data.error ?? "Richiesta non riuscita."); return; }
      setMessages((old) => [...old, { role: "user", text: value, mode }, { role: "model", text: data.text, mode, sources: data.sources, perspectives: data.perspectives, consultation: consultation ?? undefined, documents: attachments }]);
      setPrompt(""); setConsent(false);
      void fetch("/api/ai").then((result) => result.json()).then((result) => {if (result.model) setStatus(result);}).catch(() => undefined);
    } catch {
      if (!controller.signal.aborted) setError("L’assistente non è raggiungibile. Riprova tra poco.");
    } finally {
      if (request.current === controller) { request.current = null; setWorking(false); }
    }
  }
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setToast("Testo copiato."); }
    catch { setToast("Copia non disponibile. Puoi esportare il testo."); }
  }
  function draftProfile(text: string) {
    try {
      const start = text.indexOf("{"), end = text.lastIndexOf("}");
      const result = profileSchema.parse(JSON.parse(text.slice(start, end + 1)));
      setProfileDraft(result); navigate("profiles");
    } catch { setToast("Profilo incompleto. Chiedi all’assistente di completare il formato."); }
  }
  function draftTool(text: string) {
    try {
      const value = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
      if (typeof value.name !== "string" || !value.name.trim() || typeof value.formula !== "string" || !Object.hasOwn(formulas, value.formula)) throw new Error();
      setToolDraft({ name: value.name.trim().slice(0, 100), formula: value.formula });
      navigate("custom");
    } catch { setToast("La proposta non corrisponde a un simulatore disponibile."); }
  }
  function draftSpecialist(text: string) {
    try {
      const value = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
      const profile = customSpecialistSchema.parse({ ...value, id: crypto.randomUUID() });
      setSpecialistProposal({ ...profile, tools: profile.tools.filter((name) => Object.hasOwn(formulas, name)) });
      navigate("stakeholders");
    } catch { setToast("La configurazione proposta non è leggibile. Riprova con una descrizione più precisa."); }
  }
  function draftProcedure(text: string) {
    const steps = text.split("\n").flatMap((line) => {
      const match = /^\s*(?:\d+[.)]|[-*]\s+\[[ xX]\])\s+(.+)$/.exec(line);
      return match ? [match[1]] : [];
    }).slice(0, 40);
    if (!steps.length) { setToast("Chiedi passaggi numerati o una checklist per importarli."); return; }
    setProcedureDraft(steps.join("\n").slice(0, 8000)); navigate("procedures");
  }
  async function restoreBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !signedIn) return;
    const version = sessionVersion.current;
    try {
      if (file.size > 2_500_000) throw new Error();
      const backup = backupSchema.parse(JSON.parse(await file.text()));
      if (version !== sessionVersion.current) return;
      if (backup.entries.some((item) => item.kind === "Strumento" && !Object.hasOwn(formulas, item.tool ?? ""))) throw new Error();
      const profileIds = new Set(profiles.map((item) => item.id));
      const entryIds = new Set(entries.map((item) => item.id));
      const newProfiles = backup.profiles.filter((item) => !profileIds.has(item.id));
      const newEntries = backup.entries.filter((item) => !entryIds.has(item.id));
      setProfiles([...profiles, ...newProfiles]); setEntries([...newEntries, ...entries]);
      if (backup.customSpecialists) setCustomSpecialists((current) => [...new Map([...backup.customSpecialists!, ...current].map((item) => [item.id, item])).values()]);
      if (backup.stakeholderFavorites) setStakeholderFavorites((current) => [...new Set([...current, ...backup.stakeholderFavorites!])]);
      setToast(`Importati ${newProfiles.length} profili e ${newEntries.length} elementi.`);
    } catch { setToast("Il file di backup non è compatibile o supera 2,5 MB."); }
  }


  const nav = (link: typeof shortcuts[number]) => <button key={link.panel} className={"nav-link " + (panel === link.panel ? "current" : "")} onClick={() => { if (link.panel === "calculators") setSimulator("IVA"); navigate(link.panel); }} aria-current={panel === link.panel ? "page" : undefined}><link.Icon size={19} strokeWidth={1.8}/>{link.label}</button>;
  async function refreshLibrary() {
    const version = sessionVersion.current;
    const files = await listDocuments(scope);
    if (version === sessionVersion.current && currentScope.current === scope) setLibrary(files);
  }
  function consultDraft(draft: ConsultationDraft | null, text?: string) {
    const changed = draft?.type !== consultation?.type || draft?.roles.join(",") !== consultation?.roles.join(",");
    if (changed) {
      request.current?.abort(); request.current = null; setWorking(false); setMessages([]); setConsent(false);
    }
    if (!draft) { clearConversation(); return; }
    setConsultation(draft); setMode("Relazione professionale"); setArea("Stakeholders");
    if (text !== undefined) { setPrompt(text); setConsent(false); }
  }
  function useCase(id: string) {
    if (!consultation) return;
    const item = caseEntries.find((entry) => entry.id === id);
    changeAttachments(library.filter((file) => item?.documentIds?.includes(file.id)).slice(0, documentLimits.files));
    consultDraft({ ...consultation, caseId: item?.id, shared: undefined }, item ? item.title + "\n" + item.body : undefined);
  }
  function startCase(entry: Entry) {
    clearConversation(); navigate("stakeholders");
    changeAttachments(library.filter((file) => entry.documentIds?.includes(file.id)).slice(0, documentLimits.files));
    setConsultation({ type: "Rapida", roles: (entry.stakeholders ?? []).filter((id) => profilesForConsultation.some((item) => item.id === id)).slice(0, 5), caseId: entry.id });
    setPrompt((entry.title + "\n" + entry.body).slice(0, 7500)); setMode("Analisi multidisciplinare");
  }
  function startSimulation(title: string, id: string) {
    clearConversation();
    consultDraft({ type: "Simulazione", roles: [id] }, "Prepara una simulazione di " + title.toLowerCase() + ". Caso: ");
  }
  function usePrevious(entry: Entry, type: "Secondo parere" | "Passaggio di consegne" | "Rapida", offered?: Attachment[]) {
    clearConversation(); navigate("stakeholders");
    const valid = (entry.stakeholders ?? []).filter((id) => profilesForConsultation.some((role) => role.id === id));
    const from = profilesForConsultation.find((item) => item.id === valid[0])?.name;
    setConsultation({ type, roles: type === "Rapida" ? valid.slice(0, 5) : [], previous: anonymize(entry.body).slice(0, 6500), from, caseId: entry.caseId });
    setPrompt((entry.question || "Verifica il caso: " + entry.title).slice(0, 7500));
    setMode("Relazione professionale");
    setAttachments(offered ?? library.filter((item) => entry.documentIds?.includes(item.id)).slice(0, documentLimits.files));
  }
  function resumeConsultation(entry: Entry) {
    clearConversation(); navigate("stakeholders");
    const roles = (entry.stakeholders ?? []).filter((id) => profilesForConsultation.some((item) => item.id === id));
    const type = roles.length > 1 ? "Rapida" : "Individuale";
    setConsultation({ type, roles, caseId: entry.caseId, previous: anonymize(entry.body).slice(0, 6500) });
    setMessages([{ role: "user", text: entry.question ?? entry.title, mode: "Relazione professionale" },
      { role: "model", text: entry.body, mode: "Relazione professionale", consultation: { type, roles, caseId: entry.caseId } }]);
    setMode("Relazione professionale");
    setAttachments(library.filter((item) => entry.documentIds?.includes(item.id)).slice(0, documentLimits.files));
  }
  function responseEntry(item: Message, previous: Message | undefined, caseId?: string, documentIds?: string[]): EntryDraft {
    const listing = item.documents?.length ? "\n\n## Documenti\n" + item.documents.map((file, i) => "D" + (i + 1) + " · " + file.name).join("\n") : "";
    const body = ([item.text, ...(item.perspectives ?? []).map((role) => "## " + role.name + "\n\n" + role.text)].join("\n\n").slice(0, 78000) + listing).slice(0, 80000);
    return {
      kind: item.consultation ? "Consulenza" : "Risposta", title: previous?.text.slice(0, 95) || "Risposta AI",
      question: previous?.text, body, caseId, documentIds, stakeholders: item.consultation?.roles, consultationType: item.consultation?.type,
    };
  }
  async function saveToCase(item?: Message, previous?: Message) {
    if (!signedIn || savingReply) return;
    const version = sessionVersion.current;
    const linkedCase = caseEntries.find((entry) => entry.id === (item?.consultation?.caseId ?? consultation?.caseId));
    const files = item?.documents ?? attachments;
    setSavingReply(true); setError("");
    try {
      await archiveDocuments(scope, files);
      if (version !== sessionVersion.current) return;
      const ids = [...new Set([...(linkedCase?.documentIds ?? []), ...files.map((file) => file.id)])].slice(0, 50);
      if (linkedCase) updateEntry({ ...linkedCase, documentIds: ids, stakeholders: [...new Set([...(linkedCase.stakeholders ?? []), ...(item?.consultation?.roles ?? [])])].slice(0, 36) });
      const caseId = linkedCase?.id ?? createEntry({ kind: "Fascicolo", title: (previous?.text || prompt || attachments[0]?.name || "Nuovo fascicolo").slice(0, 100),
        body: (previous?.text || prompt).slice(0, 7500), state: "Da analizzare", documentIds: ids, stakeholders: item?.consultation?.roles });
      if (item && caseId) createEntry(responseEntry(item, previous, caseId, files.map((file) => file.id)));
      await refreshLibrary();
      if (caseId) { setCaseSelection(caseId); navigate("cases"); }
    } catch { setError("Non è stato possibile salvare gli allegati nel fascicolo."); }
    finally { setSavingReply(false); }
  }
  function addFromLibrary(file: Attachment) {
    if (attachments.some((item) => item.id === file.id)) return;
    if (attachments.length >= documentLimits.files || attachments.reduce((total, item) => total + (item.media?.data.length ?? 0), file.media?.data.length ?? 0) > documentLimits.mediaBase64) {
      setError("Hai raggiunto il limite per gli allegati di una richiesta."); return;
    }
    changeAttachments([...attachments, file]);
  }

  const assistant = <section className={"welcome" + (consultation ? " consultation-composer" : "")}>
    {!consultation && <div className="hero"><span className="hero-icon"><Sparkles size={26} strokeWidth={1.6}/></span><h1>Cosa devi fare oggi?</h1><p>Un assistente per contabilità, fiscalità e amministrazione.</p></div>}
    <div className="composer-wrap">
      {signedIn && messages.length > 0 && <div className="conversation" aria-live="polite">
        {messages.map((item, index) => <article key={index} className={"message " + item.role}>
          <div className="message-label">{item.role === "user" ? "Tu" : "Contabilità AI"}</div>
          {item.role === "user" ? <p className="plain">{item.text}</p> : <>
            <div className={item.consultation?.type === "Secondo parere" ? "tool-grid second-opinion" : ""}>
              {item.consultation?.type === "Secondo parere" && <div className="box stack"><h3>Parere precedente</h3><div className="rich"><SafeMarkdown text={item.consultation.previous ?? ""}/></div></div>}
              <div className="rich"><SafeMarkdown text={item.text}/></div>
            </div>
            {item.perspectives?.map((result) => <details className="reference" key={result.id}><summary>{result.name}</summary><p className="help">Evidenze assegnate · {result.evidence.length ? result.evidence.join(", ") : "Solo testo del caso"}</p><div className="rich"><SafeMarkdown text={result.text}/></div></details>)}
            {!!item.sources?.length && <div className="stack"><strong>Riferimenti di consultazione</strong>{item.sources.map((source) => <a className="source-row" key={source.url} href={source.url} target="_blank" rel="noreferrer"><span><strong>{source.act} · {source.source}</strong><small>{source.period} · Riferimento controllato il {source.checked}</small></span><ChevronRight size={17}/></a>)}</div>}
            <div className="actions"><button className="quiet" onClick={() => void copy(item.text)}><Copy size={15}/> Copia</button>
              <button className="quiet" onClick={() => download("risposta.md", item.text)}><ArrowDownToLine size={15}/> Esporta</button>
              <button className="quiet" onClick={() => save(responseEntry(item, messages[index - 1], item.consultation?.caseId))}>{item.consultation ? "Salva consulenza" : "Archivia"}</button>
              <button className="quiet" disabled={savingReply} onClick={() => void saveToCase(item, messages[index - 1])}>{item.consultation?.caseId ? "Salva nel fascicolo" : "Crea fascicolo da risposta"}</button>
              {item.consultation && (["Secondo parere", "Passaggio di consegne"] as const).map((type) =>
                <button className="quiet" key={type} onClick={() => usePrevious({ ...responseEntry(item, messages[index - 1], item.consultation!.caseId), id: "", scope, date: "" }, type, item.documents)}>{type}</button>)}
              <button className="quiet" onClick={() => {setDocumentText(item.text); navigate("documents");}}>Apri come bozza</button>
              {item.mode === "Definizione profilo" && <button className="quiet" onClick={() => draftProfile(item.text)}>Apri profilo proposto</button>}
              {item.mode === "Configurazione strumento" && <button className="quiet" onClick={() => draftTool(item.text)}>Rivedi strumento proposto</button>}
              {item.mode === "Configurazione specialista" && <button className="quiet" onClick={() => draftSpecialist(item.text)}>Rivedi specialista proposto</button>}
              {item.mode === "Procedura operativa" && <button className="quiet" onClick={() => draftProcedure(item.text)}>Apri come checklist</button>}
            </div></>}
        </article>)}
        <button className="quiet" onClick={() => {const current = consultation; clearConversation(); if (current) consultDraft({ ...current, shared: undefined });}}><Plus size={16}/> Nuova conversazione</button>
      </div>}
      <form className="composer" onSubmit={(event) => void submit(event)}
        onDragOver={(event) => {if (event.dataTransfer.types.includes("Files")) event.preventDefault();}}
        onDrop={(event) => {if (event.dataTransfer.files.length) {event.preventDefault(); void addFiles(Array.from(event.dataTransfer.files));}}}
        onPaste={(event) => {if (event.clipboardData.files.length) {event.preventDefault(); void addFiles(Array.from(event.clipboardData.files));}}}>
        <textarea ref={composer} value={prompt} onChange={(event) => {setPrompt(event.target.value); setConsent(false);}} maxLength={7500} aria-label="Scrivi una domanda" placeholder="Scrivi una domanda o descrivi un’attività…" rows={3}/>
        <AttachmentList files={attachments} change={changeAttachments} disabled={working || loadingFile}/>
        {libraryPicker && <div className="attachment stack"><strong>Documenti del profilo attivo</strong>
          {library.length ? library.map((file) => <button className="quiet" type="button" key={file.id} disabled={attachments.some((item) => item.id === file.id) || working} onClick={() => addFromLibrary(file)}>{file.name}</button>) : <p className="help">Carica documenti in un fascicolo per ritrovarli qui.</p>}
        </div>}
        {signedIn && attachments.length > 0 && <button className="quiet" type="button" disabled={savingReply || working} onClick={() => void saveToCase()}>Salva allegati in un fascicolo</button>}
        {loadingFile && <p className="help" role="status">Lettura locale degli allegati…</p>}
        {signedIn && attachments.length > 0 && <DocumentConsent checked={documentsApproved} onChange={setDocumentsApproved}/>}
        {signedIn && (prompt.trim() || attachments.length > 0) && <label className="consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)}/><span>Acconsento a inviare a Google Gemini il testo, il contesto, la cronologia pertinente e gli allegati autorizzati{consultation?.previous ? ", compresa la consulenza precedente" : ""}. <a href="https://ai.google.dev/gemini-api/terms" rel="noreferrer" target="_blank">Condizioni del servizio</a>.</span></label>}
        <div className="composer-toolbar">
          <div className="composer-utilities"><button type="button" className="icon-btn" aria-label="Allega documento" onClick={() => fileInput.current?.click()} disabled={loadingFile}><Paperclip size={19}/></button>
            <button type="button" className="icon-btn" aria-label="Usa fotocamera" onClick={() => capture.current?.click()} disabled={loadingFile}><Camera size={19}/></button>
            <button type="button" className="icon-btn mic" aria-label="Detta una domanda" onClick={voice}><Mic size={19}/></button>
            {ready && <AudioNote key={audioSession} add={(files) => void addFiles(files)} fail={setError} disabled={loadingFile || working}/>}
            {signedIn && <button type="button" className="icon-btn" aria-label="Scegli dall’archivio documenti" aria-expanded={libraryPicker} onClick={() => setLibraryPicker(!libraryPicker)}><FolderOpen size={19}/></button>}<span className="tool-divider"/>
            <span className="mode"><select aria-label="Modalità di risposta" value={mode} onChange={(event) => setMode(event.target.value as Mode)}>{modes.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14}/></span>
          </div>
          {working ? <button className="secondary" type="button" onClick={() => {request.current?.abort(); setError("Richiesta annullata.");}}>Annulla richiesta</button> : <button className="send" type="submit" disabled={loadingFile || (signedIn && !online)} aria-label="Invia richiesta"><ArrowUp size={21}/></button>}
        </div>
      </form>
      {status?.hostedDisabled && <p className="notice">Per usare Gemini con la tua chiave, <a href="http://127.0.0.1:3211" target="_blank" rel="noreferrer">apri l’app locale</a> sul computer dove l’hai avviata.</p>}
      <Alert>{error}</Alert>
      {!consultation && <div className="suggestions" aria-label="Esempi di richieste">{examples.map((example) => <button className="chip" key={example} onClick={() => ask(example)}><Sparkles size={13}/>{example}</button>)}</div>}
    </div>
  </section>;

  const home = <>{assistant}<section className="area-section">
    <div className="section-head"><div className="section-label"><LayoutGrid size={18}/><h2>Aree di lavoro</h2></div>
      <div className="filters" aria-label="Filtra aree">{["Tutte","Attività","Strumenti","Risorse"].map((item) => <button key={item} className={filter === item ? "chosen" : ""} onClick={() => setFilter(item)} aria-pressed={filter === item}>{item}</button>)}</div></div>
    <div className="area-grid">{areas.filter((item) => filter === "Tutte" || item.category === filter).map((item) => {
      const Icon = icons[item.icon];
      return <button key={item.title} className="area-card" onClick={() => openArea(item)}><span className="card-icon"><Icon size={20} strokeWidth={1.8}/></span><ChevronRight className="card-arrow" size={16}/><strong>{item.title}</strong><span>{item.description}</span></button>;
    })}</div>
    {scoped.some((item) => item.kind === "Strumento") && <><h2 className="custom-heading">I tuoi strumenti</h2><div className="area-grid">{scoped.filter((item) => item.kind === "Strumento").map((item) => <button className="area-card" key={item.id} onClick={() => launch(item.tool!)}><span className="card-icon"><Calculator size={19}/></span><strong>{item.title}</strong><span>{item.body}</span></button>)}</div></>}
  </section></>;

  const settings = <Section title="Impostazioni" description="Gestisci l’accesso, l’aspetto e la connessione dell’assistente.">
    <div className="box stack"><h2>Sistema AI</h2><div className="result-row"><span>Stato</span><strong>{statusText}</strong></div><div className="result-row"><span>Modello</span><strong>{status?.model ?? "—"}</strong></div>
      {status?.hosted && !status.hostedDisabled && activeKeys?.some((key) => key.state !== "Assente") && <p className="notice">La chiave Gemini è salvata sul server ed è disponibile su tutti i dispositivi con cui accedi a questa app.</p>}
      {!status?.personal && status?.keys.map((key, index) => <div className="result-row" key={index}><span>{["Chiave principale","Riserva 1","Riserva 2"][index]}</span><div><strong>{key.state}</strong>{key.at && <small className="key-date">Ultimo controllo {new Date(key.at).toLocaleString("it-IT")}</small>}</div></div>)}
      {status?.personalAvailable && <>
        <form className="stack" onSubmit={(event) => {event.preventDefault(); void changePersonalKey(event.currentTarget);}}>
          <Field label="Chiave API Gemini personale"><input name="gemini-key" type="password" autoComplete="off" spellCheck={false} minLength={20} maxLength={200} required/></Field>
          <p className="help">La chiave personale vale per questa sessione e ha la precedenza su quelle del server. Con il piano gratuito usa dati sintetici o anonimizzati.</p>
          <div className="actions"><button className="secondary" type="submit" disabled={changingKey || checking || !online}>{status.personal ? "Sostituisci chiave" : "Usa la mia chiave"}</button>
            {status.personal && <button className="secondary" type="button" disabled={changingKey || checking || !online} onClick={() => void changePersonalKey()}>Rimuovi chiave personale</button>}</div>
        </form>
        {status.personal && <div className="result-row"><span>Chiave personale</span><div><strong>{status.personal.state}</strong>{status.personal.at && <small className="key-date">Ultimo controllo {new Date(status.personal.at).toLocaleString("it-IT")}</small>}</div></div>}
      </>}
      {status?.pausedUntil && <p className="notice">Pausa fino alle {new Date(status.pausedUntil).toLocaleTimeString("it-IT")}.</p>}
      {status?.hostedDisabled && <p className="notice">Per usare la tua chiave, avvia CONTABILITÀ AI sul computer e <a href="http://127.0.0.1:3211" target="_blank" rel="noreferrer">apri l’app locale</a>.</p>}
      <Alert>{checkError}</Alert><button className="primary" disabled={!online || checking || changingKey || status?.hostedDisabled} onClick={() => void verify()}>{checking ? "Verifica in corso…" : "Verifica la connessione"}</button>
    </div>
    <div className="box stack"><h2>Aspetto e installazione</h2><div className="actions"><button className="secondary" onClick={() => setDark(!dark)}>{dark ? <Sun size={16}/> : <Moon size={16}/>} {dark ? "Modalità chiara" : "Modalità scura"}</button>
      {install && <button className="secondary" onClick={async () => {await install.prompt(); await install.userChoice; setInstall(null);}}>Installa l’app</button>}</div>
      <p className="help">Se supportato, usa l’opzione di installazione del browser. Su iPhone, apri il menu Condividi di Safari e scegli Aggiungi alla schermata Home.</p>
    </div>
    <div className="box stack"><h2>Accesso e dati locali</h2><p className="help">Profili e archivi sono memorizzati nel browser di questo dispositivo. Usa un profilo browser personale.</p>
      {signedIn ? <div className="actions"><button className="secondary" onClick={() => download("backup-contabilita-ai.json", JSON.stringify({ version: 1, profiles, entries, customSpecialists, stakeholderFavorites }, null, 2), "application/json")}>Esporta dati</button>
        <button className="secondary" onClick={() => backupInput.current?.click()}>Importa backup</button>
        <button className="secondary" onClick={async () => {
          if (!window.confirm("Eliminare profili, consulenze e documenti archiviati in questo browser?")) return;
          try {
            await clearDocuments();
            clearConversation(); setProfiles([]); setEntries([]); setLibrary([]); setSelected(""); setDocumentText(""); setProfileDraft(null);
            setCustomSpecialists([]); setStakeholderFavorites([]); setToast("Dati locali eliminati.");
          } catch { setToast("Non è stato possibile cancellare l’archivio documenti."); }
        }}>Cancella dati locali</button>
        <button className="secondary" onClick={() => void signOut()}><LogOut size={15}/> Esci</button></div> : <button className="primary" onClick={() => {setTarget("settings");setShowLogin(true);}}>Accedi</button>}
    </div>
  </Section>;

  const sectorPanel = <Section title="Settori economici" description="Inquadra documenti, procedure e indicatori del settore in cui lavori.">
    <form className="box form-grid" onSubmit={(event) => {
      event.preventDefault(); if (!newSector.trim()) return;
      if (!signedIn) { setTarget("sectors"); setShowLogin(true); return; }
      const title = newSector.trim(); save({ title, kind: "Settore", body: "Contesto personalizzato per l’assistente." }); setNewSector("");
      ask("Proponi una scheda per il settore " + title + " con procedure, documenti, indicatori e punti normativi da verificare.", "Spiegazione approfondita", title);
    }}><Field label="Nome del settore"><input value={newSector} onChange={(event) => setNewSector(event.target.value)} maxLength={100} required/></Field><button className="primary">Crea nuovo settore</button></form>
    <div className="box stack"><Field label="Cerca un settore"><input type="search" value={sectorSearch} onChange={(event) => setSectorSearch(event.target.value)}/></Field>
      <div className="actions">{[...new Set([...sectors, ...scoped.filter((item) => item.kind === "Settore").map((item) => item.title)])].filter((sector) => normal(sector).includes(normal(sectorSearch))).map((sector) => <button className="chip" key={sector} onClick={() => ask("Fammi una panoramica delle procedure e dei documenti tipici per " + sector + ".", "Spiegazione approfondita", sector)}>{sector}</button>)}</div>
    </div>
  </Section>;

  let content: ReactNode;
  switch (panel) {
    case "settings": content = settings; break;
    case "profiles": content = <Profiles key={profileDraft?.name || "profiles"} profiles={signedIn ? profiles : []} update={(items) => {
      if (!signedIn) return;
      if (selected && items.find((item) => item.id === selected)?.archived) chooseProfile("");
      setProfiles(items);
    }} choose={chooseProfile} draft={profileDraft} ask={() => ask("Crea un profilo operativo a partire da questa descrizione: ", "Definizione profilo")}/>; break;
    case "sources": content = <Sources/>; break;
    case "news": content = <News/>; break;
    case "sectors": content = sectorPanel; break;
    case "calculators": content = <Calculators key={simulator} initial={simulator} save={save} create={() => navigate("custom")}/>; break;
    case "review": content = <Review ask={(value) => ask(value, "Controlla e verifica")}/>; break;
    case "stakeholders": content = signedIn && <Stakeholders key={scope + ":" + (consultation?.caseId ?? "") + ":" + (specialistProposal?.id ?? "")} all={profilesForConsultation} selected={consultation}
      configure={consultDraft} composer={assistant} favorites={stakeholderFavorites}
      toggleFavorite={(id) => setStakeholderFavorites((old) => old.includes(id) ? old.filter((item) => item !== id) : [...old, id])}
      customs={customSpecialists} changeCustoms={(items) => {setCustomSpecialists(items); setSpecialistProposal(null);}} history={scoped.filter((entry) => entry.kind === "Consulenza")}
      proposal={specialistProposal} propose={() => ask("Configura uno specialista per questa esigenza: ", "Configurazione specialista")}
      cases={caseEntries} attachments={attachments} useCase={useCase} resume={resumeConsultation} update={updateEntry} remove={removeEntry}
      reuse={usePrevious} launch={launch} openSources={() => navigate("sources")} openReview={() => navigate("review")} simulation={startSimulation}/>; break;
    case "cases": content = signedIn && <Cases key={scope} scope={scope} records={scoped} selected={caseSelection} choose={setCaseSelection} documents={library} specialists={profilesForConsultation}
      create={createEntry} update={updateEntry} remove={removeEntry} refresh={refreshLibrary} consult={startCase} resume={resumeConsultation}/>; break;
    case "dashboard": content = <Dashboard key={scope + ":" + (dashboardDraft?.id ?? "")} draft={dashboardDraft?.data ?? null} save={save} initial={/comun|pubblic|ente locale/i.test(active?.subject ?? "") ? "Ente pubblico" : /famigli|privat/i.test(active?.subject ?? "") ? "Famiglia" : "Impresa"}/>; break;
    case "documents": content = <Documents key={scope} initial={documentText} save={save} attach={() => fileInput.current?.click()} ask={(value) => ask(value, "Bozza di documento")} online={online}/>; break;
    case "procedures": content = <Procedures key={scope} initial={procedureDraft} items={scoped.filter((item) => item.kind === "Procedura")} save={save} update={updateEntry} remove={removeEntry} ask={() => ask("Crea una procedura pratica con checklist per questa attività: ", "Procedura operativa")}/>; break;
    case "calendar": content = <Calendar key={scope} items={scoped.filter((item) => item.kind === "Scadenza")} save={save} remove={removeEntry}/>; break;
    case "learn": content = <Learn ask={(value) => ask(value, "Formazione")}/>; break;
    case "archive": content = <Archive key={scope} items={scoped} save={save} update={updateEntry} remove={removeEntry} open={(item) => {
      if (item.kind === "Bozza") { setDocumentText(item.body); navigate("documents"); }
      else if (item.kind === "Fascicolo") { setCaseSelection(item.id); navigate("cases"); }
      else if (item.kind === "Consulenza") resumeConsultation(item);
      else if (item.dashboardData) { setDashboardDraft({ id: item.id, data: item.dashboardData }); navigate("dashboard"); }
      else launch(item.tool || "IVA");
    }}/>; break;
    case "custom": content = <Custom key={scope} draft={toolDraft} update={updateEntry} items={scoped.filter((item) => item.kind === "Strumento")} save={save} launch={launch} ask={() => ask("Vorrei uno strumento che mi aiuti a ", "Configurazione strumento")}/>; break;
    default: content = home;
  }
  const sidebar = <><div className="brand"><span className="brand-icon"><BookOpenCheck size={23} strokeWidth={1.7}/></span><span>CONTABILITÀ <b>AI</b><small>Spazio di lavoro</small></span></div>
  <div className="side-nav">
    <p>Workspace</p>{shortcuts.slice(0, 1).map(nav)}
    <p>Strumenti</p>{shortcuts.slice(1, 7).map(nav)}
    <p>Personale</p>{shortcuts.slice(7).map(nav)}
  </div><div className="side-bottom">
    <button className={"nav-link " + (panel === "settings" ? "current" : "")} onClick={() => navigate("settings")}><Settings2 size={19}/> Impostazioni</button>
    <div className="side-profile"><span className="avatar">{(active?.name || "SP").slice(0, 2).toUpperCase()}</span><div><strong>{active?.name || "Spazio personale"}</strong><small>{signedIn ? "Sessione attiva" : "Contabilità AI"}</small></div></div>
  </div></>;

  return <div className="app-shell" data-ready={ready}>
    <a className="skip" href="#main">Vai al contenuto</a>
    {menu && <button className="veil" aria-label="Chiudi menu" onClick={() => setMenu(false)}/>}
    <aside className={"sidebar " + (menu ? "expanded" : "")} aria-label="Navigazione principale">{sidebar}</aside>
    <div className="workspace">
      <header className="topbar">
        <div className="top-left">
          <button className="icon-btn menu-toggle" aria-label="Apri menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu size={22}/></button>
          <span className="mobile-logo">CONTABILITÀ <b>AI</b></span>
          <div className="breadcrumb"><House size={16}/><span>Workspace</span><ChevronRight size={13}/><strong>{panel === "home" ? "Panoramica" : shortcuts.find((item) => item.panel === panel)?.label ?? areas.find((item) => "panel" in item && item.panel === panel)?.title ?? "Impostazioni"}</strong></div>
        </div>
        <div className="top-actions">
          <div className="global-search" onBlur={(event) => {if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false);}}><Search size={16}/><input aria-label="Ricerca globale" type="search" placeholder="Cerca in Contabilità AI" value={query} onFocus={() => setSearchOpen(true)} onChange={(event) => {setQuery(event.target.value); setSearchOpen(true);}} onKeyDown={(event) => { if (event.key === "Escape") setSearchOpen(false); if (event.key === "Enter" && searchResults[0]) openArea(searchResults[0]); }}/>
            {searchOpen && query.trim() && <div className="search-results">{searchResults.length ? searchResults.map((item) => <button key={item.title} onClick={() => openArea(item)}><strong>{item.title}</strong><small>{item.description}</small></button>) : <span>Nessuna area trovata.</span>}</div>}
          </div>
          <button className="icon-btn theme-button" onClick={() => setDark(!dark)} aria-label={dark ? "Passa al tema chiaro" : "Passa al tema scuro"}>{dark ? <Sun size={19}/> : <Moon size={19}/>}</button>
          <button className="icon-btn settings-toggle" onClick={() => navigate("settings")} aria-label="Apri impostazioni"><Settings2 size={19}/></button>
        </div>
      </header>
      <main id="main">
        <div className="context-bar">
          <div className="context-select"><Layers3 size={17}/><select aria-label="Contesto operativo" value={scope} onChange={(event) => event.target.value === "__manage" ? navigate("profiles") : chooseProfile(event.target.value)}>
            <option value="">Contesto automatico</option>{signedIn && profiles.filter((item) => !item.archived).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}<option value="__manage">{signedIn ? "Gestisci profili…" : "Accedi per usare i profili…"}</option>
          </select><ChevronDown size={14}/></div>
          <div className="actions"><button className="status" onClick={() => navigate("settings")}><i className={assistantOnline ? "live" : ""}/>{statusText}</button>{!signedIn && <button className="secondary access-button" onClick={() => {setTarget(null);setShowLogin(true);}}><LockKeyhole size={15}/> Accedi</button>}</div>
        </div>
        {panel !== "home" && <button className="back quiet" onClick={() => navigate("home")}><ArrowLeft size={16}/> Panoramica</button>}
        {content}
        <footer className="footer"><span>CONTABILITÀ AI</span><button className="quiet" onClick={() => navigate("settings")}>Impostazioni e accesso</button></footer>
      </main>
    </div>
    <input ref={fileInput} type="file" hidden accept={documentAccept} multiple onChange={attach}/>
    <input ref={capture} type="file" hidden accept="image/jpeg,image/png" capture="environment" onChange={(event) => void attach(event)}/>
    <input ref={backupInput} type="file" hidden accept=".json,application/json" onChange={(event) => void restoreBackup(event)}/>
    <dialog ref={login} onCancel={() => {setShowLogin(false);setLoginError("");}} className="login">
      <div className="login-head"><span className="card-icon"><LockKeyhole size={19}/></span><button className="icon-btn" aria-label="Chiudi accesso" onClick={() => {setShowLogin(false);setLoginError("");}}><X size={20}/></button></div>
      <h2>Accedi al tuo spazio</h2><p>Inserisci il codice personale per usare Gemini e l’archivio.</p>
      <form className="stack" onSubmit={(event) => void signIn(event)}>
        <Field label="Codice di accesso"><input name="key" type="password" autoComplete="current-password" required maxLength={256}/></Field>
        {access === false && <Alert>L’accesso personale è da configurare sul server.</Alert>}
        <Alert>{loginError}</Alert><button className="primary" type="submit" disabled={!online}>Accedi</button>
      </form>
    </dialog>
    {toast && <div className="toast" role="status"><Check size={18}/>{toast}</div>}
  </div>;
}
