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
  "Quota annua TFR": template([["Retribuzione utile dell’anno (€)", "27000"]], "Quota teorica lorda = retribuzione utile / 13,5",
    "Art. 2120 c.c. e legge n. 297/1982. Calcolo della sola quota annua teorica sul valore indicato, prima di conguagli, rivalutazioni e imposte.",
    ([base]) => [["Quota teorica lorda (€)", divide(base, new D("13.5"))]]),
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
  "Redditività": template([["Ricavi (€)", "150000"], ["Costi operativi (€)", "110000"], ["Ammortamenti inclusi nei costi (€)", "10000"], ["Capitale investito (€)", "200000"], ["Patrimonio netto (€)", "100000"], ["Risultato netto positivo (€)", "21000"]], "EBIT = ricavi − costi operativi · EBITDA = EBIT + ammortamenti · ROI = EBIT / capitale · ROE = netto / patrimonio · ROS = EBIT / ricavi", "I costi operativi comprendono gli ammortamenti. Usa valori omogenei e patrimonio positivo. Per un risultato netto in perdita serve un calcolo separato.",
    ([revenue, cost, depreciation, capital, equity, net]) => {
      if (depreciation.gt(cost)) throw new Error("Gli ammortamenti devono rientrare nei costi operativi.");
      const ebit = revenue.minus(cost);
      return [["EBIT (€)", ebit], ["EBITDA (€)", ebit.plus(depreciation)], ["ROI (%)", divide(ebit, capital).mul(100)], ["ROE (%)", divide(net, equity).mul(100)], ["ROS (%)", divide(ebit, revenue).mul(100)]];
    }),
  "Costo del personale": template([["Retribuzione lorda (€)", "26000"], ["Oneri del datore (€)", "9000"], ["Accantonamenti (€)", "1900"], ["Altri costi (€)", "1200"], ["Ore del periodo", "1700"]], "Costo = retribuzione + oneri + accantonamenti + altri costi", "Inserisci oneri e accantonamenti già determinati per lo stesso periodo e contratto.",
    ([gross, contributions, accrual, other, hours]) => { const total = gross.plus(contributions).plus(accrual).plus(other); return [["Costo totale (€)", total], ["Costo orario (€)", divide(total, hours)]]; }),
  "Confronto tra regimi": template([["Ricavi comuni (€)", "30000"], ["Costi effettivi comuni (€)", "5000"], ["Imposte e contributi A (€)", "4500"], ["Imposte e contributi B (€)", "5100"]], "Residuo = ricavi − costi effettivi − imposte e contributi", "Inserisci importi già verificati per lo stesso caso. La simulazione non determina aliquote o requisiti di accesso.",
    ([revenue, cost, a, b]) => [["Residuo A (€)", revenue.minus(cost).minus(a)], ["Residuo B (€)", revenue.minus(cost).minus(b)], ["Differenza A − B (€)", b.minus(a)]]),
  "Investimento produttivo": template([["Esborso iniziale (€)", "25000"], ["Flusso netto annuo (€)", "6800"], ["Anni", "5"], ["Tasso di attualizzazione (%)", "6"]], "VAN = somma dei flussi annui attualizzati − esborso iniziale", "Ipotizza flussi positivi costanti incassati a fine anno. Nessun valore terminale.",
    ([cost, cash, years, rate]) => {
      if (!years.isInteger() || years.lt(1) || years.gt(100)) throw new Error("Inserisci da 1 a 100 anni interi.");
      const r = percent(rate);
      const present = r.isZero() ? cash.mul(years) : cash.mul(new D(1).minus(r.plus(1).pow(years.neg()))).div(r);
      return [["Valore attuale dei flussi (€)", present], ["VAN (€)", present.minus(cost)]];
    }),
  "Acquisto o leasing": template([["Costo acquisto (€)", "25000"], ["Anticipo (€)", "3000"], ["Canone mensile (€)", "490"], ["Numero di canoni", "48"], ["Riscatto (€)", "2000"]], "Costo leasing nominale = anticipo + canone × numero di canoni + riscatto", "Confronto nominale che esclude attualizzazione, interessi dell’acquisto, trattamento fiscale e valore residuo.",
    ([purchase, deposit, fee, months, redemption]) => {
      if (!months.isInteger() || months.lt(1)) throw new Error("Inserisci un numero positivo di canoni interi.");
      const lease = deposit.plus(fee.mul(months)).plus(redemption);
      return [["Leasing (€)", lease], ["Leasing − acquisto (€)", lease.minus(purchase)]];
    }),
  "Rendimento immobiliare": template([["Investimento complessivo (€)", "180000"], ["Canoni annui effettivi (€)", "10800"], ["Costi annui (€)", "2300"]], "Rendimento netto operativo = (canoni − costi) / investimento × 100", "Indica i canoni effettivi del periodo. Il rendimento esclude finanziamento e imposte salvo che siano inclusi nei costi.",
    ([investment, rent, cost]) => [["Risultato annuo (€)", rent.minus(cost)], ["Rendimento (%)", divide(rent.minus(cost), investment).mul(100)]]),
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

export function euro(value: string | number) {
  const [whole, cents] = new D(value).toFixed(2).split(".");
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + cents;
}
