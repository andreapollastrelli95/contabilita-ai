"use client";

import { useEffect, useState } from "react";
import type { Context } from "./contracts";

export type Panel = "home" | "profiles" | "settings" | "calculators" | "review" | "sources" | "sectors" | "dashboard" | "documents" | "procedures" | "calendar" | "learn" | "news" | "archive" | "custom";
export type RecordKind = "Risposta" | "Appunto" | "Procedura" | "Scadenza" | "Bozza" | "Simulazione" | "Settore" | "Strumento" | "Dashboard";
export type Entry = {
  id: string; title: string; body: string; kind: RecordKind; scope: string; date: string;
  steps?: { label: string; done: boolean }[]; due?: string; tag?: string; folder?: string; tool?: string;
};
export type Save = (item: Pick<Entry, "title" | "body" | "kind" | "steps" | "due" | "tag" | "folder" | "tool">) => boolean;

export const emptyProfile: Context = { name: "", subject: "", legal: "", accounting: "", tax: "", sector: "", ateco: "", size: "", year: "", details: "" };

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
