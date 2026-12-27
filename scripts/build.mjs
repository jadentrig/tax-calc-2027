import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const out = join(root, "out");
const dataset = JSON.parse(await readFile(join(src, "data/tax-2027-data.json"), "utf8"));
const y2027 = dataset.federal.tax_year_2027;
const y2026 = dataset.federal.tax_year_2026_baseline;
const origin = "https://jadentrig.github.io/tax-calc-2027";
const indexKey = "1e08535d91e48de9ac4049a07dd5f76f";

const pages = [
  { path: "", key: "home", title: "2027 US Tax Bracket, 401(k) & Paycheck Calculator Hub", description: "Free 2027 federal tax bracket calculator, paycheck take-home estimator, 2026 vs 2027 comparison, and 50-state income tax lookup using verified IRS and SSA figures." },
  { path: "federal-bracket-calculator", key: "federal-bracket-calculator", title: "2027 Federal Tax Bracket & Effective Rate Calculator", description: "Estimate 2027 federal income tax, marginal bracket, and effective rate for Single, MFJ, MFS, and HOH, with standard or itemized deductions." },
  { path: "paycheck-calculator", key: "paycheck-calculator", title: "2027 Paycheck Take-Home & 401(k)/HSA Optimizer", description: "Estimate 2027 take-home pay after federal income tax, Social Security, Medicare, 401(k), and HSA contributions." },
  { path: "2026-vs-2027", key: "2026-vs-2027", title: "2026 vs 2027 Tax Change Comparison", description: "Compare 2026 and 2027 federal brackets, standard deductions, retirement limits, and tax on the same income." },
  { path: "state-income-tax", key: "state-income-tax", title: "50-State + DC Income Tax Lookup", description: "Search 2026 and 2027 state income tax types, rates, and notes for all 50 states and DC, including GA, SC, MI, and CO caveats." },
  { path: "brackets-2027", key: "brackets-2027", title: "2027 Federal Tax Brackets for All Filing Statuses", description: "Static 2027 ordinary income tax bracket tables for Single, Married Filing Jointly, Married Filing Separately, and Head of Household." },
  { path: "standard-deduction-2027", key: "standard-deduction-2027", title: "2027 Standard Deduction, Aged/Blind Addition, and Senior Deduction", description: "2027 standard deduction amounts, additional aged or blind amounts, and the separate senior deduction with MAGI phase-out starts." },
  { path: "retirement-limits-2027", key: "retirement-limits-2027", title: "2027 401(k), IRA, and HSA Contribution Limits", description: "Verified 2027 401(k), IRA, SIMPLE, and HSA contribution limits, including age 50 and 60–63 catch-up amounts." },
  { path: "sources", key: "sources", title: "Sources for 2027 Tax Figures", description: "Primary IRS, SSA, and state-rate sources used for the 2027 tax calculator hub, verified December 26, 2026." },
  { path: "about", key: "about", title: "About the 2027 Tax Calculator Hub", description: "Who runs this site, how 2027 tax figures are checked against IRS and SSA documents, and why the tools are educational estimates." },
  { path: "privacy", key: "privacy", title: "Privacy Policy", description: "Privacy policy for the 2027 tax calculator hub, including localStorage, the Abacus page-view counter, and advertising cookie disclosures." },
  { path: "disclosure", key: "disclosure", title: "Affiliate and Advertising Disclosure", description: "Affiliate disclosure for the 2027 tax calculator hub. Affiliate links are off, and any future commission links will be labeled here." },
  { path: "contact", key: "contact", title: "Contact", description: "Contact the 2027 tax calculator hub through the public GitHub issue tracker. No email address or phone number is published." },
];

function money(n) {
  return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}
