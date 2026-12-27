/**
 * Pure tax math. Every rate, limit, and threshold is read from the verified dataset.
 * Do not hard-code a tax figure in this module.
 */

export function money(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return x;
}

export function roundCents(n) {
  return Math.round((money(n) + Number.EPSILON) * 100) / 100;
}

export function roundDollars(n) {
  return Math.round(money(n));
}

export function taxFromBrackets(taxableIncome, brackets) {
  const income = Math.max(0, money(taxableIncome));
  if (!brackets || !brackets.length || income === 0) return 0;
  let row = brackets[0];
  for (const bracket of brackets) {
    const over = money(bracket.taxable_income_over);
    const notOver = bracket.taxable_income_not_over;
    if (income > over && (notOver == null || income <= money(notOver))) {
      row = bracket;
      break;
    }
    if (income === 0 && over === 0) row = bracket;
  }
  if (income <= money(row.taxable_income_over) && income > 0) {
    // Income sits on a boundary that the "income > over" rule skipped; use the prior row.
    const idx = brackets.indexOf(row);
    if (idx > 0 && income <= money(brackets[idx - 1].taxable_income_not_over ?? Infinity)) {
      row = brackets[idx - 1];
    }
  }
  return money(row.base_tax) + money(row.rate) * (income - money(row.taxable_income_over));
}

export function bracketForIncome(taxableIncome, brackets) {
  const income = Math.max(0, money(taxableIncome));
  if (!brackets || !brackets.length) return null;
  if (income === 0) return brackets[0];
  for (const bracket of brackets) {
    const over = money(bracket.taxable_income_over);
    const notOver = bracket.taxable_income_not_over;
    if (income > over && (notOver == null || income <= money(notOver))) return bracket;
  }
  return brackets[brackets.length - 1];
}

export function ordinaryBracketBreakdown(taxableIncome, brackets) {
  const income = Math.max(0, money(taxableIncome));
  const rows = [];
  for (let i = 0; i < brackets.length; i += 1) {
    const bracket = brackets[i];
    const start = money(bracket.taxable_income_over);
    const end = bracket.taxable_income_not_over == null ? Infinity : money(bracket.taxable_income_not_over);
    if (income <= start) break;
    const slice = Math.min(income, end) - start;
    if (slice <= 0) continue;
    rows.push({
      rate: money(bracket.rate),
      over: start,
      notOver: bracket.taxable_income_not_over,
      incomeInBracket: slice,
      tax: slice * money(bracket.rate),
    });
  }
  return rows;
}

export function yearData(dataset, year) {
  if (year === 2027) return dataset.federal.tax_year_2027;
  if (year === 2026) return dataset.federal.tax_year_2026_baseline;
  throw new Error(`Unsupported tax year ${year}`);
}

export function additionalAgedBlind(yearBlock, filingStatus, age65Count, blindCount) {
  const aged = Math.max(0, Math.floor(money(age65Count)));
  const blind = Math.max(0, Math.floor(money(blindCount)));
  const conditions = aged + blind;
  if (!conditions) return 0;
  const table = yearBlock.additional_standard_deduction_aged_or_blind;
  const married = filingStatus === "mfj" || filingStatus === "mfs";
  const per = married
    ? money(table.married_or_surviving_spouse_per_condition)
    : money(table.unmarried_not_surviving_spouse_per_condition);
  return conditions * per;
}

export function standardDeduction(yearBlock, filingStatus, age65Count = 0, blindCount = 0) {
  const base = money(yearBlock.standard_deduction[filingStatus]);
  return base + additionalAgedBlind(yearBlock, filingStatus, age65Count, blindCount);
}

