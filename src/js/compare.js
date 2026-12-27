import { computeFederalTax, yearData } from "./tax-engine.js";
import { dataUrl, formatDollars, formatPct, loadJson, readStore, writeStore } from "./site.js";

const STORE = "taxcalc2027_compare";

function $(id) {
  return document.getElementById(id);
}

function render(dataset) {
  const filingStatus = $("filingStatus").value;
  const grossIncome = Number($("grossIncome").value) || 0;
  writeStore(STORE, { filingStatus, grossIncome: $("grossIncome").value });
  const y2026 = computeFederalTax(dataset, { year: 2026, filingStatus, grossIncome });
  const y2027 = computeFederalTax(dataset, { year: 2027, filingStatus, grossIncome });
  $("tax2026").textContent = formatDollars(y2026.tax);
  $("tax2027").textContent = formatDollars(y2027.tax);
  $("taxDiff").textContent = formatDollars(y2027.tax - y2026.tax);
  $("eff2026").textContent = formatPct(y2026.effectiveRate);
  $("eff2027").textContent = formatPct(y2027.effectiveRate);
  $("std2026").textContent = formatDollars(y2026.standardDeduction);
  $("std2027").textContent = formatDollars(y2027.standardDeduction);
  $("ti2026").textContent = formatDollars(y2026.taxableIncome);
  $("ti2027").textContent = formatDollars(y2027.taxableIncome);
  $("marg2026").textContent = formatPct(y2026.marginalRate);
  $("marg2027").textContent = formatPct(y2027.marginalRate);

  const b2026 = yearData(dataset, 2026).ordinary_brackets[filingStatus];
  const b2027 = yearData(dataset, 2027).ordinary_brackets[filingStatus];
  const body = $("bracketCompareBody");
  body.innerHTML = "";
  for (let i = 0; i < b2027.length; i += 1) {
    const a = b2026[i];
    const b = b2027[i];
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${formatPct(b.rate)}</td><td>${formatDollars(a.taxable_income_over)}</td><td>${a.taxable_income_not_over == null ? "No limit" : formatDollars(a.taxable_income_not_over)}</td><td>${formatDollars(b.taxable_income_over)}</td><td>${b.taxable_income_not_over == null ? "No limit" : formatDollars(b.taxable_income_not_over)}</td>`;
    body.appendChild(tr);
  }
}

loadJson(dataUrl()).then((dataset) => {
  const saved = readStore(STORE, null);
  if (saved) {
    $("filingStatus").value = saved.filingStatus || "single";
    $("grossIncome").value = saved.grossIncome || "";
  }
  const form = $("compareForm");
  form.addEventListener("input", () => render(dataset));
  form.addEventListener("change", () => render(dataset));
  render(dataset);
}).catch((err) => {
  $("compareError").hidden = false;
  $("compareError").textContent = err.message;
});
