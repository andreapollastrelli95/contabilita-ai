"use client";

import { FileText, X } from "lucide-react";
import { anonymize, type Attachment } from "@/lib/files";
import { documentLimits } from "@/lib/contracts";
import { Field } from "./tools";

export function AttachmentList({ files, change, disabled = false }: { files: Attachment[]; change: (files: Attachment[]) => void; disabled?: boolean }) {
  function edit(id: string, excerpt: string) {
    change(files.map((file) => file.id === id ? { ...file, excerpt } : file));
  }
  return files.map((file, index) => <div className="attachment stack" key={file.id}>
    <div className="actions"><FileText size={17}/><strong>D{index + 1} · {file.name}</strong><small>{file.format} · {Math.ceil(file.size / 1000)} KB</small>
      <button className="icon-btn" type="button" aria-label={"Rimuovi allegato " + file.name} disabled={disabled} onClick={() => change(files.filter((item) => item.id !== file.id))}><X size={16}/></button>
    </div>
    {file.excerpt !== undefined ? <>
      <Field label="Anteprima modificabile del testo"><textarea rows={4} value={file.excerpt} onChange={(event) => edit(file.id, event.target.value)} maxLength={documentLimits.excerpt} disabled={disabled}/></Field>
      <div className="actions"><button className="quiet" type="button" disabled={disabled} onClick={() => edit(file.id, anonymize(file.excerpt!))}>Maschera identificativi comuni</button></div>
      <p className="help">Controlla anche nomi, indirizzi, celle e riferimenti riservati.</p>
    </> : <>
      {file.media?.type.startsWith("image/") && <details><summary>Anteprima immagine</summary>
        {/* This image comes from a validated local upload. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="attachment-preview" src={"data:" + file.media.type + ";base64," + file.media.data} alt={"Anteprima di " + file.name}/>
      </details>}
      {file.media?.type.startsWith("audio/") && <audio controls preload="none" src={"data:" + file.media.type.replace("audio/m4a", "audio/mp4") + ";base64," + file.media.data} aria-label={"Ascolta " + file.name}/>}
      <p className="help">Invia solo una copia sintetica o già anonimizzata, compresi tutti i contenuti visivi.</p>
    </>}
    {file.format.startsWith("P7M") && <p className="help">Contenuto incorporato estratto. La validità della firma va controllata con un verificatore di firme digitali.</p>}
  </div>);
}

export function DocumentConsent({ checked, onChange, disabled }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <label className="consent"><input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)}/>
    <span>Confermo che gli allegati selezionati contengono solo dati sintetici o anonimizzati.</span>
  </label>;
}