export function seniorDeductionAmount(yearBlock, filingStatus, age65Count, magi) {
  const senior = yearBlock.senior_deduction_obbba;
  if (!senior) {
    return { amount: 0, eligiblePeople: 0, phaseoutApplies: false, computed: false };
  }
  const people = Math.max(0, Math.floor(money(age65Count)));
  if (!people) return { amount: 0, eligiblePeople: 0, phaseoutApplies: false, computed: true };
  const capPeople = filingStatus === "mfj" ? Math.min(people, 2) : Math.min(people, 1);
  const full = capPeople * money(senior.amount_per_eligible_person);
  const start = filingStatus === "mfj"
    ? money(senior.phaseout_begins_magi_over.mfj)
    : money(senior.phaseout_begins_magi_over.other);
  const magiValue = money(magi);
  if (magiValue > start) {
    return {
      amount: 0,
      eligiblePeople: capPeople,
      phaseoutApplies: true,
      computed: false,
      phaseoutStart: start,
      fullAmount: full,
    };
  }
  return {
    amount: full,
    eligiblePeople: capPeople,
    phaseoutApplies: false,
    computed: true,
    phaseoutStart: start,
    fullAmount: full,
  };
}

export function preferentialTax(ordinaryTaxable, preferentialIncome, ltcg) {
  const ordinary = Math.max(0, money(ordinaryTaxable));
  const pref = Math.max(0, money(preferentialIncome));
  if (!pref) return { tax: 0, slices: [] };
  const zeroMax = money(ltcg.maximum_zero_rate_amount);
  const fifteenMax = money(ltcg.maximum_15_percent_rate_amount);
  let remaining = pref;
  let cursor = ordinary;
  const slices = [];

  const take = (room, rate, label) => {
    if (remaining <= 0 || room <= 0) return;
    const amount = Math.min(remaining, room);
    slices.push({ label, rate, income: amount, tax: amount * rate });
    remaining -= amount;
    cursor += amount;
  };

  take(Math.max(0, zeroMax - cursor), 0, "0% long-term gains / qualified dividends");
  take(Math.max(0, fifteenMax - cursor), 0.15, "15% long-term gains / qualified dividends");
  take(remaining, 0.2, "20% long-term gains / qualified dividends");
  return { tax: slices.reduce((sum, row) => sum + row.tax, 0), slices };
}

export function computeFederalTax(dataset, options) {
  const year = options.year || 2027;
  const yearBlock = yearData(dataset, year);
  const filingStatus = options.filingStatus || "single";
  const grossIncome = Math.max(0, money(options.grossIncome));
  const adjustments = Math.max(0, money(options.adjustments));
  const itemized = Math.max(0, money(options.itemized));
  const age65Count = Math.max(0, Math.floor(money(options.age65Count)));
  const blindCount = Math.max(0, Math.floor(money(options.blindCount)));
  const preferential = Math.max(0, money(options.preferentialIncome));
  const applySenior = Boolean(options.applySeniorDeduction);

  const std = standardDeduction(yearBlock, filingStatus, age65Count, blindCount);
  const deductionUsed = Math.max(std, itemized);
  const deductionKind = itemized > std ? "itemized" : "standard";
  const incomeAfterAdj = Math.max(0, grossIncome - adjustments);
  const magiProxy = incomeAfterAdj;
  const senior = applySenior
    ? seniorDeductionAmount(yearBlock, filingStatus, age65Count, magiProxy)
    : { amount: 0, eligiblePeople: 0, phaseoutApplies: false, computed: true };

  const taxableIncome = Math.max(0, incomeAfterAdj - deductionUsed - money(senior.amount));
  const pref = Math.min(preferential, taxableIncome);
  const ordinaryTaxable = Math.max(0, taxableIncome - pref);
  const brackets = yearBlock.ordinary_brackets[filingStatus];
  const ordinaryTax = taxFromBrackets(ordinaryTaxable, brackets);
  const ltcg = yearBlock.long_term_capital_gains[filingStatus] || yearBlock.long_term_capital_gains.single;
  const prefResult = preferentialTax(ordinaryTaxable, pref, ltcg);
  const tax = ordinaryTax + prefResult.tax;
  const marginal = bracketForIncome(ordinaryTaxable || taxableIncome, brackets);
  const effectiveRate = grossIncome > 0 ? tax / grossIncome : 0;

  return {
    year,
    filingStatus,
    grossIncome,
    adjustments,
    standardDeduction: std,
    additionalAgedBlind: additionalAgedBlind(yearBlock, filingStatus, age65Count, blindCount),
    itemized,
    deductionUsed,
    deductionKind,
    seniorDeduction: senior,
    taxableIncome,
    ordinaryTaxable,
    preferentialIncome: pref,
    ordinaryTax,
    preferentialTax: prefResult.tax,
    preferentialSlices: prefResult.slices,
    tax,
    marginalRate: marginal ? money(marginal.rate) : 0,
    marginalBracket: marginal,
    effectiveRate,
    breakdown: ordinaryBracketBreakdown(ordinaryTaxable, brackets),
    magiProxy,
  };
}

