# 2027 US Tax Calculator Hub

Static site for [https://jadentrig.github.io/tax-calc-2027/](https://jadentrig.github.io/tax-calc-2027/).

Every displayed tax figure comes from `src/data/tax-2027-data.json`, verified December 26, 2026 against IRS and SSA sources.

```bash
npm run build
npm run verify
npm run preview
```

GitHub Pages deploys `out/` from `.github/workflows/pages.yml` on push to `main`.
