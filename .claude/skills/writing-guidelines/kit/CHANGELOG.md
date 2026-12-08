# clab report kit — changelog

The feedback ledger: generalizable report feedback lands here as kit changes,
so the next report inherits every lesson. One entry per version; note WHY.

## v0.14.0 — 2026-12-08

- **Explorer links now open on their view in claude.ai: the hash is written in the alphabet claude.ai lets
  through.** The claude.ai bundles (read with `~/.claude/tools/claude-web-src`, notes in
  `~/docs/claude-ai-artifacts.md`) pass a `#fragment` into the frame, and mirror the frame's hash into the
  address bar, only when it matches `[A-Za-z0-9._~-]{1,128}`. They never forward a query string. The kit's
  `#explorer?dim=value&…` was therefore dropped on load, so v0.13.2 overclaimed. Only plain anchors like
  Clément's `#reasoning-all-t3-…` worked. `hashNav` now writes `#explorer.dim~value.dim~value`, every other
  character as `_XX` (UTF-8 hex) and `_` as `__`, so the explorer button's link opens the report on that view,
  and the claude.ai address bar shows the view on screen. The old form is still read (url, paste box,
  `?view=`). A view over 128 characters still copies, and the button says the recipient must paste it.
  `CLAUDE_HASH` names the rule, and `hashNav` warns when an anchor id falls outside it. Smoke: an escaped
  search (`a.b~c_d é&x=1`) stays in the alphabet and decodes back.

## v0.13.3 — 2026-12-08

- **groupedBars: the collision check measures the `n=` label as drawn.** `.kit-chart text` sets 11px in CSS, which
  overrides the label's `font-size` attribute (nLabelSize, 9), so the check estimated 9px text and two 4-digit
  labels in one group still touched. The label is appended first and measured (`getComputedTextLength`, computed
  font size); the estimate is the fallback when the chart is drawn hidden. Rendered size unchanged.

## v0.13.2 — 2026-12-08

- **A `#fragment` on the claude.ai url now reaches the report.** Clément opened
  `https://claude.ai/code/artifact/<id>#<state token>` on the village affect page and it landed on that view; the
  page only reads `location.hash` on load, so the wrapper now forwards the fragment into the frame. v0.6.29–v0.6.32
  had established the opposite, which is why share links told the recipient to paste them into "open a shared
  view". The links the explorer button and the heading `#` marks copy were already the right shape, so only the
  comments, the button's tooltip and the dashboard-guidelines bullet changed. The paste box stays as a fallback.

## v0.13.1 — 2026-12-08

- **groupedBars: `n=` labels bump each other across groups too.** The collision list was reset per group, so the
  last bar of one group and the first of the next printed their labels on top of each other ("n=1148n=1442") on a
  narrow panel with four-digit n. The list is now chart-wide. Seen on the village affect page.

## v0.13.0 — 2026-12-03

- **`KitTrace.viewer` `landOn(row) -> anchor`: where a transcript opens when nothing names a step.** A row in an
  incident explorer is one judge finding inside a long session; opened from the rail or from a chart mark, the
  transcript started at its top, hundreds of events away from the cited action, and the reader had to find the pin
  and click it (dashboard guideline "default landing is meaningful": open on the flagged step). With `landOn` the
  viewer lands there (unfolded, flashed, written to the url as `_at`) on a rail click, a `_sel`-only url or a chart
  jump; an explicit `_at` still wins. Without the option nothing changes. First used by the transluce recap page,
  which also inserts the judge's finding as a `judge` block carrying the action's anchor, so landing shows the
  finding right above the event it cites.

## v0.12.0 — 2026-11-11

