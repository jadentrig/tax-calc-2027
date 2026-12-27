import { computePaycheck, contributionCap401k, contributionCapHsa, yearData } from "./tax-engine.js";
import { dataUrl, formatDollars, formatPct, loadJson, readStore, writeStore } from "./site.js";

const STORE = "taxcalc2027_paycheck";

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
    salary: $("salary").value,
    payFrequency: $("payFrequency").value,
    filingStatus: $("filingStatus").value,
    contribMode: $("contribMode").value,
    contribution401k: $("contribution401k").value,
    hsaCoverage: $("hsaCoverage").value,
    contributionHsa: $("contributionHsa").value,
    hsaAge55: $("hsaAge55").checked,
    ageBand: $("ageBand").value,
    state: $("state").value,
  };
}

function annual401k(salary) {
  const raw = num("contribution401k");
  if ($("contribMode").value === "percent") return salary * (raw / 100);
  return raw;
}

function render(dataset) {
  const input = collect();
  writeStore(STORE, input);
  const salary = num("salary");
  const stateRecord = dataset.states.jurisdictions.find((row) => row.code === input.state) || null;
  const result = computePaycheck(dataset, {
    salary,
    filingStatus: input.filingStatus,
    ageBand: input.ageBand,
    payPeriods: Number(input.payFrequency) || 26,
    contribution401k: annual401k(salary),
    contributionHsa: num("contributionHsa"),
    hsaCoverage: input.hsaCoverage,
    hsaAge55: $("hsaAge55").checked,
    stateRecord,
  });

  const warn = $("paycheckWarn");
  const warnings = [];
  if (result.over401k) warnings.push(`401(k) entry exceeds the ${formatDollars(result.cap401k)} annual cap for this age band and was limited to the cap.`);
  if (result.overHsa) warnings.push(`HSA entry exceeds the ${formatDollars(result.capHsa)} annual cap and was limited to the cap.`);
  warn.hidden = warnings.length === 0;
  warn.textContent = warnings.join(" ");

  $("outTakeHome").textContent = formatDollars(result.takeHome);
  $("outPeriod").textContent = formatDollars(result.perPeriod.takeHome);
  $("outFederal").textContent = formatDollars(result.federal.tax);
  $("outSS").textContent = formatDollars(result.fica.socialSecurity);
  $("outMedicare").textContent = formatDollars(result.fica.medicare + result.fica.additionalMedicare);
  $("out401kCap").textContent = `${formatDollars(result.contrib401k)} / ${formatDollars(result.cap401k)}`;
  $("outHsaCap").textContent = `${formatDollars(result.contribHsa)} / ${formatDollars(result.capHsa)}`;
  $("outMarginal").textContent = formatPct(result.federal.marginalRate);

  if (result.state.available) {
    $("outState").textContent = formatDollars(result.stateTax);
    $("stateNote").textContent = result.state.note || "";
  } else {
    $("outState").textContent = "Not available";
    $("stateNote").textContent = result.state.reason + (result.state.rateLabel ? ` Rate on file: ${result.state.rateLabel}.` : "");
  }

  $("optCurrent").textContent = formatDollars(result.optimizer.currentTakeHome);
  $("optMaxed").textContent = formatDollars(result.optimizer.maxedTakeHome);
  $("optSaved").textContent = formatDollars(result.optimizer.savedPerThousand);
  $("optRoom").textContent = formatDollars(result.optimizer.extraRoom);

  const year = yearData(dataset, 2027);
  $("ficaNote").textContent = `Social Security employee tax is ${formatPct(year.payroll_fica.social_security_employee_rate)} up to ${formatDollars(year.payroll_fica.social_security_wage_base)}. Medicare is ${formatPct(year.payroll_fica.medicare_employee_rate)} on all wages, plus ${formatPct(year.payroll_fica.additional_medicare_rate)} above ${formatDollars(result.fica.additionalMedicareThreshold)} for this filing status. HSA contributions run through payroll are treated as reducing FICA wages; 401(k) deferrals do not.`;
}

loadJson(dataUrl()).then((dataset) => {
  const select = $("state");
  dataset.states.jurisdictions.forEach((row) => {
    const opt = document.createElement("option");
    opt.value = row.code;
    opt.textContent = `${row.name} (${row.code})`;
    select.appendChild(opt);
  });
  fillForm(readStore(STORE, { state: "TX", payFrequency: "26", filingStatus: "single", ageBand: "under50", hsaCoverage: "self", contribMode: "dollars" }));
  const year = yearData(dataset, 2027);
  $("capHint").textContent = `2027 caps from the dataset: 401(k) ${formatDollars(contributionCap401k(year, "under50"))} under 50, ${formatDollars(contributionCap401k(year, "50-59"))} at 50–59 or 64+, ${formatDollars(contributionCap401k(year, "60-63"))} at ages 60–63. HSA ${formatDollars(contributionCapHsa(year, "self", false))} self-only / ${formatDollars(contributionCapHsa(year, "family", false))} family, plus ${formatDollars(year.hsa.catch_up_age_55_plus)} at 55+.`;
  const form = $("paycheckForm");
  form.addEventListener("input", () => render(dataset));
  form.addEventListener("change", () => render(dataset));
  render(dataset);
}).catch((err) => {
  $("paycheckError").hidden = false;
  $("paycheckError").textContent = err.message;
});
