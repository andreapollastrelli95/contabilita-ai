import type { MediaType } from "./contracts";

export type Attachment = { name: string; excerpt?: string; media?: { type: MediaType; data: string } };
const max = 1_500_000;
const textExtensions = /\.(txt|csv|xml)$/i;

function xml(source: string) {
  const doc = new DOMParser().parseFromString(source, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Il documento XML interno non è leggibile.");
  return doc;
}

async function extractOffice(file: File) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  let budget = 1_500_000;
  function unpack(name: string) {
    const entry = zip.file(name);
    if (!entry) return Promise.resolve("");
    return new Promise<string>((resolve, reject) => {
      const blocks: string[] = [];
      type TextStream = ReturnType<typeof zip.generateInternalStream<"string">>;
      const stream = (entry as typeof entry & { internalStream(type: "string"): TextStream }).internalStream("string");
      stream.on("data", (chunk: string) => {
        budget -= chunk.length;
        if (budget < 0) {
          stream.pause();
          reject(new Error("Il documento espanso supera il limite consentito."));
          return;
        }
        blocks.push(chunk);
      }).on("error", reject).on("end", () => resolve(blocks.join(""))).resume();
    });
  }
  if (/\.docx$/i.test(file.name)) {
    const source = await unpack("word/document.xml");
    if (!source) throw new Error("Documento Word incompleto.");
    return Array.from(xml(source).getElementsByTagNameNS("*", "p"))
      .map((paragraph) => Array.from(paragraph.getElementsByTagNameNS("*", "t")).map((run) => run.textContent).join("")).join("\n");
  }
  const names = Object.keys(zip.files).filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name)).slice(0, 10);
  if (!names.length) throw new Error("Nessun foglio leggibile.");
  const shared = await unpack("xl/sharedStrings.xml");
  const strings = shared ? Array.from(xml(shared).getElementsByTagNameNS("*", "si")).map((item) => item.textContent ?? "") : [];
  const sheets: string[] = [];
  for (const name of names) {
    const rows = Array.from(xml(await unpack(name)).getElementsByTagNameNS("*", "row")).map((row) =>
      Array.from(row.getElementsByTagNameNS("*", "c")).map((cell) => {
        const value = cell.getElementsByTagNameNS("*", "v")[0]?.textContent ?? "";
        const formula = cell.getElementsByTagNameNS("*", "f")[0]?.textContent;
        const contents = cell.getAttribute("t") === "s" ? strings[Number(value)] ?? ""
          : cell.getAttribute("t") === "inlineStr" ? cell.getElementsByTagNameNS("*", "is")[0]?.textContent ?? "" : value;
        return (cell.getAttribute("r") ?? "") + "=" + contents + (formula ? " [formula: " + formula + "]" : "");
      }).join("\t"));
    sheets.push(name.split("/").pop() + "\n" + rows.join("\n"));
  }
  return sheets.join("\n\n");
}

export async function readAttachment(file: File): Promise<Attachment> {
  if (file.size === 0 || file.size > max) throw new Error("Scegli un file non vuoto di massimo 1,5 MB.");
  if (textExtensions.test(file.name) || /\.(docx|xlsx)$/i.test(file.name)) {
    const excerpt = textExtensions.test(file.name) ? await file.text() : await extractOffice(file);
    if (!excerpt.trim()) throw new Error("Il file non contiene testo leggibile.");
    if (excerpt.length > 15000) throw new Error("Il testo supera 15.000 caratteri. Salva e carica un estratto.");
    return { name: file.name, excerpt };
  }
  const extension = file.name.split(".").pop()?.toLowerCase();
  const type = extension === "pdf" ? "application/pdf" : extension === "png" ? "image/png" : ["jpeg", "jpg"].includes(extension ?? "") ? "image/jpeg" : null;
  if (!type) throw new Error("Formato non supportato.");
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("Lettura del file non riuscita."));
    reader.readAsDataURL(file);
  });
  return { name: file.name, media: { type, data } };
}

export function anonymize(value: string) {
  return value
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[EMAIL]")
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]){11,30}\b/gi, "[IBAN]")
    .replace(/\b[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]\b/gi, "[CODICE FISCALE]")
    .replace(/\b(?:IT)?\d{11}\b/gi, "[IDENTIFICATIVO]");
}

export function download(name: string, value: BlobPart | Blob, mime = "text/plain;charset=utf-8") {
  const url = URL.createObjectURL(value instanceof Blob ? value : new Blob([value], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const csvCell = (value: string) => '"' + (/^\s*[=+\-@\t\r]/.test(value) ? "'" : "") + value.replaceAll('"', '""') + '"';
const escape = (value: string) => value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export async function exportOffice(value: string, format: "docx" | "xlsx") {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const word = format === "docx";
  const family = word ? "wordprocessingml" : "spreadsheetml";
  const root = word ? "word/document.xml" : "xl/workbook.xml";
  const ns = "http://schemas.openxmlformats.org/";
  zip.file("[Content_Types].xml", '<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/' + root + '" ContentType="application/vnd.openxmlformats-officedocument.' + family + (word ? '.document' : '.sheet') + '.main+xml"/>' + (word ? '' : '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>') + '</Types>');
  zip.file("_rels/.rels", '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + ns + 'officeDocument/2006/relationships/officeDocument" Target="' + root + '"/></Relationships>');
  const lines = value.split(/\r?\n/);
  if (word) {
    zip.file(root, '<w:document xmlns:w="' + ns + family + '/2006/main"><w:body>' + lines.map((line) => '<w:p><w:r><w:t xml:space="preserve">' + escape(line) + '</w:t></w:r></w:p>').join("") + '</w:body></w:document>');
  } else {
    zip.file(root, '<workbook xmlns="' + ns + family + '/2006/main" xmlns:r="' + ns + 'officeDocument/2006/relationships"><sheets><sheet name="Bozza" sheetId="1" r:id="rId1"/></sheets></workbook>');
    zip.file("xl/_rels/workbook.xml.rels", '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + ns + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
    zip.file("xl/worksheets/sheet1.xml", '<worksheet xmlns="' + ns + family + '/2006/main"><sheetData>' + lines.map((line, index) => '<row r="' + (index + 1) + '"><c r="A' + (index + 1) + '" t="inlineStr"><is><t xml:space="preserve">' + escape(line) + '</t></is></c></row>').join("") + '</sheetData></worksheet>');
  }
  download("bozza." + format, await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument." + family + (word ? ".document" : ".sheet") }));
}
