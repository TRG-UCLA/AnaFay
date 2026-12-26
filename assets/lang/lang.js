"use strict";
/* The language switch, shared by every page and module. English is written in the pages and scripts themselves;
   assets/lang/tr.js holds the Turkish, keyed by the English. How to use it: assets/lang/README.md */
const AnaFay = (() => {
  const LANGS = ["en", "tr"], LOCALE = {en: "en-US", tr: "tr-TR"}, KEY = "anafay-lang", dict = {tr: {}}, missing = new Set();
  const store = {get() { try { return localStorage.getItem(KEY); } catch { return null; } }, set(l) { try { localStorage.setItem(KEY, l); } catch {} }};
  const asked = new URLSearchParams(location.search).get("lang");
  if (LANGS.includes(asked)) store.set(asked);
  // the address first, then the visitor's last choice, then the browser's language
  let lang = [asked, store.get(), /^tr\b/i.test(navigator.language) ? "tr" : "en"].find(l => LANGS.includes(l));
  const root = document.documentElement;
  root.lang = lang;
  if (lang !== "en") root.style.visibility = "hidden";          // until the page is translated, so English does not flash

  const lookup = s => { if (lang === "en") return s;
    if (Object.hasOwn(dict[lang], s)) return dict[lang][s];
    if (/^\d{1,3}(,\d{3})+$/.test(s)) return s.replaceAll(",", ".");      // 2,898 is 2.898 in Turkish
    if (/\p{L}/u.test(s)) missing.add(s);
    return null; };
  /* Text for scripts: t("{n} faults", {n: 12}) */
  const t = (s, values = {}) => (lookup(s) ?? s).replace(/\{(\w+)\}/g, (m, k) => k in values ? values[k] : m);
  /* A number the way the language writes it; digits fixes the number of decimals */
  const num = (x, digits) => Number(x).toLocaleString(LOCALE[lang], digits === undefined ? {maximumFractionDigits: 6} : {minimumFractionDigits: digits, maximumFractionDigits: digits});

  /* ---------- text already in the page ----------
     A paragraph with links in it is one entry: "See <1>Methods</1>." Each number stands for an element, which is moved
     to its place in the translated sentence and keeps its address and behavior. */
  const SKIP = "script, style, noscript, code, [data-live]", ATTRIBUTES = ["aria-label", "alt", "title", "placeholder"];
  const units = new WeakMap(), texts = new WeakMap(), attributes = new WeakMap();
  const squeeze = s => s.replace(/\s+/g, " ");
  function read(el) {
    const nodes = [];
    const go = n => [...n.childNodes].map(c => { if (c.nodeType === 3) return squeeze(c.data);
      if (c.nodeType !== 1) return "";
      const i = nodes.push(c);
      return c.childNodes.length && !c.matches(SKIP) ? `<${i}>${go(c)}</${i}>` : `<${i}/>`; }).join("");
    return {key: go(el).trim(), nodes};
  }
  function write(el, text, nodes) {
    const stack = [el]; el.replaceChildren();
    for (const part of text.split(/(<\/?\d+\/?>)/)) {
      const tag = /^<(\/?)(\d+)(\/?)>$/.exec(part);
      if (!tag) { if (part) stack.at(-1).append(part); }
      else if (tag[1]) stack.pop();
      else { const n = nodes[tag[2] - 1]; stack.at(-1).append(n); if (!tag[3]) { n.replaceChildren(); stack.push(n); } }
    }
  }
  function translate(el = document.body) {
    if (el.nodeType === 3) {
      const source = texts.get(el) ?? el.data, key = squeeze(source).trim();
      if (!key) return;
      const out = lookup(key);
      texts.set(el, source); el.data = out === null ? source : source.replace(/\S[\s\S]*\S|\S/, () => out);
      return;
    }
    if (el.nodeType !== 1 || el.matches(SKIP)) return;
    const had = attributes.get(el) ?? {};
    for (const a of ATTRIBUTES) if (a in had || el.hasAttribute(a)) { had[a] ??= el.getAttribute(a); el.setAttribute(a, lookup(had[a]) ?? had[a]); }
    attributes.set(el, had);
    let unit = units.get(el);
    if (!unit && lang !== "en" && [...el.childNodes].some(c => c.nodeType === 3 && c.data.trim())) {
      const r = read(el); if (r.nodes.length && Object.hasOwn(dict[lang], r.key)) units.set(el, unit = r);
    }
    if (unit) write(el, lookup(unit.key) ?? unit.key, unit.nodes);
    else [...el.childNodes].forEach(translate);
  }

  const title = document.title;
  function show() {
    root.lang = lang;
    document.title = title.split(" · ").map(s => t(s)).join(" · ");
    translate();
    document.querySelectorAll("[data-lang]").forEach(b => { b.parentElement.hidden = false; b.setAttribute("aria-pressed", b.dataset.lang === lang); });
    root.style.visibility = "";
  }
  function set(l) {
    if (l === lang || !LANGS.includes(l)) return;
    lang = l; store.set(l);
    const u = new URL(location); if (u.searchParams.has("lang")) { u.searchParams.set("lang", l); history.replaceState(null, "", u); }
    show();
    document.dispatchEvent(new Event("languagechange"));         // scripts that write text draw it again on this
  }
  document.addEventListener("DOMContentLoaded", () => { show();
    document.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => set(b.dataset.lang)); });
  const has = s => lang !== "en" && Object.hasOwn(dict[lang], s);
  return {t, num, has, set, translate, missing, get lang() { return lang; }, add(l, entries) { Object.assign(dict[l], entries); }};
})();
