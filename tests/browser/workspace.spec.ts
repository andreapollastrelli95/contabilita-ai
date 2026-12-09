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
  expect(await page.locator(".area-card").count()).toBe(16);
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
    expect(payload.excerpt).toContain("[EMAIL]");
    expect(payload.consent).toBe(true);
    await route.fulfill({ json: { text: "Risposta sintetica di prova" } });
  });
  await page.getByRole("checkbox", { name: /Acconsento/ }).check();
  await page.getByRole("button", { name: "Invia richiesta" }).click();
  await expect(page.getByText("Risposta sintetica di prova")).toBeVisible();
  await page.getByRole("button", { name: "Archivia", exact: true }).click();
  await open(page, "Archivio personale");
  await expect(page.getByRole("button", { name: /Analizza il documento/ })).toBeVisible();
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
