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
    case "audio/wav": return ascii(0, "RIFF") && ascii(8, "WAVE");
    case "audio/webm": return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    case "audio/ogg": return ascii(0, "OggS");
    case "audio/m4a": return ascii(4, "ftyp");
  }
}

export function anonymize(value: string) {
  return value
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[EMAIL]")
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]){11,30}\b/gi, "[IBAN]")
    .replace(/\b[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]\b/gi, "[CODICE FISCALE]")
    .replace(/\b(?:IT)?\d{11}\b/gi, "[IDENTIFICATIVO]");
}
