import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, title: string) {
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  const search = page.getByRole("searchbox", { name: "Ricerca globale" });
  await search.fill(title);
  await search.press("Enter");
}
async function signIn(page: Page) {
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Codice di accesso").fill("synthetic-browser-test-access");
  await dialog.getByRole("button", { name: "Accedi" }).click();
  await expect(dialog).toBeHidden();
}

test("homepage, ricerca, calcolo, manifest e navigazione senza rete", async ({ page, context, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Cosa devi fare oggi?" })).toBeVisible();
  expect(await page.locator(".area-card").count()).toBe(18);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await open(page, "Simulatori");
  await page.getByLabel("Imponibile (€)", { exact: true }).fill("100");
  await expect(page.getByText("122,00", { exact: true })).toBeVisible();
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  expect((await request.get(manifest.icons[0].src)).ok()).toBe(true);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(async () => (await (await caches.open("contabilita-shell-v1")).keys()).some((item) => item.url.includes("/_next/static/")))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await open(page, "Simulatori");
  await expect(page.getByRole("heading", { name: "Simulatori" })).toBeVisible();
  await expect(page.getByText("1.220,00", { exact: true })).toBeVisible();
});

test("autenticazione, allegato anonimizzato e contesto inviato con consenso", async ({ page, request }) => {
  expect((await request.get("/api/ai")).status()).toBe(401);
  expect((await request.post("/api/session", { data: { key: "synthetic-browser-test-access" }, headers: { origin: "https://example.net" } })).status()).toBe(403);
  await page.goto("/");
  await signIn(page);
  await page.getByLabel("Contesto operativo").selectOption("__manage");
  await page.getByRole("button", { name: "SRL commerciale", exact: true }).click();
  await page.getByLabel("Anno di riferimento").fill("2026");
  await page.getByRole("button", { name: "Salva profilo" }).click();
  await page.getByRole("button", { name: "Panoramica", exact: true }).last().click();
  await page.locator("input[type=file]").first().setInputFiles({ name: "esempio.txt", mimeType: "text/plain", buffer: Buffer.from("Fattura sintetica, contatto test@example.com") });
  await page.getByRole("button", { name: "Maschera identificativi comuni" }).click();
  await expect(page.getByLabel("Anteprima modificabile del testo")).toHaveValue("Fattura sintetica, contatto [EMAIL]");
  await page.getByRole("button", { name: "Invia richiesta" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Conferma l’invio" })).toBeVisible();
  await page.route("**/api/ai", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const payload = route.request().postDataJSON();
    expect(payload.context.legal).toBe("SRL");
    expect(payload.context.year).toBe("2026");
    expect(payload.documents[0].text).toContain("[EMAIL]");
    expect(payload.consent).toBe(true);
    await route.fulfill({ json: { text: "Risposta sintetica di prova" } });
  });
  await page.getByRole("checkbox", { name: /Acconsento/ }).check();
  await page.getByRole("checkbox", { name: /Confermo che gli allegati/ }).check();
  await page.getByRole("button", { name: "Invia richiesta" }).click();
  await expect(page.getByText("Risposta sintetica di prova")).toBeVisible();
  await page.getByRole("button", { name: "Archivia", exact: true }).click();
  await open(page, "Archivio personale");
  await expect(page.getByRole("button", { name: /Analizza gli allegati/ })).toBeVisible();
  await page.getByLabel("Contesto operativo").selectOption("");
  await expect(page.getByText("Non ci sono elementi per questa ricerca.")).toBeVisible();
});

test("grafico, controllo Dare/Avere ed esportazioni", async ({ page }) => {
  await page.goto("/");
  await signIn(page);
  await open(page, "Controllo di gestione");
  await page.getByLabel("Mese", { exact: true }).fill("2026-01");
  await page.getByLabel("Ricavi (€)", { exact: true }).fill("100");
  await page.getByLabel("Costi (€)", { exact: true }).fill("55");
  await page.getByRole("button", { name: "Salva mese" }).click();
  await expect(page.getByRole("img", { name: /Confronto mensile/ })).toBeVisible();
  await expect(page.getByText("€ 45,00", { exact: true })).toBeVisible();
  if (await page.getByRole("button", { name: "Apri menu" }).isVisible()) await page.getByRole("button", { name: "Apri menu" }).click();
  await page.getByRole("button", { name: "Controlla e verifica", exact: true }).click();
  await page.getByLabel("Conto", { exact: true }).nth(0).fill("Merci");
  await page.getByLabel("Conto", { exact: true }).nth(1).fill("Fornitori");
  await page.getByLabel("Dare (€)", { exact: true }).nth(0).fill("10");
  await page.getByLabel("Avere (€)", { exact: true }).nth(1).fill("10");
  await page.getByRole("button", { name: "Verifica bilanciamento" }).click();
  await expect(page.getByText(/scrittura bilanciata/)).toBeVisible();
  await open(page, "Documenti");
  await page.getByLabel("Testo della bozza").fill("Esempio sintetico");
  for (const [label, name] of [["Word", "bozza.docx"], ["Excel", "bozza.xlsx"], ["CSV", "bozza.csv"]]) {
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: label, exact: true }).click()]);
    expect(download.suggestedFilename()).toBe(name);
  }
});



