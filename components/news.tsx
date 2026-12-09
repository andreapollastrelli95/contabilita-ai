"use client";

import { useEffect, useState } from "react";
import { Newspaper, RefreshCw } from "lucide-react";
import { italianDate } from "@/lib/local";
import { Alert, Empty, Section } from "./tools";

type Item = { title: string; date: string; link: string; description: string };
export function News() {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      setBusy(true); setError("");
      try {
        const response = await fetch("/api/news", { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setItems(data.items);
      } catch {
        if (!controller.signal.aborted) setError("Aggiornamento non disponibile. Riprova con una connessione attiva.");
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void update();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void update(); }, 600_000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [refresh]);
  return <Section title="News e aggiornamenti" description="Ultimi atti della Serie Generale della Gazzetta Ufficiale.">
    <div className="box stack"><div className="actions">
      <button className="secondary" disabled={busy} onClick={() => setRefresh(refresh + 1)}><RefreshCw size={16}/> {busy ? "Aggiornamento in corso…" : "Aggiorna"}</button>
      <a className="quiet" href="https://www.gazzettaufficiale.it/" target="_blank" rel="noreferrer">Apri la Gazzetta Ufficiale</a>
    </div>
      <Alert>{error}</Alert>
      {items.map((item) => <a className="source-row" key={item.link} href={item.link} target="_blank" rel="noreferrer"><span className="card-icon"><Newspaper size={18}/></span><span>
        <small>{italianDate(item.date)} · Gazzetta Ufficiale</small><strong>{item.title}</strong><small>{item.description}</small>
      </span></a>)}
      {!items.length && !busy && !error && <Empty>Nessun aggiornamento disponibile nel bollettino.</Empty>}
    </div>
  </Section>;
}
