/* clab report kit — figures.js
   Figure numbering. Every `figure > figcaption` gets a bold "Fig N." prefix,
   numbered in page order, so captions are written without one and adding a
   figure never leaves a stale number behind.

   Overrides, on the <figcaption>:
     data-fig="1b"   label it "Fig 1b." (doesn't advance the count)
     data-fig="4"    label it "Fig 4." and continue from 4
     data-fig=""     no label
   A caption that already starts with a hand-written "Fig. 3 —" / "Figure 3:"
   keeps that number (treated as data-fig="3"), with the prefix restyled, so a
   report written before this file existed rebuilds without double labels.

   Cross-references: an EMPTY `<a href="#id" data-figref></a>` whose target is
   a figure, or anything inside one (the chart mount div), is filled with
   "Fig N", so prose stays in sync with the numbering too.

   Auto-run at load; KitFigures.number() re-runs it (idempotent) for figures
   a report inserts later. */
"use strict";

const KitFigures = (() => {
  const LEGACY = /^\s*Fig(?:ure|\.)?\s*([0-9]+[a-z]?)\b\s*[.:—–-]?\s*/i;

  function number(root = document) {
    let n = 0;
    for (const cap of root.querySelectorAll("figure > figcaption")) {
      const fig = cap.parentElement;
      let label;
      if (cap.dataset.figNumbered) label = fig.dataset.figLabel;
      else if (cap.hasAttribute("data-fig")) label = cap.dataset.fig.trim();
      else {
        let first = cap.firstChild;
        if (first?.nodeType === 3 && !first.data.trim()) first = first.nextSibling;
        const bold = first?.nodeType === 1 && /^(B|STRONG)$/.test(first.tagName);
        const text = first?.nodeType === 3 ? first.data : bold ? first.textContent : "";
        const m = text.match(LEGACY);
        if (m && bold && m[0].length >= text.trimEnd().length) { first.remove(); label = m[1]; }
        else if (m && !bold) { first.data = text.slice(m[0].length); label = m[1]; }
        if (label !== undefined) {   // the separator a hand-written prefix left behind
          const t = cap.firstChild;
          if (t?.nodeType === 3) t.data = t.data.replace(/^\s*[.:—–-]?\s*/, "");
        }
      }
      if (label === undefined) label = String(++n);
      else if (/^\d+$/.test(label)) n = +label;
      cap.dataset.figNumbered = "1";
      fig.dataset.figLabel = label;
      if (!label || cap.querySelector(":scope > .fig-num")) continue;
      const b = document.createElement("b");
      b.className = "fig-num";
      b.textContent = `Fig ${label}.`;
      cap.prepend(b, " ");
    }
    for (const a of root.querySelectorAll("a[data-figref]")) {
      const id = (a.getAttribute("href") || "").replace(/^#/, "");
      const label = document.getElementById(id)?.closest("figure")?.dataset.figLabel;
      if (!label) { console.warn(`[kit] data-figref to #${id}: no numbered figure there`); continue; }
      if (!a.textContent.trim() || a.dataset.figrefFilled) {
        a.textContent = `Fig ${label}`;
        a.dataset.figrefFilled = "1";
      }
    }
  }

  if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => number());
  else number();

  return { number };
})();
