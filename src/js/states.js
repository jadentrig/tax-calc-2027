import { rateLabel } from "./tax-engine.js";
import { dataUrl, loadJson } from "./site.js";

function $(id) {
  return document.getElementById(id);
}

function changedIn2027(state) {
  const text = `${state.scheduled_or_recent_changes || ""} ${state.rates_tax_year}`.toLowerCase();
  if (state.rates_tax_year === 2027 && state.type !== "none") return true;
  return /2027/.test(text) && !/no 2027 change/.test(text);
}

function confidenceLabel(state) {
  if (state.confidence === "2027_conditional") return "2027 rate depends on a revenue trigger";
  if (state.confidence === "verified_secondary") return "Verified secondary sources";
  return state.confidence || "";
}

function renderDetail(state, sources) {
  const panel = $("stateDetail");
  if (!state) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  const sourceLinks = (state.source_ids || [])
    .map((id) => sources[id] ? `<a href="${sources[id]}" rel="noopener noreferrer">${id}</a>` : id)
    .join(", ");
  const trigger = ["GA", "SC", "MI"].includes(state.code)
    ? `<p class="warn">2027 rate depends on a revenue trigger. ${state.scheduled_or_recent_changes}</p>`
    : "";
  const colorado = state.code === "CO"
    ? `<p class="warn">Colorado’s 2027 graduated brackets come from voter-approved Amendment 87. A legal challenge was reported pending.</p>`
    : "";
  panel.innerHTML = `
    <h2>${state.name}</h2>
    ${trigger}${colorado}
    <dl class="detail-grid">
      <div><dt>Type</dt><dd>${state.type}</dd></div>
      <div><dt>Rate or range</dt><dd>${rateLabel(state)}</dd></div>
      <div><dt>Rates tax year</dt><dd>${state.rates_tax_year}</dd></div>
      <div><dt>Confidence</dt><dd>${confidenceLabel(state)}</dd></div>
    </dl>
    <p><strong>Deduction / exemption summary.</strong> ${state.deduction_exemption_summary}</p>
    <p><strong>2027 changes.</strong> ${state.scheduled_or_recent_changes}</p>
    ${state.notes ? `<p><strong>Notes.</strong> ${state.notes}</p>` : ""}
    <p><strong>Sources.</strong> ${sourceLinks}</p>
  `;
}

function renderTable(dataset) {
  const q = $("stateSearch").value.trim().toLowerCase();
  const filter = $("stateFilter").value;
  const sort = $("stateSort").value;
  let rows = dataset.states.jurisdictions.slice();
  if (q) {
    rows = rows.filter((row) => `${row.name} ${row.code}`.toLowerCase().includes(q));
  }
  if (filter === "none" || filter === "flat" || filter === "progressive") {
    rows = rows.filter((row) => row.type === filter);
  } else if (filter === "changed") {
    rows = rows.filter(changedIn2027);
  }
  rows.sort((a, b) => {
    if (sort === "rate") {
      const ar = a.rates.rate ?? a.rates.max_rate ?? a.rates.top_rate_with_surtax ?? 0;
      const br = b.rates.rate ?? b.rates.max_rate ?? b.rates.top_rate_with_surtax ?? 0;
      return br - ar;
    }
    if (sort === "year") return b.rates_tax_year - a.rates_tax_year || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });

  const body = $("stateBody");
  body.innerHTML = "";
  rows.forEach((state) => {
    const tr = document.createElement("tr");
    tr.tabIndex = 0;
    tr.dataset.code = state.code;
    const trigger = state.confidence === "2027_conditional" ? " · trigger" : "";
    tr.innerHTML = `<td>${state.name}</td><td>${state.type}</td><td>${rateLabel(state)}</td><td>${state.rates_tax_year}${trigger}</td><td>${state.deduction_exemption_summary}</td><td>${state.scheduled_or_recent_changes}</td>`;
    tr.addEventListener("click", () => renderDetail(state, dataset.sources));
    tr.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        renderDetail(state, dataset.sources);
      }
    });
    body.appendChild(tr);
  });
  $("stateCount").textContent = rows.length === 1 ? "1 jurisdiction shown" : `${rows.length} jurisdictions shown`;
}

loadJson(dataUrl()).then((dataset) => {
  $("stateSearch").addEventListener("input", () => renderTable(dataset));
  $("stateFilter").addEventListener("change", () => renderTable(dataset));
  $("stateSort").addEventListener("change", () => renderTable(dataset));
  renderTable(dataset);
}).catch((err) => {
  $("stateError").hidden = false;
  $("stateError").textContent = err.message;
});
