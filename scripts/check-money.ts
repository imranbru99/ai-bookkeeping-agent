import { invoiceTotals, formatMoney, lineTotalCents, reconcileStatus } from "../src/lib/money";
import { parseDollarsToCents, parsePercentToBps, parseQtyToHundredths } from "../src/lib/parse";
import { matchCategory } from "../src/lib/categorize";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

assert(lineTotalCents(250, 12000) === 30000, "2.50 x $120.00 should be $300.00");
assert(lineTotalCents(350, 15000) === 52500, "3.50 x $150.00 should be $525.00");
assert(lineTotalCents(225, 22000) === 49500, "2.25 x $220.00 should be $495.00");
assert(lineTotalCents(800, 9500) === 76000, "8 x $95.00 should be $760.00");

const taxed = invoiceTotals([{ qtyHundredths: 100, unitAmountCents: 240000 }], 800);
assert(taxed.subtotalCents === 240000, "retainer subtotal");
assert(taxed.taxCents === 19200, "8% of $2,400.00 is $192.00");
assert(taxed.totalCents === 259200, "retainer total");

const workshop = invoiceTotals(
  [
    { qtyHundredths: 100, unitAmountCents: 180000 },
    { qtyHundredths: 350, unitAmountCents: 15000 },
  ],
  0,
);
assert(workshop.totalCents === 232500, "workshop total");

assert(parseDollarsToCents("59.99") === 5999, "59.99 dollars");
assert(parseDollarsToCents("1,000,000.00") === 100000000, "max dollars");
assert(parseDollarsToCents("1000000.01") === null, "over max");
assert(parseQtyToHundredths("3.50") === 350, "qty");
assert(parseQtyToHundredths("0") === null, "zero qty");
assert(parsePercentToBps("8.5") === 850, "8.5 percent");
assert(parsePercentToBps("100") === 10000, "100 percent");
assert(formatMoney(156626) === "$1,566.26", "format money");
assert(formatMoney(-50) === "-$0.50", "negative money");
assert(reconcileStatus("sent", 259200, 100000) === "partial", "partial status");
assert(reconcileStatus("sent", 76000, 76000) === "paid", "paid status");
assert(reconcileStatus("draft", 100, 0) === "draft", "draft stays draft");

const match = matchCategory("Corner Cafe lunch", [
  { id: "u", name: "Uncategorized", keywords: "" },
  { id: "m", name: "Meals", keywords: "cafe,lunch" },
  { id: "s", name: "Software", keywords: "adobe" },
]);
assert(match?.name === "Meals" && match.keyword === "lunch", "longest keyword wins");

console.log("Money checks passed.");
