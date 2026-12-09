"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Square } from "lucide-react";
import { documentLimits } from "@/lib/contracts";

const formats = [["audio/webm", "webm"], ["audio/ogg", "ogg"], ["audio/mp4", "m4a"]] as const;

export function AudioNote({ disabled, add, fail }: { disabled: boolean; add: (files: File[]) => void; fail: (message: string) => void }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const attempt = useRef(0);
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  useEffect(() => () => { attempt.current++; cleanup.current?.(); }, []);
  if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;

  async function toggle() {
    if (recorder.current?.state === "recording") { recorder.current.stop(); return; }
    const format = formats.find(([mime]) => MediaRecorder.isTypeSupported(mime));
    if (!format) { fail("Il browser non supporta la registrazione nei formati compatibili."); return; }
    const token = ++attempt.current;
    setLoading(true);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token !== attempt.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      const media = new MediaRecorder(stream, { mimeType: format[0], audioBitsPerSecond: 48000 });
      recorder.current = media;
      const parts: Blob[] = [];
      let size = 0;
      const timer = setTimeout(() => { if (media.state === "recording") media.stop(); }, 20_000);
      cleanup.current = () => {
        clearTimeout(timer);
        stream?.getTracks().forEach((track) => track.stop());
        if (media.state === "recording") media.stop();
      };
      media.ondataavailable = ({ data }) => {
        parts.push(data); size += data.size;
        if (size > documentLimits.fileBytes && media.state === "recording") media.stop();
      };
      media.onstop = () => {
        cleanup.current?.(); cleanup.current = null; recorder.current = null;
        if (token !== attempt.current) return;
        setRecording(false);
        if (!size) { fail("La registrazione è vuota."); return; }
        if (size > documentLimits.fileBytes) { fail("La nota vocale supera 1,5 MB. Prova con una registrazione più breve."); return; }
        add([new File(parts, "Nota vocale." + format[1], { type: format[0] })]);
      };
      media.onerror = () => {
        if (token === attempt.current) { attempt.current++; setRecording(false); setLoading(false); fail("Registrazione non disponibile."); }
        cleanup.current?.();
      };
      media.start(500); setRecording(true);
    } catch {
      cleanup.current?.(); stream?.getTracks().forEach((track) => track.stop());
      if (token === attempt.current) fail("Accesso al microfono non disponibile. Controlla le autorizzazioni del browser.");
    } finally { if (token === attempt.current) setLoading(false); }
  }
  return <button className="icon-btn" type="button" disabled={loading || (disabled && !recording)}
    aria-label={recording ? "Termina registrazione vocale" : "Registra nota vocale, massimo 20 secondi"} aria-pressed={recording} onClick={() => void toggle()}>
    {recording ? <Square size={17}/> : <AudioLines size={18}/>}
  </button>;
}
