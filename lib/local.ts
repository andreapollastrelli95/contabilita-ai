"use client";

import { useEffect, useState } from "react";
import type { Consultation, Context } from "./contracts";

export type Panel = "home" | "profiles" | "settings" | "calculators" | "review" | "sources" | "sectors" | "dashboard" | "documents" | "procedures" | "calendar" | "learn" | "news" | "archive" | "custom" | "stakeholders" | "cases";
export const caseStates = ["Da analizzare", "In lavorazione", "In attesa di documenti", "Da verificare", "Completato", "Archiviato"] as const;
export type RecordKind = "Risposta" | "Appunto" | "Procedura" | "Scadenza" | "Bozza" | "Simulazione" | "Settore" | "Strumento" | "Dashboard" | "Fascicolo" | "Consulenza";
export type Entry = {
  id: string; title: string; body: string; kind: RecordKind; scope: string; date: string;
  steps?: { label: string; done: boolean }[]; due?: string; tag?: string; folder?: string; tool?: string;
  caseId?: string; documentIds?: string[]; stakeholders?: string[]; question?: string;
  consultationType?: Consultation["type"]; state?: typeof caseStates[number]; favorite?: boolean;
};
export type EntryDraft = Omit<Entry, "id" | "scope" | "date">;
export type Save = (item: EntryDraft) => boolean;

export const emptyProfile: Context = { name: "", subject: "", legal: "", accounting: "", tax: "", sector: "", ateco: "", size: "", year: "", territory: "", details: "" };

export function useLocal<T>(name: string, initial: T) {
  const [value, setValue] = useState(initial);
  const [ready, setReady] = useState(false);
  const key = "contabilita:v1:" + name;
  useEffect(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored) setValue(JSON.parse(stored) as T);
    } catch {
      // Invalid or unavailable local storage does not prevent use of the app.
    }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      window.dispatchEvent(new Event("contabilita-storage-error"));
    }
  }, [key, ready, value]);
  return [value, setValue] as const;
}

export const dateLocal = (now = new Date()) => [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
export const italianDate = (date: string) => date ? new Date(date.length === 10 ? date + "T12:00:00" : date).toLocaleDateString("it-IT", { dateStyle: "medium" }) : "";
