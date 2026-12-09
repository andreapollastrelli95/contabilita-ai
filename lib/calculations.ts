import Decimal from "decimal.js";

const D = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_UP });
type N = Decimal;
type Field = [label: string, initial: string];
type Formula = { fields: Field[]; formula: string; note: string; run: (values: N[]) => [string, N][] };

const inputs = {
  amount: ["Importo (€)", "1000"], rate: ["Tasso (%)", "5"], days: ["Giorni", "30"],
  cost: ["Costo (€)", "60"], price: ["Prezzo (€)", "100"],
} satisfies Record<string, Field>;

function divide(a: N, b: N) {
  if (b.lte(0)) throw new Error("Il divisore deve essere maggiore di zero.");
  return a.div(b);
}
const percent = (n: N) => n.div(100);
const money = (n: N) => n.toDecimalPlaces(2);
const template = (fields: Field[], formula: string, note: string, run: Formula["run"]): Formula => ({ fields, formula, note, run });

export const formulas: Record<string, Formula> = {
  "IVA": template([["Imponibile (€)", "1000"], ["Aliquota ipotizzata (%)", "22"]], "IVA = imponibile × aliquota / 100", "L’aliquota è un’ipotesi modificabile. L’imposta viene arrotondata al centesimo.",
    ([net, rate]) => { const tax = money(net.mul(percent(rate))); return [["IVA (€)", tax], ["Totale (€)", money(net).plus(tax)]]; }),
  "Scorporo IVA": template([["Lordo (€)", "1220"], ["Aliquota ipotizzata (%)", "22"]], "Imponibile = lordo / (1 + aliquota / 100)", "L’imponibile viene arrotondato al centesimo. L’IVA è la differenza dal lordo.",
    ([gross, rate]) => { const net = money(divide(gross, percent(rate).plus(1))); return [["Imponibile (€)", net], ["IVA (€)", money(gross).minus(net)]]; }),
  "Ritenuta": template([["Base (€)", "1000"], ["Aliquota ipotizzata (%)", "20"]], "Ritenuta = base × aliquota / 100", "Base e aliquota sono inserite dall’utente.",
    ([base, rate]) => { const withholding = money(base.mul(percent(rate))); return [["Ritenuta (€)", withholding], ["Netto (€)", money(base).minus(withholding)]]; }),
  "Ammortamento lineare": template([["Costo (€)", "10000"], ["Valore residuo (€)", "1000"], ["Anni", "5"]], "Quota annua = (costo − residuo) / anni", "Ipotizza quote costanti e anni interi di utilizzo.",
    ([cost, residual, years]) => { if (!years.isInteger() || residual.gt(cost)) throw new Error("Usa anni interi e un residuo entro il costo."); return [["Quota annua (€)", divide(cost.minus(residual), years)]]; }),
  "Ratei e risconti": template([inputs.amount, ["Giorni di competenza", "30"], ["Giorni totali", "90"]], "Quota = importo × giorni di competenza / giorni totali", "Riparto lineare per giorni. Il trattamento contabile dipende dall’operazione.",
    ([amount, part, total]) => { if (part.gt(total) || !part.isInteger() || !total.isInteger()) throw new Error("Inserisci giorni interi e competenza entro il totale."); const share = money(amount.mul(divide(part, total))); return [["Competenza (€)", share], ["Altri periodi (€)", money(amount).minus(share)]]; }),
  "Interesse semplice": template([inputs.amount, inputs.rate, inputs.days], "Interessi = capitale × tasso / 100 × giorni / 365", "Convenzione di 365 giorni. Commissioni escluse.",
    ([amount, rate, days]) => [["Interessi (€)", amount.mul(percent(rate)).mul(days).div(365)]]),
  "Mutuo e finanziamento": template([["Capitale (€)", "100000"], ["TAN fisso (%)", "4"], ["Rate mensili", "240"]], "Rata = capitale × r / (1 − (1 + r)⁻ⁿ), con r = TAN / 1200", "Ammortamento a rata costante. Spese, assicurazioni e arrotondamenti contrattuali esclusi.",
    ([capital, rate, n]) => { if (!n.isInteger() || n.gt(1200)) throw new Error("Inserisci un numero intero fino a 1200 rate."); const r = rate.div(1200); const payment = r.isZero() ? divide(capital, n) : divide(capital.mul(r), new D(1).minus(r.plus(1).pow(n.neg()))); return [["Rata mensile (€)", payment], ["Interessi totali (€)", payment.mul(n).minus(capital)]]; }),
  "Margine e markup": template([inputs.cost, inputs.price], "Margine % = utile / prezzo × 100 · Markup % = utile / costo × 100", "I valori di ingresso devono avere la stessa base IVA.",
    ([cost, price]) => { const profit = price.minus(cost); return [["Margine (€)", profit], ["Margine (%)", divide(profit, price).mul(100)], ["Markup (%)", divide(profit, cost).mul(100)]]; }),
  "Punto di pareggio": template([["Costi fissi (€)", "10000"], ["Costo variabile unitario (€)", "60"], ["Prezzo unitario (€)", "100"]], "Unità = costi fissi / (prezzo − costo variabile)", "Ipotizza prezzi e costi unitari costanti. Le unità sono arrotondate per eccesso.",
    ([fixed, variable, price]) => [["Unità", divide(fixed, price.minus(variable)).ceil()]]),
  "Flusso di cassa e budget": template([["Saldo iniziale (€)", "2000"], ["Entrate (€)", "5000"], ["Uscite (€)", "2500"]], "Flusso netto = entrate − uscite · Saldo finale = saldo iniziale + flusso netto", "Indica entrate e uscite dello stesso periodo.",
    ([start, income, expenses]) => [["Flusso netto (€)", income.minus(expenses)], ["Saldo finale (€)", start.plus(income).minus(expenses)]]),
  "Costi di produzione": template([["Unità prodotte", "20"], ["Costi fissi (€)", "100"], ["Costo unitario variabile (€)", "8"]], "Costo totale = costi fissi + unità × costo variabile", "Riparto uniforme dei costi fissi sulle unità prodotte.",
    ([units, fixed, variable]) => { const total = fixed.plus(units.mul(variable)); return [["Costo totale (€)", total], ["Costo unitario (€)", divide(total, units)]]; }),
  "Preventivo": template([["Quantità", "10"], ["Prezzo unitario (€)", "25"], ["Sconto (%)", "5"], ["Aliquota IVA ipotizzata (%)", "22"]], "Imponibile = quantità × prezzo × (1 − sconto / 100)", "Il preventivo è una simulazione con IVA inserita dall’utente.",
    ([units, price, discount, rate]) => { if (discount.gt(100)) throw new Error("Lo sconto va da 0 a 100%."); const base = money(units.mul(price).mul(new D(1).minus(percent(discount)))); const vat = money(base.mul(percent(rate))); return [["Imponibile (€)", base], ["IVA (€)", vat], ["Totale (€)", base.plus(vat)]]; }),
  "Valore rimanenze": template([["Unità", "100"], ["Costo unitario (€)", "12"]], "Valore = unità × costo unitario", "Ipotizza un unico costo unitario. Esclude svalutazioni e stratificazione dei costi.",
    ([units, cost]) => [["Valore (€)", units.mul(cost)]]),
};

