import assert from "node:assert/strict";
import { test } from "node:test";
import { formulas, journal, simulate } from "../lib/calculations";

test("IVA, scorporo e arrotondamento al centesimo", () => {
  assert.deepEqual(simulate("IVA", ["1000", "22"]).map((item) => item.value), ["220.00", "1220.00"]);
  assert.deepEqual(simulate("Scorporo IVA", ["1220", "22"]).map((item) => item.value), ["1000.00", "220.00"]);
  assert.equal(simulate("IVA", ["0,05", "10"])[0].value, "0.01");
});
test("pareggio, mutuo a tasso zero e dati non validi", () => {
  assert.equal(simulate("Punto di pareggio", ["10001", "60", "100"])[0].value, "251.00");
  assert.deepEqual(simulate("Mutuo e finanziamento", ["1200", "0", "12"]).map((item) => item.value), ["100.00", "0.00"]);
  assert.throws(() => simulate("Punto di pareggio", ["10000", "100", "100"]), /divisore/);
  assert.throws(() => simulate("IVA", ["", "22"]));
  assert.throws(() => simulate("constructor", ["10"]));
});
test("tutte le formule funzionano con le rispettive ipotesi iniziali", () => {
  for (const [name, definition] of Object.entries(formulas)) {
    assert.ok(simulate(name, definition.fields.map(([, value]) => value)).length);
  }
});
test("bilanciamento esatto e righe con una sola colonna compilata", () => {
  const lines = [
    { account: "Merci", debit: "0,10", credit: "" },
    { account: "IVA", debit: "0,20", credit: "" },
    { account: "Fornitori", debit: "", credit: "0,30" },
  ];
  assert.equal(journal(lines).balanced, true);
  assert.equal(journal(lines.slice(0, 2)).difference, "0.30");
  assert.throws(() => journal([...lines, { account: "Errore", debit: "1", credit: "1" }]), /sola colonna/);
});
