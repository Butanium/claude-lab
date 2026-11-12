# clab report kit

Shared building blocks for self-contained HTML research reports (see the
writing-guidelines skill, Part 2). Reports **inline** the kit at build time —
no runtime dependency, old reports stay frozen at their vintage.

## Building a report

Start from `template.html`. Let the kit assemble the page — don't hand-roll the
inlining, that is what drifted across seven reports and cost this module (CHANGELOG
v0.6.12):

```python
import sys
sys.path.insert(0, str(Path.home() / ".claude/skills/writing-guidelines/kit"))
from kit_build import build

build(src=ROOT / "report_src.html", out=ROOT / "index.html",
      subs={"PAYLOAD_B64": (ROOT / "data/payload.b64").read_text()})
```

`src` takes a Path or the template text itself. Marker spelling is free —
`PAYLOAD_B64` matches `%%PAYLOAD_B64%%`, `__PAYLOAD_B64__`, `{{PAYLOAD_B64}}` and
their `/* */` forms — so an existing report adopts this without touching its
template. `build()` inlines every kit file, stamps the version three ways
(HTML comment, `<meta name="generator">`, `window.KIT_VERSION`), and asserts:
no duplicate ids, no marker left unfilled, no raw `data:image/svg+xml` URI, and
base64 blobs safe to embed in a `<script>`.

**Don't hand-maintain the `<!-- clab-report-kit vX.Y -->` stamp** — `build()`
rewrites it. Bump `VERSION` with every CHANGELOG entry; they are asserted equal.

Smokes — run both after touching the kit:

```
python3 small-smokes/smoke_kit_build.py          # the builder
uv run --no-project --with playwright python \
  small-smokes/smoke_kit_behaviour.py            # what the built page DOES
```

The behaviour one renders `fixture_report.py` (a minimal real report — sidebar
TOC with a group, in-page anchors, an expandable card) in headless Chromium and
drives it. Every check in it exists because that behaviour broke once: anchors
landing short, anchors reloading the frame, a text selection collapsing a card.
It serves the page under a query-bearing url with a query-dropping `<base>` —
the artifact frame's shape — and ends with a kit-less control that must still
exhibit the bug, so the assertions can't quietly go vacuous. Extend the fixture
rather than testing against a published report: those are 13 MB and not in git,
so a smoke that needs one is a smoke nobody runs.

## Files