test("news dalla fonte e accesso alle schede normative", async ({ page }) => {
  await page.route("**/api/news", (route) => route.fulfill({ json: { items: [
    { title: "Atto sintetico di prova", date: "2026-12-09T12:00:00Z", link: "https://www.gazzettaufficiale.it/", description: "Test del feed" },
  ] } }));
  await page.goto("/");
  await open(page, "News e aggiornamenti");
  await expect(page.getByRole("link", { name: /Atto sintetico di prova/ })).toHaveAttribute("href", "https://www.gazzettaufficiale.it/");
  await open(page, "Normativa");
  await page.getByLabel("Cerca una fonte").fill("fatturazione");
  await page.locator("summary").filter({ hasText: "Fatturazione delle operazioni" }).click();
  await expect(page.getByRole("link", { name: "Apri su Normattiva" })).toBeVisible();
});

test("scadenze persistenti, esportazione ICS e ripristino del backup", async ({ page }) => {
  await page.goto("/");
  await signIn(page);
  await open(page, "Scadenze");
  await page.getByLabel("Scadenza", { exact: true }).fill("Adempimento sintetico");
  await page.getByLabel("Data", { exact: true }).fill("2026-12-20");
  await page.getByRole("button", { name: "Aggiungi scadenza" }).click();
  await expect(page.getByText("Adempimento sintetico")).toBeVisible();
  const [ics] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Esporta ICS con promemoria" }).click()]);
  expect(ics.suggestedFilename()).toBe("scadenze.ics");
  await page.getByRole("button", { name: "Impostazioni e accesso" }).click();
  const [backup] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Esporta dati" }).click()]);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Cancella dati locali" }).click();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Importa backup" }).click()]);
  await chooser.setFiles((await backup.path())!);
  await expect(page.getByText("Importati 0 profili e 1 elementi.")).toBeVisible();
  await open(page, "Scadenze");
  await expect(page.getByText("Adempimento sintetico")).toBeVisible();
});



