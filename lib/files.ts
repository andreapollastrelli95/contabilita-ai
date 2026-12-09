import { documentLimits, type MediaType, type RequestDocument } from "./contracts";
import { mediaSignature } from "./document-safety";
import { embeddedCmsContent } from "./cms";
export { anonymize } from "./document-safety";

export type Attachment = { id: string; name: string; size: number; excerpt?: string; media?: { type: MediaType; data: string }; format: string; original?: File };
const textExtensions = /\.(txt|csv|tsv|xml|json)$/i;
const officeExtensions = /\.(docx|xlsx|xlsm|pptx|odt|ods|odp)$/i;
export const documentAccept = ".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.xlsm,.pptx,.odt,.ods,.odp,.txt,.csv,.tsv,.xml,.json,.p7m,.wav,.webm,.ogg,.m4a";
const mediaByExtension: Partial<Record<string, MediaType>> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  wav: "audio/wav", webm: "audio/webm", ogg: "audio/ogg", m4a: "audio/m4a",
};

export function prepareDocuments(files: Attachment[], selected: Map<string, number>) {
  const documents: RequestDocument[] = [];
  for (const file of files) {
    const index = selected.get(file.id);
    if (index === undefined) continue;
    const id = "D" + (index + 1);
    if (file.media) documents.push({ id, kind: "media", ...file.media });
    else if (file.excerpt?.trim()) documents.push({ id, kind: "text", text: file.excerpt.trim() });
  }
  return documents;
}

function xml(source: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("L’XML contiene dichiarazioni esterne o entità non supportate.");
  const doc = new DOMParser().parseFromString(source, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Il documento XML interno non è leggibile.");
  return doc;
}

async function extractOffice(file: File) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  if (Object.keys(zip.files).length > 1500) throw new Error("Il documento contiene troppe parti interne.");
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
  if (/\.(odt|ods|odp)$/i.test(file.name)) {
    const content = await unpack("content.xml");
    const mime = await unpack("mimetype");
    const expected = ({ odt: "text", ods: "spreadsheet", odp: "presentation" })[file.name.split(".").pop()!.toLowerCase()];
    if (!content || mime.trim() !== "application/vnd.oasis.opendocument." + expected) throw new Error("Formato OpenDocument non riconosciuto.");
    const doc = xml(content);
    if (expected === "spreadsheet") return Array.from(doc.getElementsByTagNameNS("*", "table")).slice(0, 10).map((sheet, index) => {
      const name = sheet.getAttributeNS("urn:oasis:names:tc:opendocument:xmlns:table:1.0", "name") || "Foglio " + (index + 1);
      return name + "\n" + Array.from(sheet.getElementsByTagNameNS("*", "table-row")).slice(0, 300).map((row, i) => (i + 1) + " · " +
        Array.from(row.getElementsByTagNameNS("*", "table-cell")).slice(0, 60).map((cell) => cell.textContent?.trim() || "").join("\t")).join("\n");
    }).join("\n\n");
    return Array.from(doc.getElementsByTagNameNS("urn:oasis:names:tc:opendocument:xmlns:text:1.0", "p"))
      .map((paragraph) => paragraph.textContent).join("\n");
  }
  if (/\.pptx$/i.test(file.name)) {
    const slides = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name)).sort((a, b) => a.localeCompare(b, "it", { numeric: true })).slice(0, 30);
    if (!slides.length) throw new Error("Nessuna diapositiva leggibile.");
    const content = [];
    for (const slide of slides) content.push(slide.split("/").pop() + "\n" + Array.from(xml(await unpack(slide)).getElementsByTagNameNS("*", "t")).map((run) => run.textContent).join("\n"));
    return content.join("\n\n");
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
  if (file.size === 0 || file.size > documentLimits.fileBytes) throw new Error("Scegli un file non vuoto di massimo 1,5 MB.");
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const attachment = { id: crypto.randomUUID(), name: file.name, size: file.size, format: extension.toUpperCase(), original: file };
  if (extension === "p7m") {
    const bytes = embeddedCmsContent(new Uint8Array(await file.arrayBuffer()));
    if (mediaSignature("application/pdf", bytes)) {
      const payload = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const document = await readAttachment(new File([payload], "contenuto.pdf", { type: "application/pdf" }));
      return { ...attachment, format: "P7M · PDF estratto", media: document.media };
    }
    const excerpt = new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim();
    if (!excerpt.startsWith("<")) throw new Error("Contenuto P7M compatibile solo con XML o PDF incorporati.");
    if (excerpt.length > documentLimits.excerpt) throw new Error("L’XML estratto supera 15.000 caratteri. Salva un estratto.");
    xml(excerpt);
    return { ...attachment, format: "P7M · XML estratto", excerpt };
  }
  if (textExtensions.test(file.name) || officeExtensions.test(file.name)) {
    const excerpt = textExtensions.test(file.name) ? await file.text() : await extractOffice(file);
    if (excerpt.includes("\0") || excerpt.includes("\uFFFD")) throw new Error("Il contenuto non è leggibile come testo UTF-8. Riesporta il file.");
    if (extension === "xml") xml(excerpt);
    if (extension === "json") JSON.parse(excerpt);
    if (!excerpt.trim()) throw new Error("Il file non contiene testo leggibile.");
    if (excerpt.length > documentLimits.excerpt) throw new Error("Il testo supera 15.000 caratteri. Salva e carica un estratto.");
    return { ...attachment, excerpt };
  }
  const type = Object.hasOwn(mediaByExtension, extension) ? mediaByExtension[extension] : undefined;
  if (!type) throw new Error("Formato non supportato. Salva una copia come PDF, testo o immagine JPEG/PNG.");
  if (!mediaSignature(type, new Uint8Array(await file.slice(0, 16).arrayBuffer()))) throw new Error("Il contenuto non corrisponde all’estensione del file.");
  if (type === "application/pdf" && /\/Encrypt\b/.test(await file.text())) throw new Error("Il PDF è protetto. Salva una copia leggibile prima di caricarlo.");
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("Lettura del file non riuscita."));
    reader.readAsDataURL(file);
  });
  return { ...attachment, media: { type, data } };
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
