import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  computeFederalTax,
  computePaycheck,
  ficaTaxes,
  recomputeBaseTax,
  standardDeduction,
  taxFromBrackets,
} from "../src/js/tax-engine.js";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const dataset = JSON.parse(await readFile(join(root, "src/data/tax-2027-data.json"), "utf8"));
const out = join(root, "out");
const errors = [];

function check(cond, message) {
  if (!cond) errors.push(message);
}

const y2027 = dataset.federal.tax_year_2027;
const y2026 = dataset.federal.tax_year_2026_baseline;

for (const [year, block] of [["2027", y2027], ["2026", y2026]]) {
  for (const [status, brackets] of Object.entries(block.ordinary_brackets)) {
    const mismatches = recomputeBaseTax(brackets);
    check(mismatches.length === 0, `${year} ${status} base_tax mismatches: ${JSON.stringify(mismatches)}`);
  }
}

const single60k = taxFromBrackets(60000, y2027.ordinary_brackets.single);
check(Math.abs(single60k - 7741.5) < 0.001, `Single $60,000 taxable 2027 expected 7741.50, got ${single60k}`);
check(Math.abs((1280 + 4707 + 0.22 * 7975) - 7741.5) < 0.001, "Blueprint arithmetic drifted");

check(standardDeduction(y2027, "mfj") === 33200, "MFJ standard deduction 2027 must be 33200");
check(standardDeduction(y2027, "single") === 16600, "Single standard deduction 2027 must be 16600");

const ssMax = y2027.payroll_fica.social_security_wage_base * y2027.payroll_fica.social_security_employee_rate;
check(Math.abs(ssMax - 11922.6) < 0.001, `SS max employee tax expected 11922.60, got ${ssMax}`);
const fica = ficaTaxes(y2027, 250000, "single");
check(Math.abs(fica.socialSecurity - 11922.6) < 0.001, "FICA helper SS cap failed");

check(dataset.states.jurisdictions.length === 51, "Dataset must have 51 jurisdictions");
check(dataset.states.count === 51, "states.count must be 51");
for (const state of dataset.states.jurisdictions) {
  for (const id of state.source_ids || []) {
    check(Boolean(dataset.sources[id]), `State ${state.code} source ${id} missing`);
  }
}
for (const id of y2027.source_ids) check(Boolean(dataset.sources[id]), `2027 source ${id} missing`);

const federal = computeFederalTax(dataset, { year: 2027, filingStatus: "single", grossIncome: 60000 + 16600 });
check(Math.abs(federal.taxableIncome - 60000) < 0.001, "Single $76,600 gross should yield $60,000 taxable");
check(Math.abs(federal.tax - 7741.5) < 0.001, "Federal helper should match the $60,000 taxable case");

const paycheck = computePaycheck(dataset, {
  salary: 192300,
  filingStatus: "single",
  ageBand: "under50",
  payPeriods: 26,
  contribution401k: 0,
  contributionHsa: 0,
  hsaCoverage: "self",
  stateRecord: dataset.states.jurisdictions.find((s) => s.code === "TX"),
});
check(Math.abs(paycheck.fica.socialSecurity - 11922.6) < 0.001, "Paycheck SS at the wage base failed");
check(paycheck.state.available && paycheck.state.tax === 0, "Texas wage tax should be 0");

const capped = computePaycheck(dataset, {
  salary: 120000,
  filingStatus: "single",
  ageBand: "60-63",
  payPeriods: 26,
  contribution401k: 50000,
  contributionHsa: 20000,
  hsaCoverage: "family",
  hsaAge55: true,
  stateRecord: dataset.states.jurisdictions.find((s) => s.code === "CA"),
});
check(capped.contrib401k === 37250, "60-63 401(k) cap should be 37250");
check(capped.contribHsa === 10000, "Family HSA + 55 catch-up should be 10000");
check(capped.over401k && capped.overHsa, "Over-cap flags should be set");