test("studio professionale, selezione del tavolo e consulenza salvata", async ({ page }) => {
  await page.goto("/");
  await signIn(page);
  await open(page, "STAKEHOLDERS");
  await expect(page.getByRole("heading", { name: "STAKEHOLDERS", exact: true })).toBeVisible();
  expect(await page.locator(".stakeholder-card").count()).toBe(24);
  await page.getByRole("button", { name: "Preferito: Commercialista", exact: true }).click();
  await page.getByRole("button", { name: "Preferiti", exact: true }).click();
  expect(await page.locator(".stakeholder-card").count()).toBe(1);
  await page.getByRole("button", { name: "Preferiti", exact: true }).click();
  await page.getByRole("button", { name: "Interlocutori e istituzioni", exact: true }).click();
  expect(await page.locator(".stakeholder-card").count()).toBe(12);
  await page.getByRole("button", { name: "Tavolo tecnico AI", exact: true }).click();
  await page.getByLabel("Caso per la selezione automatica").fill("Assunzione di un dipendente");
  await page.getByRole("button", { name: "Seleziona automaticamente" }).click();
  await expect(page.getByRole("checkbox", { name: "Consulente del lavoro", exact: true })).toBeChecked();
  await page.getByLabel("Modalità del tavolo").selectOption("Contraddittorio");
  const file = (name: string, value: string) => ({ name, mimeType: "text/plain", buffer: Buffer.from(value) });
  await page.locator("input[type=file]").first().setInputFiles([file("contratto.txt", "Contratto di esempio"), file("quadro.txt", "Importi di esempio")]);
  await expect(page.locator(".attachment").getByText("D2 · quadro.txt", { exact: true })).toBeVisible();
  const individual = page.getByRole("group", { name: "Documenti per Consulente del lavoro" });
  await individual.getByRole("checkbox", { name: "D2 · quadro.txt" }).uncheck();
  await page.route("**/api/ai", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const payload = route.request().postDataJSON();
    expect(payload.consultation.type).toBe("Contraddittorio");
    expect(payload.consultation.roles.find((item: { id: string }) => item.id === "lavoro").shared).toEqual(["D1"]);
    expect(payload.documents.map((item: { id: string }) => item.id)).toEqual(["D1","D2"]);
    const diagram = ["```visual", JSON.stringify({ type: "kpi", title: "Indicatore di prova", basis: "Simulazione", points: [{ label: "Costo", value: 250 }] }), "```"].join("\n");
    await route.fulfill({ json: { text: "Relazione sintetica di prova\n\n" + diagram, perspectives: [{ id: "lavoro", name: "Consulente del lavoro", text: "Prospettiva di prova", evidence: ["D1"] }] } });
  });
  await page.getByRole("checkbox", { name: /Acconsento/ }).check();
  await page.getByRole("checkbox", { name: /Confermo che gli allegati/ }).check();
  await page.getByRole("button", { name: "Invia richiesta" }).click();
  await expect(page.getByText("Relazione sintetica di prova")).toBeVisible();
  await expect(page.getByText("Indicatore di prova")).toBeVisible();
  await page.getByRole("button", { name: "Crea fascicolo da risposta", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fascicoli intelligenti" })).toBeVisible();
  await expect(page.getByText("quadro.txt", { exact: true })).toBeVisible();
  await page.reload();
  await open(page, "Fascicoli intelligenti");
  await page.getByRole("button", { name: /Assunzione di un dipendente/ }).click();
  await expect(page.getByText("quadro.txt", { exact: true })).toBeVisible();
  const [backup] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Esporta fascicolo" }).click()]);
  expect(backup.suggestedFilename()).toMatch(/\.zip$/);
});



test("documenti sintetici, fogli multipli, contenuto non valido e rimozione", async ({ page }) => {
  const { default: JSZip } = await import("jszip");
  const word = new JSZip();
  word.file("word/document.xml", '<w:document xmlns:w="urn:test-word"><w:body><w:p><w:r><w:t>Preventivo di prova</w:t></w:r></w:p></w:body></w:document>');
  const sheet = new JSZip();
  sheet.file("xl/worksheets/sheet1.xml", '<worksheet><sheetData><row><c r="A1"><v>12</v></c></row></sheetData></worksheet>');
  sheet.file("xl/worksheets/sheet2.xml", '<worksheet><sheetData><row><c r="B2"><f>4*5</f><v>20</v></c></row></sheetData></worksheet>');
  const sample = await page.context().newPage();
  await sample.setContent("<h1>Caso sintetico</h1><p>Documento PDF di prova.</p>");
  const pdf = await sample.pdf();
  const png = Buffer.from(await sample.evaluate(() => {
    const canvas = document.createElement("canvas");
    (canvas.getContext("2d")!).fillRect(0, 0, 10, 10);
    return canvas.toDataURL("image/png").split(",")[1];
  }), "base64");
  await sample.close();
  await page.goto("/");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  await page.locator("input[type=file]").first().setInputFiles([
    { name: "preventivo.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: await word.generateAsync({ type: "nodebuffer" }) },
    { name: "due-fogli.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: await sheet.generateAsync({ type: "nodebuffer" }) },
    { name: "caso.pdf", mimeType: "application/pdf", buffer: pdf },
    { name: "immagine.png", mimeType: "image/png", buffer: png },
    { name: "fattura.xml", mimeType: "text/xml", buffer: Buffer.from("<FatturaElettronica><ImportoTotaleDocumento>20.00</ImportoTotaleDocumento></FatturaElettronica>") },
    { name: "colonne.csv", mimeType: "text/csv", buffer: Buffer.from("voce;importo\nesempio;20") },
    { name: "danneggiato.png", mimeType: "image/png", buffer: Buffer.from("contenuto non valido") },
  ]);
  await expect(page.getByLabel("Anteprima modificabile del testo").first()).toHaveValue("Preventivo di prova");
  await expect(page.getByLabel("Anteprima modificabile del testo").nth(1)).toHaveValue(/sheet1.xml\nA1=12[\s\S]+sheet2.xml\nB2=20 \[formula: 4\*5\]/);
  await expect(page.getByText("D3 · caso.pdf", { exact: true })).toBeVisible();
  await expect(page.getByText("D4 · immagine.png", { exact: true })).toBeVisible();
  await expect(page.getByText("D5 · fattura.xml", { exact: true })).toBeVisible();
  await expect(page.getByText("D6 · colonne.csv", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: /danneggiato.png/ })).toBeVisible();
  await page.getByRole("button", { name: "Rimuovi allegato caso.pdf" }).click();
  await expect(page.getByText(/· caso.pdf/)).toHaveCount(0);
});



test("estrae l’XML P7M e carica una nota vocale sintetica", async ({ page }) => {
  const part = (tag: number, ...contents: Buffer[]) => {
    const data = Buffer.concat(contents);
    if (data.length >= 128) throw new Error("Fixture CMS troppo grande");
    return Buffer.concat([Buffer.from([tag, data.length]), data]);
  };
  const id = (last: number) => part(6, Buffer.from([42, 134, 72, 134, 247, 13, 1, 7, last]));
  const sample = "<Fattura>Documento sintetico</Fattura>";
  const cms = part(48, id(2), part(160, part(48, part(2, Buffer.from([1])), part(49),
    part(48, id(1), part(160, part(4, Buffer.from(sample)))), part(49))));
  await page.addInitScript(() => {
    // Stub the microphone and encoder boundary. The CI host supplies no reliable audio stream.
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => new MediaStream(),
    });
    class Recorder {
      static isTypeSupported(mime: string) { return mime === "audio/webm"; }
      state = "inactive";
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;
      start() { this.state = "recording"; }
      stop() {
        this.state = "inactive";
        const fixture = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x84, 0x42, 0x86, 0x81, 0x01]);
        this.ondataavailable?.({ data: new Blob([fixture], { type: "audio/webm" }) });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, "MediaRecorder", { value: Recorder });
  });
  await page.goto("/");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  await page.locator("input[type=file]").first().setInputFiles({ name: "fattura.xml.p7m", mimeType: "application/pkcs7-mime", buffer: cms });
  await expect(page.getByLabel("Anteprima modificabile del testo")).toHaveValue(sample);
  await expect(page.getByText(/La validità della firma va controllata/)).toBeVisible();
  await page.getByRole("button", { name: /Registra nota vocale/ }).click();
  await expect(page.getByRole("button", { name: "Termina registrazione vocale" })).toBeVisible();
  await page.getByRole("button", { name: "Termina registrazione vocale" }).click();
  await expect(page.locator(".attachment audio")).toBeVisible();
});