export function contributionCap401k(yearBlock, ageBand) {
  const ret = yearBlock.retirement;
  if (ageBand === "60-63") return money(ret.total_age_60_63);
  if (ageBand === "50-59" || ageBand === "64+") return money(ret.total_age_50_plus);
  return money(ret.elective_deferral_401k_403b_457_tsp);
}

export function contributionCapHsa(yearBlock, coverage, age55Plus) {
  const hsa = yearBlock.hsa;
  const base = coverage === "family" ? money(hsa.family) : money(hsa.self_only);
  return base + (age55Plus ? money(hsa.catch_up_age_55_plus) : 0);
}

export function ficaTaxes(yearBlock, medicareWages, filingStatus) {
  const fica = yearBlock.payroll_fica;
  const wages = Math.max(0, money(medicareWages));
  const ssWages = Math.min(wages, money(fica.social_security_wage_base));
  const socialSecurity = ssWages * money(fica.social_security_employee_rate);
  const medicare = wages * money(fica.medicare_employee_rate);
  const threshold = money(
    fica.additional_medicare_thresholds[filingStatus] ?? fica.additional_medicare_thresholds.single
  );
  const additionalMedicare = Math.max(0, wages - threshold) * money(fica.additional_medicare_rate);
  return {
    socialSecurityWages: ssWages,
    socialSecurity,
    medicare,
    additionalMedicare,
    additionalMedicareThreshold: threshold,
    total: socialSecurity + medicare + additionalMedicare,
  };
}

export function taxFromStateBrackets(income, brackets) {
  const taxable = Math.max(0, money(income));
  if (!brackets || !brackets.length || taxable === 0) return 0;
  let tax = 0;
  for (let i = 0; i < brackets.length; i += 1) {
    const start = money(brackets[i].over);
    const next = brackets[i + 1];
    const end = brackets[i].not_over != null
      ? money(brackets[i].not_over)
      : next
        ? money(next.over)
        : Infinity;
    if (taxable <= start) break;
    const slice = Math.min(taxable, end) - start;
    if (slice > 0) tax += slice * money(brackets[i].rate);
  }
  return tax;
}

export function estimateStateTax(state, options) {
  if (!state) return { available: false, reason: "Select a state." };
  if (state.type === "none") {
    return {
      available: true,
      tax: 0,
      method: "none",
      note: state.notes || "No individual income tax on wages.",
    };
  }
  const filingStatus = options.filingStatus || "single";
  const wages = Math.max(0, money(options.stateTaxableProxy));
  if (state.brackets_single && state.brackets_single.length) {
    if (filingStatus !== "single") {
      return {
        available: false,
        reason: "State estimate not available yet for this filing status. The dataset includes single-filer bracket thresholds only.",
        rateLabel: rateLabel(state),
      };
    }
    const tax = taxFromStateBrackets(wages, state.brackets_single);
    return {
      available: true,
      tax,
      method: "brackets_single",
      note: "Simplified single-filer estimate using the listed bracket rates on wages after pre-tax 401(k) and HSA. State deductions, exemptions, credits, and local taxes are not applied.",
      rateLabel: rateLabel(state),
    };
  }
  return {
    available: false,
    reason: "State estimate not available yet.",
    rateLabel: rateLabel(state),
  };
}

export function rateLabel(state) {
  if (!state) return "";
  if (state.type === "none") return "None";
  if (state.type === "flat") {
    const rate = state.rates.rate;
    if (state.rates.zero_rate_up_to_taxable_income != null) {
      return `0% then ${pct(rate)}`;
    }
    if (state.rates.zero_rate_up_to != null) {
      return `0% then ${pct(rate)}`;
    }
    return pct(rate);
  }
  if (state.rates.top_rate_with_surtax != null) {
    return `${pct(state.rates.rate)}–${pct(state.rates.top_rate_with_surtax)}`;
  }
  return `${pct(state.rates.min_rate)}–${pct(state.rates.max_rate)}`;
}

