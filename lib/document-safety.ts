import type { MediaType } from "./contracts";

export function mediaSignature(type: MediaType, bytes: Uint8Array) {
  function ascii(start: number, header: string) {
    return Array.from(header).every((character, i) => bytes[start + i] === character.charCodeAt(0));
  }
  switch (type) {
    case "application/pdf": return ascii(0, "%PDF-");
    case "image/jpeg": return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case "image/png": return ascii(1, "PNG\r\n\x1a\n") && bytes[0] === 137;
    case "image/webp": return ascii(0, "RIFF") && ascii(8, "WEBP");
  }
}

export function anonymize(value: string) {
  return value
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[EMAIL]")
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]){11,30}\b/gi, "[IBAN]")
    .replace(/\b[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]\b/gi, "[CODICE FISCALE]")
    .replace(/\b(?:IT)?\d{11}\b/gi, "[IDENTIFICATIVO]");
}