export function parseNumber(value: string) {
  const n = value.trim().replace(",", ".");
  if (!/^\d{1,12}(\.\d{1,6})?$/.test(n)) throw new Error("Usa importi non negativi e un separatore decimale.");
  return new D(n);
}

export function simulate(name: string, values: string[]) {
  const definition = Object.hasOwn(formulas, name) ? formulas[name] : undefined;
  if (!definition || values.length !== definition.fields.length) throw new Error("Configurazione del simulatore non valida.");
  return definition.run(values.map(parseNumber)).map(([label, amount]) => ({ label, value: money(amount).toFixed(2) }));
}

export type JournalLine = { account: string; debit: string; credit: string };
export function journal(lines: JournalLine[]) {
  let debit = new D(0);
  let credit = new D(0);
  if (lines.length < 2) throw new Error("Inserisci almeno due righe.");
  for (const line of lines) {
    const left = parseNumber(line.debit || "0");
    const right = parseNumber(line.credit || "0");
    if (left.decimalPlaces() > 2 || right.decimalPlaces() > 2) throw new Error("Usa importi al centesimo.");
    if (!line.account.trim() || left.isZero() === right.isZero()) throw new Error("Ogni riga deve avere un conto e un importo in una sola colonna.");
    debit = debit.plus(left);
    credit = credit.plus(right);
  }
  return { debit: debit.toFixed(2), credit: credit.toFixed(2), difference: debit.minus(credit).toFixed(2), balanced: debit.eq(credit) };
}

export const euro = (value: string | number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(Number(value));
