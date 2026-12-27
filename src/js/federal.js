import { computeFederalTax, yearData } from "./tax-engine.js";
import { dataUrl, formatDollars, formatPct, loadJson, readStore, writeStore } from "./site.js";

const STORE = "taxcalc2027_federal";

function $(id) {
  return document.getElementById(id);
}

function num(id) {
  return Number($(id).value) || 0;
}

function fillForm(saved) {
  if (!saved) return;
  Object.entries(saved).forEach(([key, value]) => {
    const el = $(key);
    if (!el) return;
    if (el.type === "checkbox") el.checked = Boolean(value);
    else el.value = value;
  });
}

function collect() {
  return {
    filingStatus: $("filingStatus").value,
    grossIncome: $("grossIncome").value,
    adjustments: $("adjustments").value,
    itemized: $("itemized").value,
    age65Count: $("age65Count").value,
    blindCount: $("blindCount").value,
    preferentialIncome: $("preferentialIncome").value,
    applySeniorDeduction: $("applySeniorDeduction").checked,
  };
}

function render(dataset) {
  const input = collect();
  writeStore(STORE, input);
  const result = computeFederalTax(dataset, {
    year: 2027,
    filingStatus: input.filingStatus,
    grossIncome: num("grossIncome"),
    adjustments: num("adjustments"),
    itemized: num("itemized"),
    age65Count: num("age65Count"),
    blindCount: num("blindCount"),
    preferentialIncome: num("preferentialIncome"),
    applySeniorDeduction: $("applySeniorDeduction").checked,
  });

  $("outTax").textContent = formatDollars(result.tax);
  $("outMarginal").textContent = formatPct(result.marginalRate);
  $("outEffective").textContent = formatPct(result.effectiveRate);
  $("outTaxable").textContent = formatDollars(result.taxableIncome);
  $("outDeduction").textContent = `${formatDollars(result.deductionUsed)} (${result.deductionKind})`;
  $("outStd").textContent = formatDollars(result.standardDeduction);

  const senior = result.seniorDeduction;
  const seniorNote = $("seniorNote");
  if ($("applySeniorDeduction").checked) {
    if (senior.phaseoutApplies) {
      seniorNote.hidden = false;
      seniorNote.textContent = `MAGI proxy ${formatDollars(result.magiProxy)} is over the ${formatDollars(senior.phaseoutStart)} senior-deduction phase-out start. The reduced amount is not computed because the phase-out formula is not in the verified dataset. This result does not subtract the senior deduction.`;
    } else if (senior.amount) {
      seniorNote.hidden = false;
      seniorNote.textContent = `Senior deduction applied: ${formatDollars(senior.amount)} (${senior.eligiblePeople} eligible ${senior.eligiblePeople === 1 ? "person" : "people"}). This is separate from the additional standard deduction for age 65+.`;
    } else {
      seniorNote.hidden = false;
      seniorNote.textContent = "The senior deduction applies only when age 65+ count is at least 1.";
    }
  } else {
    seniorNote.hidden = true;
  }

  const body = $("breakdownBody");
  body.innerHTML = "";
  result.breakdown.forEach((row) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${formatPct(row.rate)}</td><td>${formatDollars(row.incomeInBracket)}</td><td>${formatDollars(row.tax)}</td>`;
    body.appendChild(tr);
  });
  result.preferentialSlices.forEach((row) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${row.label}</td><td>${formatDollars(row.income)}</td><td>${formatDollars(row.tax)}</td>`;
    body.appendChild(tr);
  });
  if (!result.breakdown.length && !result.preferentialSlices.length) {
    body.innerHTML = `<tr><td colspan="3">No taxable income after deductions.</td></tr>`;
  }

  const year = yearData(dataset, 2027);
  $("limitNote").textContent = `Credits (CTC up to ${formatDollars(year.child_tax_credit.maximum_per_child)} per child, EITC), AMT, the 3.8% Net Investment Income Tax, and state tax are not included.`;
}

loadJson(dataUrl()).then((dataset) => {
  fillForm(readStore(STORE, null));
  const form = $("federalForm");
  form.addEventListener("input", () => render(dataset));
  form.addEventListener("change", () => render(dataset));
  render(dataset);
}).catch((err) => {
  $("federalError").hidden = false;
  $("federalError").textContent = err.message;
});