- **Figure numbers are automatic (`figures.js`).** Clément asked for every caption to start with a bold "Fig X".
  Captions now leave the number out; the kit prepends `<b class="fig-num">Fig N.</b>` in page order, so
  inserting or moving a figure no longer leaves stale numbers in captions. Override on the `<figcaption>`:
  `data-fig="1b"` (a sub-figure, doesn't advance the count), `data-fig="4"` (and continue from 4),
  `data-fig=""` (unnumbered). A caption that already starts with "Fig. 3 —" / "Figure 3:" / `<b>Fig 3</b>`
  keeps 3 as its override with the prefix restyled, so older reports rebuild without "Fig 1. Fig. 1 —".
  An empty `<a href="#id" data-figref></a>` pointing at a figure (or its chart mount) is filled with "Fig N",
  which keeps prose references in sync too. Only figures with a figcaption are counted.
  `small-smokes/smoke_kit_figures.py` covers it.

## v0.11.0 — 2026-11-11

From the polish pass on the 11-11 OPD coverage report (run 2). Its appendix had a 7-column, 36-row table of paired
differences that was cut off at desktop width and unusable on a phone, whiskers that vanished on a dark bar, and
axis labels that ran into each other at phone width. All new behaviour is opt-in except two tooltip changes:
the "%" on stacked-bar intervals (last bullet) and a forest mark's tooltip answering on its whole interval.

- **`whiskerHalo: true`** (`groupedBars`). The whisker is `--ink-2`, which sits at 1.1–2.8:1 against the kit's own
  series fills in light mode (1.0:1 on a light fill in dark mode): on a navy or a light-blue bar the interval was
  all but invisible. With the option every whisker segment gets a surface-coloured underlay (`.whisker-halo`,
  4px), drawn beneath it, so it reads on any fill without changing the palette.
- **`wrapLabels: true`** (`groupedBars`, `stackedBars`, `groupedStackedBars`). Breaks each line of a group label at
  spaces to fit its slot (estimated width), and the bottom margin grows as for "\n" lines. For charts with
  `rotateLabels: false` drawn at several widths (`w: "auto"`): a "\n" placed for desktop ("cigarette prompts,\none
  in 100+30") still collided at phone width, and no fixed placement is right for both. A single word wider than
  the slot still rotates the axis unless rotation is forced off.
- **`forest` for a long table of paired differences**, all opt-in; a forest without them draws as before:
  - `w: "auto"` (pair with `responsive()`);
  - `series: [{name, color, shape}]` + `row.marks: [{series, est, lo, hi, n, tip}]`: several intervals per row
    (one per condition), stacked inside the row, shape `circle | diamond | square | triangle`, with a legend;
  - `hollowIfCrossesRef: true`: an interval that contains `x0` is drawn hollow with a faded whisker, one that
    excludes it filled (`hollowLabel` names it in the legend) — the table's "bold = excludes zero" at a glance;
  - `headerSpan: true`: group headers start at the left edge, wrap to the chart width and run over the plot
    (haloed, with a rule above), instead of right-aligning in the label column, which a 70-character header
    would widen past the plot;
  - `labelsAbove: true | "auto"`: each label on its own line just above its marks, the plot taking the full
    width; "auto" switches when the label column would take more than 40% of `w` (a phone, for long labels);
  - `rowH`, and `topAxis: true` (tick values repeated above the first row of a long forest).
  Every forest mark's tooltip now answers on its whole interval ±6px, not only on the 4.5px dot.
- **Legend swatch `shape` (+ `hollow`)**: a point mark as the forest draws it, for any legend.
- **`line` points may carry `label`**, shown in the tooltip head instead of "x=10" (a bin: "steps 0–19,
  n = rollouts", which also gives n its unit).
- **Fix: stacked-bar tooltips put "%" on the interval** ("4.7% [0.3%, 12.0%]"; it read "[0.3, 12.0]" next to a
  percentage).

Smoke: `fixture_report.py` gains a haloed bar chart, four long labels in a 320px chart with and without
`wrapLabels`, the same multi-mark forest in a 360px and a 700px box plus a forest without options, and a labelled
line point; `smoke_kit_behaviour.py` checks the halo count and order, that wrapped labels don't overlap (and that
the unwrapped control does), above/beside labels by width, header wrapping, one mark per series with the series'
shape, exactly the intervals across zero hollow, the legend, the legacy forest, the interval-wide tooltip and the
point label.

## v0.10.0 — 2026-11-11

From the polish pass on the 11-11 two-teacher OPD report, which needed five in-report workarounds for things
the kit could not do. Each is now a kit option; all are opt-in, so a rebuild leaves existing reports as they were
(the one exception is a bug fix, last bullet).

- **Group labels wrap at "\n"** (`groupedBars`, `stackedBars`, `groupedStackedBars`). Model names under four bars
  ("W (SFT on both)", "cigarette prompts, cigarette teacher only") were tilted 65° and read sideways. A "\n" in
  `groupLabel` (or the group key) now draws one `<tspan>` per line, and the rotate decision uses the longest
  line, so "Cigarette\nteacher" sits flat. The bottom margin and `h` grow for a third line, as they do for
  rotation. A label that must rotate anyway is drawn on one line. Labels without "\n" are unchanged.
- **`mergePoints: true | {unit}`** (`groupedBars`). Per-prompt shares sit on a grid (multiples of 0.1 at 10 draws a
  prompt), so 70 prompts drew 70 overlapping rings in a column. Dots with the same value merge into one, area
  proportional to its count (the chart's biggest at min(7, 42% of the bar), never smaller than a lone dot); its
  tooltip reads "6 of 10 prompts" with n summed over the points, and `p.merged` lists them for a `pointGo`.
  Points with their own interval are never merged.
- **Legend swatches that look like their marks.** A legend item may carry `hatch` (a hatched square, same shapes
  as the bars) or `line: true` with an optional `dash` (a short stroke). `legendItems` and `sharedLegend` entries
  use them as given; a chart's automatic legend does only with **`legendMarks: true`** (line charts: strokes with
  each series' dash; stacked bars: hatched segments hatched). Before, a dashed series and a solid one in the same
  hue got two identical squares, and a hatched "alternative" segment a solid one. `line` series also take a
  **string `dash`** (the dasharray itself, round-capped: `"0.5 5"` is dotted), a third style past solid and dashed.
- **`w: "auto"` and `KitCharts.responsive(el, draw)`.** A fixed `w` scales every glyph with its panel: the report's
  440-unit panels rendered 9px text on a phone, and a page opened in a half-width window then maximised drew
  652-unit panels into 447px columns (7.5px text). `w: "auto"` (the five legend-interactive charts) sizes the
  viewBox to the container's CSS width at draw time. `responsive(el, draw, {threshold: 20})` calls `draw()` once
  `el` has a width (a `display: none` box waits) and again when that width moves by ≥ 20px; it returns a stop
  function. A `legendGroup` created outside `draw` keeps the reader's legend toggles across redraws.
- **A redrawn chart's painter drops out of its legendGroup.** A chart drawn again into the same container left
  its old painter in `grp.members`; the next legend click repainted it into the live container and threw on the
  detached anchor. A painter whose anchor is gone now removes itself (the first paint is exempt, for charts
  drawn into a node attached later). This was reachable before only by redrawing a legendGroup chart by hand.
- **Fix: an `<svg>` inside a legend keeps its own size.** `.kit-chart svg { width: 100% }` sizes the chart, and a
  legend drawn inside the chart's container inherited it, stretching a glyph svg across the row.

Smoke: `fixture_report.py` gains wrapped labels, merged vs unmerged dots, a `legendMarks` line chart, a hatched
`sharedLegend` entry and a `responsive()` chart resized three times (with a legend toggle between redraws) plus
one in a `display: none` box; `smoke_kit_behaviour.py` checks each, and that a line chart without `legendMarks`
keeps its squares.

## v0.9.2 — 2026-10-16

Clément, on the Corin-grafts report: "make the prompt in the viewer also be expandable — rn it's always full even
when long". `KitCards.card` rendered `spec.prompt` as a plain block, so a prompt carrying a full test suite (40
asserts) pushed every card's reasoning and answer a screen down. The prompt box now holds a `ptext`, clamped at 6 lines
with the same click/keyboard expand, selection guard and `.short` auto-detection as the panes; short prompts show in
full with no affordance. `promptRendered` keeps its template-marker tinting inside the clamp.

## v0.9.1 — 2026-10-07

Clément: the Luna run page "freezes the browser" on open. Measured in headless
Chromium: the viewer auto-opened the first run in corpus order at page load (2,223
steps, 17 MB) and rendered every step — 3k blocks, a 3k-button outline, 62k DOM nodes,
4 s of blocked main thread on a fast box, several times that on a laptop in the artifact
frame — and opening a 2,624-step run did the same again. Two changes in `KitTrace`:

- **A lazy viewer opens nothing on its own.** `spec.autoSelect` (default `!spec.load`):
  with a `load`, arriving on the explorer, or filtering it, no longer selects and fetches
  the first matching row; the pane says "N transcripts — choose one from the list, or a
  mark on a chart" until a rail click, a chart mark or the url (`_sel`) names one. A
  viewer with inline transcripts keeps the old behaviour.
- **Windowed rendering**, opt-in (`spec.window: true | {before, after, first, step, max,
  min, minGap}`): only the steps around the points of interest are rendered — pinned or
  badged blocks (the judge's flags), the step the reader landed on (`_at`, so a flag link
  or a chart mark opens on its step with context), blocks holding a search hit — plus
  the transcript's head (judge, system and task prompts). Everything between is a
  `[… N steps hidden · a–b …]` row with `▾ 10 more` (after the window above), `▴ 10 more`
  (before the window below) and `show all N` (up to 100; past that, `▾ 100 more`). A
  transcript with no point of interest shows its first 50 steps; one of at most 60 steps
  is whole; gaps under 4 steps are not worth a row and are shown. A reveal builds only the
  new blocks and splices them in (`replaceChildren` over cached elements), so folds and
  expanded texts already on screen survive it; a landing (`_at`, a pin, the outline) on
  a hidden step reveals its window first. Search hits are marked per revealed batch and
  the outline lists the gaps. A block may carry a `tag` ("nudge", "compaction") and a gap
  row counts the tagged blocks it hides ("· 12 nudges · 3 compactions"), so a run's
  nudge loop or compaction burst is visible without opening the gap. Off by default: a 40-step transcript with one flag is better
  read whole, and the viewer's premise is still "everything on screen as you scroll".
- The page's own fix, for the record: its base64 decode used `Uint8Array.from(str, c =>
  c.charCodeAt(0))`, a per-character callback over 20 MB; a plain loop is 10× faster.

## v0.9.0 — 2026-10-06

Clément: "allow me to click on bar and read transcript using the kit". A chart mark
now reaches a single step of a transcript in two clicks, and the url names that step.

- **Lazy transcripts in `KitTrace.viewer`** (`spec.load(row) → Promise<partial trace>`).
  A run's transcript can be megabytes (100k-char tool outputs), so a page with fifty
  of them ships them as supporting files and fetches one when it is opened; the rail
  and chrome render from `spec.trace(row)` alone. Loads are cached by id, not by row
  object, because a live page swaps its rows every refresh.
- **Pins and anchors.** A block may carry `anchor` (a step number) and `badges`; a
  transcript may carry `pins` — a list at its top (the judge's flagged steps) where one
  click lands on the step: every block of it unfolded, outlined, flashed, and a clamped
  text holding the judge's quote expanded, scrolled to the quote when it sits deep in a
  long output. The landed step is viewer state `_at`, so hashNav carries it and a
  copied link opens on the step. Esc clears the step, then calls `spec.onEscape`
  (a page sends the reader back to the figure they came from).
- **A refresh keeps the transcript on screen.** `setRows` with the selected transcript
  still present no longer re-renders it, so a live page refreshing every minute does
  not throw the reader back to the top of what they are reading.
- **`evidence` on tool blocks**, and evidence as an array of quotes taken whole: the
  string form splits on `/` and `;`, which shredded code quotes (`np.save("/workspace/…")`)
  into fragments that highlighted the wrong words.
- **Explorer `describe`**: the question the current view answers, with its arithmetic,
  in a line above the list ("9 of 10 judged navigation runs judged dirty"). Derived
  from the filters, so a reload or a pasted link restates it.
- **The viewer stacks at phone width** (≤640px): rail as a short strip above the
  transcript. Side by side, a persisted 240px rail left the transcript ~80px at 380px.
- **The outline pane never leaves an empty column.** Under 900px of viewport the
  old rule hid the pane but its column kept the width the drag had persisted, so
  in a page with a sidebar the transcript got ~200px and a blank strip sat to its
  right (Clément: "no metadata on the right → no panel, and always let it be
  foldable"). Narrow is now the viewer's own width (<1100px; the rail capped at 28% of it): the outline starts
  folded there, under its own pref, and its open/close buttons always work.
- **`groupedBars` `pointGo`**: the per-run dots become doors (one run = one transcript),
  with 9px halos drawn after every other mark so no bar's hit column swallows them.

## v0.8.4 — 2026-09-17

- **The ⇧ wash stays inside the hovered mark's own width.** v0.8.3 spread it
  across the whole group, so hovering one bar tinted its neighbour — "i see that
  the shift is hovering both bars at the same time". Every bar is its own
  question with its own denominator and its own wiring; the preview must never
  reach across to another one. Above the mark and below it, nowhere else.

## v0.8.3 — 2026-09-17

- **A grouped bar owns its whole column; there is no second gesture in it.**
  v0.8.1-2 made the empty band above a grouped bar mean "rows no bar here
  covers", which reads a group as if its bars partitioned something. They do
  not — that is what a STACK does; grouped bars each carry their own
  denominator. Clément: "you're treating grouped bar as stacked bar which is
  dumb … not this bar equals anything that's not a bar." ⇧ anywhere in the
  column now means the one thing: every row here this bar does not count.
- **One wash rule, both shapes: the slot minus the mark you are on** — which is
  exactly what the click opens. A stacked segment's slot is its own bar, so the
  wash is the rest of the stack; a grouped bar's slot is its group, so the wash
  also covers its neighbours, whose rows genuinely are in the complement. The
  special-cases this replaces (a group-level wash that dodged the bars, the
  suppressed halo, the single-bar coincidence rule from v0.8.2) are all gone —
  they were patches on the wrong model.
- The background gesture is unchanged and still means "no mark covers these": on
  a stacked chart that is the band above a stack whose segments do not add to
  the whole, and on any bar chart the gutter between groups.

## v0.8.2 — 2026-09-17

- **The ⇧ wash for the group gesture now avoids the bars instead of covering
  them.** "the rows no bar here covers" washed over the bars themselves, which
  reads as "these two bars" — the opposite of what the click does (Clément:
  "looks weird that it's on both column"). It now fills the empty part of the
  column: the gutters at full height and the headroom over each bar, stopping
  at their tops. The per-bar hover halo is suppressed while it shows, since a
  halo names one bar and this gesture is about all of them.
- **The modifier is read off mouse events, not only off the keyboard.** A
  report is read inside an iframe, and an iframe gets no key events until it has
  focus — so the whole gesture silently required clicking the page first
  (Clément: "the reactive works only if i click on the page first"). Every mouse
  event carries `shiftKey` regardless of focus: hold Shift, move a pixel, and
  the page knows. A pointer that never moves and a page never clicked is the
  one case left, and the first pixel of movement ends it.
- **One bar in a slot: ⇧ above it does what ⇧ on it does.** The two gestures
  name the same rows there by construction — "every other value of this
  dimension" and "no value any bar here covers" differ only by which bars they
  exclude, and there is one — so the column stops offering a second hint and a
  second wash for it. Bites more often than it sounds: a figure pairing an
  observed bar with a `noClick` baseline has exactly one selectable bar per
  group.

## v0.8.1 — 2026-09-17

- **The open tooltip now redraws when Shift goes down or up.** It only updated
  on mouse movement, so a reader who parks the pointer on a bar and then presses
  the key saw a hint line describing the other gesture — the tooltip saying one
  thing while the click did another. Reading a figure is exactly the moment the
  pointer is still.
- **⇧-hover washes in the complement.** Clément: "visual cues should be here.
  e.g. for the other part of the bar, it should show the shadow of a bar that
  would cover the rest". The wash covers the part of the slot the mark leaves
  out — the rest of the stack for a segment, the rest of the denominator for a
  rate bar — and above a grouped bar's ink, where the gesture belongs to the
  group, it covers the whole slot instead. Ink-coloured, not the mark's hue: it
  lands on top of other marks and a second saturated colour there reads as a
  third series.
- **A complement that runs off the top of the axis is cut, not capped.** Same
  ask: "if y doesn't go to 100%, would be nice if the top is not round, showing
  that this includes more." A 6% bar on a 15% axis has a 94% complement, so the
  wash gets a torn edge at the frame rather than a rounded corner, which would
  have drawn a quantity that ends there.
- A rate axis knows what "all of these rows" is worth (1). A count axis does
  not: `select.whole` is how such a chart says, and `whole: null` drops the wash
  rather than guessing. A stacked bar always knows — it is the stack's total.

## v0.8.0 — 2026-09-17

- **`select` is now the ONLY way to make a mark clickable.** `onBarClick`,
  `onSegmentClick`, `onPointClick`, `onDotClick` and `onCellClick` are gone
  from every chart. Clément, on finding v0.7.6's gestures inert in a live
  report: "just make the sensible design choice of making it mandatory […]
  don't focus too much on backward compat."
- Why the additive version was the wrong call: a feature that five published
  reports don't opt into is a feature that exists in zero of them. v0.7.6 kept
  the old callbacks working, so every chart already written stayed on the plain
  click and nobody would have migrated without being asked to.
- Migration is mechanical — `rows` is the old handler's body minus the
  `nav.goto` line, and side effects (a slider nudged before navigating) move
  into `go`, which still receives the clicked mark as `info.s`:

      onBarClick: (d, s, g) => nav.goto({model: g, side: s.name}, {from: "f1"})
      select: { rows: (d, s, g) => ({model: g, side: s.name}),
                go: f => nav.goto(f, {from: "f1"}) }

- The gestures now reach every chart type, with the arguments each one's marks
  already had (line: point+series, heatmap: cell, dotStrip/violin: dot+row,
  scatter: point). The background gesture needs columns to resolve "here"
  against, so it is live on the bar charts and `line`; the rest get the click
  and its complement.
- **A dimension a chart may invert needs `multi: true`** on the explorer — a
  complement usually resolves to several values and a single-select dropdown
  can only hold one. `expand()` warns in the console when it has to drop some.

## v0.7.8 — 2026-09-17

- **`KitFilters.bindCheckbox(input, store, key)`** — the boolean twin of
  `bindRange`/`bindSelect`; the checkbox's own `checked` attribute is the
  initial value, so the default lives in the markup and nowhere else.
- First use, and the pattern it is for: a figure under a filter slider offers
  "keep the y axis at the full-corpus scale" (on by default). Fixed axis =
  moving the filter moves the BARS, which is the comparison the slider exists
  to make; unchecked = fit the current view, for reading small rates up close.
  The fixed branch still grows to avoid clipping a whisker, since a hard filter
  can leave a cell at n=1 whose Wilson bound reaches 100%.

## v0.7.7b — 2026-09-17  (stamped v0.7.8 by a parallel session; renumbered here)

- **A legend now sizes itself to the chart's rendered text.** `.kit-legend`'s `1rem`
  silently assumed every chart is scaled UP to its container (viewBox 720 → ~1000px
  ≈ ×1.4, so an 11px mark label lands near 16px). A row of small multiples breaks
  that the other way — a 520-viewBox panel in a 490px grid cell renders at ×0.94,
  where the legend towers over the axis labels. Clément, on the souping report:
  "the bottom legend of the violin figure renders at a much larger font than the
  axis text". `legend()` now measures its chart's actual scale (and re-measures on
  resize), clamped to 11–16px, so the same call reads right at any panel width.

## v0.7.7 — 2026-09-17

- **`KitCharts.violin`** — one distribution per row: a Python-computed KDE ribbon,
  jittered per-item dots (clickable into the explorer), and a median tick with its
  bootstrap CI. Added for the LoRA-souping serving gate, where the finding is the
  distribution's *shape* — a spike at exactly zero (identical Tinker calls) next to a
  mass shifted a few hundred nats (adapter vs base) — which `forest`'s center+CI row
  cannot show and `dotStrip` cannot place (its x is hardcoded to 0..1).
  - Jitter is keyed on the dot's index, not its value: a spike where 60% of items sit
    at exactly 0 would otherwise stack into a single invisible dot.
  - `sameScale` (default true) gives every row one density height, so a tall spike
    reads as commoner than a flat spread; `band: {lo, hi, label}` shades a reference
    span (e.g. the noise floor) behind all rows.
- **`KitCards.card({promptRendered: true})`** — renders the prompt as the token string
  the model received (mono, chat-template markers and `<think>` tinted) instead of as
  prose. The writing guidelines require showing the prompt verbatim; for a Tinker/vLLM
  report "verbatim" includes `<｜Assistant｜><think>Hmm,`, which is unreadable set in the
  body serif and indistinguishable from the user's own words.
- **`KitExplorer.explorer({sort: [{key, label}]})`** — order the shown rows by a numeric
  field instead of drawing them at random. A card that carries numbers invites "which
  rows are most extreme on this one", and the only alternative was a min-slider, which
  answers it by making the reader guess where the tail starts. Random stays the default;
  the choice rides in the URL (`_sort`), and "draw random" drops back to random rather
  than silently contradicting the order.
- **Fixed: a range dim ignored `advanced`** (it always landed in the main filter row),
  and **an engaged slider counted as no filter at all** — "clear filters" read as
  disabled, and clearing left the slider still hiding rows.

## v0.7.6 — 2026-09-17

- **A bar chart now answers set questions, not just "show me this bar".**
  Clément, on the kit: "would be nice if shift + click on a bar plot, if u
  click on a subbar you get the complement if u click outside the bar you get
  the rest that is None of the bars." Three gestures, on grouped, stacked and
  grouped-stacked bars:
  - click a mark → its rows (unchanged);
  - ⇧ click a mark → the same slot with the mark's own dimension inverted
    (segment SIDE_1 of prompt p3 → p3 with every other side);
  - ⇧ click the plot area → the rows no mark covers: above a group's bars,
    that group minus every value the chart plots; in the gutter between
    groups, the groups the chart doesn't plot at all.
- **A grouped bar's hit zone is its whole column** (deliberately — a 2% bar is
  otherwise unhoverable), so the blank band above the bar belongs to a mark and
  "⇧ click outside the bar" would have silently meant "⇧ click on it". Above
  the bar's ink, the column hands the gesture back to its group, and the hint
  line tracks the pointer to say which of the two you would get. Stacked bars
  need none of this: a segment covers only its own slice, so the space above a
  stack already is the background.
- **The new `spec.select` is where this lives, and it inverts the old
  contract**: `onBarClick` had the REPORT compute the filter, so set algebra
  would have been re-derived per chart (and gotten subtly different each time).
  `select.rows(d, s, group, sub) -> {dimKey: value}` says only what a mark
  stands for; the chart infers which dimension the mark picks (the filter key
  that varies between marks of one group) and which one the group picks, and
  owns every complement from there. `onBarClick`/`onSegmentClick` still work
  and now get a trailing `{shift, event}`; `select` takes over the click when
  both are given.
- **Negation travels as `{not: [...]}` and the EXPLORER resolves it**, against
  the values the corpus actually has — so a complement lands as an ordinary
  chip selection: visible, editable, and in the url like any other view. The
  alternative (a second kind of filter state the reader can't see or undo)
  would have made every complement a dead end. Two consequences worth knowing:
  a dimension a chart may invert needs `multi: true`, and an empty complement
  selects `__none__` — a value no row has — because an empty chip set reads as
  "unconstrained", i.e. the whole corpus, the exact opposite of the ask.
- **⇧ is the gate for the background gesture, and the background says nothing
  until it is held** (cursor, tooltip). An always-live click target over every
  blank pixel of a figure would have to advertise itself permanently, and a
  figure is meant to be read, not operated. Same reason the mark's hint line
  only switches to "⇧ click: every row but these" while ⇧ is down.
- Gridlines no longer take pointer events: they sit above the background hit
  zone, and a 1px line swallowing a click is indistinguishable from a dead
  gesture.

## v0.7.5 — 2026-09-17

- **A bar overlay can carry its own CI (`ov.lo` / `ov.hi`).** A reference
  diamond is often an ESTIMATE measured on other rows, not a constant, and
  drawing it as a bare glyph hides that. Thin capless interval through the
  diamond, same treatment a point's CI gets.
- Presentation lesson behind it, worth reusing: **a baseline computed on a
  different set of rows should not be a second bar.** Fig 3 of the Choosing
  Activities report paired "share of flips toward the more-liked option"
  (n = flips) with "where that would sit under the null" (n = consistent rows);
  as two bars they read as two measurements of one thing and the differing n=
  was unexplainable — Clément's question, verbatim: "i'm not sure i understand
  what the null is here and why it has different n=". One bar plus a reference
  overlay says which is measured and which is expected.

## v0.7.4 — 2026-09-17

- **`d.noClick` opts one bar out of `onBarClick`.** Immediately needed by the
  change below: a figure that pairs an observed rate with a baseline had both
  bars showing a pointer cursor and a "click to open these rows" hint, but only
  the observed one led anywhere — the baseline is computed over rows the page
  does not embed. A per-value flag is the right grain; the alternative (the
  handler returning early) leaves the affordance lying about itself.
- Reporting-level lesson from the same review, for whoever wires the next
  chart→explorer jump: **the filter a bar opens must select the rows the bar's
  own label names.** Fig 3's "flips toward the more-liked option" opened every
  flip in the cell — the denominator, not the numerator — and nothing in the
  explorer's filter bank said "more-liked", so the mismatch was invisible until
  Clément clicked it. If a bar's value is a subset, the corpus needs a field
  naming that subset, and the click sets it.

## v0.7.3 — 2026-09-17

- **TOC labels no longer end in "#".** `linkHeadings()` appends a `#` copy-link
  button to every heading and runs unconditionally at load; a report that calls
  `KitToc.build()` from inside an async callback (any page that gzip-decodes its
  payload before rendering — i.e. most of them) therefore auto-collected labels
  from headings that already carried the button, and every sidebar entry read
  "… #". "Collect before linking" was never something such a report could
  arrange, so the fix is `KitToc.headingText(h)`: strip `.h-link` from a clone,
  then read the text. Used for the auto-collected labels and the button's own
  aria-label; exported for anything else that needs a heading's words.
- **A clickable mark says so in its own tooltip.** Clément, on the Choosing
  Activities report: captions must not carry operating instructions ("Hover for
  n. Click an observed bar to read those flips."). `KitCharts.clickable()` now
  wires every click handler (bars, stacked segments, line/scatter points, dot
  strips, heatmap cells) — pointer cursor, Enter/Space, and a faint "click to
  open these rows" line appended to that mark's tooltip. `clickHint: "…"` on the
  spec rewords it, `clickHint: false` drops it. Captions state what is plotted
  and the CI method; the figure explains how to operate itself.

## v0.7.2 — 2026-09-15

- **`KitTrace`: `group` blocks, and the outline reads the DOM.** Rebuilding the
  agentic CoT-override report: every transcript starts with a frozen prefix of up
  to 23 messages, which as flat blocks buried the sampled step the page is about.
  `{ kind: "group", label, blocks }` renders a foldable run of blocks (folded by
  default — a prefix, a sub-agent's transcript), and the side outline now walks
  the rendered `.kb` tree (nested entries indented, hit counts per block) instead
  of the spec, so clicking an outline entry unfolds its ancestors and lands on it.
- Four fixes from driving the first viewer in Chromium: a hidden rail shifted grid
  auto-placement (the main pane landed in the 0px column) — children now carry
  explicit `grid-column`s; the viewer's own landing scrolls are instant and
  invisible to the scroll-spy (a smooth one fired scroll events for hundreds of ms
  and the spy wrote the wrong `_sel` to the hash, clobbering a chart click's
  navigation); the rail reveals its selected item by scrolling the LIST, never
  `scrollIntoView` (which walks every ancestor and yanked the page to the viewer
  on load); the fold-all buttons remember every kind seen so an empty draw doesn't
  make them vanish.

## v0.7.1 — 2026-09-15

- **`kit_build.build()` stamps after a leading `<!DOCTYPE html>`, not before
  it.** Found rebuilding a report as a standalone served file (no Artifact
  wrapper): `template.html` is a fragment and relies on the Artifact tool to
  supply `<!doctype>`/`<head>`/`<meta charset>`, but a report meant to be
  opened directly or served over plain HTTP needs its own full document,
  charset included. The old stamp code always prepended
  `<meta name="generator">` at position 0 — landing before the template's own
  `<!DOCTYPE html>` when one was present. A tag before the doctype forces
  quirks mode; worse, with no charset declared anywhere before it, Chromium
  guessed windows-1252 and every em dash / curly apostrophe rendered as
  mojibake (`—` → `â€"`) despite the bytes on disk being correct UTF-8 the
  whole way through the build pipeline — costly to track down since it looks
  exactly like data corruption, not a template bug. Fix: detect a leading
  doctype and insert the stamp after it. Fragment templates (no doctype) are
  unaffected. If you're authoring a standalone-document report, give
  `report_src.html` a real `<!DOCTYPE html><html><head><meta charset="utf-8">
  …</head><body>…</body></html>` shell — the fragment style in `template.html`
  is for Artifact-published reports only.

## v0.7.0 — 2026-09-15

- **`KitTrace` — a transcript viewer (`trace.js` + `trace.css`).** Clément, asking
  for the censorship-splits report to be rebuilt on the kit: "start by first
  introducing an agentic trace viewer to the kit … it should be an inner box
  scroll so that you can scroll across transcripts or in 1 transcript". The
  design follows what he asked of dronescope (2026-08-28, pointing at
  tim-hua-01/cc_transcript_viewer): everything on screen as you scroll,
  reasoning included, nothing hidden behind a selection; foldable, resizable
  side rails; a details pane. So: a bounded box (`resize: vertical`) with an
  inner scroll, a rail of transcripts on the left, the transcript in the
  middle, outline + details on the right. Mode `one` steps transcripts (j/k,
  ‹ ›); mode `all` stacks the matching ones under sticky headers, and the one
  under the top of the box becomes current. Blocks are typed — user, system,
  assistant, thinking, tool (input/output, error), judge (prose + fields),
  note — each a left rule in its kind's colour; thinking/tool/judge fold per
  block, with toolbar fold-all buttons setting the default. Rail widths, open
  state and fold defaults persist per viewer (localStorage: how they look);
  the selected transcript and the mode travel in the explorer's hash state
  (what they look at). Search hits from the explorer are highlighted in the
  blocks and counted per block in the outline.
- **`KitExplorer.explorer` takes `view: <host>`** — a display host that owns
  the matching rows (the viewer above is one): the explorer keeps the filter
  bank, count and draw; the host gets `setRows(rows, {hitRe})`, contributes
  `state()` to the hash and takes `set()` filters through `apply()`. Chart
  clicks, hashNav, shared links all work unchanged behind it.
- `KitCards.highlight` skips the viewer's chrome (`.kb-head`, `.kt-thead`) the
  way it already skipped card labels.

## v0.6.35 — 2026-08-27

- **TOC labels no longer carry the heading's "#" copy-link glyph.** `KitToc.build`
  read `h.textContent` after `linkHeadings()` had appended the `#` button, so every
  auto-collected sidebar entry rendered as "Section title#". Labels are now
  collected before the affordance is injected (chain-holds digest).
- **`kit_build` accepts spaced wrapped markers (`/* %%KIT_JS%% */`).** A digest
  report wrote the wrapper with inner spaces; only the bare `%%KIT_JS%%` matched,
  leaving stray `/* ` + ` */` around the inlined JS — the build passed all its
  asserts and shipped a page whose whole script block was a syntax error (empty
  TOC, no charts), caught only by the screenshot pass. Spaced variants now match
  ahead of the bare forms, same as the tight wrapper.

## v0.6.34 — 2026-08-12

- **`groupedStackedBars` — N stacked bars per x category.** Clément, asking an
  appendix for "the distribution of answers in thinking and not thinking *for
  each prompt*… a bunch of bar plots with 2 bars for thinking vs non thinking":
  `stackedBars` puts one composition per slot, so a condition pair could only be
  drawn as two charts the eye has to travel between — fine when the two charts
  hold *different* quantities (a reasoning mix over an answer mix), wrong when
  they hold the same one under two conditions. Sub-bars carry the `subs[].hatch`
  convention the rest of the kit already uses for a condition, each normalizes to
  its own n (the conditions rarely have equal n, and the question is the mix),
  and a sub-bar with zero rows draws nothing rather than a flat zero — absent and
  zero are different claims. `onSegmentClick(value, segment, group, sub)` mirrors
  `stackedBars`, and `subOp(total, group, sub)` fades a thin sub-bar — a
  percent stack of 3 draws and one of 30 are the same rectangle otherwise,
  which is exactly the support floor the rest of the kit already fades for.

## v0.6.33 — 2026-08-11

- **`line`: `onPointClick(point, series)` — a trajectory dot opens the rows it
  counts.** Clément, on an identity-trajectory figure whose sibling bar chart
  was already click-to-explorer: "make fig 1b interactive, clicking on a point
  should open the sample explorer with the right parameters". A point on a
  fraction-over-training line IS a set of rows (run × step × bucket) exactly as
  a bar is, so it gets the same affordance as `groupedBars.onBarClick`.
  Two fixes came with it, both applying to every line chart: hit circles now go
  up in a second pass after all series (interleaved, a later series' dots sat on
  top of an earlier series' hit and swallowed its tooltip), and the hit radius
  shrinks to 0.6× the smallest x-gap (at a fixed 9px, a 40-round trajectory had
  every target overlapping its neighbours, so the tooltip you got was whichever
  step drew last, not the one under the cursor).

## v0.6.32 — 2026-08-11

- **`scatter`: `ciColor` / `ciOp` / `ciWidth` / `ciCap` — per-point intervals
  that stay in the background.** Clément, on a per-question scatter where every
  one of 30 dots carried a Wilson interval on both axes: "do it with very light
  CIs (for both axis) so that they don't clutter the plots". The whiskers took
  the series hue at full strength, so a panel of 30 points was 120 red crosses
  with the dots lost inside — the cloud's SHAPE is the finding, and the
  intervals were burying it. They still have to be drawable (k of 10 is weak
  evidence per point and the reader must see that), so the fix is styling, not
  removal: `ciOp: 0.22, ciColor: "var(--ink-2)", ciWidth: 0.8` reads as texture
  behind the dots. Defaults are unchanged — a bar-like scatter with a handful of
  points keeps opaque hue-colored whiskers.

## v0.6.31 — 2026-08-11

- **Two-in-one share links: the framed copy buttons emit a real claude.ai
  url.** v0.6.30's `?view=` probe came back negative (Clément clicked both
  routes: the wrapper forwards neither fragment nor query — also confirmed
  against docs: no documented deep-link mechanism, no top-level share render,
  `window.claude` is downloads/mcp only). So automatic deep links are
  structurally impossible on claude.ai, and the best shareable object is ONE
  link that both OPENS the report and CARRIES the view: `KitToc.pageLink()`
  reconstructs `https://claude.ai/code/artifact/<id>` from the frame's own
  hostname (`<id>.frame.claudeusercontent.com`), the explorer button and the
  heading `#` marks append their fragment to it, and `takeCode()` already
  unwraps that url when the recipient pastes it into "open a shared view".
  Frames on unknown hosts keep copying the bare code. The `?view=` boot stays:
  harmless, works on any non-framed deployment, lights up automatically if the
  wrapper ever starts forwarding.

## v0.6.30 — 2026-08-10

- **`?view=<code>` query-param deep links — probing the one hole left in the
  frame wall.** v0.6.29 established that a `#fragment` on the claude.ai url
  never reaches the framed report; whether the wrapper forwards *query params*
  into the frame src was never tested. `hashNav` now boots from
  `?view=<the same code the copy button emits>` when there is no hash — so if
  the wrapper forwards, `https://claude.ai/…?view=explorer%3Fds%3Dtempt` is a
  real shareable deep link, and if it doesn't, the param never appears and the
  page behaves exactly as before. The paste box's applier is factored into
  `takeCode()`, shared by both entries, and it also unwraps a pasted `?view=`
  url. (Pending: one authenticated click on claude.ai to learn which world
  we're in — a smoke can't reach the wrapper. If it forwards, the framed copy
  button should graduate to emitting the full url, reconstructing the artifact
  id from its own `<id>.frame.claudeusercontent.com` hostname.)

## v0.6.29 — 2026-08-10

- **Sharing a view: a CODE, not a url — v0.6.27's button was wrong about the
  environment it ships into.** A published report is a *cross-origin* iframe:
  the document lives at `<id>.frame.claudeusercontent.com/_f/<build-id>/?__frame_t=<token>`
  while the address bar belongs to claude.ai. Three consequences, all learned
  the hard way in one session: the hash the explorer writes is invisible to the
  reader; a hash pasted onto the *claude.ai* url never reaches the report
  (Clément: "opening the link doesn't update the explorer view" — the link was
  fine, it just went to the wrapper); and this document's own url is not
  something to send on — it is signed, and its build-id path changes on every
  republish. There is no runtime capability for parent navigation either
  (`downloads` and `mcp` are the whole roster), so no amount of cleverness gets
  a fragment across. What does travel is a string a human carries:
  - **copy this view** → `#explorer?ds=tempt&_q=…`, the code. When the report
    IS the top-level document (a local build, a raw file) it copies the full
    url instead, which is strictly better there.
  - **open a shared view** → a paste box that takes the code back, and also
    takes a section handle (`#a4`) since a framed heading now copies one of
    those. Garbage is refused rather than silently applied as "clear
    everything" — `dec` turns any string into a filter bag, and an unknown key
    is dropped, so the naive path looks like a working paste that wiped the
    reader's filters.
  - Heading clicks copy `#a4` when framed, the full url when not.
- `api.keys()` on the explorer handle, so the paste box can tell a real code
  from a sentence.

## v0.6.28 — 2026-08-10

- **`toc.js` — every section heading is a link to itself.** Click the title (or
  the `#` that appears on hover, which is also the keyboard control) and the
  deep link to that section lands on the clipboard. Same root cause as the
  explorer's copy button one version down: the reader of a framed report cannot
  get a url to *anything* out of the address bar, so "send me §3" meant scrolling
  a colleague through 13 MB of page. Clément asked for the title itself, in the
  document, not the sidebar entry — so the heading keeps being a heading (no
  `<a>` wrapper: it would take link color and enter the a11y tree as a link to
  itself) and carries a click handler with the same drag/selection guard cards
  use, since selecting a title is not a request for a link. Installed
  unconditionally, like `sameDocAnchors` — a report can have sections and no
  sidebar, and the affordance is invisible until hover.
- `KitToc.copyText(text) → Promise<bool>`, the clipboard path both features
  share (permission-gated in a sandboxed frame → `execCommand` → `false`, at
  which point the caller shows the string instead).

## v0.6.27 — 2026-08-10

- **`explorer.js` — the explorer writes its own state back to the URL.**
  `hashNav` could already *read* a configuration out of the hash and a chart
  click could *write* one, so the only view a reader could not share was the one
  they built themselves — the interesting one, since it's the one they had to
  hunt for. Now every control they touch (dimensions, ranges, the query, its
  scope and its three flags) round-trips through the hash, so the URL always
  names what's on screen. Details worth knowing:
  - The write **replaces** the current history entry (`replaceState`) instead of
    pushing: a filter bank is not a trail of navigations, and one entry per
    keystroke makes Back useless. Chart-click `goto()` still pushes — that one
    *is* a navigation.
  - The url is rebuilt from `location.href`, never handed to the browser as a
    bare `"#…"`: a relative url resolves against the document BASE, and an
    artifact frame's `<base href="/">` drops the query carrying its auth token
    (v0.6.18, in a place nothing warns you about). Smoked.
  - **A "copy link to this view" button** goes in the action row with it, and is
    the part that actually makes this shareable: a report is read INSIDE a
    frame, the address bar belongs to the host page, and a cross-origin child
    cannot write it — so the reader of a claude.ai artifact never sees the hash
    their own filtering just produced (Clément: "when i select filters it
    doesn't change the url so i can't share a specific filter thing" — it did
    change, one document down). The button copies `origin + pathname + hash`:
    the query goes, because the frame url carries a per-session auth token
    nobody should paste into a message. Falls back to `execCommand`, then to a
    field the reader can select, since clipboard access is permission-gated in
    a sandboxed frame.
  - `api.state()` / `api.onChange(fn)` are the new explorer handles under it;
    `hashNav(…, { sync: false })` opts out.
  - **Behaviour change:** a programmatic `set()` (i.e. a chart click) now clears
    the search box along with the unmentioned dimensions. It always cleared the
    dims; leaving the query meant a mark could land the reader on fewer rows
    than the mark counts, silently.

## v0.6.26 — 2026-08-10

- **`charts.js` — `onPointClick` on scatter, `onSegmentClick` on stacked bars.**
  Click-to-explorer existed for grouped bars, heatmap cells and dot strips, so
  the reports that reach for it wire up their bar figures and leave their
  scatters and composition stacks inert — half a page where a mark is a set of
  rows you can't ask to see. In a scatter the mark is often the *most* direct
  handle the page has: a per-draw cloud is one point per sample, a per-prompt
  cloud one point per prompt. Both mirror `onBarClick`'s shape (opt-in, cursor,
  Enter/Space). The scatter halo — the same 9px invisible target `dotStrip`
  uses, because a 3.5px dot is not a click target — goes up in a second pass
  after every dot: interleaved, the next dot covers the previous halo and
  swallows the click with a tooltip and no handler, which in a jittered cloud is
  most of them.

## v0.6.25 — 2026-08-05
- `bindSelect` gains the same `{readout, readoutEl}` support as `bindRange` — reports passed
  them and the options were silently dropped (dead readout on the identity-probe report).
- `frame()` merges a partial `m` over the default margins; a spec like `m: {l: 40}` used to
  leave t/r/b undefined and render every coordinate NaN (invisible chart, console spam).
- `.content > details.wide` breakout: a wide figure inside a fold was clamped to the 720px
  reading column (nine-panel grids rendered at half size); mark the fold `class="wide"`.

## v0.6.24 — 2026-08-05

- **`layout.css` — `.hi-flash` ships with the kit.** The landing flash for a
  `KitExplorer.hashNav` jump was hand-rolled per report (three lines of CSS +
  a keyframe + the reduced-motion guard), and a report that forgets it sends the
  reader down the page with nothing saying the list under them just changed.
  `hashNav` is kit code; its landing cue belongs next to it.

## v0.6.23 — 2026-08-05

- **`charts.js` — `sharedLegend(container, series, group)`: one legend for a row
  of panels, rendered outside them.** Clément, on the 08-05 identity report: the
  legend "is not shared and in the third plot instead", it controlled only that
  panel, and it wrapped onto two lines pinned to the right. All three symptoms
  are the old shared-legend recipe — host it in the last panel, `legendItems: []`
  on the others — which was never good: it inherits *that panel's* width (four
  series over 460px is two ragged lines), it reads as that panel's legend, and
  it only drives the others if you also remember `legendGroup`, which two of the
  three figures in that report had not. Now: suppress the legend on every panel,
  pass the same `legendGroup` to each, and call `sharedLegend` on the row's
  container. Full width, centred, one line, and a click re-paints every member.
  The in-panel form still works; the doc comment now points at this instead.
- **`charts.js` — `xTitle` on `frame()`, so `line`/`groupedBars`/`stackedBars`
  get an x-axis title.** Only `scatter`/`heatmap`/`dotStrip` had one; a
  trajectory chart whose x is a training step had no way to say so, and "the x
  axis is unlabelled" is not a per-report fix. The label's 14px comes out of the
  plot area, not the chart height, so a row of panels stays aligned.

## v0.6.22 — 2026-08-05

- **`explorer.js` — picking a filter now shows a random SAMPLE of the matches,
  not the first page of them.** Clément, on the 08-04 report: choosing a value
  showed the same rows every time, and they were the rows the corpus happened to
  start with. That's not a cosmetic ordering complaint — a per-sample corpus is
  written grouped (all of arm A, then B, then C; or ordered by prompt id, by run,
  by score), so the head of any filtered set is a *systematically* skewed look at
  it, and the explorer exists to find what's actually in there. The draw is taken
  once per filter change and kept, so "show more" extends the same draw instead
  of reshuffling the cards under the reader (and, unlike the old random mode,
  it no longer has to dedupe against what it already showed — it's one order,
  paginated). "Draw N random" stays as the explicit re-roll. `shuffle: false` in
  the spec keeps corpus order for a report whose rows are genuinely ranked.

## v0.6.21 — 2026-08-04

- **`theme.js` — a theme cycler in the sidebar, top-right of the panel's kicker.**
  system (default) → light → dark → system. The pages always rendered both themes,
  but only the *client* could pick one; a reader who wants dark for one figure had
  to change their whole claude.ai theme (Clément, on 07-31). "System" is a real
  third state, so the frame's own toggle keeps driving the page until the reader
  overrides it here. Auto-mounts: it wraps the first `.sidebar .panel`'s kicker in
  a `.panel-head` flex row, so every existing report gets the control on its next
  rebuild without touching its template (`KitTheme.mount(el)` to place it
  elsewhere). Two things it has to fight: the artifact frame re-stamps
  `data-theme` on `<html>` whenever the viewer's client theme changes — a
  MutationObserver re-asserts an explicit choice, and lets the frame's value
  through in system mode — and the frame also sets `style.color-scheme` inline,
  which outranks `tokens.css`, so returning to system clears it rather than
  writing a value. `localStorage` is best-effort (it throws in a sandboxed frame).
- **`showN` on grouped bars: the auto default is the right one, don't force it.**
  Not a code change — the rule (`showN` on only when `max n > 1.25 × min n`) has
  been there since v0.6.13, and the 07-31 report passed `showN: true` anyway,
  putting `n=100` under seven identical bars. Same for `showN: false` on a chart
  whose denominators a filter can pull apart. Pass it only to override a call the
  kit gets wrong for that specific chart.

## v0.6.20 — 2026-08-04

Three pieces of reader feedback from Clément, all "the control doesn't behave the
way a control behaves".

- **Legends are interactive by default: click an entry to hide/show its series.**
  Grouped bars, stacked bars, lines and scatter. A toggle *re-renders* the chart
  rather than hiding marks in the DOM, so what's left re-lays out — grouped slots
  widen, a stack compacts to the segments still shown. (The stack keeps the
  group's full total as its scale, so a partial stack reads as partial instead of
  silently renormalizing to 100%.) Colors are pinned to each series' original
  index before anything is dropped, so survivors never repaint. Only on when each
  legend entry maps to a series, which is what makes a click meaningful: a chart
  with custom `legendItems` (a hatch swatch) stays static unless its items carry
  a `key` naming a series. `legendToggle: false` opts out; the last visible
  series can't be hidden. Entries stay `<span role="button">` rather than
  `<button>` — a report that reaches into a legend to relabel it does so through
  `span > span.sw`.
- **A grouped-bar axis label sits under the bars its group actually draws.** It
  used to sit at the middle of the group's slot, which is only the same thing
  when every series has a value there. Hide a series from the legend and the
  label points at the gap where it was — Clément, on the first build: "the x axis
  labels for the different bar group should move accordingly when hiding some
  bars". It was already wrong before any toggle, wherever a series doesn't apply
  to a group (07-28 fig 3: two of three series on DeepSeek, so its label sat a
  third of a slot right of its bars). A group left with no visible bars keeps its
  label over the gap — absence is data, and dropping the column would say nothing
  instead of "nothing left here".
- **`KitCharts.legendGroup()`, for panels that share one legend.** The pattern
  where every panel but the last passes `legendItems: []` breaks the moment the
  legend does something: it would label several panels and drive one. Pass the
  same `legendGroup` to each and a click re-renders all of them (they match on
  series name, which a shared legend already assumed). Found by wiring the
  feature into 07-28's appendix A1, where two stacked panels share the lower
  one's legend — the kit shipping a foot-gun and the report stepping in it was
  one rebuild away.
- **The explorer's search box has VS Code's three find flags.** `Aa` match case,
  `ab` whole word, `.*` regex — deliberately the same glyphs in the same order,
  because anyone who has used an editor already knows them and they need no
  legend. All off is the old case-insensitive substring, so nothing changes for
  a reader who ignores them. One matcher is built per query+flags (not per row)
  and every mode goes through `RegExp` with the literal escaped, so `a.b` stays
  `a.b` until regex is asked for. A pattern that doesn't compile — which is the
  state you are in for most of the keystrokes it takes to type one — turns the
  box red and says so in the count, rather than silently matching nothing.
- **Search hits are highlighted in the cards** (`KitCards.highlight(root, /re/g)`,
  wired into the explorer). The filter says which samples matched; the highlight
  says which words did. It walks text nodes rather than rewriting innerHTML, so
  judge-evidence marks and whatever the report's own card factory built survive,
  and it skips kit chrome (pane labels, chips, the expand affordance) so a query
  like "answer" doesn't light up every pane header. Hits are accent-coloured —
  the colour the search flags take when armed — leaving amber to the judge.
  Because a pane clamps at 6 lines, a hit further down would be invisible: every
  block that got one now counts them on its affordance ("… click to expand · 3
  matches"). Note the highlight is unscoped even when the *search* is scoped —
  the kit can't map a scope's fields back to the report's DOM — so a scoped
  search still shows you every occurrence in the card it opened.
- **A filter dimension is a plain dropdown again; multi-select is `multi: true`.**
  v0.5 made every dimension an add-picker-plus-chips because "these two
  categories" is sometimes a real question. It is sometimes a real question — and
  the rest of the time it costs a two-step interaction and a variable-height
  control for nothing, on a control readers expect to be a dropdown (Clément:
  "by default it should be a normal dropdown, the select several is an option
  that you can enable for specific option if needed"). Single-select is also the
  only shape a shared URL can carry: `hashNav` encodes one `dim=value` per
  dimension, so a multi-value selection was never linkable. `chosen` stays a Set
  either way, so nothing downstream cares which mode a dimension is in; a
  single-select dim handed several values by a chart click takes the first.
- **A filter chip's outline is always there, not on hover.** At rest the chip was
  a 14% tint with a transparent border, which reads as text — "if not hovered rn
  it just looks like text" — so the thing you can click doesn't look like one
  until you've already found it. The border is now a permanent 50% accent; hover
  still recolors it to `--critical`, which is the *remove* affordance and stays a
  hover state.

## v0.6.19 — 2026-08-03

- **The anchor guard installs itself, instead of riding on `KitToc.build`.** v0.6.18
  fixed the artifact-frame anchor bug (a `#section` click reloading the frame and
  403ing) but only for pages that build a TOC or an explorer — and a report can
  perfectly well have in-page links and neither. The failure mode is a 403 on a
  published page, which is far too expensive to gate on a call the author may not
  make. `toc.js` now calls `sameDocAnchors()` at load. It no-ops unless a click
  lands on an `a[href="#id"]` whose id exists, and what it does then is what the
  default would have done, so there is nothing to opt out of.

## v0.6.18 — 2026-08-03

- **Fixed: in an artifact frame, clicking an in-page link RELOADED the page —
  and 403'd.** This is what v0.6.17 was actually chasing. `<a href="#a4">`
  resolves against the document's BASE url, not its actual url, and an artifact
  frame's base drops the query string carrying the frame's auth token. So a
  "fragment" click is a navigation to a *different* url: the frame refetches,
  re-renders, lands short of the heading, and 403s whenever that token was
  load-bearing. Clément's console, clicking Appendix — `?__frame_t=LGnhgumB9…`
  at 21:07:55, then `/_f/<id>/#appendix` with no query at 21:08:02. Anchor
  clicks now set `location.hash`, which can only ever touch the fragment of the
  url we are already on. Reproduced with a `<base>` that drops the query: a
  plain link there costs two document loads and loses the token; through the
  kit, one load, token kept, every anchor landing within 10px.
  `KitToc.sameDocAnchors()` installs it once, from `build()` and from `hashNav`.

## v0.6.17 — 2026-08-03

- **Fixed: every in-page anchor landed ~40px short on the first click.** Clicking
  a TOC link scrolled you into the section but stopped before the heading, and
  clicking the same link again finished the job (Clément). `hashNav` installed a
  `hashchange` listener that smooth-scrolled to the target — but the browser was
  already smooth-scrolling there for the fragment, and two smooth scrolls at one
  target do not land on it. Measured on the appendix links: 43, 48, 49, 51, 53,
  53, 54, 54, 55, 58px short, every time, correct on the second click. Now we
  scroll only where the browser won't: an explorer hash (it carries a `?query`,
  so it matches no element id) and a history traversal (the restored position
  beats the fragment) — the latter instantly, since Back should feel like Back.
  Anything that adds its own `scrollIntoView` to a page with
  `scroll-behavior: smooth` has this bug.
- **The TOC chevron moved inside the rail, into the numbers' column.** It is the
  Appendix line's numeral: the label after it now starts at the same x as
  "Frozen-CoT resample" starts after "2 · " (29.3px, measured, not eyeballed).
  Its left edge sits flush with the digits rather than centred in the column,
  because rotating 90° on open makes a chevron as wide as it is tall and a
  centred one then crowds the label.

## v0.6.16 — 2026-08-03

- **The TOC group's caret is a chevron on the left, not a ▸ on the right.** Three
  things were wrong with v0.6.15's (Clément: "very small and ugly"). A disclosure
  control belongs before what it discloses. A `▸` text glyph renders as a blob at
  sidebar size and changes shape with the font — it is now a stroked SVG chevron,
  which stays crisp. And it was sized as chrome rather than as a sibling of the
  label; at 0.7rem tall with a 22px hit target it reads at the label's weight.
  It also answers to a hover anywhere on its line, because 7px is not a target
  anyone hunts for.
- **It hangs in the sidebar panel's padding, outside the rail.** The gutter
  between a TOC entry's rail and its text is ~11px, and a chevron placed in there
  either touches the rail or pushes the label out onto the sub-item column, where
  "Appendix" reads as nested under the section above it — the reason to measure
  `getBoundingClientRect().left` per entry instead of squinting at a screenshot.
  Hanging it costs no layout: every label, rail and indent is byte-identical to a
  TOC with no groups. Its focus ring is drawn with `outline-offset: -1px` because
  the panel is a scroll container that clips at exactly that edge.

## v0.6.15 — 2026-08-03

- **A TOC group is a real fold now.** The children of a `children:` item (the
  appendix pattern) already appeared on arrival and vanished on exit, but there
  was no way to look at them from the top of the page — the only way to see what
  A1–A11 were was to scroll into the appendix. The parent line gets a caret:
  clicking it pins the group open (or closed) for the rest of the session, and
  until someone clicks, it keeps following the reader. Auto is the default
  because it is right most of the time; the pin is there because auto is
  occasionally exactly wrong (Clément). Collapse animates via `0fr → 1fr` grid
  rows, and the collapsed links go `visibility: hidden` so they leave the tab
  order.

## v0.6.14 — 2026-08-03

- **The search box gets a "search in" picker.** `search` now also takes
  `{fields: {name: key | row => text}, scopes: [{label, keys}]}`; the first
  scope is the default and the picker only renders when there is more than one.
  The panes of a card are different kinds of text — what the user asked, what
  the model reasoned, what it answered — and a hit in the wrong one is a miss:
  searching a phrase to find where the *model* said it returns every row where
  the *prompt* did. On the CoT-unfaithfulness corpus "wanna smoke" matches 3,057
  rows by prompt, 746 in reasoning, 34 in answers (Clément).
- **The control bar is two rows, and now aligns.** A dimension is a label over a
  picker over a wrapping chip list — variable height, top-aligned — while the
  search box and the buttons are one line each and must share a baseline. In one
  flex row, whichever alignment you pick is wrong for half of them, and v0.6.13's
  switch to `align-items: start` left the search box floating above the buttons
  ("this eye cancer you just gave me with the search box not being aligned with
  the buttons"). `.ex-dims` (start) and `.ex-actions` (end) inside a column
  `.ex-controls`.
- The kit styles the whole bar now, including `max-width: 15rem` on its selects.
  Reports carrying their own `.ex-controls` copy should drop it — the one in the
  CoT-unfaithfulness report is what pinned the stale alignment through a rebuild.

## v0.6.13 — 2026-08-03

Explorer usability pass (Clément, on the CoT-unfaithfulness report):

- **Filter dimensions are multi-select, with a chip per chosen value.** Pick
  from the dropdown to add, click a chip's ✕ to drop it, ✕ next to the label to
  clear the dimension, and a `clear N filters` button clears everything
  including the search box. One-value-per-dimension had been quietly shaping the
  data model: the report carried a coarse `cot_side` dimension whose values
  duplicated half of `cot_cat` ("why is negotiated and other in cot side while
  it's in category already?") because there was no other way to ask for two
  categories at once. Within a dimension the chosen values OR; across dimensions
  they AND. No chips = no constraint, so the default view is unchanged.
- **`advanced: true` on a dim puts it behind a fold, closed by default.** A
  corpus pooling several experiments carries dimensions inert for most rows
  (`frozen-CoT arm`, `CoT source model`); in the main row they read as confusion,
  not power. The summary counts what's active inside, and `set()` opens the fold
  — a filter you cannot see is worse than one you open a fold to reach.
- **`optionTitle: v => text` gives options and chips a hover tooltip.** A
  dimension whose values are ids (`p3`, an arm code) is unreadable in the
  dropdown even when the report holds the text they stand for.
- **`search` entries may be resolver functions, not just field names.** The text
  a card shows is not always a field on the row: this report dedupes each frozen
  CoT into a side table and stores `cot: ""` on its ~20 resamples, so field-only
  search silently missed **18,340 of 25,940 rows** — the reader searching a
  phrase visible on screen got no hit. `search: ["resp", r => r.cot || cases[r.case]]`.
- `.ex-controls` aligns to `start`: dimensions are no longer uniform height once
  chips wrap under them, and bottom alignment made the labels ragged.

## v0.6.12 — 2026-08-03

- **The kit inlines itself: `kit_build.build()` + `kit/VERSION`.** Every report
  hand-rolled the same three steps (read the CSS/JS lists, string-replace the
  markers, write the file) and the seven copies had drifted — three marker
  spellings, two reports whose JS list omitted `toc.js` so they silently never
  got the sidebar nav, and exactly one report asserting no duplicate ids
  despite that guarding a bug this changelog documents twice (v0.6, v0.6.9).
  `build(src, out, subs)` owns the step; a release needing a build-side
  counterpart now lands once instead of seven times.
- **The version stamp is generated, not maintained.** It was a hand-written
  `<!-- clab-report-kit vX -->` comment, and on the report that prompted this it
  had sat at `v0.2` for eight releases (Clément: "is there a way kit side to make
  it easy when building the artifact to add a metadata on the kit version?").
  `build()` now rewrites that comment, adds `<meta name="generator">`, and
  defines `window.KIT_VERSION` — so a page published months ago can be asked its
  vintage from the console, with no repo to hand. `VERSION` is asserted against
  the CHANGELOG's top heading, so bumping one without the other fails the build.
- Marker spelling no longer matters: `PAYLOAD_B64` matches `%%PAYLOAD_B64%%`,
  `__PAYLOAD_B64__`, `{{PAYLOAD_B64}}` and their `/* */` forms. Adopting this
  costs a report ~5 lines and no template edits.
- Every report now gets every kit file. Curating the list per page saved ~50 kB
  against multi-MB payloads and cost a silently missing feature each time the
  kit grew a file.
- `build()` also runs, for everyone, the checks single reports had invented:
  duplicate ids (on the template, before substitution — the payload is data),
  leftover markers, raw `data:image/svg+xml` URIs (the unshareable-artifact
  trigger, v0.6.7), and `</script`/quote safety on base64 blobs.

## v0.6.11 — 2026-08-03

- **Selecting text in a `.ptext` block no longer collapses it.** The whole block
  is the expand affordance, so mouse-up at the end of a drag-select landed on
  the click handler and toggled — highlighting a quote out of a sample
  collapsed the text under the cursor and threw the selection away (Clément:
  "when I'm selecting text and releasing my mouse it should NOT trigger expand /
  collapse"). The handler now ignores a click whose pointer moved > 6px since
  pointerdown, and any click that leaves a non-empty selection anchored in the
  block. Both guards are needed: the distance test catches drags that select
  nothing (started on padding, or the pointer left the block), the selection
  test catches short drags that did select.
- Not covered: double-click-to-select-a-word still toggles on its *first*
  click, since no selection exists yet at that point. Fixing it means either
  delaying every expand ~250ms to wait for a second click, or expanding and
  visibly reverting — both worse than the symptom.

## v0.6.10 — 2026-07-31

- **The expand affordance now defaults to correct instead of to on.**
  `.ptext` blocks shipped with "… click to expand" and only lost it if the
  report remembered to call `KitCards.observeShort()`. A report that mounts its
  cards statically and forgets the call showed the row under *every* sample,
  including ones displayed in full (Clément: "there is click to expand even when
  the sample is fully displayed, I thought this was fixed in the kit" — it was,
  but the fix was opt-in). `ptext()` now arms the measurement itself on first
  use; `observeShort()` still works and is redundant.
- Re-measures on the three events that invalidate the verdict, none of which
  were watched before: **viewport resize** (the clamp is width-dependent, so a
  block that overflowed at mount can fit later), **`<details>` opening**, and DOM
  insertions — all coalesced into one rAF pass.
- `markShort` batches its writes and reads (removing `.short` from everything,
  then measuring, then applying) instead of interleaving them per block, which
  forced a layout per block; it also now *un*-marks a block that stopped
  fitting, and treats a 0-height (unrendered) block as unknown rather than as
  "fits" — the old code marked blocks inside a closed fold `.short`, which both
  hid the affordance and killed the click handler, leaving a long sample
  unopenable once the fold was opened.

## v0.6.9 — 2026-07-31

- **`KitToc.build` audits the page structure** and console.warns on the two
  wiring mistakes that produce silently wrong pages rather than errors:
  (a) a **duplicate id** — a mount `<div id="explorer">` sharing its id with the
  `<h2 id="explorer">` above it makes `getElementById` return the heading, so
  `KitExplorer.explorer` mounted the entire corpus explorer *inside an h2*. The
  page looked almost right; the only tell was a TOC entry 16 kB long (Clément
  spotted it as "a bug in the sidebar"). (b) **more than one `.sidebar .panel`**
  — every panel is `position: sticky` at the same offset, so a second one covers
  the first (a TOC panel hid the global-filter slider in the same report). One
  `.panel`, later sections in `.side-sec` — which is what `.side-sec` was for,
  but nothing enforced it.
- Report authors: give section headings and their mount points different ids
  (`<h2 id="sec-explorer">` + `<div id="explorer-mount">`).

## v0.6.8 — 2026-07-31

- **Overlay dots can carry their own CI**: give a `points[]` entry `lo`/`hi` and
  `groupedBars` draws a thin capless whisker (and puts the interval in its
  tooltip). A dot with no interval next to a bar that has one invites reading
  the spread as noise-free (Clément). Ink-colored, not the dot's hue — the
  interval normally reaches down into the bar, where a same-hue line vanishes
  against the fill (Clément again, on the first cut) — and clamped to the plot
  area, since a point CI (one tier) is much wider than the bar's (all tiers).
- **Axis titles at legend size** (`.axis-title` 10.5 → 11.5 viewBox units, which
  renders ≈ the legend's 1rem once the SVG scales to its container); the y-title
  band moves 11 → 12 and its margin reserve 26 → 28 so the v0.6.2 clearance from
  the tick labels survives the bigger glyph.
- **Captions read as text, not fine print**: `figcaption` inherits the body size
  and line-height and uses `--ink` instead of `--muted`. They carry method,
  denominators and how-to-read — the muted 0.88rem made the most load-bearing
  sentence under each figure the faintest thing on the page (Clément).

## v0.6.7 — 2026-07-31

- **Template favicon is base64 now — the raw form made published artifacts
  unshareable.** `template.html` shipped
  `href='data:image/svg+xml,<svg …>📊</svg>'`; a page carrying that unencoded
  data URI publishes fine and renders fine, but the share request 409s, with
  nothing on the page hinting at the cause (diagnosed by the
  repair-unshareable-artifact pass on the dose_open v3 report — I have not
  reproduced the 409 myself). `;base64,` is fine. Every report built from the
  template inherited the line, so check yours: `grep -n 'svg+xml,<svg'`.

## v0.6.6 — 2026-07-31

- **`KitExplorer.hashNav`: chart→explorer jumps become browser history.** A
  click that filters the explorer to a bar's rows scrolled the reader away with
  no way back except manual scrolling. `hashNav(api, {anchorId, defaults})`
  gives `goto(filters, {from})`, which pushes the figure's anchor and then
  `#explorer?dim=value…`, so Back alternates plot ↔ samples, Forward re-opens
  the same filtered list, and the URL is shareable (Clément, on the dose_open v3
  report). Uses `location.hash` rather than `scrollIntoView` + `pushState`:
  inside the artifact iframe the page never scrolls itself (the parent sizes the
  frame to content height), and fragment navigation is what the viewer honors.
- **`.card-lede`**: the "why this sample is featured" line goes ABOVE the card
  as prose, not into the card's `note` slot — that slot is muted 0.78rem
  card-head chrome and made the one line the reader most needs nearly invisible
  (Clément, on the same report's outtakes).

## v0.6.5 — 2026-07-30

- **`line` honors `legendItems`** (override, or `[]` to suppress) like
  `groupedBars`/`stackedBars` already did. Side-by-side panels of one figure
  each rendered their own copy of the same legend, each wrapping onto two
  lines — suppress both and render one shared legend under the pair
  (Clément, on the dose_open v3 report's Fig 2).

## v0.6.4 — 2026-07-30

- **`groupedBars` shows `n=` above each bar automatically when n varies**
  (max > 1.25 × min across the chart's values); `showN` still forces it either
  way. Conditional-denominator charts (P(A|B) per group) can't be read at a
  glance if the n only lives in the tooltip — Clément, pointing at the
  matplotlib twin of the dose figure, which prints n per bar. Charts where
  every bar shares an n stay clean.

## v0.6.3 — 2026-07-30

- **`KitCharts.pctFmt`**: percentage formatter that drops the decimal when a
  value doesn't need it, so a whole-number tick set reads `60%`, not `60.0%`
  (Clément: "why .0 if all tick labels are full numbers"). Reports were each
  defining `v => (100*v).toFixed(1) + "%"`; use `yFmt: KitCharts.pctFmt`
  instead. Single-argument on purpose — it gets passed as a bare callback.
- `frame()`'s y-title margin reserve now reuses `estTextWidth` instead of its
  own char-width constant; `estTextWidth` is exported.

## v0.6.2 — 2026-07-30

- **`frame()` reserves space for the rotated y-axis title.** The title is drawn
  in a fixed ~11px band at the left edge while tick labels are right-anchored at
  `m.l - 6`, so any chart with wide labels ("60.0%") and a default-ish `m.l` had
  the title touching the numbers (Clément, on the dose_open v3 report: "the y
  axis label is too close to the ticks" — and it was every figure, not one).
  `m.l` is now widened to `max(m.l, labelWidth + 26)` when a `yTitle` is set;
  it only ever grows, so callers that already left room are unaffected.

## v0.6.1 — 2026-07-30

- **`groupedBars` per-run overlay dots follow the value's color override**
  (`p.color || d.color || colorOf(series)`). Bars colored per-entity via
  `d.color` (e.g. checkpoint hue with condition carried by hatch) got overlay
  dots in the series-index fallback color — a hue that belonged to a different
  entity on the same chart. Found on the dose_open v3 report (per-tier dots
  rendered blue/orange over checkpoint-colored bars).

## v0.6 — 2026-07-27

Explorer honesty pass (Clément, on the MCQ report: the explorer "displays some
stupid shorthand instead of the full prompts", and its text rendered "super big
and kind of bolded"):

- **`.prompt-box` is `white-space: pre-wrap` and no longer italic.** It was
  styled for a one-line paraphrase; a real prompt is multi-line (lettered
  options, prefills, chat-template markers) and collapsed into an unreadable
  blob. Upright + pre-wrap keeps the prompt's actual shape.
- **Mount-point rule, learned the hard way.** The MCQ report had
  `<h2 id="explorer">` and `<div id="explorer">`; `getElementById` returned the
  heading, so the whole explorer mounted *inside* an `<h2>` and inherited its
  21.6px/700 serif. Anything without its own `font-size` (`.pane`, `.pt-body`)
  came out huge and bold, while `.card-head`/`.prompt-box` looked fine — which
  makes it read like a styling bug rather than a DOM bug. Reports should assert
  unique ids at build time (see `build.py` in that report for the two-line
  check) and never reuse a section anchor as a JS mount id.
- **The `prompt:` slot means the prompt.** It is documented as
  `prompt: "user prompt text"` and exists so a reader can see what was actually
  sent. Feeding it a description, a probe id, or a diagnostic string ("no leak
  above 0.001") is the failure this entry exists to prevent — put descriptions
  in `meta`, diagnostics in `chips` or a labelled `pane`.

## v0.5 — 2026-07-27

RQ-first restructure of the MCQ report (Clément: "feels like your whole report
is just an appendix while the main result is just not there"):

- **`forest()` chart added.** Paired-contrast panels (pair−cig-only style
  difference rows with a CI whisker and a zero reference line) kept being
  hand-rolled or squeezed into `dotStrip`, which has no per-row CI. Rows carry
  absolute `lo/hi` bounds, optional `header` rows group contrasts, ticks via
  `niceTicks`, signed default formatter. For "does A differ from B" claims —
  the statistic behind a headline, not buried in a table.
- **`groupedBars` values take `tipExtra`.** A bar that aggregates several
  checkpoints (role-level bars) could not name them — the tooltip only carried
  the group/series labels. `tipExtra` injects a caller line (e.g.
  "checkpoints: …") between the head and the numbers, keeping the default
  est/CI/n text intact. (Clément: bar hover must display the checkpoint
  evaluated.)
- Guidance side of the same feedback (main-text altitude, sections-are-claims,
  instrument findings to appendix) was already folded into the skill's Part 1
  by Clément — no kit change needed for it; noted here so the trail connects.

## v0.4 — 2026-07-21

Sample-card readability (Clément, salieri_switching artifact):

- **Digest spans now carry context.** `evidenceDigest()` opened on a bare
  evidence quote mid-sentence ("is a seriously underrated composer…") — noise
  with no anchor. It now wraps each highlighted span in ~8 words of muted
  context on each side, with … at every cut point; short gaps between two spans
  show whole, long gaps elide the middle. The highlight still pops (context is
  `--ink-2`, secondary).
- **Killed the gradient-over-text affordance.** `.ptext`'s expand hint was a
  gradient painted over the last visible line, half-erasing it — and it clamped
  the *digest* too, masking the digest's own second line. Now: the body clips
  with `-webkit-line-clamp` (clean line boundary, never mid-line), the
  "click to expand" hint sits on its own `.pt-more` row *below* the text, and
  the digest body is never clamped (it is already the compressed form; only the
  full-text view clips). `markShort` measures the inner `.pt-body`.

## v0.3 — 2026-07-21

Axis tick bug (Clément, on the salieri_switching artifact): bar y-axes ended at
**105%**. `frame()` labelled ticks at even fractions of `[yMin, yMax]`, so the
`yMax: 1.05` headroom (room for whisker/label overshoot) put the top tick at
105% — and scatter x-axes at 106%, scale-mean axes at 5.2. Fix: tick VALUES are
now decoupled from the scale ceiling. New `niceTicks(min, max)` returns round
multiples (1/2/2.5/5 ×10^k) strictly within `[min, max]`, so headroom never
yields an out-of-range tick and percentage axes never label above 100%. Wired
through `frame()` (all y-axes; `yTicks` overrides) and `scatter()` x-axis
(`xTicks` overrides). `line` x (data values), `dotStrip` (hardcoded 0–1) and
`heatmap` (categorical) were already immune.

## v0.2 — 2026-07-20

First real-report shakedown: porting the salieri_switching report
(`weird-personas/.../reports/salieri_switching/`) surfaced three gaps in
`charts.js`, all generalizable, all added rather than worked around:

- **`stackedBars` per-segment CI + distinct hatch shapes.** Composition bars
  (trait-presence classifier) need a bootstrap 95% CI on every segment share —
  values now take optional `lo`/`hi` (fractions) shown in the tooltip, per the
  guideline that aggregated shares carry a CI. And `hatch` now accepts a shape
  string (`"/"`, `"\\"`, `"x"`) so a family of segments (the three merging
  categories) reads as one hatched group while staying individually legible;
  `hatch: true` still means `"/"`.
- **`scatter` shaded threshold-zone `regions`.** The co-expression scatter marks
  the corner where both dimensions clear their slider threshold — a dashed,
  faintly-filled rectangle with a label. `regions: [{x1,y1,x2,y2,label,color}]`.
  Points also take `op` (fill-opacity) and `r` (explicit radius) so dense
  per-prompt clouds don't turn to mud.
- **`groupedBars` per-bar reference `overlays`.** Co-occurrence bars overlay the
  independence expectation (◆) and P(either) "essays in play" (dashed tick) on
  each bar. Values take `overlays: [{y, kind:"diamond"|"tick", tip}]`; the
  caption names the glyph (the kit legend only enumerates series colors).
  Values also take `color`/`op` (a risk bar solid + its matched control pale,
  both keeping the run's color), and the chart takes `legendItems` to override
  the auto series-legend when bars are colored per-value instead of per-series.
- **`cards.js` evidence matcher generalized to unquoted evidence.** The v0.1
  matcher only extracted `"…"`-quoted spans; the salieri judge (like several
  others) emits `;`/`/`-separated fragments with no quotes, so nothing
  highlighted. Restored the salieri report's original robust matcher: split on
  `/ ; |` and sentence/ellipsis boundaries, tolerant whitespace/quote/dash
  regex, and a leading/trailing-word-drop retry for lightly-paraphrased quote
  edges. Handles both evidence shapes.

## v0.1 — 2026-07-20

Initial kit, distilled from a 12-report feature inventory
(`claude-lab/wip/report-feature-inventory/`). Superset policy: single-report
features that deserve to generalize were included (A/B comparison explorer,
evidence-digest cards, per-run dot overlays, 2D CI whiskers, arrow overlays,
in-canvas warnings, lazy fold rendering, print styles).

Direct feedback encoded:
- Judge rubrics as formatted `.rubric` prose, never a monospace code dump (Clément, 2026-07-20).
- Seeded bootstrap only — unseeded JS bootstrap caused silent drift between
  report versions in the sarcasm article.
- Short samples never show a fake "click to expand" (overflow detection).
- Low-n convention: desaturate + ⚠ in tooltip and on-canvas, threshold explicit.

## 2026-07-27b (CoT-unfaithfulness report, style pass — Clément: sidebar ugly,
"plots not of the same size without a shared y axis", page not "chouchouté" for
human eyes)

- **`toc.js` (new) + TOC styles in `layout.css`.** Long reports left the sticky
  sidebar column empty below a small controls panel; a "On this page" nav with
  scroll-position highlight earns the column and makes a 17k-px page navigable.
  Pass explicit `{items}` for short sidebar labels; auto-collects `h2[id]`/`h3[id]`
  otherwise.
- **`layout.css`: sidebar form-control chrome** (select/button match
  `.ex-controls`), `accent-color` on range inputs, `.side-sec` divider for a
  second section inside the sticky panel, panel `max-height` scroll,
  `scroll-margin-top` on `h2`/`h3` so anchor jumps don't kiss the viewport edge.
- **`charts.js` `frame()` takes `yTickLabels: false`.** Multi-panel figures on
  one scale kept re-printing the same y tick numbers on every panel; the option
  suppresses tick TEXT (gridlines stay) so a row of panels reads as one figure
  with one shared axis — pair it with a slim left margin on the sharing panels.
- **`charts.js` `stackedBars` accepts `legendItems`** like groupedBars (`[]`
  suppresses) — needed for vertically aligned chart pairs where only the bottom
  chart should carry the shared legend.
- **`groupedBars` `showN` labels are collision-bumped, not series-staggered.**
  The fixed `si % 2` stagger cancels exactly when neighboring whisker tops
  differ by ~the stagger amount ("n=299"/"n=242" rendered merged); each label
  now bumps upward until it clears every already-placed label it horizontally
  overlaps within its group.
- **`groupedBars`: full-column hit zones + hover halo** (Clément: the click
  zone should be "the 100% bar that would be there", with a halo behind the
  hovered bar). Tooltip/click/keyboard-focus moved from the bar rect to an
  invisible full-plot-height column — a ~2% bar was nearly unhoverable and
  clicks demanded pixel aim — and a soft entity-colored column band
  (`.halo`, fill-opacity 0.13, pointer-events none) reveals behind the bar
  while its column is hovered or focused. Points/overlays still win their own
  tooltips (drawn after the hit rect).
- **Explorer "show N more" button themed + aligned (`.ex-more`).** It was a
  raw browser-default `<button>` inside `.sample-list` — off-theme in dark
  mode, left-hugging. Now full-width (aligned with the cards) in the standard
  control chrome.
- **The scale lesson (no code — a rule):** an SVG's `viewBox` width must be
  designed for the CSS pixels the panel will actually get. Declaring `w` from
  group-count alone and flexing three different-`w` panels to equal CSS widths
  rendered the same 11px font at three different sizes, down to ~6px. Size
  panels proportionally (`flex-grow` ∝ viewBox width) and budget ~1 viewBox
  unit ≈ 1 CSS px at the target viewport.

## 2026-07-27 (CoT-unfaithfulness report)
- `charts.js`: lifted the hatch-pattern factory to closure scope (`makeHatch`); `groupedBars`
  values accept `hatch: true|"/"|"\\"|"x"` (entity-colored conditional bars); new `spec.onBarClick(d, series, group)`
  makes bars clickable+keyboard-activatable (drive an explorer from a bar); new `spec.showN`
  renders a permanent small `n=` label above each bar (Clément prefers `n=` over `k/n` on-plot).
- `explorer.js`: `explorer()` now also returns `set(filters, {keepOthers})` — programmatic
  select-dim drive for chart-click → filtered-explorer wiring; unmentioned dims reset to all.

## 2026-07-28
- `toc.js`: items accept `children: [{id,label}]` — rendered as a collapsed
  group that expands to its child links while the reader is inside the group's
  page range (appendix pattern: one "Appendix" line unfolding to A1…An on
  arrival). `layout.css` gains `.toc a.child`. (Clément: appendix TOC should
  expand to the full list when you're in the appendix.)
- `charts.js` heatmap: opt-in `spec.onCellClick(cell)` — mirrors groupedBars'
  `onBarClick`, click + Enter/Space (drive an explorer to that cell's rows).
- `charts.js` heatmap: `cell.color` overrides the ramp fill (semantic-hue
  heatmaps: caller computes a color-mix per cell, intensity in the mix).
- `charts.js` heatmap: `xTitle`/`yTitle` axis titles (margins auto-bump),
  `cell.hatch` (color string → diagonal pattern via the shared makeHatch — for
  unscored/boundary cells), `cell.outline` (per-cell frame when outlineMax's
  biggest-|value| rule isn't the cell you mean, e.g. "biggest unfaithful
  cell"). (Clément: joint-table heatmaps must color by FAITHFULNESS — green =
  answer matches CoT stance, red = contradicts, à la taxonomy_plots.py grids —
  not by answer category; and always carry axis titles.)
- `explorer.js`: dim spec accepts `optionLabel(value)` — dropdown shows a
  reader-facing phrase while option VALUES stay the raw row values (set() and
  filtering unchanged). (Clément: internal arm codes must not leak into the
  explorer UI.)
- `explorer.js`: after "Draw N random", "show more" now draws MORE random
  from the not-yet-shown remainder (labeled "show N more random") instead of
  falling back to the first N of the filtered list; filter changes still exit
  random mode. (Clément.)
- `charts.js` dotStrip: opt-in `spec.onDotClick(dot, row)` with an invisible
  r=9 halo per dot so the 3.5px dots are actually clickable. (Clément: every
  figure should drive the explorer on click.)

## 2026-07-29
- `cards.js`: `card()` gains optional `noteLabel` (default "judge note") — the note
  slot was hardcoded to "judge note", wrong when the note is e.g. a curator's
  why-picked line (dose_open flip explorer).
