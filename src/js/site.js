import { AFFILIATES_ENABLED, ADSENSE_ENABLED } from "./config.js";

const toggle = document.querySelector("[data-nav-toggle]");
const nav = document.querySelector("[data-nav]");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
}

document.querySelectorAll("[data-affiliate-slot]").forEach((slot) => {
  slot.hidden = !AFFILIATES_ENABLED;
});

document.querySelectorAll("[data-ad-slot]").forEach((slot) => {
  slot.hidden = !ADSENSE_ENABLED;
});

export function loadJson(path) {
  return fetch(path).then((res) => {
    if (!res.ok) throw new Error(`Could not load ${path}`);
    return res.json();
  });
}

export function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota or private mode */
  }
}

export function formatDollars(n) {
  const value = Math.round(Number(n) || 0);
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function formatDollarsCents(n) {
  return (Number(n) || 0).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatPct(rate) {
  return `${((Number(rate) || 0) * 100).toFixed(2).replace(/\.00$/, "")}%`;
}

export function dataUrl() {
  return document.body.dataset.dataUrl || "../data/tax-2027-data.json";
}
