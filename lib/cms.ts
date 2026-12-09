type Field = { value: Uint8Array; end: number };

function field(data: Uint8Array, start: number, tag: number): Field {
  const invalid = () => new Error("Struttura CMS non supportata o danneggiata.");
  if (start + 2 > data.length || data[start] !== tag) throw invalid();
  let cursor = start + 2;
  let length = data[start + 1];
  if (length >= 128) {
    const bytes = length - 128;
    if (bytes < 1 || bytes > 4 || cursor + bytes > data.length || data[cursor] === 0) throw invalid();
    length = 0;
    for (let i = 0; i < bytes; i++) length = length * 256 + data[cursor++];
    if (length < 128) throw invalid();
  }
  const end = cursor + length;
  if (end > data.length) throw invalid();
  return { value: data.subarray(cursor, end), end };
}

function requireOid(field: Field, last: number) {
  const expected = [0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, last];
  if (field.value.length !== expected.length || expected.some((byte, i) => field.value[i] !== byte)) {
    throw new Error("Il P7M non contiene un documento CMS incorporato nel formato previsto.");
  }
}

export function embeddedCmsContent(data: Uint8Array) {
  const outer = field(data, 0, 0x30);
  if (outer.end !== data.length) throw new Error("Il P7M contiene dati aggiuntivi o incompleti.");
  const signedType = field(outer.value, 0, 0x06);
  requireOid(signedType, 2);
  const wrapped = field(outer.value, signedType.end, 0xa0);
  const signed = field(wrapped.value, 0, 0x30);
  const version = field(signed.value, 0, 0x02);
  const algorithms = field(signed.value, version.end, 0x31);
  const content = field(signed.value, algorithms.end, 0x30);
  const contentType = field(content.value, 0, 0x06);
  requireOid(contentType, 1);
  if (contentType.end === content.value.length) throw new Error("Il P7M contiene una firma separata. Carica anche il documento originale.");
  const envelope = field(content.value, contentType.end, 0xa0);
  const payload = field(envelope.value, 0, 0x04);
  if (!payload.value.length || payload.end !== envelope.value.length || envelope.end !== content.value.length) {
    throw new Error("Contenuto CMS vuoto o non leggibile.");
  }
  return payload.value;
}