const config = await readFile(join(out, "js/config.js"), "utf8");
check(config.includes("AFFILIATES_ENABLED = false"), "AFFILIATES_ENABLED must be false");
check(config.includes("ADSENSE_ENABLED = false"), "ADSENSE_ENABLED must be false");
check(config.includes("jadentrig-tax-calc-2027"), "Abacus namespace missing");

const required = [
  "index.html",
  "federal-bracket-calculator/index.html",
  "paycheck-calculator/index.html",
  "2026-vs-2027/index.html",
  "state-income-tax/index.html",
  "brackets-2027/index.html",
  "standard-deduction-2027/index.html",
  "retirement-limits-2027/index.html",
  "sources/index.html",
  "about/index.html",
  "privacy/index.html",
  "disclosure/index.html",
  "contact/index.html",
  "404.html",
  "robots.txt",
  "sitemap.xml",
  "1e08535d91e48de9ac4049a07dd5f76f.txt",
];
for (const file of required) {
  try {
    await readFile(join(out, file));
  } catch {
    errors.push(`Missing ${file}`);
  }
}

const pagesToScan = required.filter((file) => file.endsWith(".html"));
for (const file of pagesToScan) {
  const html = await readFile(join(out, file), "utf8");
  check(html.includes("Estimates for education only, not tax advice") || file === "404.html", `${file} missing footer disclaimer`);
  check(!/href="\/css\//.test(html) && !/src="\/js\//.test(html), `${file} uses root-absolute asset paths`);
  check(!/\b\d{3}[-.)]\d{3}[-.)]\d{4}\b/.test(html), `${file} looks like it contains a phone number`);
  check(!/@[a-z0-9.-]+\.[a-z]{2,}/i.test(html), `${file} looks like it contains an email address`);
}

const home = await readFile(join(out, "index.html"), "utf8");
check(home.includes("$16,600"), "Home page missing 2027 single standard deduction");
check(home.includes("$25,500"), "Home page missing 2027 401(k) limit");
check(home.includes("Figures verified December 26, 2026"), "Home page missing verification line");

const brackets = await readFile(join(out, "brackets-2027/index.html"), "utf8");
check(brackets.includes("$12,800"), "Bracket table missing 2027 single 10% top");
check(brackets.includes("$199,237.75"), "Bracket table missing 2027 single 37% base tax");

const std = await readFile(join(out, "standard-deduction-2027/index.html"), "utf8");
check(std.includes("$33,200"), "Standard deduction page missing MFJ amount");
check(std.includes("$6,000"), "Standard deduction page missing senior deduction");

const limits = await readFile(join(out, "retirement-limits-2027/index.html"), "utf8");
check(limits.includes("$37,250"), "Retirement page missing 60-63 total");
check(limits.includes("$9,000"), "Retirement page missing family HSA");

const states = await readFile(join(out, "state-income-tax/index.html"), "utf8");
check(states.includes("Georgia"), "State page missing Georgia");
check(states.includes("revenue trigger"), "State page missing trigger note");
check(states.includes("District of Columbia") || states.includes("noscript"), "State page missing crawlable fallback");

const keyFile = await readFile(join(out, "1e08535d91e48de9ac4049a07dd5f76f.txt"), "utf8");
check(keyFile.trim() === "1e08535d91e48de9ac4049a07dd5f76f", "IndexNow key file mismatch");

const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
check(sitemap.includes("https://jadentrig.github.io/tax-calc-2027/federal-bracket-calculator/"), "Sitemap missing calculator URL");

const analytics = await readFile(join(out, "js/analytics.js"), "utf8");
check(analytics.includes("localhost"), "Analytics must skip localhost");
check(analytics.includes("/hit/"), "Analytics hit path missing");

if (errors.length) {
  console.error(errors.map((e) => `FAIL: ${e}`).join("\n"));
  process.exit(1);
}
console.log("All verification checks passed.");