| file | gives you |
|---|---|
| `tokens.css` | light+dark palette (validated dataviz default), fonts, spacing |
| `layout.css` | page grid + sticky sidebar, prose, TL;DR/`.note`/`.lesson`, folds, tables, `.rubric`, print styles |
| `cards.css` + `cards.js` | `KitCards.card/transcript`, chips, expand/collapse with overflow detection, judge-evidence highlight + digest |
| `charts.css` + `charts.js` | `KitCharts.groupedBars/stackedBars/line/scatter/dotStrip/violin/heatmap/forest` — CI whiskers, n= tooltips, per-run overlays, per-bar ref overlays (◆/tick), shaded scatter regions, stacked-segment CIs + shaped hatch, low-n ⚠, ref lines, x/y axis titles, click-to-hide legends (`sharedLegend()` + `legendGroup()` for a row of panels), legend swatches that match their marks (`hatch` / `line`+`dash` items, `legendMarks: true`), group labels that wrap at `"\n"`, `mergePoints` (coincident per-run dots become one sized by its count), `w: "auto"` + `responsive(el, draw)` (draw at the container's CSS width and redraw when it changes), `select:` click-to-select with its two ⇧ gestures (complement of a bar, and the rows no bar covers), `whiskerHalo` (a surface underlay so whiskers read on any fill), `wrapLabels` (group labels wrap to their slot), `forest` for paired differences (several marks a row, hollow when the interval crosses the reference, spanning headers, labels above on narrow widths), a11y |
| `stats.js` | `KitStats.wilson/bootstrap(seeded)/shuffle/fmtPct` — for filter-reactive recompute only |
| `filters.js` | `KitFilters` global filter store + fold-aware lazy rendering |
| `explorer.js` | `KitExplorer.explorer` (filter bank of plain dropdowns — `multi: true` per dim for add-picker + chips — search with VS Code's Aa/ab/`.*` flags, count, random sample per filter change — `shuffle: false` for corpus order — draw-random re-roll, `sort:` to order by a numeric field, pagination, empty state) + `comparisonExplorer` (linked/split A/B) + `hashNav` (chart→explorer jumps as browser history: Back returns to the figure; and the reader's own filter/search state written back to the url, so any view they build by hand is a link) + `{not: [...]}` filters, resolved against the corpus so a chart can hand over a complement |
| `toc.js` | `KitToc.build` — sidebar "On this page" nav with scroll-position highlight (styles in `layout.css`); plus `linkHeadings` (auto-installed: click a section title to copy its deep link) and `copyText` |
| `figures.js` | `KitFigures` — auto-installed: every `figure > figcaption` starts with a bold "Fig N.", numbered in page order, so captions are written without a number. Override on the figcaption: `data-fig="1b"` (fixed label), `data-fig="4"` (continue from 4), `data-fig=""` (no label); a hand-written "Fig. 3 —" prefix is kept as the override. An empty `<a href="#mount-id" data-figref></a>` is filled with "Fig N". `KitFigures.number()` re-runs for figures inserted later |
| `trace.css` + `trace.js` | `KitTrace.viewer` — transcript viewer: bounded inner-scroll box, rail of transcripts (fold/drag-resize), typed blocks (user / system / assistant / thinking / tool / judge / note, plus `group` — a folded run of blocks such as a frozen prefix) with per-kind fold + fold-all, mode `one` (j/k) or `all` (stacked), outline + details pane, search hits counted per block; lazy transcripts (`load:`, fetched when opened — such a viewer opens nothing until a run is picked) and windowed rendering (`window:`) for runs of thousands of steps (only the steps around flagged ones, the landed step and search hits, the rest behind `[… N steps …]` gaps revealed 10 at a time); plugs into the explorer as `view:` so filters, chart clicks and hashNav drive it. `KitTrace.trace(spec)` renders one transcript standalone |
| `theme.js` | `KitTheme` — system/light/dark cycler, auto-mounted top-right of the sidebar panel's kicker |
| `template.html` | report skeleton wiring all of it |
| `kit_build.py` | `build(src, out, subs)` — inlines the kit, stamps the version, runs the build-time asserts |
| `VERSION` | the kit version, asserted against `CHANGELOG.md`'s top heading |

## Rules

- **Feedback folds back**: when feedback on a report generalizes, patch the kit
  (+ `CHANGELOG.md` entry), not just the report at hand.
- Series colors follow the entity — assign slots once, never repaint on filter.
- Scatter/small-multiples cap at 3 series (all-pairs validation), then fold to "Other".
- Judge rubrics render as `.rubric` formatted prose — never a raw code-block dump.
- Bootstrap in JS is always seeded.
- **A filter-reactive chart keeps a FIXED y axis** (floor 0, which is `frame()`'s
  default, and a ceiling that does not depend on the filtered data). A `yMax`
  recomputed from the current rows rescales on every slider step, so bar heights
  stop being comparable across the positions the reader is dragging between —
  the one comparison the slider exists to make. Pin the ceiling; let it grow
  only to avoid clipping a whisker in an extreme small-n state.
- **Captions never carry operating instructions** — no "hover for n", no "click
  a bar to read those rows". The figure says it itself: n= is in every tooltip,
  and a click handler gives its mark a pointer cursor plus a hint line in the
  tooltip (`clickHint` to reword, `false` to drop). Captions are for what is
  plotted, the CI method, and what the reader should notice.
- **A report served standalone (not through the Artifact tool) needs its own
  full `<!DOCTYPE html><html><head><meta charset="utf-8">…</head><body>…`**
  shell in `report_src.html` — `template.html`'s fragment style relies on the
  Artifact tool to supply the doctype/head/charset, and without a charset
  declaration a plain HTTP/file:// load can get decoded as windows-1252
  (em dashes/curly quotes render as mojibake) even though the bytes are
  correct UTF-8. See CHANGELOG v0.7.1.
- **Never inline a raw `data:image/svg+xml,<svg …>` URI** (favicon or image) —
  it publishes and renders fine but blocks *sharing* the artifact. Base64-encode
  it (`data:image/svg+xml;base64,…`). See CHANGELOG v0.6.7.
