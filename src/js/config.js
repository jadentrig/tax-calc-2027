export const AFFILIATES_ENABLED = false;
export const ADSENSE_ENABLED = false;
export const ABACUS_NAMESPACE = "jadentrig-tax-calc-2027";
export const SITE_ORIGIN = "https://jadentrig.github.io/tax-calc-2027";
export const TAX_YEAR = 2027;
export const INDEXNOW_KEY = "1e08535d91e48de9ac4049a07dd5f76f";

if (typeof window !== "undefined") {
  window.TAX_CALC_CONFIG = {
    AFFILIATES_ENABLED,
    ADSENSE_ENABLED,
    ABACUS_NAMESPACE,
    SITE_ORIGIN,
    TAX_YEAR,
    INDEXNOW_KEY,
  };
}