export function pct(rate) {
  const n = money(rate) * 100;
  const text = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return `${text}%`;
}

export function computePaycheck(dataset, options) {
  const yearBlock = yearData(dataset, 2027);
  const salary = Math.max(0, money(options.salary));
  const filingStatus = options.filingStatus || "single";
  const ageBand = options.ageBand || "under50";
  const periods = money(options.payPeriods) || 26;
  const cap401k = contributionCap401k(yearBlock, ageBand);
  let contrib401k = Math.max(0, money(options.contribution401k));
  const over401k = contrib401k > cap401k;
  contrib401k = Math.min(contrib401k, cap401k);
  const capHsa = contributionCapHsa(yearBlock, options.hsaCoverage || "self", Boolean(options.hsaAge55));
  let contribHsa = Math.max(0, money(options.contributionHsa));
  const overHsa = contribHsa > capHsa;
  contribHsa = Math.min(contribHsa, capHsa);

  const federalWages = Math.max(0, salary - contrib401k - contribHsa);
  const ficaWages = Math.max(0, salary - contribHsa);
  const federal = computeFederalTax(dataset, {
    year: 2027,
    filingStatus,
    grossIncome: federalWages,
    adjustments: 0,
    itemized: 0,
    age65Count: 0,
    blindCount: 0,
    preferentialIncome: 0,
    applySeniorDeduction: false,
  });
  const fica = ficaTaxes(yearBlock, ficaWages, filingStatus);
  const state = estimateStateTax(options.stateRecord, {
    filingStatus,
    stateTaxableProxy: federalWages,
  });
  const stateTax = state.available ? money(state.tax) : 0;
  const takeHome = salary - contrib401k - contribHsa - federal.tax - fica.total - stateTax;
  const maxedFederalWages = Math.max(0, salary - cap401k - contribHsa);
  const maxedFederal = computeFederalTax(dataset, {
    year: 2027,
    filingStatus,
    grossIncome: maxedFederalWages,
  });
  const extraRoom = Math.max(0, cap401k - contrib401k);
  const savedPerThousand = federal.marginalRate * 1000;

  return {
    salary,
    periods,
    cap401k,
    contrib401k,
    over401k,
    capHsa,
    contribHsa,
    overHsa,
    federalWages,
    ficaWages,
    federal,
    fica,
    state,
    stateTax,
    takeHome,
    perPeriod: {
      salary: salary / periods,
      contribution401k: contrib401k / periods,
      contributionHsa: contribHsa / periods,
      federal: federal.tax / periods,
      socialSecurity: fica.socialSecurity / periods,
      medicare: (fica.medicare + fica.additionalMedicare) / periods,
      state: stateTax / periods,
      takeHome: takeHome / periods,
    },
    optimizer: {
      currentTakeHome: takeHome,
      maxedTakeHome: salary - cap401k - contribHsa - maxedFederal.tax - fica.total - (state.available ? money(estimateStateTax(options.stateRecord, { filingStatus, stateTaxableProxy: maxedFederalWages }).tax) : 0),
      extraRoom,
      savedPerThousand,
      maxedFederalTax: maxedFederal.tax,
    },
  };
}

export function recomputeBaseTax(brackets) {
  const mismatches = [];
  let running = 0;
  for (let i = 0; i < brackets.length; i += 1) {
    const row = brackets[i];
    if (i === 0) {
      if (Math.abs(money(row.base_tax) - 0) > 0.001) {
        mismatches.push({ index: i, expected: 0, actual: row.base_tax });
      }
    } else {
      const prev = brackets[i - 1];
      const width = money(prev.taxable_income_not_over) - money(prev.taxable_income_over);
      running += width * money(prev.rate);
      if (Math.abs(running - money(row.base_tax)) > 0.02) {
        mismatches.push({ index: i, expected: running, actual: row.base_tax });
      }
    }
  }
  return mismatches;
}
