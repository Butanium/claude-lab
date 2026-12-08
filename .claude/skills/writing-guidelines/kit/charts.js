/* clab report kit — charts.js
   Hand-rolled SVG charts per the dataviz-skill procedure: thin marks, hairline
   grid, CI whiskers, hover tooltips with n=, per-run overlays, reference
   lines, low-n convention (desaturate + ⚠), keyboard/screen-reader access.
   Colors are CSS custom properties (var(--series-i)) so themes apply live.
   Every chart takes PRE-AGGREGATED data (Python computes statistics; use
   KitStats only for filter-reactive recomputation).

   Conventions enforced here (don't fight them):
   - series colors follow the entity: pass an explicit seriesIndex per series
     name once, reuse it everywhere; filters must not repaint survivors
   - one y-axis per chart; never dual axes
   - a legend renders for ≥2 series; single series is named by the title
   - tooltips always include n= when the datum carries one */
"use strict";

const KitCharts = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, styleVars = {}) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    for (const [k, v] of Object.entries(styleVars)) e.style[k] = v;
    return e;
  };
  const txt = (x, y, s, attrs = {}) => {
    const t = el("text", { x, y, ...attrs });
    t.textContent = s;
    return t;
  };
  const seriesColor = i => `var(--series-${(i % 8) + 1})`;

  /* percentage formatter for axes and tooltips: one decimal only where the
     value needs it, so a whole-number tick set reads "60%", not "60.0%".
     Deliberately single-argument — it gets passed as a bare callback. */
  const pctFmt = v => {
    const p = 100 * v;
    return (Math.abs(p - Math.round(p)) < 1e-9 ? p.toFixed(0) : p.toFixed(1)) + "%";
  };

  /* rough label-width estimate (11px axis font) for auto-sizing a left
     margin that fits row labels — emoji/wide codepoints counted heavier than
     ASCII. Cheap and generous on purpose: better a little slack than a
     clipped label at the SVG's left edge. */
  function estTextWidth(s, fs = 11) {
    let w = 0;
    for (const ch of String(s)) w += ch.codePointAt(0) > 0x2000 ? fs * 1.15 : fs * 0.56;
    return w;
  }

  /* A "\n" in a group label (groupLabel, or the group key itself) breaks it
     into lines, one <tspan> each: "Cigarette\nteacher" sits flat under its
     bars where the one-line form would be tilted 65°. Whether a label must
     rotate is decided on its LONGEST LINE; one that still has to rotate is
     drawn on one line, since a tilted block of lines fans into its neighbours. */
  const labelLines = s => String(s).split("\n");
  const flatLabel = s => labelLines(s).join(" ");
  function groupText(x, y, s, attrs) {
    const lines = labelLines(s);
    if (lines.length < 2) return txt(x, y, s, attrs);
    const t = txt(x, y, "", attrs);
    lines.forEach((line, i) => {
      const ts = el("tspan", { x, dy: i ? "1.15em" : "0" });
      ts.textContent = line;
      t.appendChild(ts);
    });
    return t;
  }
  /* the label-axis decision shared by the three bar charts: rotate or not, and
     how much the bottom margin (and with it h, so the plot area keeps its
     height) must grow for tilted text or for stacked lines */
  /* wrapLabels: true breaks each line of a group label at spaces so it fits its
     group's slot (estimated width), instead of letting neighbours run into each
     other. It exists for `rotateLabels: false` charts drawn at several widths
     (w: "auto"): "cigarette prompts,\none in 100+30" fits a desktop slot and
     collides at phone width, and no fixed "\n" placement is right for both. A
     single word wider than the slot still rotates the axis, unless rotation is
     forced off. The chart draws and sizes from the returned `label`. */
  function wrapLabel(s, maxW, fs) {
    return labelLines(s).flatMap(line => {
      if (estTextWidth(line, fs) <= maxW) return [line];
      const out = [];
      let cur = "";
      for (const word of line.split(" ")) {
        const next = cur ? `${cur} ${word}` : word;
        if (cur && estTextWidth(next, fs) > maxW) { out.push(cur); cur = word; } else cur = next;
      }
      if (cur) out.push(cur);
      return out;
    }).join("\n");
  }
  function labelAxis(spec, groups, groupLabel, LFS) {
    const m0 = { t: 12, r: 16, b: 34, l: 46, ...spec.m };
    const bw0 = ((spec.w ?? 720) - m0.l - m0.r) / groups.length;
    const label = spec.wrapLabels ? g => wrapLabel(groupLabel(g), bw0 * 0.9, LFS) : groupLabel;
    const lineW = Math.max(0, ...groups.map(g =>
      Math.max(...labelLines(label(g)).map(l => estTextWidth(l, LFS)))));
    const flatW = Math.max(0, ...groups.map(g => estTextWidth(flatLabel(label(g)), LFS)));
    const rotate = spec.rotateLabels ?? (lineW > bw0 * 0.85);
    const nLines = rotate ? 1 : Math.max(1, ...groups.map(g => labelLines(label(g)).length));
    const needB = rotate ? Math.ceil(LFS + 5 + flatW * Math.sin(65 * Math.PI / 180))
                : nLines > 1 ? Math.ceil(LFS + 9 + (nLines - 1) * LFS * 1.15) : 0;
    const bAdj = Math.max(m0.b, needB);
    return { rotate, m0, bAdj, grow: rotate || bAdj > m0.b, label };
  }

  /* Nice round tick values inside [min, max] that NEVER exceed max — so a
     scale ceiling with headroom (yMax 1.05 for whisker/label room) doesn't
     label a tick at 105%. Ticks land on multiples of 1/2/2.5/5 ×10^k; the
     axis floor (yMin, when it is itself a round multiple) is included. */
  function niceTicks(min, max, target = 4) {
    const span = max - min;
    if (!(span > 0) || !Number.isFinite(span)) return [min];
    const rawStep = span / target;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    const step = (norm < 1.5 ? 1 : norm < 2.25 ? 2 : norm < 3.5 ? 2.5 : norm < 7.5 ? 5 : 10) * mag;
    const out = [];
    const eps = 1e-9 * Math.max(1, Math.abs(max));
    for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + eps; v += step)
      out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toFixed(10));
    return out.length ? out : [min];
  }

  /* ---- shared tooltip (viewport-edge aware) ---- */
  let tipEl = null;
  function tip() {
    if (!tipEl) {
      tipEl = document.createElement("div");
      tipEl.className = "kit-tip";
      document.body.appendChild(tipEl);
    }
    return tipEl;
  }
  /* The tooltip that is up RIGHT NOW, so a modifier press can redraw it in
     place. Shift changes what a click would do, and a hint line that only
     caught up on the next mouse movement was a tooltip saying one thing while
     the click did another — for a reader who presses Shift with the pointer
     already parked on a bar, which is how one reads a figure. */
  let shown = null;
  function renderTip(target, html, when, e) {
    if (!target.isConnected || (when && !when(e))) { tip().style.display = "none"; shown = null; return; }
    const t = tip();
    const hs = target.__kitHintShift;
    const hint = (e.shiftKey && (typeof hs === "function" ? hs(e) : target.dataset?.hintShift))
      || target.dataset?.hint;
    t.innerHTML = (typeof html === "function" ? html(e) : html) +
      (hint ? `<span class="tip-hint">${hint}</span>` : "");
    t.style.display = "block";
    const r = t.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 12;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 10;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 10;
    t.style.left = x + "px"; t.style.top = y + "px";
    shown = { target, html, when, e };
  }
  /* `when` gates the tooltip on the live pointer event — the plot background
     carries one that only exists while Shift is held, and a box that appeared
     over every blank pixel of every chart would be noise. */
  function bindTip(target, html, { when = null } = {}) {
    target.addEventListener("mousemove", e => renderTip(target, html, when, e));
    target.addEventListener("mouseleave", () => { tip().style.display = "none"; shown = null; });
    target.addEventListener("focus", () => { /* tooltip text also in aria-label */ });
  }
  /* redraw the open tooltip against a new modifier state, reusing the pointer
     position the reader last put it at */
  function retip(shiftKey) {
    if (!shown) return;
    const { target, html, when, e } = shown;
    renderTip(target, html, when, { clientX: e.clientX, clientY: e.clientY, shiftKey });
  }
  /* Wire a mark to a click handler: pointer cursor, Enter/Space, and a hint
     line the mark's own tooltip picks up (bindTip reads dataset.hint at hover
     time, so the order of the two calls doesn't matter). The hint is why a
     caption never has to say "click a bar to read those rows" — figure
     captions state what is plotted, not how to operate it. spec.clickHint
     rewords the line; spec.clickHint = false drops it. */
  const CLICK_HINT = "click to open these rows";
  const SHIFT_HINT = "⇧ click: every row but these";
  function clickable(mark, spec, fire, shiftHint = null) {
    mark.style.cursor = "pointer";
    if (spec.clickHint !== false) {
      mark.dataset.hint = spec.clickHint || CLICK_HINT;
      if (shiftHint) mark.dataset.hintShift = shiftHint;
    }
    mark.addEventListener("click", fire);
    mark.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fire(e); }
    });
  }

  /* Shift is a live modifier here (it switches what a click means and what the
     hint line says), so the page has to know it is held, not just read it off
     the click. One document-level listener, a class on <body>: the background
     hit zones take their cursor from it. */
  let shiftWired = false, shiftDown = false;
  const shiftHooks = new Set();   /* layers redrawing their hover preview */
  function wireShift() {
    if (shiftWired) return;
    shiftWired = true;
    const set = on => {
      if (on === shiftDown) return;
      shiftDown = on;
      document.body.classList.toggle("kit-shift", on);
      retip(on);
      for (const fn of shiftHooks) {
        if (fn.dead()) shiftHooks.delete(fn);   /* the chart it previewed is gone */
        else fn(on);
      }
    };
    addEventListener("keydown", e => { if (e.key === "Shift") set(true); });
    addEventListener("keyup", e => { if (e.key === "Shift") set(false); });
    addEventListener("blur", () => set(false));
    /* A report is read inside an iframe, and an iframe receives no key events
       until it has focus — so keydown alone made the whole gesture depend on
       having clicked the page first (Clément: "the reactive works only if i
       click on the page first"). Every mouse event carries the modifier state
       regardless of focus, so the pointer reports it: hold Shift, move a pixel,
       and the page knows. Cheap — set() returns immediately when unchanged. */
    for (const ev of ["mousemove", "mouseover", "mousedown"])
      addEventListener(ev, e => set(e.shiftKey), true);
  }

  /* ---- click-to-select: a mark is a set of rows, and so is what it leaves out ----
     `select` is how a mark becomes clickable — the only way, on every chart
     type. The report says which rows a mark stands for; the CHART owns the set
     algebra, so the same gestures work everywhere instead of each report
     re-deriving them (and mostly not bothering):

       click                        rows of this mark
       ⇧ click on a mark            the same slot, every other value of the
                                    dimension the mark itself picks
       ⇧ click on the plot area     the rows no mark covers — inside a group's
                                    column, that group minus every value the
                                    chart plots; outside every column, the
                                    groups the chart doesn't plot at all

     spec.select = {
       rows(d, s, group, sub) -> {dimKey: value},   // required
       go(filters, info),                           // required; info.mode is
                                                    // "only" | "complement" | "outside"
       key, groupKey,        // override the inferred dimensions
       outside: false,       // drop the background gesture
     }

     What (d, s, group, sub) are, per chart — the arguments each one's marks
     naturally have, so a handler reads the same as the old callback's body:
       groupedBars        (value, series, group)
       stackedBars        (value, segment, group)
       groupedStackedBars (value, segment, group, sub)
       line               (point, series)     · group is the point's x
       scatter            (point)             · group is its label / id
       dotStrip, violin   (dot, row)          · group is the row's label
       heatmap            (cell)              · group is the cell's row

     The background gesture needs columns to resolve "here" against, so it is
     live on the bar charts and on `line`; a scatter or a heatmap gets the two
     mark gestures.

     The negated dimension is INFERRED as the filter key that varies between the
     marks of one group (what a sub-bar picks) and the group key as the one that
     varies between groups — so a report that already writes `rows` gets the
     complement for free. Negation leaves here as `{not: [...]}` and the
     explorer resolves it against the values the corpus actually has: a
     complement lands as an ordinary chip selection the reader can see and edit.

     Why ⇧ and not a plain click on the background: an invisible affordance over
     every blank pixel of a figure would have to advertise itself (a cursor, a
     tooltip) all the time, and the figure is meant to be read, not operated. */
  function selectLayer(f, spec, cells, { label = l => String(l[0].group) } = {}) {
    const S = spec.select;
    if (!S || !S.rows || !S.go) return null;
    cells = cells.filter(c => !c.d?.noClick);
    for (const c of cells) c.filters = S.rows(c.d, c.s, c.group, c.sub) || {};
    if (!cells.length) return null;
    const keys = [...new Set(cells.flatMap(c => Object.keys(c.filters)))];
    /* the unit the algebra works in is the SLOT — one stack, one group of bars
       — not necessarily the x category: a chart with two stacks per category
       has two, and "every other value here" means within the stack you clicked */
    const byGroup = new Map();
    for (const c of cells) {
      const k = c.slot ?? c.group;
      if (!byGroup.has(k)) byGroup.set(k, []);
      byGroup.get(k).push(c);
    }
    const vals = (list, k) => [...new Set(list.map(c => c.filters[k]).filter(v => v !== undefined))];
    const perGroup = [...byGroup.values()];
    let markKey = S.key || keys.find(k => perGroup.some(g => vals(g, k).length > 1));
    const groupKey = S.groupKey || keys.find(k => k !== markKey
      && perGroup.every(g => vals(g, k).length === 1) && vals(cells, k).length > 1);
    /* one mark per group (a plain bar chart): the bar IS its group, so the
       dimension it picks is the group's */
    if (!markKey) markKey = groupKey;
    /* keys pinned to one value across `list` travel with the complement: a
       chart drawn over one model stays inside that model when you invert it */
    const constants = (list, skip) => Object.fromEntries(
      keys.filter(k => !skip.includes(k) && vals(list, k).length === 1)
          .map(k => [k, vals(list, k)[0]]));

    /* viewBox units, via the live CTM: the svg is laid out responsively, so
       its on-screen size is not the size the marks were placed in */
    const at = (e, axis) => {
      const ctm = f.svg.getScreenCTM();
      if (!ctm || e.clientX === undefined) return NaN;
      const p = f.svg.createSVGPoint();
      p.x = e.clientX; p.y = e.clientY;
      return p.matrixTransform(ctm.inverse())[axis];
    };
    const info = (c, mode, event) => ({ mode, event, d: c?.d, s: c?.s, group: c?.group, sub: c?.sub });
    function fire(c, e) {
      const shift = !!(e && e.shiftKey);
      const v = c.filters[markKey];
      if (!shift || !markKey || v === undefined)
        return S.go({ ...c.filters }, info(c, "only", e));
      S.go({ ...c.filters, [markKey]: { not: [v] } }, info(c, "complement", e));
    }

    /* A slot owns the full-height band ABOVE its bars (where "this group, but
       none of these bars" is the obvious reading of a click) but not the gutter
       between slots — that empty lane is what makes the chart-level "no bar at
       all anywhere" reachable. PAD keeps the band forgiving at its edges. */
    const PAD = 4;
    const span = g => {
      const l = byGroup.get(g);
      return [Math.min(...l.map(c => c.gx0)) - PAD, Math.max(...l.map(c => c.gx1)) + PAD];
    };
    const groupAt = x => [...byGroup.keys()].find(g => {
      const [a, b] = span(g);
      return x >= a && x <= b;
    });
    const outsideFilters = g => g !== undefined
      ? { ...constants(byGroup.get(g), [markKey]), [markKey]: { not: vals(byGroup.get(g), markKey) } }
      : groupKey
        ? { ...constants(cells, [markKey, groupKey]), [groupKey]: { not: vals(cells, groupKey) } }
        : { ...constants(cells, [markKey]), [markKey]: { not: vals(cells, markKey) } };

    /* The background gesture needs COLUMNS to resolve "here" against, and a
       frame to cover: bars and their kin pass gx0/gx1, a scatter has no such
       structure and gets the two mark gestures only. */
    /* ---- the complement, drawn ----
       A ⇧ click opens rows the figure does not draw, so the hover shows which:
       a wash over the part of the slot the mark leaves out — the rest of the
       stack, or the rest of the bar's denominator. Where "all of it" sits above
       the axis ceiling (a 10% rate on a 16% axis leaves an 90% complement), the
       wash is cut with a torn edge instead of a rounded cap, so it reads as
       continuing past the frame rather than ending at it. */
    let ghostEl = null;
    const clearGhost = () => {
      ghostEl?.remove();
      ghostEl = null;
    };
    function tornTop(x, y, w, h) {
      const step = 7, amp = 3.5;
      let d = `M${x},${y + h}L${x},${y + amp}`, up = false;
      for (let px = x; px < x + w - 0.01; px += step) {
        d += `L${Math.min(px + step, x + w)},${y + (up ? amp : 0)}`;
        up = !up;
      }
      return el("path", { d: d + `L${x + w},${y + h}Z`, class: "ghost-fill" });
    }
    function drawGhost(c) {
      clearGhost();
      if (!c || !c.ink || !(f.iw > 0) || c.whole == null) return;
      const top = f.m.t;
      const ceil = Math.max(c.whole, top);
      const clipped = c.whole < top - 0.5;
      const g = el("g", { class: "kit-ghost", "pointer-events": "none" });
      /* The wash stays inside the mark's OWN width. Every bar is its own
         question with its own denominator, and its ⇧ click is its own wiring —
         so the preview may never reach across to a neighbour, which would read
         as the two being hovered together (Clément: "i see that the shift is
         hovering both bars at the same time"). Above the mark and below it,
         nowhere else: for a stacked segment that is the rest of its stack, for
         a bar the rest of its denominator. */
      const ink = c.ink;
      const bands = [
        [ceil, ink.top, ink.x, ink.w],        /* over it */
        [ink.bot, c.base, ink.x, ink.w],      /* under it */
      ];
      for (const [y1, y2, x, w] of bands) {
        if (!(w > 0.5)) continue;
        if (!(y2 - y1 > 0.5)) continue;
        g.appendChild(clipped && Math.abs(y1 - top) < 0.5
          ? tornTop(x, y1, w, y2 - y1)
          : el("rect", { x, y: y1, width: w, height: y2 - y1, rx: 2, class: "ghost-fill" }));
      }
      if (g.childNodes.length) { f.svg.appendChild(g); ghostEl = g; }
    }
    /* what the pointer is on, so Shift going down redraws the preview without
       waiting for the reader to move the mouse */
    let hoverCell = null;
    const preview = () => (shiftDown && hoverCell ? drawGhost(hoverCell.c) : clearGhost());
    preview.dead = () => !f.svg.isConnected;
    shiftHooks.add(preview);

    function mount() {
      if (S.outside === false || !markKey) return;
      if (!(f.iw > 0) || !cells.some(c => Number.isFinite(c.gx0))) return;
      const bg = el("rect", { x: f.m.l, y: f.m.t, width: f.iw, height: f.ih,
        class: "kit-bg" }, { fill: "transparent" });
      f.svg.insertBefore(bg, f.svg.firstChild);
      const atX = e => at(e, "x");
      bindTip(bg, e => {
        const g = groupAt(atX(e));
        return g !== undefined
          ? `<span class="tip-head">${label(byGroup.get(g))}</span><br>rows here that no bar covers`
          : `rows that no bar in this chart covers`;
      }, { when: e => e.shiftKey });
      bg.addEventListener("click", e => {
        if (!e.shiftKey) return;
        const g = groupAt(atX(e));
        S.go(outsideFilters(g), { ...info(null, "outside", e), group: g });
      });
    }
    return { fire, mount, cells, shiftHint: markKey ? SHIFT_HINT : null,
             hover(c, e) { hoverCell = c && { c, e }; preview(); } };
  }

  /* build the layer, make every mark it kept clickable, add the background */
  function wireSelect(f, spec, cells, opts) {
    const sel = selectLayer(f, spec, cells, opts);
    if (!sel) return null;
    /* not only where the background gesture mounts: every select chart has a
       hint line and a preview that answer to the key */
    wireShift();
    for (const c of sel.cells) if (c.hit) {
      clickable(c.hit, spec, e => sel.fire(c, e), sel.shiftHint);
      c.hit.addEventListener("mousemove", e => sel.hover(c, e));
      c.hit.addEventListener("mouseleave", () => sel.hover(null));
    }
    sel.mount();
    return sel;
  }

  function a11y(mark, label) {
    mark.classList.add("mark");
    mark.setAttribute("tabindex", "0");
    mark.setAttribute("role", "img");
    mark.setAttribute("aria-label", label);
  }

  /* ---- legend ----
     items: [{name, color | glyph, full, key}]. When the chart passes its spec and
     that spec carries a toggle context (see `interactive`), every entry becomes a
     button that hides/shows its series. Entries stay <span>s either way — a report
     that reaches into the legend to relabel it does so through `span > span.sw`. */
  /* The legend's 1rem assumes the SVG is scaled UP to its container (viewBox 720 →
     ~1000px ≈ ×1.4, so an 11px mark label lands near 16px). A row of small multiples
     breaks that assumption in the other direction — a 520-viewBox panel in a 490px
     grid cell renders at ×0.94, where 11px stays 11px and a 1rem legend towers over
     the axis text. So size the legend to the chart's ACTUAL rendered text instead of
     to an assumed scale. Falls back to the stylesheet's 1rem when nothing is
     measurable yet (a chart inside a closed <details> has zero width). */
  function sizeToChart(legendEl, container) {
    /* sharedLegend() mounts into its own empty wrapper, so the chart is a sibling of an
       ancestor rather than a descendant — walk up a couple of levels before giving up */
    let svg = null, node = container;
    for (let i = 0; i < 3 && node && !svg; i++, node = node.parentElement)
      svg = node.querySelector(".kit-chart svg") || node.querySelector("svg");
    if (!svg) return;
    const vb = svg.viewBox?.baseVal?.width;
    if (!vb) return;
    const fit = () => {
      const w = svg.getBoundingClientRect().width;
      if (!w) return;
      /* 11px is .kit-chart text; never shrink below 11px on screen (unreadable) nor
         grow past the 1rem the stylesheet would have used */
      const px = Math.max(11, Math.min(16, (11 * w) / vb));
      legendEl.style.fontSize = px.toFixed(1) + "px";
    };
    fit();
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(fit).observe(svg);
  }

  /* A legend swatch that looks like its mark. An item may carry
       hatch: true | "/" | "\\" | "x"   a hatched square, as the bars' hatch
       line: true (+ dash: true | "<dasharray>")   a short stroke, dashed like the line
       shape: "circle" | "diamond" | "square" | "triangle" (+ hollow: true)   a point
         mark, as forest draws it (filled, or hollow for an interval across the reference)
     Explicit items (`legendItems`, `sharedLegend` entries) use them as given;
     a chart's automatic legend does only with `legendMarks: true`, so a report
     that never asked keeps the plain squares it was published with. */
  const dashArray = dash => (typeof dash === "string" ? dash : "5 4");
  /* one path per point shape, sized to read as the same area as a circle of r */
  function shapePath(shape, cx, cy, r) {
    if (shape === "diamond") { const d = r * 1.3;
      return `M${cx},${cy - d}L${cx + d},${cy}L${cx},${cy + d}L${cx - d},${cy}Z`; }
    if (shape === "square") { const d = r * 0.9;
      return `M${cx - d},${cy - d}h${2 * d}v${2 * d}h${-2 * d}Z`; }
    if (shape === "triangle") { const d = r * 1.25;
      return `M${cx},${cy - d}L${cx + d * 0.95},${cy + d * 0.7}L${cx - d * 0.95},${cy + d * 0.7}Z`; }
    return `M${cx - r},${cy}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
  }
  const hatchBg = (color, shape) => {
    const stripe = deg => `repeating-linear-gradient(${deg}deg, ${color} 0 2.6px, var(--surface) 2.6px 4.2px)`;
    return shape === "x"
      ? `repeating-linear-gradient(45deg, transparent 0 2.6px, var(--surface) 2.6px 4.2px), ${stripe(-45)}`
      : stripe(shape === "\\" ? -45 : 45);
  };
  function swatchHtml(it) {
    if (it.glyph) return `<span class="glyph">${it.glyph}</span>`;
    if (it.shape) return `<svg class="sw-line" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">` +
      `<path d="${shapePath(it.shape, 7, 7, 4.6)}" style="fill:${it.hollow ? "var(--surface)" : it.color};` +
      `stroke:${it.color};stroke-width:1.6"/></svg>`;
    if (it.line) return `<svg class="sw-line" width="24" height="10" viewBox="0 0 24 10" aria-hidden="true">` +
      `<line x1="2" y1="5" x2="22" y2="5" style="stroke:${it.color};stroke-width:2.4;stroke-linecap:round` +
      (it.dash ? `;stroke-dasharray:${dashArray(it.dash)}` : "") + `"/></svg>`;
    return `<span class="sw" style="background:${it.hatch ? hatchBg(it.color, it.hatch) : it.color}"></span>`;
  }
  function legend(container, items, spec = null) {
    if (items.length < 2) return;
    const ctx = spec && spec.__legend;
    const div = document.createElement("div");
    div.className = "kit-legend" + (ctx ? " kit-legend-live" : "");
    for (const it of items) {
      const e = document.createElement("span");
      e.innerHTML = swatchHtml(it) + (KitCards?.esc(it.name) ?? it.name);
      const full = it.full && it.full !== it.name ? it.full : "";
      if (full) e.title = full;
      if (ctx) {
        const key = it.key ?? it.name;
        const off = ctx.hidden.has(key);
        if (off) e.className = "off";
        e.setAttribute("role", "button");
        e.setAttribute("tabindex", "0");
        e.setAttribute("aria-pressed", String(!off));
        e.title = (full ? full + " — " : "") + (off ? "click to show" : "click to hide");
        e.addEventListener("click", () => ctx.toggle(key));
        e.addEventListener("keydown", ev => {
          if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ctx.toggle(key); }
        });
      }
      div.appendChild(e);
    }
    container.appendChild(div);
    sizeToChart(div, container);
  }

  /* ---- interactive legend: a click drops a series and re-draws ----
     Re-render rather than hiding marks in place, because what stays has to
     re-lay out: grouped slots widen, a stack compacts to the segments still
     shown. (The stack's scale stays the group's full total, so a partial stack
     reads as partial rather than silently renormalizing to 100%.) Series colors
     are pinned to their ORIGINAL index before anything is dropped — the kit's
     standing rule is that filtering never repaints the survivors.

     On only when each legend entry maps to a series, which is what makes the
     click meaningful: a chart with custom `legendItems` keeps a static legend
     unless its items carry a `key` naming a series. `legendToggle: false` opts
     out. The last visible series can't be hidden — an empty chart is never what
     the click meant.

     Panels that SHARE one legend (the pattern where every panel but the last
     passes `legendItems: []`) must share its toggles, or the legend would
     silently control one panel and label several. Pass the same
     `legendGroup: KitCharts.legendGroup()` to each: one click re-renders all of
     them. They match on series NAME, so the panels have to name their series
     the same way — which a shared legend already assumed.

     Prefer `sharedLegend()` below over hosting that legend in a panel. */
  function legendGroup() { return { hidden: new Set(), members: [] }; }
  const pinColors = list => list.map((s, i) => ({ ...s, seriesIndex: s.seriesIndex ?? i }));

  /* ---- one legend for a row of panels, rendered OUTSIDE them ----
     Hosting the shared legend in a panel (`legendItems: []` on all but one) has
     two costs: it wraps to that panel's width instead of the row's — four series
     over a 460px panel is two ragged lines pinned to one side — and it reads as
     that panel's legend. Suppress it everywhere (`legendItems: []` on EVERY
     panel + the same `legendGroup`), then call this on the panels' container
     with the same series list: full-width, one line, and a click drives them all.

       const lg = KitCharts.legendGroup();
       for (...) KitCharts.line(cell, { series, legendGroup: lg, legendItems: [] });
       KitCharts.sharedLegend(host, series, lg);

     Call it after the panels exist so a pre-hidden series (`lg.hidden.add(...)`)
     is already reflected. Series are matched by name, as in `legendGroup`. */
  function sharedLegend(container, series, grp) {
    const items = pinColors(series).map(s => ({
      name: s.name, full: s.full, key: s.key ?? s.name,
      color: s.color || seriesColor(s.seriesIndex),
      hatch: s.hatch, line: s.line, dash: s.dash,
    }));
    const host = document.createElement("div");   /* not el(): that one is SVG-namespaced */
    host.className = "kit-legend-row";
    container.appendChild(host);
    const toggle = key => {
      if (grp.hidden.has(key)) grp.hidden.delete(key);
      else if (grp.hidden.size + 1 < items.length) grp.hidden.add(key);
      else return;   /* never hide the last visible series */
      for (const repaint of [...grp.members]) repaint();
      paint();
    };
    function paint() {
      host.textContent = "";
      legend(host, items, { __legend: { hidden: grp.hidden, toggle } });
    }
    paint();
    return host;
  }

  /* null = this chart's legend can't drive a toggle (suppressed, or its entries
     don't name series). It can still FOLLOW one, through a legendGroup. */
  function legendItemsFor(spec, list, auto) {
    if (!list || list.length < 2) return null;
    const items = (spec.legendItems || auto(list)).map(it => ({ ...it, key: it.key ?? it.name }));
    const names = new Set(list.map(s => s.name));
    return items.length >= 2 && items.every(it => names.has(it.key)) ? items : null;
  }
  /* legendMarks: line charts' entries become strokes with the series' dash,
     hatched segments' entries hatched squares (see swatchHtml) */
  const marksOf = (s, spec, line) => !spec?.legendMarks ? {}
    : line ? { line: true, dash: s.dash } : s.hatch ? { hatch: s.hatch } : {};
  const swatches = (l, spec, line) => l.map(s => ({ name: s.name, full: s.full,
    color: s.color || seriesColor(s.seriesIndex), ...marksOf(s, spec, line) }));

  /* w: "auto" sizes the viewBox to the container's CSS width at draw time, so the
     chart's 11px text renders at 11px whether the panel is 1000px or 370px wide
     (a fixed w scales every glyph with the panel). Pair it with responsive()
     below so a later change of width redraws. */
  const autoW = (container, spec) => spec.w === "auto"
    ? { ...spec, w: Math.round(container.getBoundingClientRect().width) || 720 } : spec;

  function interactive(draw, plan) {
    return function (container, spec) {
      spec = autoW(container, spec);
      const p = plan(spec);
      const grp = spec.legendGroup || null;
      if (spec.legendToggle === false || !(p.items || grp)) return draw(container, spec);
      const hidden = grp ? grp.hidden : new Set();
      /* the chart's nodes are re-created on every toggle; this anchor holds
         their place, so anything the caller appended after the chart (a caption,
         a sibling panel) stays after it */
      const anchor = container.appendChild(document.createComment("kit-chart"));
      let mine = [], out = null;
      const toggle = key => {
        if (hidden.has(key)) hidden.delete(key);
        else if (hidden.size + 1 < p.items.length) hidden.add(key);
        else return;
        for (const repaint of (grp ? [...grp.members] : [paint])) repaint();
      };
      /* a chart the report has since redrawn (a responsive() redraw, a metric
         switch) leaves its painter in the group; repainting it would draw a
         second copy into the live container. Its anchor is gone, so it drops
         out instead. The first paint is exempt: a chart may be drawn into a
         node the report attaches afterwards. */
      let first = true;
      function paint() {
        if (!first && !anchor.isConnected) {
          if (grp) grp.members.splice(grp.members.indexOf(paint), 1);
          return;
        }
        first = false;
        for (const n of mine) n.remove();
        const at = container.childNodes.length;
        out = draw(container, { ...p.apply(hidden),
          ...(p.items ? { legendItems: p.items, __legend: { hidden, toggle } } : {}) });
        mine = [...container.childNodes].slice(at);
        for (const n of mine) container.insertBefore(n, anchor);
      }
      if (grp) grp.members.push(paint);
      paint();
      return out;
    };
  }

  const planSeries = (key, line = false) => spec => {
    const list = pinColors(spec[key] || []);
    return { items: legendItemsFor(spec, list, l => swatches(l, spec, line)),
             apply: h => ({ ...spec, [key]: list.filter(s => !h.has(s.name)) }) };
  };
  const planScatter = spec => {
    const defs = pinColors(spec.seriesDef || []);
    return { items: legendItemsFor(spec, defs, swatches), apply: h => ({ ...spec,
      seriesDef: defs.filter(s => !h.has(s.name)),
      points: spec.points.filter(p => !h.has(p.series)),
      arrows: (spec.arrows || []).filter(a => !h.has(a.series)) }) };
  };

  /* ---- frame: margins, scales, axes, gridlines ---- */
  function frame(container, { w = 720, h = 300, m = { t: 12, r: 16, b: 34, l: 46 },
                              yMin = 0, yMax = 1, yFmt = v => v, yTitle = "", yTicks = null,
                              yTickLabels = true, xTitle = "" }) {
    container.classList.add("kit-chart");
    m = { t: 12, r: 16, b: 34, l: 46, ...m };   /* partial m merges; missing keys were NaN */
    const ticks = yTicks || niceTicks(yMin, yMax);
    /* the x title sits below the tick labels; take the room out of the plot
       area rather than growing h, so a row of panels keeps one height */
    if (xTitle) m = { ...m, b: m.b + 14 };
    /* the rotated y title sits in a ~12px band at the left edge while tick
       labels end at m.l - 6; with wide labels ("60.0%") a default m.l puts the
       two in contact. Widen (never narrow) the margin to fit both. */
    if (yTitle) {
      const labelW = yTickLabels
        ? Math.max(...ticks.map(v => estTextWidth(yFmt(v)))) : 0;
      m = { ...m, l: Math.max(m.l, Math.ceil(labelW + 28)) };
    }
    const svg = el("svg", { viewBox: `0 0 ${w} ${h}` });
    const iw = w - m.l - m.r, ih = h - m.t - m.b;
    const y = v => m.t + ih - ((v - yMin) / (yMax - yMin || 1)) * ih;
    const g = el("g");
    svg.appendChild(g);
    /* tick VALUES are round numbers within [yMin, yMax] — decoupled from the
       scale ceiling so headroom (yMax > data max) never yields a >100% tick */
    for (const v of ticks) {
      const yy = y(v), isBase = Math.abs(v - yMin) < 1e-9;
      g.appendChild(el("line", { x1: m.l, x2: m.l + iw, y1: yy, y2: yy, class: isBase ? "baseline" : "gridline" }));
      /* yTickLabels: false = shared-axis panel (a row sibling carries the
         numbers); gridlines stay so the panels still read on one scale */
      if (yTickLabels) g.appendChild(txt(m.l - 6, yy + 3.5, yFmt(v), { "text-anchor": "end", class: "num" }));
    }
    if (yTitle) {
      const t = txt(0, 0, yTitle, { class: "axis-title", "text-anchor": "middle" });
      t.setAttribute("transform", `translate(12 ${m.t + ih / 2}) rotate(-90)`);
      svg.appendChild(t);
    }
    if (xTitle) svg.appendChild(txt(m.l + iw / 2, h - 4, xTitle,
      { "text-anchor": "middle", class: "axis-title" }));
    container.appendChild(svg);
    return { svg, y, m, iw, ih, w, h };
  }

  function refLine(f, { y: v, label, cls = "refline" }) {
    const yy = f.y(v);
    f.svg.appendChild(el("line", { x1: f.m.l, x2: f.m.l + f.iw, y1: yy, y2: yy, class: cls }));
    if (label) f.svg.appendChild(txt(f.m.l + f.iw - 2, yy - 4, label, { "text-anchor": "end", class: "axis-title" }));
  }

  const fmtN = d => d.n !== undefined ? ` (n=${d.n})` : "";
  const ciTxt = d => (d.lo !== undefined && Number.isFinite(d.lo))
    ? ` [${(d.fmt || String)(d.lo)}, ${(d.fmt || String)(d.hi)}]` : "";

  /* shared hatch-pattern factory (used by stackedBars segments and
     groupedBars per-value hatch) */
  let hatchSeq = 0;
  function makeHatch(defs, color, shape) {
    const id = `kit-hatch-${hatchSeq++}`;
    const rot = shape === "\\" ? "rotate(-45)" : "rotate(45)";
    const p = el("pattern", { id, width: 5, height: 5, patternTransform: rot, patternUnits: "userSpaceOnUse" });
    p.appendChild(el("rect", { width: 5, height: 5 }, { fill: color }));
    p.appendChild(el("line", { x1: 0, y1: 0, x2: 0, y2: 5 }, { stroke: "var(--surface)", strokeWidth: 2 }));
    if (shape === "x") p.appendChild(el("line", { x1: 0, y1: 0, x2: 5, y2: 0 }, { stroke: "var(--surface)", strokeWidth: 2 }));
    defs.appendChild(p);
    return `url(#${id})`;
  }

  /* ---- grouped bars with CI whiskers + per-run dot overlays ----
     spec: { groups, series: [{name, seriesIndex}], values: [{group, series,
       est, lo, hi, n, points: [{label, value, n, lo, hi}]}], yMax, yFmt, yTitle,
       baseline: {y,label}, lowN, w, h,
       pointGo?: (point, value, series, group) => void }
     pointGo makes the per-run dots doors too (one run = one row to open): each
     gets an invisible 9px halo, drawn after every other mark so no bar's hit
     column swallows it. A point with p.noClick stays inert. */
  function groupedBars(container, spec) {
    const { groups, series, values, lowN = 0 } = spec;
    /* groupFull/seriesFull: optional (glyph -> full string) resolvers so an
       axis can show a compact label while the tooltip/a11y text spells the
       entity out — group identity (matching) always stays on the raw
       `groups`/`value.group` strings, only the DISPLAYED text changes.
       groupLabel: optional (key -> axis text) resolver, separate from
       groupFull — lets `groups`/`value.group` be a unique join key (e.g. a
       model's short lab code) even when several keys legitimately render the
       same compact glyph (variants of one trait combo); matching never uses
       the rendered text, only the key. Defaults to identity for callers that
       still pass the display text directly as the key. */
    const groupFull = spec.groupFull || (g => g), seriesFull = spec.seriesFull || (s => s.name);
    const groupLabel = spec.groupLabel || (g => g);
    /* showN defaults to "on when it matters": with conditional denominators the
       bars aren't comparable at a glance unless each n is on the chart, while
       an all-equal-n chart would just be noisier for it. Explicit showN wins. */
    const allN = values.map(v => v.n).filter(Number.isFinite);
    const showN = spec.showN ?? (allN.length > 1 &&
      Math.max(...allN) > 1.25 * Math.min(...allN));
    /* labelSize: group-axis font size in viewBox units. The default 11 is
       relative to a ~720 viewBox; a chart that widens its viewBox to fit more
       groups shrinks every fixed-unit glyph on screen, so wide charts (and
       emoji labels, which need the room) pass this explicitly. */
    const LFS = spec.labelSize ?? 11;
    /* auto-rotate group labels when they're too wide for their slot to sit
       horizontally without overlapping neighbors — decided from the same
       margins frame() will use. Rotation is steep (65°, not heatmap's 35°):
       at 35° a label much longer than its own slot still fans out across
       neighboring slots and collides with THEIR labels; 65° keeps a label's
       horizontal footprint within roughly its own slot width even when it's
       2-3x longer than its neighbors (cos 65° ≈ 0.42 vs cos 35° ≈ 0.82).
       Bottom margin is sized to the actual longest label so it isn't clipped. */
    const ROT = 65;
    /* rotateLabels forces the decision either way — glyph-only axes read badly
       tilted even when the estimator thinks they're a hair too wide */
    const { rotate, m0, bAdj, grow, label: labelOf } = labelAxis(spec, groups, groupLabel, LFS);
    /* growing the bottom margin must grow h too, or the extra label room
       eats directly into the plot area (bars/lines get crushed) */
    const f = frame(container, grow
      ? { ...spec, m: { ...m0, b: bAdj }, h: (spec.h ?? 300) + (bAdj - m0.b) }
      : spec);
    const defs = el("defs");
    f.svg.appendChild(defs);
    const bw = f.iw / groups.length;
    const slot = bw / (series.length + 0.8);
    const colorOf = s => s.color || seriesColor(s.seriesIndex ?? series.indexOf(s));
    const y0 = f.y(Math.max(spec.yMin ?? 0, 0));
    const cells = [];   /* one per drawn bar, for spec.select (see selectLayer) */
    const halos = [];   /* clickable per-run dots, appended last (see pointGo) */
    /* what "all the rows this bar counts" is worth on the y axis, for the
       complement wash. A rate axis knows it (1); a count axis does not, and
       `select.whole` is how a report says — pass null to drop the wash. */
    const WHOLE = spec.select && "whole" in spec.select ? spec.select.whole
                : (spec.yMax ?? 1) <= 1 ? 1 : null;
    /* mergePoints: true | {unit}: per-run dots with the SAME value become one dot
       carrying a count. Per-prompt shares sit on a grid (multiples of 1/10 at 10
       draws a prompt), so 70 prompts drew 70 dots on a dozen rows, a column of
       rings that hides the spread it exists to show. A merged dot's area is
       proportional to its count, the chart's biggest at min(7, 42% of the bar);
       it never drops below a lone dot's size. Its tooltip says "k of N <unit>"
       with n summed over its points; `p.merged` lists them for a pointGo. A
       point with its own interval (p.lo) is never merged. */
    const mergeOpt = spec.mergePoints
      ? { unit: "runs", ...(spec.mergePoints === true ? {} : spec.mergePoints) } : null;
    const dotsOf = new Map();
    for (const d of values) {
      const pts = d.points || [];
      if (!mergeOpt) { dotsOf.set(d, pts); continue; }
      const byVal = new Map(), out = [];
      for (const p of pts) {
        if (Number.isFinite(p.lo)) { out.push(p); continue; }
        const k = Math.round(p.value * 1e9);
        if (!byVal.has(k)) { byVal.set(k, []); out.push(byVal.get(k)); }
        byVal.get(k).push(p);
      }
      dotsOf.set(d, out.map(m => !Array.isArray(m) ? m : m.length === 1 ? m[0] : {
        label: `${m.length} of ${pts.length} ${mergeOpt.unit}`, value: m[0].value,
        count: m.length, merged: m, color: m[0].color,
        ...(m.every(q => Number.isFinite(q.n)) ? { n: m.reduce((a, q) => a + q.n, 0) } : {}),
      }));
    }
    const kMax = Math.max(1, ...[...dotsOf.values()].flatMap(ps => ps.map(p => p.count || 1)));
    const lone = p => p.n ? Math.min(5, 2 + 1.1 * Math.sqrt(p.n) / 3) : 2.6;
    /* A group's label sits under the bars that group actually draws, not under
       the middle of its slot. Empty slots are common — a series with no value
       here, or one the reader just hid from the legend — and a label centred on
       the whole slot then points at blank canvas, or worse, at the neighbouring
       group's bars. Empty group: fall back to the slot centre. */
    const labelDx = gname => {
      const at = series.reduce((acc, s, si) =>
        values.some(v => v.group === gname && v.series === s.name) ? (acc.push(si), acc) : acc, []);
      if (!at.length) return bw / 2;
      return bw * 0.12 + (at[0] * slot + at[at.length - 1] * slot + slot * 0.82) / 2;
    };
    /* n= labels placed so far, for collision bumps: chart-wide, since the last bar of one group sits next to the
       first bar of the next and their labels collide as easily as two in one group */
    const placedN = [];
    groups.forEach((gname, gi) => {
      const gx = f.m.l + gi * bw;
      const glabel = labelOf(gname);
      const lattr = LFS === 11 ? {} : { "font-size": LFS };
      const lx = gx + labelDx(gname);
      if (rotate) {
        const t = txt(0, 0, flatLabel(glabel), { "text-anchor": "end", ...lattr });
        t.setAttribute("transform", `translate(${lx + 3} ${f.h - f.m.b + LFS + 1}) rotate(-${ROT})`);
        f.svg.appendChild(t);
      } else {
        f.svg.appendChild(groupText(lx, f.h - f.m.b + LFS + 5, glabel, { "text-anchor": "middle", ...lattr }));
      }
      series.forEach((s, si) => {
        const d = values.find(v => v.group === gname && v.series === s.name);
        if (!d) return;
        const x = gx + bw * 0.12 + si * slot;
        const bwid = slot * 0.82;
        /* same clamp as the whiskers: a value above a fixed ceiling draws a
           full-height bar rather than painting over the chart's own margins */
        const yv = Math.max(f.m.t, Math.min(f.m.t + f.ih, f.y(d.est)));
        const low = lowN && d.n !== undefined && d.n < lowN;
        const fmt = spec.yFmt || String;
        /* a value may override its own fill / opacity / hatch — e.g. a risk bar
           solid and its matched conditional bar hatched, both keeping the
           entity's color (d.hatch: true | "/" | "\\" | "x") */
        const fillColor = d.color || colorOf(s);
        /* hover halo: a full-height column band in the bar's color, behind the
           bar (in DOM before it), revealed while the hit zone is hovered/focused */
        const halo = el("rect", { x: x - 3, y: f.m.t, width: bwid + 6, height: f.ih,
          rx: 3, class: "halo", "pointer-events": "none" }, { fill: fillColor });
        f.svg.appendChild(halo);
        const bar = el("rect", {
          x, y: Math.min(yv, y0), width: bwid, height: Math.abs(y0 - yv),
          rx: 2, class: low ? "low-n" : "",
        }, { fill: d.hatch ? makeHatch(defs, fillColor, typeof d.hatch === "string" ? d.hatch : "/") : fillColor,
             fillOpacity: d.op ?? 1 });
        f.svg.appendChild(bar);
        /* whiskers are clamped to the plot area, and a clamped end loses its
           cap — so an interval running past the ceiling reads as "continues"
           rather than "ends here". Without this, a chart with a deliberately
           fixed yMax (the one thing that makes bar heights comparable across
           filter positions) has to grow its axis for any filtered cell with a
           wide interval, which is exactly the rescaling it was fixed to avoid. */
        if (Number.isFinite(d.lo)) {
          const cx = x + bwid / 2, lim = v => Math.max(f.m.t, Math.min(f.m.t + f.ih, v));
          const yl = f.y(d.lo), yh = f.y(d.hi);
          const segs = [{ x1: cx, x2: cx, y1: lim(yl), y2: lim(yh) }];
          if (lim(yl) === yl) segs.push({ x1: cx - 3, x2: cx + 3, y1: yl, y2: yl });
          if (lim(yh) === yh) segs.push({ x1: cx - 3, x2: cx + 3, y1: yh, y2: yh });
          /* whiskerHalo: a surface-coloured underlay, so the ink whisker reads on
             any fill. --ink-2 sits at 1.1–2.8:1 against the kit's own series
             fills in light mode; on a dark bar the interval was all but gone. */
          if (spec.whiskerHalo)
            for (const s of segs) f.svg.appendChild(el("line", { ...s, class: "whisker-halo" }));
          for (const s of segs) f.svg.appendChild(el("line", { ...s, class: "whisker" }));
        }
        /* showN: permanent small n= label above the whisker/bar top. Neighbors
           at similar heights collide (a fixed series stagger cancels out when
           whisker tops differ), so bump each label up until it clears every
           already-placed label it horizontally overlaps. */
        if (showN && d.n !== undefined) {
          const cx = x + bwid / 2;
          const t = txt(cx, 0, `n=${d.n}`,
            { "text-anchor": "middle", class: "num", "font-size": spec.nLabelSize ?? 9,
              "pointer-events": "none" });
          f.svg.appendChild(t);
          /* measure the label as drawn: `.kit-chart text` sets 11px in CSS, which beats the font-size
             attribute, so an estimate at nLabelSize undercounted and neighbours printed into each other.
             The estimate stays the fallback for a chart drawn while hidden (nothing is measurable). */
          const nfs = parseFloat(getComputedStyle(t).fontSize) || spec.nLabelSize || 9;
          let tw = 0;
          try { tw = t.getComputedTextLength(); } catch { /* not rendered */ }
          const halfW = (tw || estTextWidth(`n=${d.n}`, nfs)) / 2;
          let ny = Math.min(yv, Number.isFinite(d.hi) ? f.y(d.hi) : yv) - 4;
          for (let guard = 0; guard < 8; guard++) {
            const hit = placedN.find(p => Math.abs(p.cx - cx) < p.halfW + halfW + 2 &&
                                          Math.abs(p.y - ny) < nfs + 1);
            if (!hit) break;
            ny = hit.y - nfs - 1;
          }
          placedN.push({ cx, halfW, y: ny });
          t.setAttribute("y", ny);
        }
        /* hit zone = the bar's full-height column, not the bar rect — a 2%
           bar is otherwise nearly unhoverable, and clicks shouldn't demand
           pixel aim. Carries the tooltip, keyboard focus, and click; drawn
           after the bar so it wins pointer events, before points/overlays so
           those keep their own tooltips. */
        const label = `${seriesFull(s)}, ${groupFull(gname)}: ${fmt(d.est)}${ciTxt({ ...d, fmt })}${fmtN(d)}${low ? " ⚠ low n" : ""}`;
        const hit = el("rect", { x: gx + bw * 0.12 + si * slot, y: f.m.t,
          width: slot, height: f.ih }, { fill: "transparent" });
        a11y(hit, label);
        bindTip(hit, `<span class="tip-head">${groupFull(gname)} · ${seriesFull(s)}</span>${d.tipExtra ? `<br>${d.tipExtra}` : ""}<br>${fmt(d.est)}${ciTxt({ ...d, fmt })}${fmtN(d)}${low ? ` <span style="color:var(--warn-ink)">⚠ low n</span>` : ""}`);
        const glow = on => halo.style.opacity = on ? 1 : 0;
        hit.addEventListener("mouseenter", () => glow(true));
        hit.addEventListener("mouseleave", () => glow(false));
        hit.addEventListener("focus", () => glow(true));
        hit.addEventListener("blur", () => glow(false));
        /* d.noClick opts one bar out: a chart where only some bars lead
           somewhere (an observed rate you can open, next to a baseline whose
           rows aren't in the page) must not advertise a click on the others */
        cells.push({ d, s, group: gname, hit,
                     gx0: gx + bw * 0.12 + si * slot, gx1: gx + bw * 0.12 + (si + 1) * slot,
                     ink: { x, w: bwid, top: Math.min(yv, y0), bot: Math.max(yv, y0) },
                     base: y0, whole: WHOLE == null ? null : f.y(WHOLE) });
        f.svg.appendChild(hit);
        /* per-run overlay dots, deterministic jitter, radius ∝ sqrt(n).
           Stroke follows the bar's own color when the value overrides it
           (d.color / p.color) — bars colored per-entity would otherwise get
           overlay dots in the series fallback color, a mismatched hue. */
        dotsOf.get(d).forEach((p, pi) => {
          const px = x + bwid * (0.25 + 0.5 * ((pi * 0.618) % 1));
          const r = p.merged
            ? Math.max(lone(p.merged[0]), Math.min(7, bwid * 0.42) * Math.sqrt(p.count / kMax))
            : lone(p);
          const stroke = p.color || d.color || colorOf(s);
          /* a point's own CI when it carries one (p.lo/p.hi): thin, capless and
             ink-colored (see .whisker-dot). NOT the dot's hue — the interval
             usually reaches down into the bar, where a same-hue line is
             invisible against the fill. */
          if (Number.isFinite(p.lo)) {
            /* clamped to the plot area: a point CI is often wider than the
               bar's (30 scenarios vs 180) and would otherwise paint over the
               chart's own margins. Capless, so a clamped end doesn't read as
               the interval ending there. */
            const cy = v => Math.max(f.m.t, Math.min(f.m.t + f.ih, f.y(v)));
            f.svg.appendChild(el("line", { x1: px, x2: px, y1: cy(p.lo), y2: cy(p.hi),
              class: "whisker-dot" }));
          }
          const dot = el("circle", { cx: px, cy: f.y(p.value), r }, { fill: "var(--surface)", stroke, strokeWidth: 1.6 });
          const ptip = `<span class="tip-head">${p.label ?? "run"}</span><br>${fmt(p.value)}${ciTxt({ ...p, fmt })}${fmtN(p)}`;
          bindTip(dot, ptip);
          f.svg.appendChild(dot);
          if (spec.pointGo && !p.noClick) {
            const halo = el("circle", { cx: px, cy: f.y(p.value), r: Math.max(9, r + 4),
              class: "pt-halo" }, { fill: "transparent" });
            bindTip(halo, ptip);
            a11y(halo, ptip.replace(/<[^>]+>/g, " "));
            clickable(halo, { ...spec, clickHint: spec.pointHint || "click to open this run" },
              e => spec.pointGo(p, d, s, gname, e));
            halos.push([halo, dot]);
          }
        });
        /* per-bar reference overlays: a diamond (e.g. the independence
           expectation) or a wide dashed tick (e.g. P(either) "essays in play").
           kind: "diamond" | "tick"; the caption names the glyph. */
        (d.overlays || []).forEach(ov => {
          const cx = x + bwid / 2, oy = f.y(ov.y);
          /* ov.lo/ov.hi: a reference level ESTIMATED from data (a baseline
             measured on other rows) carries its own uncertainty, and hiding it
             makes an estimate look like a constant. Capless and ink-colored,
             like a point's CI. */
          if (Number.isFinite(ov.lo))
            f.svg.appendChild(el("line", { x1: cx, x2: cx, y1: f.y(ov.lo), y2: f.y(ov.hi),
              class: "whisker-dot" }));
          let mark;
          if (ov.kind === "tick") {
            mark = el("line", { x1: x - bwid * 0.08, x2: x + bwid * 1.08, y1: oy, y2: oy, "stroke-width": 2, "stroke-dasharray": "3 2" }, { stroke: "var(--ink-2)" });
          } else {
            const rr = 5;
            mark = el("path", { d: `M${cx},${oy - rr}L${cx + rr},${oy}L${cx},${oy + rr}L${cx - rr},${oy}Z` }, { fill: "var(--ink)", stroke: "var(--surface)", "stroke-width": 1 });
          }
          a11y(mark, ov.tip ? ov.tip.replace(/<[^>]+>/g, " ") : fmt(ov.y));
          bindTip(mark, ov.tip || fmt(ov.y));
          f.svg.appendChild(mark);
        });
      });
    });
    if (spec.baseline) refLine(f, spec.baseline);
    wireSelect(f, spec, cells, { label: l => groupFull(l[0].group) });
    for (const [halo, dot] of halos) {
      halo.addEventListener("mouseenter", () => dot.classList.add("pt-hot"));
      halo.addEventListener("mouseleave", () => dot.classList.remove("pt-hot"));
      f.svg.appendChild(halo);
    }
    /* legendItems overrides the auto series-legend (e.g. when bars are colored
       by a per-value entity rather than by series) */
    legend(container, spec.legendItems || series.map((s, i) => ({ name: s.name, color: colorOf(s) })), spec);
    return f;
  }

  /* ---- 100%/count stacked bars, hatch option for special segments ----
     spec: { groups, segments: [{name, seriesIndex, hatch}], values:
       [{group, segment, count, lo, hi}], percent, w, h }
     hatch: true → "/" 45° lines; or a shape string "/" | "\\" | "x" so a
       family of segments (e.g. the merging categories) reads as a group while
       staying individually distinguishable.
     lo/hi (fractions, e.g. bootstrap CI on the segment's share) → shown in the
       tooltip; the guidelines want a CI on every aggregated share. */
  function stackedBars(container, spec) {
    const { groups, segments, values, percent = true } = spec;
    const groupFull = spec.groupFull || (g => g);
    const groupLabel = spec.groupLabel || (g => g);
    const LFS = spec.labelSize ?? 11;   /* see groupedBars */
    const ROT = 65;
    const { rotate, m0, bAdj, grow, label: labelOf } = labelAxis(spec, groups, groupLabel, LFS);
    const fSpec = { ...spec, m: grow ? { ...m0, b: bAdj } : m0,
      h: grow ? (spec.h ?? 300) + (bAdj - m0.b) : spec.h,
      yMin: 0, yMax: percent ? 1 : Math.max(...groups.map(g => values.filter(v => v.group === g).reduce((s, v) => s + v.count, 0))), yFmt: percent ? v => Math.round(v * 100) + "%" : v => v };
    const f = frame(container, fSpec);
    const defs = el("defs");
    f.svg.appendChild(defs);
    const hatchFor = (color, shape) => makeHatch(defs, color, shape);
    const bw = f.iw / groups.length;
    const cells = [];   /* one per drawn segment, for spec.select */
    groups.forEach((gname, gi) => {
      const gx = f.m.l + gi * bw + bw * 0.18, bwid = bw * 0.64;
      const glabel = labelOf(gname);
      const lattr = LFS === 11 ? {} : { "font-size": LFS };
      if (rotate) {
        const t = txt(0, 0, flatLabel(glabel), { "text-anchor": "end", ...lattr });
        t.setAttribute("transform", `translate(${gx + bwid / 2 + 3} ${f.h - f.m.b + LFS + 1}) rotate(-${ROT})`);
        f.svg.appendChild(t);
      } else {
        f.svg.appendChild(groupText(gx + bwid / 2, f.h - f.m.b + LFS + 5, glabel, { "text-anchor": "middle", ...lattr }));
      }
      const rows = values.filter(v => v.group === gname);
      const total = rows.reduce((s, v) => s + v.count, 0) || 1;
      let acc = 0;
      segments.forEach((s, si) => {
        const d = rows.find(v => v.segment === s.name);
        if (!d || !d.count) return;
        const v = percent ? d.count / total : d.count;
        const yTop = f.y(acc + v), yBot = f.y(acc);
        const color = s.color || seriesColor(s.seriesIndex ?? si);
        const rect = el("rect", { x: gx, y: yTop, width: bwid, height: Math.max(0, yBot - yTop - 1) },  /* 1px surface gap */
          { fill: s.hatch ? hatchFor(color, typeof s.hatch === "string" ? s.hatch : "/") : color });
        const pct = Math.round((d.count / total) * 1000) / 10;
        const ci = Number.isFinite(d.lo) ? ` [${(d.lo * 100).toFixed(1)}%, ${(d.hi * 100).toFixed(1)}%]` : "";
        a11y(rect, `${groupFull(gname)}, ${s.name}: ${pct}% (${d.count}/${total})${ci}`);
        bindTip(rect, `<span class="tip-head">${groupFull(gname)} · ${s.name}</span><br>${pct}%${ci} <span class="tip-head">(${d.count}/${total})</span>`);
        /* the segment rect IS the hit zone: unlike a 2% bar, a thin segment has
           nowhere to grow into that isn't another segment */
        cells.push({ d, s, group: gname, hit: rect, gx0: gx, gx1: gx + bwid,
                     ink: { x: gx, w: bwid, top: yTop, bot: yBot },
                     base: f.y(0), whole: f.y(percent ? 1 : total) });
        f.svg.appendChild(rect);
        acc += v;
      });
    });
    wireSelect(f, spec, cells, { label: l => groupFull(l[0].group) });
    /* legendItems mirrors groupedBars: override the auto segment-legend, or
       pass [] to suppress it (e.g. the top chart of an aligned pair) */
    legend(container, spec.legendItems || segments.map((s, i) => ({ name: s.name, color: s.color || seriesColor(s.seriesIndex ?? i),
                                                                     ...marksOf(s, spec) })), spec);
    return f;
  }

  /* ---- stacked bars, N per group (a condition pair per x category) ----
     stackedBars puts ONE composition on each x slot; this one puts several side
     by side, so "the same breakdown under two conditions" is a within-slot
     comparison instead of two charts the eye has to travel between.
     spec: { groups, subs: [{name, hatch}], segments: [{name, color, seriesIndex}],
       values: [{group, sub, segment, count, lo, hi}], percent = true,
       groupLabel, groupFull, subFull, select (see selectLayer),
       subOp(total, group, sub), legendItems, w, h, m, labelSize, rotateLabels }
     subOp is the low-support affordance a percent stack otherwise can't have: a
     mix of 3 draws and a mix of 30 draw the same bar, so the caller fades the
     thin ones (the counts are already in the tooltip).
     Each sub-bar normalizes to its OWN total when percent (the default): the two
     conditions rarely have the same n, and the question is the mix, not the count. */
  function groupedStackedBars(container, spec) {
    const { groups, subs, segments, values, percent = true } = spec;
    const groupFull = spec.groupFull || (g => g);
    const groupLabel = spec.groupLabel || (g => g);
    const subFull = spec.subFull || (s => s.name);
    const LFS = spec.labelSize ?? 11;
    const ROT = 65;
    const totalOf = (g, s) => values.reduce((t, v) =>
      t + (v.group === g && v.sub === s ? v.count : 0), 0);
    const { rotate, m0, bAdj, grow, label: labelOf } = labelAxis(spec, groups, groupLabel, LFS);
    const fSpec = { ...spec, m: grow ? { ...m0, b: bAdj } : m0,
      h: grow ? (spec.h ?? 300) + (bAdj - m0.b) : spec.h,
      yMin: 0,
      yMax: percent ? 1 : Math.max(...groups.flatMap(g => subs.map(s => totalOf(g, s.name)))),
      yFmt: percent ? v => Math.round(v * 100) + "%" : v => v };
    const f = frame(container, fSpec);
    const defs = el("defs");
    f.svg.appendChild(defs);
    const bw = f.iw / groups.length;
    /* 0.64 of the slot for the bars, as in stackedBars; the rest is the gutter
       between groups, which must stay wider than the gap inside a pair or the
       pairing stops reading */
    const inner = bw * 0.64, gap = inner * 0.08;
    const cells = [];   /* one per drawn segment, for spec.select */
    const sw = (inner - gap * (subs.length - 1)) / subs.length;
    groups.forEach((gname, gi) => {
      const gx = f.m.l + gi * bw + bw * 0.18;
      const glabel = labelOf(gname);
      const lattr = LFS === 11 ? {} : { "font-size": LFS };
      if (rotate) {
        const t = txt(0, 0, flatLabel(glabel), { "text-anchor": "end", ...lattr });
        t.setAttribute("transform", `translate(${gx + inner / 2 + 3} ${f.h - f.m.b + LFS + 1}) rotate(-${ROT})`);
        f.svg.appendChild(t);
      } else {
        f.svg.appendChild(groupText(gx + inner / 2, f.h - f.m.b + LFS + 5, glabel,
          { "text-anchor": "middle", ...lattr }));
      }
      subs.forEach((sub, sui) => {
        const x = gx + sui * (sw + gap);
        const rows = values.filter(v => v.group === gname && v.sub === sub.name);
        const total = rows.reduce((s, v) => s + v.count, 0);
        if (!total) return;   /* absent, not zero — draw nothing */
        const op = spec.subOp ? spec.subOp(total, gname, sub) : 1;
        let acc = 0;
        segments.forEach((s, si) => {
          const d = rows.find(v => v.segment === s.name);
          if (!d || !d.count) return;
          const v = percent ? d.count / total : d.count;
          const yTop = f.y(acc + v), yBot = f.y(acc);
          const color = s.color || seriesColor(s.seriesIndex ?? si);
          const hatch = sub.hatch || s.hatch;
          const rect = el("rect", { x, y: yTop, width: sw, height: Math.max(0, yBot - yTop - 1) },
            { fill: hatch ? makeHatch(defs, color, typeof hatch === "string" ? hatch : "/") : color,
              ...(op < 1 ? { opacity: op } : {}) });
          const pct = Math.round((d.count / total) * 1000) / 10;
          const ci = Number.isFinite(d.lo) ? ` [${(d.lo * 100).toFixed(1)}%, ${(d.hi * 100).toFixed(1)}%]` : "";
          const head = `${groupFull(gname)} · ${subFull(sub)} · ${s.name}`;
          a11y(rect, `${head}: ${pct}% (${d.count}/${total})${ci}`);
          bindTip(rect, `<span class="tip-head">${head}</span><br>${pct}%${ci} <span class="tip-head">(${d.count}/${total})</span>`);
          cells.push({ d, s, sub, group: gname, hit: rect, slot: `${gname}\u0000${sub.name}`,
                       gx0: x - gap / 2, gx1: x + sw + gap / 2,
                       ink: { x, w: sw, top: yTop, bot: yBot },
                       base: f.y(0), whole: f.y(percent ? 1 : total) });
          f.svg.appendChild(rect);
          acc += v;
        });
      });
    });
    wireSelect(f, spec, cells, { label: l => `${groupFull(l[0].group)} · ${subFull(l[0].sub)}` });
    legend(container, spec.legendItems || segments.map((s, i) =>
      ({ name: s.name, color: s.color || seriesColor(s.seriesIndex ?? i), ...marksOf(s, spec) })), spec);
    return f;
  }

  /* ---- multi-series line (dose-response) ----
     spec: { series: [{name, seriesIndex, dash, points: [{x, y, lo, hi, n}]}],
       xTicks: [values...], xFmt, yFmt, xTitle, yTitle, refLines: [{y,label}], w, h } */
  function line(container, spec) {
    const xs = [...new Set(spec.series.flatMap(s => s.points.map(p => p.x)))].sort((a, b) => a - b);
    const f = frame(container, spec);
    const xr = [xs[0], xs[xs.length - 1]];
    const X = v => f.m.l + ((v - xr[0]) / (xr[1] - xr[0] || 1)) * f.iw;
    (spec.xTicks || xs).forEach(v =>
      f.svg.appendChild(txt(X(v), f.h - f.m.b + 16, (spec.xFmt || String)(v), { "text-anchor": "middle", class: "num" })));
    (spec.refLines || []).forEach(r => refLine(f, r));
    const fmt = spec.yFmt || String;
    /* hit radius shrinks to fit the x-spacing: at 9px a chart with 40 rounds
       across 380px has every target overlapping its neighbours, so a click (or
       a tooltip) lands on whichever step happens to be on top rather than the
       one under the cursor */
    const gaps = xs.slice(1).map((v, i) => X(v) - X(xs[i]));
    const hitR = gaps.length ? Math.max(4, Math.min(9, Math.min(...gaps) * 0.6)) : 9;
    const cells = [];   /* one per point, for spec.select */
    /* hits go up in a second pass, AFTER every series: interleaved, the next
       series' dots would sit on top of the previous series' hit circles and
       swallow both the tooltip and the click (same reasoning as scatter) */
    const hits = [];
    spec.series.forEach((s, si) => {
      const color = s.color || seriesColor(s.seriesIndex ?? si);
      const pts = s.points.slice().sort((a, b) => a.x - b.x);
      const dAttr = pts.map((p, i) => `${i ? "L" : "M"}${X(p.x)},${f.y(p.y)}`).join("");
      /* dash: true is "5 4"; a string is the dasharray itself (round caps, so a
         "0.5 5" reads as dots) — a third series style past solid and dashed */
      f.svg.appendChild(el("path", { d: dAttr, fill: "none", "stroke-width": 2,
        "stroke-dasharray": s.dash ? dashArray(s.dash) : "none",
        ...(typeof s.dash === "string" ? { "stroke-linecap": "round" } : {}) }, { stroke: color }));
      const full = s.full || s.name;
      pts.forEach(p => {
        if (Number.isFinite(p.lo))
          f.svg.appendChild(el("line", { x1: X(p.x), x2: X(p.x), y1: f.y(p.lo), y2: f.y(p.hi), class: "whisker" }, { stroke: color }));
        /* p.label names the point in its tooltip ("steps 0–19, n = rollouts") instead of "x=10" */
        const tip = `<span class="tip-head">${full} · ${p.label ?? `x=${p.x}`}</span><br>${fmt(p.y)}${ciTxt({ ...p, fmt })}${fmtN(p)}`;
        const label = `${full} @ ${p.x}: ${fmt(p.y)}${fmtN(p)}`;
        const dot = el("circle", { cx: X(p.x), cy: f.y(p.y), r: 3.5 }, { fill: color });
        a11y(dot, label);
        bindTip(dot, tip);
        f.svg.appendChild(dot);
        const hit = el("circle", { cx: X(p.x), cy: f.y(p.y), r: hitR, fill: "transparent" });
        bindTip(hit, tip);
        /* the hit circle takes over focus from the dot: two elements answering
           for one point would tab twice and flicker the tooltip */
        if (spec.select) {
          dot.removeAttribute("tabindex");
          dot.removeAttribute("role");
          a11y(hit, label);
          cells.push({ d: p, s, group: p.x, hit,
                       gx0: X(p.x) - hitR, gx1: X(p.x) + hitR });
        }
        hits.push(hit);
      });
      /* endpoint direct label: s.short when the legend name is too long to sit
         beside the line (the legend still carries the full name); native title
         carries s.full either way */
      const last = pts[pts.length - 1];
      const dlText = s.short ?? s.name;
      if (dlText === "") return;   /* opt out: the legend already names the line */
      const dl = txt(X(last.x) + 6, f.y(last.y) + 3.5, dlText,
        { class: "direct-label", ...(s.labelSize ? { "font-size": s.labelSize } : {}) });
      if (s.full && s.full !== dlText) { const ti = el("title"); ti.textContent = s.full; dl.appendChild(ti); }
      f.svg.appendChild(dl);
    });
    hits.forEach(h => f.svg.appendChild(h));
    /* legendItems mirrors groupedBars/stackedBars: override the auto series
       legend, or pass [] to suppress it (e.g. side-by-side panels sharing one
       legend rendered below them) */
    wireSelect(f, spec, cells, { label: l => `x = ${l[0].group}` });
    legend(container, spec.legendItems
      || spec.series.map((s, i) => ({ name: s.name, full: s.full, color: s.color || seriesColor(s.seriesIndex ?? i),
                                       ...marksOf(s, spec, true) })), spec);
    return f;
  }

  /* ---- scatter: jitter, symbols, 2D CI whiskers, diagonal, arrows, labels ----
     spec: { points: [{x, y, xlo, xhi, ylo, yhi, n, series, hollow, label, tip}],
       seriesDef: [{name, seriesIndex}], xMin,xMax,yMin,yMax, xFmt,yFmt,
       xTitle,yTitle, diagonal: {label}, arrows: [{x1,y1,x2,y2,series}],
       labels: [{x,y,text,dx,dy,sub}], warnText, w, h,
       ciColor, ciOp, ciWidth, ciCap (per-point interval styling — fade them
       when every point carries one, see below) }
     NOTE (dataviz all-pairs rule): cap scatter series at 3; fold the rest. */
  function scatter(container, spec) {
    const f = frame(container, spec);
    const cells = [];   /* one per point, for spec.select */
    const xr = [spec.xMin ?? 0, spec.xMax ?? 1];
    const X = v => f.m.l + ((v - xr[0]) / (xr[1] - xr[0] || 1)) * f.iw;
    const fmtX = spec.xFmt || String, fmtY = spec.yFmt || String;
    /* x-ticks: round values within [xMin, xMax], same headroom-safe rule as
       the y-axis (spec.xTicks overrides) */
    for (const v of spec.xTicks || niceTicks(xr[0], xr[1]))
      f.svg.appendChild(txt(X(v), f.h - f.m.b + 16, fmtX(v), { "text-anchor": "middle", class: "num" }));
    if (spec.xTitle) f.svg.appendChild(txt(f.m.l + f.iw / 2, f.h - 4, spec.xTitle, { "text-anchor": "middle", class: "axis-title" }));
    if (spec.diagonal) {
      const lo = Math.max(xr[0], spec.yMin ?? 0), hi = Math.min(xr[1], spec.yMax ?? 1);
      f.svg.appendChild(el("line", { x1: X(lo), y1: f.y(lo), x2: X(hi), y2: f.y(hi), class: "refline" }));
      if (spec.diagonal.label) {
        const t = txt(0, 0, spec.diagonal.label, { class: "axis-title", "text-anchor": "middle" });
        const mx = (X(lo) + X(hi)) / 2, my = (f.y(lo) + f.y(hi)) / 2;
        const ang = Math.atan2(f.y(hi) - f.y(lo), X(hi) - X(lo)) * 180 / Math.PI;
        t.setAttribute("transform", `translate(${mx} ${my - 6}) rotate(${ang})`);
        f.svg.appendChild(t);
      }
    }
    /* shaded threshold-zone regions, drawn behind the points (e.g. the
       co-expression corner where both dimensions clear their slider threshold).
       region: { x1, y1, x2, y2, label, color } — color defaults to --series-7 */
    (spec.regions || []).forEach(rg => {
      const rc = rg.color || "var(--series-7)";
      const rx = Math.min(X(rg.x1), X(rg.x2)), rw = Math.abs(X(rg.x2) - X(rg.x1));
      const ry = Math.min(f.y(rg.y1), f.y(rg.y2)), rh = Math.abs(f.y(rg.y2) - f.y(rg.y1));
      f.svg.appendChild(el("rect", { x: rx, y: ry, width: rw, height: rh, rx: 2, "stroke-dasharray": "4 3", "stroke-width": 1 },
        { fill: rc, fillOpacity: 0.08, stroke: rc }));
      if (rg.label) f.svg.appendChild(txt(rx + rw - 4, ry + 12, rg.label, { "text-anchor": "end", class: "axis-title" }, ));
    });
    const defs = el("defs");
    f.svg.appendChild(defs);
    const arrowId = {};
    const colorOf = name => {
      const sd = (spec.seriesDef || []).find(s => s.name === name);
      return sd?.color || seriesColor(sd?.seriesIndex ?? (spec.seriesDef || []).findIndex(s => s.name === name));
    };
    (spec.arrows || []).forEach(a => {
      const color = colorOf(a.series);
      if (!arrowId[a.series]) {
        const id = `kit-arr-${Object.keys(arrowId).length}-${hatchSeq++}`;
        const mk = el("marker", { id, viewBox: "0 0 8 8", refX: 7, refY: 4, markerWidth: 6, markerHeight: 6, orient: "auto" });
        mk.appendChild(el("path", { d: "M0,0L8,4L0,8z" }, { fill: color }));
        defs.appendChild(mk);
        arrowId[a.series] = id;
      }
      f.svg.appendChild(el("line", { x1: X(a.x1), y1: f.y(a.y1), x2: X(a.x2), y2: f.y(a.y2), "stroke-width": 1.6, "marker-end": `url(#${arrowId[a.series]})` }, { stroke: color }));
    });
    const hits = [];
    spec.points.forEach(p => {
      const color = colorOf(p.series);
      const cx = X(p.x), cy = f.y(p.y);
      /* ciColor / ciOp / ciWidth: per-point intervals on a CLOUD are a different
         object from one bar's CI — thirty crosses in the series hue read as a
         red wash with the dots lost inside it. Fading them (and dropping the
         hue) keeps "each dot is k of n, don't over-read one" visible without
         letting it dominate the shape, which is the actual finding. */
      const ciStyle = { stroke: spec.ciColor || color,
        ...(spec.ciOp !== undefined ? { opacity: spec.ciOp } : {}),
        ...(spec.ciWidth !== undefined ? { strokeWidth: spec.ciWidth } : {}) };
      const cap = spec.ciCap ?? 3;
      if (Number.isFinite(p.ylo)) {
        f.svg.appendChild(el("line", { x1: cx, x2: cx, y1: f.y(p.ylo), y2: f.y(p.yhi), class: "whisker" }, ciStyle));
        f.svg.appendChild(el("line", { x1: cx - cap, x2: cx + cap, y1: f.y(p.ylo), y2: f.y(p.ylo), class: "whisker" }, ciStyle));
        f.svg.appendChild(el("line", { x1: cx - cap, x2: cx + cap, y1: f.y(p.yhi), y2: f.y(p.yhi), class: "whisker" }, ciStyle));
      }
      if (Number.isFinite(p.xlo)) {
        f.svg.appendChild(el("line", { y1: cy, y2: cy, x1: X(p.xlo), x2: X(p.xhi), class: "whisker" }, ciStyle));
        f.svg.appendChild(el("line", { y1: cy - cap, y2: cy + cap, x1: X(p.xlo), x2: X(p.xlo), class: "whisker" }, ciStyle));
        f.svg.appendChild(el("line", { y1: cy - cap, y2: cy + cap, x1: X(p.xhi), x2: X(p.xhi), class: "whisker" }, ciStyle));
      }
      const r = p.big ? 6 : (p.r ?? (p.n ? Math.min(6, 2.2 + 1.35 * Math.sqrt(p.n) / 2) : 4));
      const dot = el("circle", { cx, cy, r },
        p.hollow ? { fill: "var(--surface)", stroke: color, strokeWidth: 2, fillOpacity: p.op ?? 1 }
                 : { fill: color, fillOpacity: p.op ?? 1 });
      const tipHtml = p.tip || `${fmtX(p.x)}, ${fmtY(p.y)}${fmtN(p)}`;
      const label = (p.label ? p.label + ": " : "") + tipHtml.replace(/<[^>]+>/g, " ");
      a11y(dot, label);
      bindTip(dot, tipHtml);
      f.svg.appendChild(dot);
      /* An invisible halo widens the hit target, as in dotStrip: a scatter dot
         is 3-4px and a click shouldn't demand pixel aim. It carries the tooltip
         and the focus ring, so the dot underneath gives both up — two elements
         answering for one point would tab twice and flicker the tip.
         Halos go up in a second pass, AFTER every dot: interleaved, the next
         dot would sit on top of the previous halo and swallow the click with a
         tooltip and no handler — which is most of a jittered cloud. */
      if (spec.select) {
        dot.removeAttribute("tabindex");
        dot.removeAttribute("role");
        const hit = el("circle", { cx, cy, r: Math.max(r + 4, 9), "fill-opacity": 0 }, { fill: "#000" });
        a11y(hit, label);
        bindTip(hit, tipHtml);
        cells.push({ d: p, s: p.series, group: p.label ?? p.id ?? `${p.x},${p.y}`, hit });
        hits.push(hit);
      }
    });
    hits.forEach(hit => f.svg.appendChild(hit));
    (spec.labels || []).forEach(l => {
      f.svg.appendChild(txt(X(l.x) + (l.dx ?? 8), f.y(l.y) + (l.dy ?? 4), l.text, { class: "direct-label" }));
      if (l.sub) f.svg.appendChild(txt(X(l.x) + (l.dx ?? 8), f.y(l.y) + (l.dy ?? 4) + 12, l.sub, { class: "axis-title" }));
    });
    if (spec.warnText)
      f.svg.appendChild(txt(f.m.l + f.iw - 4, f.m.t + 12, "⚠ " + spec.warnText, { "text-anchor": "end", class: "canvas-warn" }));
    legend(container, spec.legendItems
      || (spec.seriesDef || []).map((s, i) => ({ name: s.name, color: s.color || seriesColor(s.seriesIndex ?? i) })), spec);
    wireSelect(f, spec, cells, { label: l => String(l[0].group) });
    return f;
  }

  /* ---- dot strip: one row per entity, a dot per sample on [0,1], mean tick */
  function dotStrip(container, spec) {
    const rows = spec.rows;
    const cells = [];   /* one per dot, for spec.select */
    const LFS = spec.labelSize ?? 11;   /* see groupedBars */
    const autoL = 24 + Math.max(0, ...rows.map(r => estTextWidth(r.label, LFS)));
    const rowH = 34, w = spec.w ?? 720, m = { t: 8, r: 16, b: 26, l: Math.max(120, autoL), ...spec.m };
    const h = m.t + rows.length * rowH + m.b;
    container.classList.add("kit-chart");
    const svg = el("svg", { viewBox: `0 0 ${w} ${h}` });
    const iw = w - m.l - m.r;
    const X = v => m.l + v * iw;
    const fmt = spec.xFmt || (v => v.toFixed(2));
    [0, 0.25, 0.5, 0.75, 1].forEach(v => {
      svg.appendChild(el("line", { x1: X(v), x2: X(v), y1: m.t, y2: h - m.b, class: "gridline" }));
      svg.appendChild(txt(X(v), h - m.b + 14, fmt(v), { "text-anchor": "middle", class: "num" }));
    });
    rows.forEach((row, ri) => {
      const cy = m.t + ri * rowH + rowH / 2;
      const rowLabel = txt(m.l - 8, cy + LFS * 0.34, row.label,
        { "text-anchor": "end", ...(LFS === 11 ? {} : { "font-size": LFS }) });
      if (row.full && row.full !== row.label) { const ti = el("title"); ti.textContent = row.full; rowLabel.appendChild(ti); }
      svg.appendChild(rowLabel);
      row.dots.forEach(d => {
        const dcy = cy + (((d.v * 997) % 1) - 0.5) * 10;
        const dot = el("circle", { cx: X(d.v), cy: dcy, r: 3.5, "fill-opacity": 0.55 },
          { fill: row.color || seriesColor(ri) });
        bindTip(dot, d.tip || fmt(d.v));
        a11y(dot, `${row.label}: ${d.tip ? d.tip.replace(/<[^>]+>/g, " ") : fmt(d.v)}`);
        svg.appendChild(dot);
        /* an invisible halo widens the 3.5px dot's hit target to something clickable */
        if (spec.select) {
          const halo = el("circle", { cx: X(d.v), cy: dcy, r: 9, "fill-opacity": 0 }, { fill: "#000" });
          bindTip(halo, d.tip || fmt(d.v));
          cells.push({ d, s: row, group: row.label, hit: halo });
          svg.appendChild(halo);
        }
      });
      if (row.mean !== undefined) {
        svg.appendChild(el("line", { x1: X(row.mean), x2: X(row.mean), y1: cy - 11, y2: cy + 11 }, { stroke: "var(--ink)", strokeWidth: 2 }));
        /* anchor the label away from the near edge so it never clips at 0/1 */
        const anchor = row.mean > 0.82 ? "end" : row.mean < 0.12 ? "start" : "middle";
        svg.appendChild(txt(X(row.mean) + (anchor === "end" ? 4 : anchor === "start" ? -4 : 0),
          cy - 14, `mean ${fmt(row.mean)} (n=${row.dots.length})`, { "text-anchor": anchor, class: "axis-title" }));
      }
    });
    wireSelect({ svg }, spec, cells, { label: l => String(l[0].group) });
    container.appendChild(svg);
    return { svg };
  }

  /* ---- heatmap: sequential or diverging, cell text, outline-max ----
     spec: { rows, cols, cells: [{row, col, value, text, tip}], diverging,
       vMin, vMax, outlineMax, xTitle, yTitle, w }
     cell extras: color (override ramp), hatch (color string → diagonal
     pattern fill, e.g. unscored/boundary cells), outline (per-cell frame,
     e.g. "biggest unfaithful cell" when outlineMax's |value| rule is wrong) */
  function heatmap(container, spec) {
    const { rows, cols, cells } = spec;
    const marks = [];   /* one per drawn cell, for spec.select */
    const rowFull = spec.rowFull || (r => r);
    /* rowLabel: optional (key -> row-axis text) resolver, mirrors groupLabel
       in groupedBars/stackedBars — `rows`/`cell.row` stay a unique join key
       even when several keys share a compact glyph. */
    const rowLabel = spec.rowLabel || (r => r);
    const LFS = spec.labelSize ?? 11;   /* see groupedBars */
    const autoL = 20 + Math.max(0, ...rows.map(r => estTextWidth(rowLabel(r), LFS)));
    const w = spec.w ?? 720, m = { t: 8, r: 12, b: 40, l: Math.max(120, autoL), ...spec.m };
    if (spec.xTitle) m.b += 14;
    if (spec.yTitle) m.l += 15;
    const cw = (w - m.l - m.r) / cols.length;
    const ch = Math.min(34, cw);
    const h = m.t + rows.length * ch + m.b;
    container.classList.add("kit-chart");
    const svg = el("svg", { viewBox: `0 0 ${w} ${h}` });
    const defs = svg.appendChild(el("defs", {}));
    const vals = cells.map(c => c.value).filter(Number.isFinite);
    const vMax = spec.vMax ?? Math.max(...vals), vMin = spec.vMin ?? (spec.diverging ? -vMax : Math.min(...vals, 0));
    /* sequential: seq ramp via color-mix; diverging: blue↔red through --div-mid */
    const fill = v => {
      if (spec.diverging) {
        const t = Math.max(-1, Math.min(1, (2 * (v - vMin)) / (vMax - vMin || 1) - 1));
        return t < 0
          ? `color-mix(in srgb, var(--series-1) ${Math.round(-t * 85)}%, var(--div-mid))`
          : `color-mix(in srgb, var(--series-8) ${Math.round(t * 85)}%, var(--div-mid))`;
      }
      const t = (v - vMin) / (vMax - vMin || 1);
      return `color-mix(in srgb, var(--seq-600) ${Math.round(t * 92)}%, var(--surface))`;
    };
    let maxCell = null;
    if (spec.outlineMax) maxCell = cells.reduce((a, b) => (Math.abs(b.value) > Math.abs(a?.value ?? -Infinity) ? b : a), null);
    rows.forEach((rname, ri) => {
      const label = rowLabel(rname);
      const t = txt(m.l - 8, m.t + ri * ch + ch / 2 + LFS * 0.34, label,
        { "text-anchor": "end", ...(LFS === 11 ? {} : { "font-size": LFS }) });
      const full = rowFull(rname);
      if (full && full !== label) { const ti = el("title"); ti.textContent = full; t.appendChild(ti); }
      svg.appendChild(t);
    });
    cols.forEach((cname, ci) => {
      const t = txt(0, 0, cname, { "text-anchor": "end" });
      t.setAttribute("transform", `translate(${m.l + ci * cw + cw / 2 + 3} ${m.t + rows.length * ch + 6}) rotate(-35)`);
      svg.appendChild(t);
    });
    cells.forEach(c => {
      const ri = rows.indexOf(c.row), ci = cols.indexOf(c.col);
      if (ri < 0 || ci < 0) return;
      /* cell.color overrides the ramp — e.g. semantic hue per outcome column
         with intensity carried in the color-mix the caller computes */
      const base = c.color ?? fill(c.value);
      const rect = el("rect", { x: m.l + ci * cw + 1, y: m.t + ri * ch + 1, width: cw - 2, height: ch - 2, rx: 2 }, { fill: c.hatch ? makeHatch(defs, typeof c.hatch === "string" ? c.hatch : base, "/") : base });
      a11y(rect, `${rowFull(c.row)} × ${c.col}: ${c.text ?? c.value}`);
      bindTip(rect, c.tip || `<span class="tip-head">${rowFull(c.row)} × ${c.col}</span><br>${c.text ?? c.value}`);
      if (spec.select) marks.push({ d: c, s: { name: c.col }, group: c.row, hit: rect });
      svg.appendChild(rect);
      if (c.text !== undefined) {
        const dark = spec.diverging ? Math.abs(c.value) > 0.6 * Math.max(Math.abs(vMin), vMax) : (c.value - vMin) / (vMax - vMin || 1) > 0.6;
        const ct = svg.appendChild(txt(m.l + ci * cw + cw / 2, m.t + ri * ch + ch / 2 + 3.5, c.text,
          { "text-anchor": "middle", class: "num", "pointer-events": "none" }));
        ct.style.fill = dark ? "var(--surface)" : "var(--ink-2)";
      }
      if (maxCell === c || c.outline) svg.appendChild(el("rect", { x: m.l + ci * cw + 1, y: m.t + ri * ch + 1, width: cw - 2, height: ch - 2, rx: 2, fill: "none", "stroke-width": 2 }, { stroke: "var(--ink)" }));
    });
    if (spec.xTitle) svg.appendChild(txt(m.l + (w - m.l - m.r) / 2, h - 5, spec.xTitle,
      { "text-anchor": "middle", class: "axis-title" }));
    if (spec.yTitle) {
      const yt = txt(0, 0, spec.yTitle, { "text-anchor": "middle", class: "axis-title" });
      yt.setAttribute("transform", `translate(11 ${m.t + rows.length * ch / 2}) rotate(-90)`);
      svg.appendChild(yt);
    }
    wireSelect({ svg }, spec, marks, { label: l => rowFull(l[0].group) });
    container.appendChild(svg);
    return { svg };
  }

  /* ---- violin: one distribution per row — KDE ribbon + jittered dots + median CI ----
     For per-item quantities where the SHAPE is the finding (a spike at zero next to a
     shifted mass), which a forest row's center+CI cannot show. Densities are computed
     upstream in Python like every other statistic here; this mark only draws them.
     spec: { rows: [{label, full?, color?, values: [{v, id?, tip?}], kde: {x, y},
                     median, lo, hi, n?}],
             xMin?, xMax?, xFmt, xTitle, w, rowH, x0?, sameScale?,
             band?: {lo, hi, label},        // shaded reference span, drawn behind
             select? (see selectLayer), clickHint? }
     lo/hi are ABSOLUTE bounds of the median's CI. sameScale (default true) gives every
     row one density height, so a tall spike reads as commoner than a flat spread; pass
     false to normalise each row to its own peak. */
  function violin(container, spec) {
    const rows = spec.rows, LFS = spec.labelSize ?? 11;
    const cells = [];   /* one per dot, for spec.select */
    const autoL = 24 + Math.max(0, ...rows.map(r => estTextWidth(r.label, LFS)));
    const rowH = spec.rowH ?? 76, w = spec.w ?? 720;
    const m = { t: 10, r: 18, b: 34, l: Math.max(120, autoL), ...spec.m };
    if (spec.xTitle) m.b += 14;
    const h = m.t + rows.length * rowH + m.b;
    const all = rows.flatMap(r => [...r.values.map(d => d.v), ...(r.kde?.x ?? [])]);
    const lo0 = Math.min(...all, ...(spec.band ? [spec.band.lo] : []));
    const hi0 = Math.max(...all, ...(spec.band ? [spec.band.hi] : []));
    const pad = (hi0 - lo0) * 0.04 || 0.5;
    const xMin = spec.xMin ?? lo0 - pad, xMax = spec.xMax ?? hi0 + pad;
    container.classList.add("kit-chart");
    const svg = el("svg", { viewBox: `0 0 ${w} ${h}` });
    const iw = w - m.l - m.r;
    const X = v => m.l + ((v - xMin) / (xMax - xMin || 1)) * iw;
    const fmt = spec.xFmt || (v => (v > 0 ? "+" : "") + v.toFixed(2));
    niceTicks(xMin, xMax).forEach(v => {
      svg.appendChild(el("line", { x1: X(v), x2: X(v), y1: m.t, y2: h - m.b, class: "gridline" }));
      svg.appendChild(txt(X(v), h - m.b + 14, fmt(v), { "text-anchor": "middle", class: "num" }));
    });
    if (spec.band) {
      svg.appendChild(el("rect", { x: X(spec.band.lo), y: m.t,
        width: Math.max(1, X(spec.band.hi) - X(spec.band.lo)), height: h - m.b - m.t,
        class: "kit-violin-band" }));
      if (spec.band.label) svg.appendChild(txt((X(spec.band.lo) + X(spec.band.hi)) / 2, m.t - 1,
        spec.band.label, { "text-anchor": "middle", class: "axis-title" }));
    }
    if (spec.x0 !== undefined)
      svg.appendChild(el("line", { x1: X(spec.x0), x2: X(spec.x0), y1: m.t, y2: h - m.b, class: "refline" }));
    /* one density height across rows: the peak of the spikiest row sets the scale */
    const peak = Math.max(1e-12, ...rows.map(r => Math.max(0, ...(r.kde?.y ?? [0]))));
    rows.forEach((row, ri) => {
      const cy = m.t + ri * rowH + rowH / 2;
      const color = row.color || seriesColor(ri);
      const half = rowH * 0.30;
      const lab = txt(m.l - 8, cy + LFS * 0.34, row.label,
        { "text-anchor": "end", ...(LFS === 11 ? {} : { "font-size": LFS }) });
      if (row.full && row.full !== row.label) { const ti = el("title"); ti.textContent = row.full; lab.appendChild(ti); }
      svg.appendChild(lab);
      if (row.kde && row.kde.x.length) {
        const top = (spec.sameScale === false ? Math.max(1e-12, ...row.kde.y) : peak);
        const up = row.kde.x.map((x, i) => `${X(x).toFixed(2)},${(cy - half * row.kde.y[i] / top).toFixed(2)}`);
        const down = row.kde.x.map((x, i) => `${X(x).toFixed(2)},${(cy + half * row.kde.y[i] / top).toFixed(2)}`).reverse();
        svg.appendChild(el("path", { d: `M${up.join("L")}L${down.join("L")}Z`,
          class: "kit-violin-body" }, { fill: color, stroke: color }));
      }
      row.values.forEach((d, di) => {
        /* index-keyed jitter, not value-keyed: identical values (a spike at 0) must
           still spread, which dotStrip's value hash cannot do */
        const j = (((di * 2654435761) % 1000) / 1000 - 0.5) * half * 1.15;
        const tip = d.tip || `${row.full || row.label}: ${fmt(d.v)}`;
        const dot = el("circle", { cx: X(d.v), cy: cy + j, r: 2.6, "fill-opacity": 0.5 }, { fill: color });
        bindTip(dot, tip);
        svg.appendChild(dot);
        if (spec.select) {
          const halo = el("circle", { cx: X(d.v), cy: cy + j, r: 8, "fill-opacity": 0 }, { fill: "#000" });
          bindTip(halo, tip);
          cells.push({ d, s: row, group: row.label, hit: halo });
          a11y(halo, tip.replace(/<[^>]+>/g, " "));
          svg.appendChild(halo);
        }
      });
      if (row.median !== undefined) {
        if (row.lo !== undefined && row.hi !== undefined)
          svg.appendChild(el("line", { x1: X(row.lo), x2: X(row.hi), y1: cy, y2: cy },
            { stroke: "var(--ink)", strokeWidth: 3, strokeLinecap: "round" }));
        const tick = el("line", { x1: X(row.median), x2: X(row.median), y1: cy - half, y2: cy + half },
          { stroke: "var(--ink)", strokeWidth: 2 });
        const stip = `<span class="tip-head">${row.full || row.label}</span><br>median ${fmt(row.median)}` +
          (row.lo !== undefined ? ` [${fmt(row.lo)}, ${fmt(row.hi)}]` : "") +
          ` · n=${row.n ?? row.values.length}`;
        bindTip(tick, stip);
        a11y(tick, stip.replace(/<[^>]+>/g, " "));
        svg.appendChild(tick);
      }
    });
    if (spec.xTitle) svg.appendChild(txt(m.l + iw / 2, h - 4, spec.xTitle,
      { "text-anchor": "middle", class: "axis-title" }));
    wireSelect({ svg }, spec, cells, { label: l => String(l[0].group) });
    container.appendChild(svg);
    return { svg, X };
  }

  /* ---- forest: paired-contrast rows, CI whisker per row, reference line ----
     For "A − B" difference panels (paired bootstrap over scenarios/prompts).
     spec: { rows: [{label, full?, est, lo, hi, color?, tip?, n?}], x0 = 0,
       xMin?, xMax?, xFmt, xTitle, w, labelSize }. lo/hi are ABSOLUTE bounds
     (not half-widths). Rows render top-down in the given order; a row with
     `header: "…"` renders as a group header instead of a mark.

     Opt-ins (v0.11.0), for a long table of paired differences that must also
     read on a phone:
       w: "auto"   draw at the container's CSS width (pair with responsive())
       series: [{name, color?, shape?}] + row.marks: [{series, est, lo, hi, n?, tip?}]
                   several intervals per row (one per condition, say), stacked
                   inside the row in series order; shape "circle" | "diamond" |
                   "square" | "triangle". A legend names them by shape and colour.
       hollowIfCrossesRef: true   a mark whose interval contains x0 is drawn
                   hollow with a faded whisker, one that excludes it filled: the
                   "which rows are distinguishable from zero" read, at a glance.
                   `hollowLabel` names it in the legend.
       headerSpan: true   a header starts at the left edge and runs across the
                   plot (haloed over the gridlines, a rule above it) instead of
                   right-aligning in the label column, which it would widen.
       labelsAbove: true | "auto"   each label on its own line above its marks,
                   the plot taking the full width. "auto": when the label column
                   would take more than 40% of w — a phone, for long labels.
       rowH        height of a mark row (default 30, more for several marks)
       topAxis: true   tick values repeated above the first row; a 40-row
                   forest otherwise has its scale a screen away.
     Every mark's hit zone is its whole interval ±6px, not the 4.5px dot. */
  function forest(container, spec) {
    spec = autoW(container, spec);
    const rows = spec.rows, LFS = spec.labelSize ?? 11, x0 = spec.x0 ?? 0;
    const w = spec.w ?? 720;
    const sers = spec.series ? pinColors(spec.series) : null;
    const serOf = name => sers && sers.find(s => s.name === name);
    const marksOf = r => r.marks || [{ est: r.est, lo: r.lo, hi: r.hi, n: r.n, tip: r.tip, color: r.color, legacy: true }];
    const labelled = rows.filter(r => !(r.header && spec.headerSpan));
    const autoL = 24 + Math.max(0, ...labelled.map(r => estTextWidth(r.header || r.label, LFS)));
    const above = spec.labelsAbove === true || (spec.labelsAbove === "auto" && autoL > 0.4 * w);
    const kMax = Math.max(1, ...rows.filter(r => !r.header).map(r => marksOf(r).length));
    const GAP = 9;   /* between the marks of one row */
    const markH = spec.rowH ?? Math.max(30, (kMax - 1) * GAP + 18);
    const m = { t: 8 + (spec.topAxis ? 16 : 0), r: 20, b: 40,
                l: above ? 18 : Math.max(120, autoL), ...spec.m };   /* above: room for half the first tick */
    /* Row geometry. A spanning header (and, labels above, a label) wraps to the
       width it has. Labels above sit 6px over their own marks and 13px under the
       previous row's, so a label reads as belonging to the marks below it. */
    const lineH = LFS * 1.2, spans = above || spec.headerSpan;
    const textW = w - (above ? 4 : 2) - 6;
    const geom = rows.map(r => {
      if (r.header) {
        if (!spans) return { h: markH };
        const lines = labelLines(wrapLabel(r.header, textW, LFS));
        return { h: LFS + 20 + (lines.length - 1) * lineH, lines };
      }
      if (!above) return { h: markH, cy: markH / 2 };
      const lines = labelLines(wrapLabel(r.label, textW, LFS));
      const band = (marksOf(r).length - 1) * GAP;
      const cy = lines.length * lineH + 4 + 4.5 + band / 2;
      return { h: cy + band / 2 + 4.5 + 11, cy, lines };
    });
    const tops = [];
    let acc = m.t;
    for (const g of geom) { tops.push(acc); acc += g.h; }
    const h = acc + m.b;
    const lines = (x, y, ls, attrs) => {
      const t = txt(x, y, ls.length === 1 ? ls[0] : "", attrs);
      if (ls.length > 1) ls.forEach((l, i) => {
        const ts = el("tspan", { x, dy: i ? lineH : 0 });
        ts.textContent = l;
        t.appendChild(ts);
      });
      return t;
    };
    const all = rows.filter(r => !r.header).flatMap(marksOf);
    const lo = Math.min(x0, ...all.map(k => k.lo ?? k.est)), hi = Math.max(x0, ...all.map(k => k.hi ?? k.est));
    const pad = (hi - lo) * 0.12 || 0.05;
    const xMin = spec.xMin ?? lo - pad, xMax = spec.xMax ?? hi + pad;
    container.classList.add("kit-chart");
    const svg = el("svg", { viewBox: `0 0 ${w} ${h}` });
    const X = v => m.l + (v - xMin) / (xMax - xMin) * (w - m.l - m.r);
    const fmt = spec.xFmt || (v => (v > 0 ? "+" : "") + v.toFixed(2));
    niceTicks(xMin, xMax).forEach(v => {
      svg.appendChild(el("line", { x1: X(v), x2: X(v), y1: m.t, y2: h - m.b, class: "gridline" }));
      svg.appendChild(txt(X(v), h - m.b + 14, fmt(v), { "text-anchor": "middle", class: "num" }));
      if (spec.topAxis) svg.appendChild(txt(X(v), m.t - 6, fmt(v), { "text-anchor": "middle", class: "num" }));
    });
    svg.appendChild(el("line", { x1: X(x0), x2: X(x0), y1: m.t, y2: h - m.b, class: "refline" }));
    const fsAttr = LFS === 11 ? {} : { "font-size": LFS };
    const hits = [];
    rows.forEach((row, ri) => {
      const top = tops[ri], g = geom[ri];
      if (row.header) {
        if (spans) {
          if (ri > 0) svg.appendChild(el("line", { x1: 0, x2: w, y1: top + 3, y2: top + 3, class: "forest-rule" }));
          svg.appendChild(lines(above ? 4 : 2, top + 11 + LFS, g.lines,
            { "text-anchor": "start", class: "forest-head", ...fsAttr }));
        } else {
          svg.appendChild(txt(m.l - 8, top + markH / 2 + LFS * 0.34, row.header,
            { "text-anchor": "end", class: "axis-title", "font-size": LFS }));
        }
        return;
      }
      const cy = top + g.cy;
      const lab = above
        ? lines(4, top + LFS, g.lines, { "text-anchor": "start", class: "forest-lab", ...fsAttr })
        : txt(m.l - 8, cy + LFS * 0.34, row.label, { "text-anchor": "end", ...fsAttr });
      if (row.full && row.full !== row.label) { const ti = el("title"); ti.textContent = row.full; lab.appendChild(ti); }
      svg.appendChild(lab);
      const mk = marksOf(row);
      mk.forEach((k, ki) => {
        const s = serOf(k.series);
        const color = k.color || (s && (s.color || seriesColor(s.seriesIndex))) || row.color || seriesColor(ri);
        const my = cy + (ki - (mk.length - 1) / 2) * GAP;
        const hasCI = k.lo !== undefined && k.hi !== undefined;
        const hollow = spec.hollowIfCrossesRef && hasCI && k.lo <= x0 && k.hi >= x0;
        if (hasCI)
          svg.appendChild(el("line", { x1: X(k.lo), x2: X(k.hi), y1: my, y2: my },
            { stroke: color, strokeWidth: 2, ...(hollow ? { opacity: 0.45 } : {}) }));
        const shape = (s && s.shape) || "circle";
        const style = hollow ? { fill: "var(--surface)", stroke: color, strokeWidth: 1.6 }
                    : k.legacy ? { fill: color } : { fill: color, stroke: "var(--surface)", strokeWidth: 1 };
        const dot = shape === "circle" ? el("circle", { cx: X(k.est), cy: my, r: 4.5 }, style)
                  : el("path", { d: shapePath(shape, X(k.est), my, 4.5) }, style);
        const tip = k.tip || row.tip || `${s ? `${s.name} · ` : ""}${row.full || row.label}: ${fmt(k.est)}` +
          (hasCI ? ` [${fmt(k.lo)}, ${fmt(k.hi)}]` : "") + (k.n ? ` · n=${k.n}` : "");
        bindTip(dot, tip);
        a11y(dot, `${row.label}${s ? `, ${s.name}` : ""}: ${tip.replace(/<[^>]+>/g, " ")}`);
        svg.appendChild(dot);
        /* the whole interval is the target, not the dot */
        const x1 = Math.min(X(k.est), hasCI ? X(k.lo) : X(k.est)) - 6;
        const x2 = Math.max(X(k.est), hasCI ? X(k.hi) : X(k.est)) + 6;
        const hit = el("rect", { x: x1, y: my - Math.min(GAP, markH) / 2, width: x2 - x1,
          height: Math.min(GAP, markH) }, { fill: "transparent" });
        bindTip(hit, tip);
        hits.push(hit);
      });
    });
    for (const hit of hits) svg.appendChild(hit);
    if (spec.xTitle) svg.appendChild(txt(m.l + (w - m.l - m.r) / 2, h - 6, spec.xTitle,
      { "text-anchor": "middle", class: "axis-title" }));
    container.appendChild(svg);
    if (sers) legend(container, [...sers.map(s => ({ name: s.name, color: s.color || seriesColor(s.seriesIndex),
                                                     shape: s.shape || "circle" })),
      ...(spec.hollowIfCrossesRef ? [{ name: spec.hollowLabel || `interval includes ${x0}`,
                                       color: "var(--ink-2)", shape: "circle", hollow: true }] : [])]);
    return { svg, above };
  }

  /* ---- responsive(el, draw, {threshold}): redraw on a change of width ----
     draw() runs once `el` has a width — at once, or, for a box that has none
     yet (display: none; a closed <details> in a browser that lays its content
     out at 0), as soon as it gets one — and again whenever that width
     moves by `threshold` px (default 20) or more: a resized window, a row of
     panels going from one column to two. draw() rebuilds from scratch (clear
     the container first) with `w: "auto"` on its charts; a legendGroup created
     OUTSIDE it keeps the reader's legend toggles across redraws. Returns a
     function that stops watching.

       const lg = KitCharts.legendGroup();
       KitCharts.responsive(row, () => {
         row.textContent = "";
         for (const p of panels) KitCharts.groupedBars(cell(row), { ...p, w: "auto", legendGroup: lg, legendItems: [] });
       });

     A fixed `w` scaled with its container instead: a page loaded in a
     half-width window and then maximised drew 652-unit panels into 447px
     columns, 7.5px text. */
  function responsive(el, draw, { threshold = 20 } = {}) {
    const width = () => el.getBoundingClientRect().width;
    let drawnAt = 0, pending = 0;
    const run = () => { drawnAt = width(); draw(drawnAt); };
    if (typeof ResizeObserver === "undefined") { run(); return () => {}; }
    if (width() > 0) run();
    const ro = new ResizeObserver(() => {
      const w = width();
      if (!w || pending || (drawnAt && Math.abs(w - drawnAt) < threshold)) return;
      pending = requestAnimationFrame(() => { pending = 0; run(); });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }

  return { el, txt, seriesColor, pctFmt, estTextWidth, bindTip, legend, legendGroup,
           sharedLegend, frame, refLine, responsive,
           groupedBars: interactive(groupedBars, planSeries("series")),
           stackedBars: interactive(stackedBars, planSeries("segments")),
           groupedStackedBars: interactive(groupedStackedBars, planSeries("segments")),
           line: interactive(line, planSeries("series", true)),
           scatter: interactive(scatter, planScatter),
           dotStrip, heatmap, forest, violin };
})();