function moneyCents(n) {
  return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function pct(rate) {
  const n = Number(rate) * 100;
  return `${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}%`;
}
function prefix(path) {
  return path ? "../" : "./";
}
function href(from, to) {
  const pre = prefix(from);
  if (!to) return pre === "./" ? "./" : "../";
  return `${pre}${to}/`;
}
function asset(from, file) {
  return `${prefix(from)}${file}`;
}

function nav(from, current) {
  const items = [
    ["", "Home"],
    ["federal-bracket-calculator", "Brackets"],
    ["paycheck-calculator", "Paycheck"],
    ["2026-vs-2027", "2026 vs 2027"],
    ["state-income-tax", "States"],
    ["brackets-2027", "Tables"],
  ];
  return items.map(([path, label]) => {
    const currentAttr = current === path ? ' aria-current="page"' : "";
    return `<a href="${href(from, path)}"${currentAttr}>${label}</a>`;
  }).join("\n        ");
}

function layout(page, body, extraHead = "") {
  const canonical = page.path ? `${origin}/${page.path}/` : `${origin}/`;
  const robots = page.noindex ? "noindex, follow" : "index, follow";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${page.title}</title>
  <meta name="description" content="${page.description}">
  <meta name="robots" content="${robots}">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="${asset(page.path, "favicon.svg")}" type="image/svg+xml">
  <link rel="stylesheet" href="${asset(page.path, "css/site.css")}">
  <meta property="og:title" content="${page.title}">
  <meta property="og:description" content="${page.description}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_US">
  ${extraHead}
</head>
<body data-data-url="${asset(page.path, "data/tax-2027-data.json")}">
  <a class="skip" href="#content">Skip to content</a>
  <header class="site-header">
    <div class="wrap">
      <a class="brand" href="${href(page.path, "")}">
        <svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#0f2438"/><rect x="12" y="14" width="40" height="8" rx="2" fill="#e8c27a"/><rect x="12" y="28" width="28" height="8" rx="2" fill="#d7dee6"/><rect x="12" y="42" width="34" height="8" rx="2" fill="#7dcea0"/></svg>
        <span>2027 Tax Calculator Hub<small>Federal brackets, paychecks, states</small></span>
      </a>
      <button class="nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="site-nav">Menu</button>
      <nav class="nav" id="site-nav" data-nav aria-label="Site">
        ${nav(page.path, page.path)}
      </nav>
    </div>
  </header>
  <main id="content">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div>
        <h2>2027 Tax Calculator Hub</h2>
        <p class="disclaimer">Estimates for education only, not tax advice. Figures verified December 26, 2026 against IRS and SSA sources. <a href="${href(page.path, "sources")}">Sources</a></p>
      </div>
      <div>
        <h2>Reference</h2>
        <ul>
          <li><a href="${href(page.path, "brackets-2027")}">2027 brackets</a></li>
          <li><a href="${href(page.path, "standard-deduction-2027")}">Standard deduction</a></li>
          <li><a href="${href(page.path, "retirement-limits-2027")}">Retirement limits</a></li>
          <li><a href="${href(page.path, "sources")}">Sources</a></li>
        </ul>
      </div>
      <div>
        <h2>Site</h2>
        <ul>
          <li><a href="${href(page.path, "about")}">About</a></li>
          <li><a href="${href(page.path, "privacy")}">Privacy</a></li>
          <li><a href="${href(page.path, "disclosure")}">Disclosure</a></li>
          <li><a href="${href(page.path, "contact")}">Contact</a></li>
        </ul>
      </div>
    </div>
  </footer>
  <script type="module" src="${asset(page.path, "js/config.js")}"></script>
  <script type="module" src="${asset(page.path, "js/site.js")}"></script>
  <script type="module" src="${asset(page.path, "js/analytics.js")}"></script>
  ${page.script ? `<script type="module" src="${asset(page.path, page.script)}"></script>` : ""}
</body>
</html>
`;
}

function verifiedLine(path) {
  return `<p class="verified">Figures verified December 26, 2026 against IRS/SSA sources. <a href="${href(path, "sources")}">See sources</a>.</p>`;
}

function bracketTable(status, rows) {
  const body = rows.map((row) => `<tr><td>${pct(row.rate)}</td><td>${money(row.taxable_income_over)}</td><td>${row.taxable_income_not_over == null ? "No limit" : money(row.taxable_income_not_over)}</td><td>${moneyCents(row.base_tax)}</td></tr>`).join("");
  return `<h2>${status}</h2><div class="table-wrap"><table><thead><tr><th>Rate</th><th>Taxable income over</th><th>Not over</th><th>Base tax</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function homeBody() {
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      { "@type": "Question", name: "Are these 2027 tax figures official?", acceptedAnswer: { "@type": "Answer", text: "Federal figures on this site were read from IRS and SSA primary documents and verified on December 26, 2026. The tools are educational estimates, not tax advice." } },
      { "@type": "Question", name: "Does the paycheck calculator match my withholding?", acceptedAnswer: { "@type": "Answer", text: "No. The paycheck tool estimates annual liability. Actual withholding follows Publication 15-T for 2027 and the Form W-4, so a paycheck can differ from the annual estimate." } },
    ],
  };
  return {
    extra: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", name: "2027 Tax Calculator Hub", url: `${origin}/` },
        faq,
      ],
    })}</script>`,
    html: `
    <section class="wrap hero">
      <h1>2027 US Tax Bracket, 401(k) &amp; Paycheck Calculator Hub</h1>
      <p class="lede">Estimate 2027 federal income tax, paycheck take-home, and year-to-year changes with figures taken from the verified IRS and SSA dataset. All math runs in your browser.</p>
      ${verifiedLine("")}
    </section>
    <section class="wrap stats">
      <div class="stat"><strong>${money(y2027.standard_deduction.single)}</strong><span>2027 standard deduction, single</span></div>
      <div class="stat"><strong>${money(y2027.standard_deduction.mfj)}</strong><span>2027 standard deduction, married filing jointly</span></div>
      <div class="stat"><strong>${money(y2027.retirement.elective_deferral_401k_403b_457_tsp)}</strong><span>2027 401(k) elective deferral</span></div>
      <div class="stat"><strong>${money(y2027.payroll_fica.social_security_wage_base)}</strong><span>2027 Social Security wage base</span></div>
    </section>
    <section class="wrap tool-grid">
      <article class="card"><h2>Federal bracket calculator</h2><p>Taxable income, marginal vs effective rate, and a bracket-by-bracket breakdown for all four filing statuses.</p><p><a class="btn" href="${href("", "federal-bracket-calculator")}">Open calculator</a></p></article>
      <article class="card"><h2>Paycheck &amp; 401(k)/HSA optimizer</h2><p>Take-home after federal tax, FICA, and capped 401(k) and HSA contributions, with a descriptive optimizer panel.</p><p><a class="btn" href="${href("", "paycheck-calculator")}">Open paycheck tool</a></p></article>
      <article class="card"><h2>2026 vs 2027 comparison</h2><p>Side-by-side brackets, deductions, limits, and tax on the same income.</p><p><a class="btn" href="${href("", "2026-vs-2027")}">Compare years</a></p></article>
      <article class="card"><h2>50-state + DC lookup</h2><p>Searchable state income tax table with tax-year labels and provisional notes for Georgia, South Carolina, Michigan, and Colorado.</p><p><a class="btn" href="${href("", "state-income-tax")}">Look up a state</a></p></article>
    </section>
    <section class="wrap prose">
      <h2>What changed for 2027</h2>
      <ul>
        <li>Standard deduction: single ${money(y2026.standard_deduction.single)} → ${money(y2027.standard_deduction.single)}; MFJ ${money(y2026.standard_deduction.mfj)} → ${money(y2027.standard_deduction.mfj)}; HOH ${money(y2026.standard_deduction.hoh)} → ${money(y2027.standard_deduction.hoh)}.</li>
        <li>401(k) elective deferral: ${money(y2026.retirement.elective_deferral_401k_403b_457_tsp)} → ${money(y2027.retirement.elective_deferral_401k_403b_457_tsp)}. IRA limit stays ${money(y2027.retirement.ira_contribution_limit)}.</li>
        <li>HSA: self-only ${money(y2026.hsa.self_only)} → ${money(y2027.hsa.self_only)}; family ${money(y2026.hsa.family)} → ${money(y2027.hsa.family)}.</li>
        <li>Social Security wage base: ${money(y2026.payroll_fica.social_security_wage_base)} → ${money(y2027.payroll_fica.social_security_wage_base)}.</li>
      </ul>
      <h2>FAQ</h2>
      <h3>Are these 2027 tax figures official?</h3>
      <p>Federal figures on this site were read from IRS and SSA primary documents and verified on December 26, 2026. The tools are educational estimates, not tax advice.</p>
      <h3>Does the paycheck calculator match my withholding?</h3>
      <p>No. The paycheck tool estimates annual liability. Actual withholding follows Publication 15-T for 2027 and the Form W-4, so a paycheck can differ from the annual estimate.</p>
      <h2>Limits to keep in view</h2>
      <ul>
        ${dataset.gaps.map((gap) => `<li>${gap}</li>`).join("")}
      </ul>
    </section>`,
  };
}

function federalBody() {
  return `
    <section class="wrap page-hero">
      <h1>2027 Federal Tax Bracket &amp; Effective Rate Calculator</h1>
      <p class="lede">Enter income and filing status to estimate 2027 federal income tax, the marginal bracket, and the effective rate.</p>
      ${verifiedLine("federal-bracket-calculator")}
    </section>
    <section class="wrap layout">
      <form class="panel" id="federalForm">
        <p id="federalError" class="warn" hidden></p>
        <label>Filing status
          <select id="filingStatus">
            <option value="single">Single</option>
            <option value="mfj">Married filing jointly</option>
            <option value="mfs">Married filing separately</option>
            <option value="hoh">Head of household</option>
          </select>
        </label>
        <label>Gross income <input id="grossIncome" type="number" min="0" step="1" value="75000"></label>
        <label>Adjustments (optional) <input id="adjustments" type="number" min="0" step="1" value="0"></label>
        <label>Itemized deductions (optional) <input id="itemized" type="number" min="0" step="1" value="0"></label>
        <label>People age 65 or older <input id="age65Count" type="number" min="0" max="2" step="1" value="0"></label>
        <label>Blind count <input id="blindCount" type="number" min="0" max="2" step="1" value="0"></label>
        <label>Long-term capital gains / qualified dividends <input id="preferentialIncome" type="number" min="0" step="1" value="0"></label>
        <label class="checkbox"><input id="applySeniorDeduction" type="checkbox"> Apply the separate ${money(y2027.senior_deduction_obbba.amount_per_eligible_person)} senior deduction (2025–2028)</label>
      </form>
      <div>
        <div class="results">
          <div class="result-card"><span>Estimated tax</span><strong id="outTax">—</strong></div>
          <div class="result-card"><span>Marginal bracket</span><strong id="outMarginal">—</strong></div>
          <div class="result-card"><span>Effective rate</span><strong id="outEffective">—</strong></div>
          <div class="result-card"><span>Taxable income</span><strong id="outTaxable">—</strong></div>
          <div class="result-card"><span>Deduction used</span><strong id="outDeduction">—</strong></div>
          <div class="result-card"><span>Standard deduction</span><strong id="outStd">—</strong></div>
        </div>
        <p id="seniorNote" class="note" hidden></p>
        <div class="panel" style="margin-top:16px">
          <h2>Bracket breakdown</h2>
          <div class="table-wrap"><table><thead><tr><th>Rate</th><th>Income in bracket</th><th>Tax</th></tr></thead><tbody id="breakdownBody"></tbody></table></div>
          <p id="limitNote" class="note"></p>
        </div>
      </div>
    </section>`;
}

function paycheckBody() {
  return `
    <section class="wrap page-hero">
      <h1>2027 Paycheck Take-Home &amp; 401(k)/HSA Optimizer</h1>
      <p class="lede">Estimate annual and per-paycheck take-home after federal income tax, Social Security, Medicare, and pre-tax retirement or HSA contributions.</p>
      ${verifiedLine("paycheck-calculator")}
    </section>
    <section class="wrap layout">
      <form class="panel" id="paycheckForm">
        <p id="paycheckError" class="warn" hidden></p>
        <p id="paycheckWarn" class="warn" hidden></p>
        <p id="capHint" class="note"></p>
        <label>Annual salary <input id="salary" type="number" min="0" step="1" value="85000"></label>
        <label>Pay frequency
          <select id="payFrequency">
            <option value="52">Weekly (52)</option>
            <option value="26" selected>Biweekly (26)</option>
            <option value="24">Semimonthly (24)</option>
            <option value="12">Monthly (12)</option>
          </select>
        </label>
        <label>Filing status
          <select id="filingStatus">
            <option value="single">Single</option>
            <option value="mfj">Married filing jointly</option>
            <option value="mfs">Married filing separately</option>
            <option value="hoh">Head of household</option>
          </select>
        </label>
        <label>Age band
          <select id="ageBand">
            <option value="under50">Under 50</option>
            <option value="50-59">50–59</option>
            <option value="60-63">60–63</option>
            <option value="64+">64+</option>
          </select>
        </label>
        <label>401(k) entry mode
          <select id="contribMode">
            <option value="dollars">Annual dollars</option>
            <option value="percent">Percent of salary</option>
          </select>
        </label>
        <label>Pre-tax 401(k) <input id="contribution401k" type="number" min="0" step="1" value="6000"></label>
        <label>HSA coverage
          <select id="hsaCoverage">
            <option value="self">Self-only</option>
            <option value="family">Family</option>
          </select>
        </label>
        <label>HSA contribution <input id="contributionHsa" type="number" min="0" step="1" value="0"></label>
        <label class="checkbox"><input id="hsaAge55" type="checkbox"> Age 55+ HSA catch-up</label>
        <label>State <select id="state"></select></label>
      </form>
      <div>
        <div class="results">
          <div class="result-card"><span>Annual take-home</span><strong id="outTakeHome">—</strong></div>
          <div class="result-card"><span>Per paycheck</span><strong id="outPeriod">—</strong></div>
          <div class="result-card"><span>Federal income tax</span><strong id="outFederal">—</strong></div>
          <div class="result-card"><span>Social Security</span><strong id="outSS">—</strong></div>
          <div class="result-card"><span>Medicare</span><strong id="outMedicare">—</strong></div>
          <div class="result-card"><span>State tax</span><strong id="outState">—</strong></div>
          <div class="result-card"><span>401(k) used / cap</span><strong id="out401kCap">—</strong></div>
          <div class="result-card"><span>HSA used / cap</span><strong id="outHsaCap">—</strong></div>
          <div class="result-card"><span>Federal marginal rate</span><strong id="outMarginal">—</strong></div>
        </div>
        <p id="stateNote" class="note"></p>
        <p id="ficaNote" class="note"></p>
        <div class="panel">
          <h2>401(k) optimizer</h2>
          <p>This panel is descriptive, not advice. It compares take-home at the current 401(k) amount with take-home if contributions reach the annual limit.</p>
          <div class="results">
            <div class="result-card"><span>Take-home now</span><strong id="optCurrent">—</strong></div>
            <div class="result-card"><span>Take-home at the 401(k) limit</span><strong id="optMaxed">—</strong></div>
            <div class="result-card"><span>Federal tax saved per extra $1,000</span><strong id="optSaved">—</strong></div>
          </div>
          <p>Room left under the 401(k) cap: <strong id="optRoom">—</strong></p>
        </div>
        <p class="note">Actual withholding follows Publication 15-T (2027) and the Form W-4, so withholding can differ from this annual liability estimate. Publication 15-T line 1g adjustment when Step 2 is not checked: ${money(y2027.withholding_pub_15t_2027.line_1g_adjustment_if_step2_not_checked.mfj)} MFJ / ${money(y2027.withholding_pub_15t_2027.line_1g_adjustment_if_step2_not_checked.other)} other.</p>
      </div>
    </section>`;
}

function compareBody() {
  const rows = [
    ["Standard deduction, single", y2026.standard_deduction.single, y2027.standard_deduction.single],
    ["Standard deduction, MFJ", y2026.standard_deduction.mfj, y2027.standard_deduction.mfj],
    ["Standard deduction, HOH", y2026.standard_deduction.hoh, y2027.standard_deduction.hoh],
    ["Aged/blind addition, unmarried", y2026.additional_standard_deduction_aged_or_blind.unmarried_not_surviving_spouse_per_condition, y2027.additional_standard_deduction_aged_or_blind.unmarried_not_surviving_spouse_per_condition],
    ["Aged/blind addition, married", y2026.additional_standard_deduction_aged_or_blind.married_or_surviving_spouse_per_condition, y2027.additional_standard_deduction_aged_or_blind.married_or_surviving_spouse_per_condition],
    ["401(k) elective deferral", y2026.retirement.elective_deferral_401k_403b_457_tsp, y2027.retirement.elective_deferral_401k_403b_457_tsp],
    ["IRA contribution limit", y2026.retirement.ira_contribution_limit, y2027.retirement.ira_contribution_limit],
    ["HSA self-only", y2026.hsa.self_only, y2027.hsa.self_only],
    ["HSA family", y2026.hsa.family, y2027.hsa.family],
    ["Social Security wage base", y2026.payroll_fica.social_security_wage_base, y2027.payroll_fica.social_security_wage_base],
    ["Child tax credit, max per child", y2026.child_tax_credit.maximum_per_child, y2027.child_tax_credit.maximum_per_child],
    ["EITC max, three or more children", y2026.earned_income_credit_max_three_or_more, y2027.earned_income_credit.by_qualifying_children.three_or_more.max_credit],
  ];
  const ltcg = ["single", "mfj", "mfs", "hoh"].map((status) => {
    const a = y2026.long_term_capital_gains[status];
    const b = y2027.long_term_capital_gains[status];
    return `<tr><td>${status.toUpperCase()}</td><td>${money(a.maximum_zero_rate_amount)}</td><td>${money(b.maximum_zero_rate_amount)}</td><td>${money(a.maximum_15_percent_rate_amount)}</td><td>${money(b.maximum_15_percent_rate_amount)}</td></tr>`;
  }).join("");
  return `
    <section class="wrap page-hero">
      <h1>2026 vs. 2027 Tax Change Comparison</h1>
      <p class="lede">Compare verified 2026 baseline figures with 2027 figures, then estimate tax on the same income in both years.</p>
      ${verifiedLine("2026-vs-2027")}
    </section>
    <section class="wrap prose">
      <div class="table-wrap"><table><thead><tr><th>Item</th><th>2026</th><th>2027</th></tr></thead><tbody>
        ${rows.map(([label, a, b]) => `<tr><td>${label}</td><td>${money(a)}</td><td>${money(b)}</td></tr>`).join("")}
      </tbody></table></div>
      <h2>Long-term capital gains thresholds</h2>
      <div class="table-wrap"><table><thead><tr><th>Status</th><th>2026 0% max</th><th>2027 0% max</th><th>2026 15% max</th><th>2027 15% max</th></tr></thead><tbody>${ltcg}</tbody></table></div>
    </section>
    <section class="wrap layout">
      <form class="panel" id="compareForm">
        <p id="compareError" class="warn" hidden></p>
        <label>Filing status
          <select id="filingStatus">
            <option value="single">Single</option>
            <option value="mfj">Married filing jointly</option>
            <option value="mfs">Married filing separately</option>
            <option value="hoh">Head of household</option>
          </select>
        </label>
        <label>Gross income <input id="grossIncome" type="number" min="0" step="1" value="75000"></label>
        <p class="note">This comparison uses the standard deduction for the selected status and does not apply credits, AMT, NIIT, or state tax.</p>
      </form>
      <div>
        <div class="results">
          <div class="result-card"><span>2026 tax</span><strong id="tax2026">—</strong></div>
          <div class="result-card"><span>2027 tax</span><strong id="tax2027">—</strong></div>
          <div class="result-card"><span>2027 minus 2026</span><strong id="taxDiff">—</strong></div>
          <div class="result-card"><span>2026 effective rate</span><strong id="eff2026">—</strong></div>
          <div class="result-card"><span>2027 effective rate</span><strong id="eff2027">—</strong></div>
          <div class="result-card"><span>2026 / 2027 standard deduction</span><strong><span id="std2026">—</span> / <span id="std2027">—</span></strong></div>
          <div class="result-card"><span>2026 taxable income</span><strong id="ti2026">—</strong></div>
          <div class="result-card"><span>2027 taxable income</span><strong id="ti2027">—</strong></div>
          <div class="result-card"><span>2026 / 2027 marginal rate</span><strong><span id="marg2026">—</span> / <span id="marg2027">—</span></strong></div>
        </div>
        <div class="panel" style="margin-top:16px">
          <h2>Ordinary brackets for the selected status</h2>
          <div class="table-wrap"><table><thead><tr><th>Rate</th><th>2026 over</th><th>2026 not over</th><th>2027 over</th><th>2027 not over</th></tr></thead><tbody id="bracketCompareBody"></tbody></table></div>
        </div>
      </div>
    </section>`;
}

function statesBody() {
  const staticRows = dataset.states.jurisdictions.map((state) => {
    const rate = state.type === "none" ? "None" : state.type === "flat"
      ? (state.rates.rate != null ? pct(state.rates.rate) : "")
      : `${pct(state.rates.min_rate)}–${pct(state.rates.top_rate_with_surtax ?? state.rates.max_rate)}`;
    return `<tr><td>${state.name}</td><td>${state.type}</td><td>${rate}</td><td>${state.rates_tax_year}</td><td>${state.scheduled_or_recent_changes}</td></tr>`;
  }).join("");
  return `
    <section class="wrap page-hero">
      <h1>50-State + DC Income Tax Lookup</h1>
      <p class="lede">Search and filter wage income tax for every state and the District of Columbia. Deduction figures are mostly tax year 2026; 2027 indexed amounts may differ.</p>
      ${verifiedLine("state-income-tax")}
      <p class="warn">Georgia, South Carolina, and Michigan 2027 rates depend on a revenue trigger. Colorado’s 2027 graduated brackets come from Amendment 87; a legal challenge was reported pending.</p>
    </section>
    <section class="wrap">
      <p id="stateError" class="warn" hidden></p>
      <div class="toolbar">
        <label>Search <input id="stateSearch" type="search" placeholder="State name or code"></label>
        <label>Filter
          <select id="stateFilter">
            <option value="all">All</option>
            <option value="none">No income tax</option>
            <option value="flat">Flat</option>
            <option value="progressive">Progressive</option>
            <option value="changed">Changed in 2027</option>
          </select>
        </label>
        <label>Sort
          <select id="stateSort">
            <option value="name">Name</option>
            <option value="rate">Top rate</option>
            <option value="year">Rates tax year</option>
          </select>
        </label>
      </div>
      <p id="stateCount" class="muted"></p>
      <div class="table-wrap"><table><thead><tr><th>State</th><th>Type</th><th>Rate or range</th><th>Tax year</th><th>Deduction / exemption</th><th>2027 changes</th></tr></thead><tbody id="stateBody"></tbody></table></div>
      <article class="panel" id="stateDetail" hidden style="margin:16px 0"></article>
      <noscript>
        <div class="table-wrap"><table><thead><tr><th>State</th><th>Type</th><th>Rate</th><th>Year</th><th>Changes</th></tr></thead><tbody>${staticRows}</tbody></table></div>
      </noscript>
    </section>`;
}

function bracketsBody() {
  return `
    <section class="wrap page-hero prose">
      <h1>2027 Federal Tax Brackets</h1>
      ${verifiedLine("brackets-2027")}
      <p>${y2027.ordinary_brackets_note}</p>
      ${bracketTable("Single", y2027.ordinary_brackets.single)}
      ${bracketTable("Married filing jointly", y2027.ordinary_brackets.mfj)}
      ${bracketTable("Married filing separately", y2027.ordinary_brackets.mfs)}
      ${bracketTable("Head of household", y2027.ordinary_brackets.hoh)}
    </section>`;
}

function stdBody() {
  const sd = y2027.standard_deduction;
  const add = y2027.additional_standard_deduction_aged_or_blind;
  const senior = y2027.senior_deduction_obbba;
  return `
    <section class="wrap page-hero prose">
      <h1>2027 Standard Deduction</h1>
      ${verifiedLine("standard-deduction-2027")}
      <div class="table-wrap"><table><thead><tr><th>Filing status</th><th>Standard deduction</th></tr></thead><tbody>
        <tr><td>Single</td><td>${money(sd.single)}</td></tr>
        <tr><td>Married filing jointly</td><td>${money(sd.mfj)}</td></tr>
        <tr><td>Married filing separately</td><td>${money(sd.mfs)}</td></tr>
        <tr><td>Head of household</td><td>${money(sd.hoh)}</td></tr>
        <tr><td>Surviving spouse</td><td>${money(sd.surviving_spouse)}</td></tr>
      </tbody></table></div>
      <h2>Additional amount for age 65 or older, or blindness</h2>
      <p>${add.note}</p>
      <ul>
        <li>Unmarried and not a surviving spouse: ${money(add.unmarried_not_surviving_spouse_per_condition)} per condition</li>
        <li>Married or surviving spouse: ${money(add.married_or_surviving_spouse_per_condition)} per condition</li>
      </ul>
      <h2>Dependent standard deduction</h2>
      <p>${y2027.dependent_standard_deduction.rule} Minimum ${money(y2027.dependent_standard_deduction.minimum)}; earned income plus ${money(y2027.dependent_standard_deduction.earned_income_plus)}.</p>
      <h2>Separate senior deduction, ${senior.years}</h2>
      <p>${senior.note}</p>
      <ul>
        <li>${money(senior.amount_per_eligible_person)} per eligible person</li>
        <li>${money(senior.married_both_eligible)} if both spouses are eligible and filing jointly</li>
        <li>Phase-out begins when MAGI is over ${money(senior.phaseout_begins_magi_over.other)} (other) or ${money(senior.phaseout_begins_magi_over.mfj)} (MFJ)</li>
      </ul>
    </section>`;
}

function retirementBody() {
  const r = y2027.retirement;
  const h = y2027.hsa;
  return `
    <section class="wrap page-hero prose">
      <h1>2027 Retirement and HSA Limits</h1>
      ${verifiedLine("retirement-limits-2027")}
      <div class="table-wrap"><table><thead><tr><th>Limit</th><th>2027 amount</th></tr></thead><tbody>
        <tr><td>401(k), 403(b), 457, TSP elective deferral</td><td>${money(r.elective_deferral_401k_403b_457_tsp)}</td></tr>
        <tr><td>Catch-up, age 50+</td><td>${money(r.catch_up_age_50_plus)}</td></tr>
        <tr><td>Total, age 50+</td><td>${money(r.total_age_50_plus)}</td></tr>
        <tr><td>Super catch-up, ages 60–63</td><td>${money(r.super_catch_up_age_60_63)}</td></tr>
        <tr><td>Total, ages 60–63</td><td>${money(r.total_age_60_63)}</td></tr>
        <tr><td>Defined contribution 415(c) limit</td><td>${money(r.defined_contribution_415c_limit)}</td></tr>
        <tr><td>Annual compensation limit</td><td>${money(r.annual_compensation_limit_401a17)}</td></tr>
        <tr><td>IRA contribution limit</td><td>${money(r.ira_contribution_limit)}</td></tr>
        <tr><td>IRA catch-up, age 50+</td><td>${money(r.ira_catch_up_age_50_plus)}</td></tr>
        <tr><td>IRA total, age 50+</td><td>${money(r.ira_total_age_50_plus)}</td></tr>
        <tr><td>SIMPLE deferral</td><td>${money(r.simple_deferral_limit)}</td></tr>
        <tr><td>HSA self-only</td><td>${money(h.self_only)}</td></tr>
        <tr><td>HSA family</td><td>${money(h.family)}</td></tr>
        <tr><td>HSA catch-up, age 55+</td><td>${money(h.catch_up_age_55_plus)}</td></tr>
      </tbody></table></div>
      <p>${h.catch_up_note}</p>
    </section>`;
}

function sourcesBody() {
  const items = Object.entries(dataset.sources).map(([id, url]) => `<li><code>${id}</code>: <a href="${url}" rel="noopener noreferrer">${url}</a></li>`).join("");
  return `
    <section class="wrap page-hero prose">
      <h1>Sources</h1>
      <p>Every figure on this site is taken from the verified dataset dated ${dataset.meta.verified_date}. ${dataset.meta.verification_method}</p>
      <ul>${items}</ul>
    </section>`;
}

function aboutBody() {
  return `
    <section class="wrap page-hero prose">
      <h1>About</h1>
      <p>This site is a free educational hub for 2027 federal tax brackets, paycheck estimates, year-to-year comparisons, and a 50-state income tax lookup. It is published on GitHub Pages from the public repository <a href="https://github.com/jadentrig/tax-calc-2027">jadentrig/tax-calc-2027</a>.</p>
      <p>The operator is the GitHub account jadentrig. This site is not a tax preparer, enrolled agent, CPA firm, or law firm, and it does not give tax advice.</p>
      <h2>How figures are checked</h2>
      <p>Federal amounts are taken from IRS and SSA primary documents listed on the <a href="${href("about", "sources")}">sources page</a>. Bracket base-tax amounts are recomputed from the prior rows. State rates use the cited secondary tables and state pages, and each state record labels the tax year of its rates. The dataset was verified on December 26, 2026.</p>
      <h2>Update cadence</h2>
      <p>Figures are updated when a primary IRS or SSA document changes a published 2027 amount, or when a cited state source documents a 2027 rate change. Provisional items stay labeled until the trigger or legal question is resolved.</p>
      <p>Calculator inputs stay in the browser. See the <a href="${href("about", "privacy")}">privacy page</a>.</p>
    </section>`;
}

function privacyBody() {
  return `
    <section class="wrap page-hero prose">
      <h1>Privacy</h1>
      <p>This policy covers <code>https://jadentrig.github.io/tax-calc-2027/</code>. The site is static. There is no account, login, or server that stores calculator inputs.</p>
      <h2>Calculator inputs</h2>
      <p>Numbers you type into a calculator stay in your browser. The tools may keep those inputs in <code>localStorage</code> so a later visit can restore the form. You can clear that storage in your browser. Inputs are not sent to this site’s operator.</p>
      <h2>Page-view counter</h2>
      <p>Each page may send a cookieless hit to the Abacus counter at <code>abacus.jasoncameron.dev</code> under the namespace <code>jadentrig-tax-calc-2027</code>. The counter stores aggregate counts, not calculator inputs. Hits are skipped on localhost and are not repeated for the same page in the same tab.</p>
      <h2>Hosting logs</h2>
      <p>GitHub Pages serves the files. GitHub may keep standard web logs for security and operations. This project does not copy those logs.</p>
      <h2>Advertising, cookies, and opting out</h2>
      <p>Advertising is not running on this site today. The language below is here so the policy already matches Google AdSense requirements if ads are enabled later.</p>
      <p>Third-party vendors, including Google, use cookies to serve ads based on a user’s prior visits to this website or other websites.</p>
      <p>Google’s use of advertising cookies enables it and its partners to serve ads to users based on their visit to this site and/or other sites on the Internet.</p>
      <p>Users may opt out of personalized advertising by visiting <a href="https://adssettings.google.com/">Google Ads Settings</a>. You can also opt out of some third-party vendors’ use of cookies for personalized advertising by visiting <a href="https://www.aboutads.info/">www.aboutads.info</a>.</p>
      <p>Google describes this use of data in <a href="https://policies.google.com/technologies/ads">How Google uses cookies in advertising</a> and <a href="https://policies.google.com/technologies/partner-sites">How Google uses information from sites or apps that use its services</a>.</p>
      <h2>Questions</h2>
      <p>Privacy questions can go through the <a href="${href("privacy", "contact")}">contact page</a>. This page was last updated on December 27, 2026.</p>
    </section>`;
}

function disclosureBody() {
  return `
    <section class="wrap page-hero prose">
      <h1>Affiliate and advertising disclosure</h1>
      <p>This site currently has no affiliate links, so no commission links render.</p>
      <p>If affiliate links are added later, they will be labeled, this page will name the programs in use, and the change will be made on the same day the links go live. A commission would not raise the price you pay.</p>
      <p>Display ads are not running today. If Google AdSense is enabled later, ads will be labeled and kept apart from inputs, buttons, and results. Cookie details are on the <a href="${href("disclosure", "privacy")}">privacy page</a>.</p>
      <p>Questions can go through the <a href="${href("disclosure", "contact")}">contact page</a>.</p>
    </section>`;
}

function contactBody() {
  return `
    <section class="wrap page-hero prose">
      <h1>Contact</h1>
      <p>This site does not publish an email address or a phone number.</p>
      <p>For a correction, a broken page, or a privacy question, open an issue on the public repository and say which page you mean, what you expected, and what the page showed.</p>
      <p><a href="https://github.com/jadentrig/tax-calc-2027/issues">github.com/jadentrig/tax-calc-2027/issues</a></p>
      <p>Do not put a Social Security number, tax return, or other private financial record in a public issue.</p>
    </section>`;
}

const bodies = {
  home: homeBody,
  "federal-bracket-calculator": () => ({ html: federalBody() }),
  "paycheck-calculator": () => ({ html: paycheckBody() }),
  "2026-vs-2027": () => ({ html: compareBody() }),
  "state-income-tax": () => ({ html: statesBody() }),
  "brackets-2027": () => ({ html: bracketsBody() }),
  "standard-deduction-2027": () => ({ html: stdBody() }),
  "retirement-limits-2027": () => ({ html: retirementBody() }),
  sources: () => ({ html: sourcesBody() }),
  about: () => ({ html: aboutBody() }),
  privacy: () => ({ html: privacyBody() }),
  disclosure: () => ({ html: disclosureBody() }),
  contact: () => ({ html: contactBody() }),
};

const scripts = {
  "federal-bracket-calculator": "js/federal.js",
  "paycheck-calculator": "js/paycheck.js",
  "2026-vs-2027": "js/compare.js",
  "state-income-tax": "js/states.js",
};

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(join(src, "css"), join(out, "css"), { recursive: true });
await cp(join(src, "js"), join(out, "js"), { recursive: true });
await cp(join(src, "data"), join(out, "data"), { recursive: true });
await cp(join(src, "favicon.svg"), join(out, "favicon.svg"));
await writeFile(join(out, ".nojekyll"), "");

for (const page of pages) {
  const built = bodies[page.key]();
  page.script = scripts[page.key];
  const html = layout(page, built.html, built.extra || "");
  const dir = page.path ? join(out, page.path) : out;
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "index.html"), html);
}

const notFound = {
  path: "",
  title: "Page not found",
  description: "The requested page is not on the 2027 tax calculator hub.",
  noindex: true,
};
await writeFile(join(out, "404.html"), layout(notFound, `<section class="wrap page-hero prose"><h1>Page not found</h1><p>That address is not on this site. Return to the <a href="./">hub</a>.</p></section>`));

const urls = pages.map((page) => (page.path ? `${origin}/${page.path}/` : `${origin}/`));
await writeFile(join(out, "urls.json"), JSON.stringify(urls, null, 2));
await writeFile(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>
`);
await writeFile(join(out, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(join(out, `${indexKey}.txt`), `${indexKey}\n`);
console.log(`Built ${pages.length} pages into out/`);
