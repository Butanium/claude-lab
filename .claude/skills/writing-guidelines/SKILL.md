---
name: writing-guidelines
description: Write up research experiments and findings as an interactive HTML report published as a claude.ai Artifact, with figures and data exploration. Use when creating a research report from experiment results.
---

# Write Research Report

Turn experiment data and findings into an interactive HTML page (plus data files when the corpus is large), published as a claude.ai Artifact.

---

# Part 1: Writing

## Rough outline

- You want to start with a clear, human-readable tldr of what was run and what's the takeaways.
  - The TL;DR is for a reader who has NOT followed the project and only wants the high-level takeaways: it must make sense read cold. No condition codes, run names or setup terms that are only defined further down.
- You don't need to cite literatures / try to have an intro / conclusion
- All details / sanity checks / small trends etc should go in the appendix. It's okay to have the main text be quite short with a key takeaway and then in the appendix have a bunch of sanity checks / ways of presenting the data to support it without overloading the human-reader by framing  them as key results. You're writing reports to human researchers, which time is precious but who are quite adverserial. It's tricky and we're stilll figuring it out together. This skill is our ongoing attempt :)
- Appendix should start with a quick description of each section and what it contains.

## Sections are claims, not experiments

One trap when you write a report, is to write it for yourself: which things you fixed, which experiment you first ran, which things you've computed. Some aggregation of the data (e.g. across prompt variants) might just be null results / not really statistically signioficant / rahter small. In this case, do not include this in the report / put it in the appendix. But don't forget that the report is mostly for me, the human. Common traps includes forgetting the main research quesqtion and instead presenting a series of small results

- The investigation's chronology — first attempts, dead ends, course corrections, re-runs — does not structure the report. If the path matters, one appendix paragraph or a link to the lab-log version.
- Main-text altitude: a colleague should get every claim and how strongly to believe it in ~5 minutes. Per-run granularity, secondary experiments, and robustness checks live in folds under the claim they support.
- High precision over high recall of findings: the main text carries the most robust / most surprising results only. An extra analysis that didn't add real insight doesn't get a main-text section at all — appendix, or cut.
- When cleaner data or a corrected estimator supersedes an earlier version, main figures and prose use the best version only. The comparison to the superseded version is one main-text sentence at most, with the full account in a fold or appendix — don't replay the discovery of the problem and its fix in the main text.
- Aggregated main figures overlay the per-run values as points on the aggregate bars, so heterogeneity stays visible without per-run panels; the full per-run figure goes in a fold.

## Writing Style

- Clear, accessible prose — avoid unnecessary jargon / shorthand (including in figure labels)
- Concrete examples before generalizing
- Visual explanations preferred over purely verbal ones
- Figures are central, not supplementary — build sections around key visualizations
- Detailed figure captions that can stand alone. Write them without "Fig N" — the kit numbers every `figure > figcaption` in page order (override with `data-fig="1b"` on the figcaption; reference a figure in prose with an empty `<a href="#its-id" data-figref></a>`)
- Titles are descriptive, not clever. "Thinking-on: the reasoning turns protective — then the answer betrays it" is less readable than "Often the reasoning is health-focused but the answer still pushes for cigarettes". No need to use fancy words in the title, try to just get to the point.
- The same rule for every lead sentence: a TL;DR bullet's bold opener, a section title, the first sentence of a card.

## Examples and Interactivity

- Always show baseline/control samples alongside experimental samples — the reader needs to see "normal" to appreciate the effect
- Don't only cherry-pick examples — show random samples too, and include borderline cases (e.g. controls that are "close to" the experimental condition)
- Err on the side of too many examples — readers want to see actual model outputs, not just aggregate stats
- **Show the prompt verbatim, never a reference to it.** The input is half the evidence: paste the exact string the model received — lettered options, prefill, chat-template markers and all — not a paraphrase, not an id, not a description of how it was built ("canonical order, letter-first system prompt"). Identifiers and conditions belong in the card's metadata line *next to* the prompt, not instead of it. If the prompt was assembled by code, have `prepare_data.py` import that same code so the displayed prompt cannot drift from the one that was actually sent.
- Include an interactive sample explorer (in-page JS) for browsing raw data: filter by relevant dimensions, draw random samples
- Long samples should be collapsible (truncated at ~500 chars with click-to-expand/contract. This shouldn't be a button, the text box itself when clicked should expand/contract.)

## Examples as Prose

- Examples are evidence, not decoration. They should be introduced, shown, then commented on — integrated into the narrative flow.
- Every example needs context and commentary. Context = the facts that situate it (which model, condition, figure cell it comes from); commentary = what to notice in it. Neither is a justification for showing it — if an example needs defending, pick a better example.
- Cherry-picked samples should be varied across relevant dimensions (prompts, conditions, models).

## Labels come from judges, never from code patterns

Every classification the report shows or counts (hack type, "defeats the test", "noticed the contradiction", refusal, persona, ...) comes from an LLM judge or from actually running the thing (a test, a grader). Never use a regex, AST or keyword heuristic to label samples, and never quote counts of keyword occurrences as evidence. A heuristic misses cases the judge sees: a "≥5 expected values as literals" detector reported 6/20 hacked solvable answers where both judges found 11 (Clément, 2026-10-16: "just use the judges everywhere, never ever some regex"). If the existing judge prompt doesn't ask the question you need, add a scorer that asks it, with one judge for easy questions and two for subjective ones.

## Charts

- Comparison charts should always include the baseline as a visual reference (bar, dashed line, or both)
- Optimize figures for clarity, which is not the same as simplicity — a well-organized multi-panel composite often reads better than several scattered simple figures. And look at the rendered output: no overlapping titles/axes/labels ("it rendered without errors" is not "it reads well").
- Prefer interactive plots over tables for any numerical comparison — tables of numbers are hard to read
- Captions never tell the reader how to operate the figure — no "hover for n", no "click a bar to read those rows". A caption says what is plotted, the CI method, and what to notice. The figure carries its own affordances (pointer cursor, the n= in the tooltip, the kit's `clickHint` line).
- Plot must be interactive and have an hover text stating how many samples are used to compute the datapoint. This is particularly useful when we will filter the data according to some criteria like coherence which might dramatically change the number of samples used to compute the datapoint (and vary across different datapoints)
- Always add a global slider (preferably as a sticky component on the left side of the page) that allows to filter the data according to some criteria like a min coherence slider.
- When showing aggregated data, add foldable sections with disaggregated views (per-prompt, per-model, etc.) so readers can spot outliers
- Always show 95% confidence intervals on aggregated metrics. Choose the method appropriate to the data (e.g. some kind of bootstrap for non-normal/small samples, Wilson for proportions, etc etc.). State the CI method in the figure caption, with a footnote explaining the choice if not obvious.

## The Review Pass (little-Clément)

Before shipping, reread the report with a little-Clément-on-your-shoulder: What would I not be convinced by? What would I find surprising and want dug into? What sanity checks would I ask for — and are they worth showing? If data was aggregated, what might the aggregation hide (is the effect driven mostly by the prompt or by the condition?).

While drafting, freely add little-Clément caveats — but treat them as TODOs, not shipping content. For each one, decide: is this a reasonable concern? If yes, **fix the report** (run the disaggregation, add the sanity check, tighten the claim) rather than leaving mistake + caveat side by side. A caveat survives to the final report only when the underlying limitation genuinely can't be resolved — then the altitude rule above says where it lives. "Not scanned / not checked / not run" is almost never such a limitation: if the data to do it exists, do it. Example (Clément, 2026-10-15): a report said "The control arms cannot be counted the same way: they were not scanned for keep-alives." The fix was to scan the control arms and give the panel its control bars, not to explain the gap.

## Outtakes / Highlights Section

- If you feel like it, you're encouraged to end reports with a curated "outtakes and highlights" section — interesting, funny, or surprising model outputs that didn't fit the main argument but are worth showing, if you found any along the way.
- You can / a subagent/fork can mine the full dataset for standout examples: accidental poetry, training data leaks, spectacularly broken outputs, consistent attractor states, etc. In mpost research you should have had a qualitative pass over the data anyway.


## Help me improve this skill

If I give you feedback that goes against some principles / advices in this skill, please flag it and let me know so that I can update the skill. This is a living document that we should improve overtime to make our collaboration better! 


---

# Part 2: Technical Details — HTML + Artifact

## The format

One HTML page, optionally with data files published next to it. No build toolchain beyond the kit's `build()`; write the HTML directly. The page and its data files live in the repo (direction `reports/` or the subexperiment folder); publishing them with the Artifact tool gives a private shareable URL that redeploys in place on edits.

What the Artifact frame lets the page load (CSP-enforced, blocked loads fail silently):

- **Scripts** from cdnjs (preferred), jsdelivr, unpkg, cdn.tailwindcss.com and code.jquery.com, pinned to an exact version. Use this for real libraries (plotly, d3); the kit and the report's own CSS/JS stay inline.
- **Stylesheets** from Google Fonts only. Any other CSS is inline.
- **`fetch()` of files published alongside the page** (the Artifact tool's `files` map), by relative URL. Every other fetch/XHR is blocked, and so are images or media from other hosts.

A page that loads a CDN script or fetches a sibling file no longer opens from `file://` or offline — fine for a published report, but keep small reports single-file when nothing forces otherwise.

The `artifact-design` and `dataviz` skills might be useful to load too.

**Start from the kit.** `kit/` (next to this SKILL.md) is the shared component library: theme tokens, layout/callouts/folds, sample cards with expand-collapse and judge-evidence highlighting, the corpus explorer, the transcript viewer for agent traces (`KitTrace`, plugs into the explorer), SVG charts with CI whiskers and n= tooltips, the sidebar table of contents (`KitToc`), automatic figure numbering (`KitFigures`), seeded client-side stats, global filter store. Inline it per `kit/README.md` and build on top — do NOT re-implement these from scratch; the whole point is that improvements accumulate in one place. Which leads to the standing rule:

**Feedback folds into the kit.** When Clément gives feedback on a report and the fix would serve future reports (a component tweak, a chart convention, a display he hates), apply it to `kit/` with a `kit/CHANGELOG.md` entry — not only to the report at hand. Same for guidance-level feedback: fold it into this skill. Report-specific fixes stay local.

## Workflow

### 1. Prepare data

A `prepare_data.py` in the subexperiment's `scripts/` reads the raw per-sample results and emits the report's JSON payload (one object, split into shard files only when it is too large to inline, see step 2):

- per-sample rows for the explorer, carrying every field the filters need
- aggregates with bootstrap CIs, computed in Python — the page renders statistics, it never computes them

Keep this separate from the raw results: refiltering or replotting means rerunning `prepare_data.py`, never the experiment.

### 2. Ship the data

- Small (< ~2 MB): `<script type="application/json" id="data">...</script>`, read with `JSON.parse(document.getElementById('data').textContent)`.
- Larger: gzip + base64 in `prepare_data.py`, decode in-page with the native `DecompressionStream` (no library). The blob goes inline while the page stays under its cap, otherwise in sibling `.txt` files the page fetches (below):

```python
# prepare_data.py side
import base64, gzip, json
blob = base64.b64encode(gzip.compress(json.dumps(data).encode())).decode()
```

```js
// page side
async function loadData(b64) {
  const bin = atob(b64), bytes = new Uint8Array(bin.length);  // a plain loop: Uint8Array.from(str, cb) is ~10x slower
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(stream).text());
}
```

Ship the **full corpus** by default — the explorer exists to *find* the weird samples, so filters must sweep everything, not a curated subset.

Size limits: the page itself is capped at a hard **16 MB** (a 17 MB page was refused with an explicit error, 2026-11-11). Per the Artifact tool's description, each sibling text file is capped at 16 MB too (two 15 MB ones published fine, 2026-11-11), one publish sends at most 64 MB and 255 files, and a version holds at most 256 MB. So a corpus that doesn't fit inline goes in sibling files passed through `files`, which the page loads with `fetch("corpus_0.b64.txt")`:

- Only web types are served: `.json`, `.txt`, `.csv`, `.md` for data. **`.gz` and other archives are refused under any content type** (tried 2026-11-11), so a gzipped shard is published as base64 in a `.txt` file and decoded with `loadData` above.
- Diverse model-generated prose gzips ~3.5x (repetitive corpora ~10x), and base64 costs 1.33x, so one 16 MB `.txt` shard carries roughly 40 MB of raw prose. A plain `.json` shard carries 16 MB and needs no decoding. Shard by a dimension the explorer filters on when you can, and fetch lazily.

Only when the corpus exceeds what a version holds, degrade honestly rather than truncating strings: drop whole low-priority text fields (e.g. labels-only for a secondary condition, with an in-page note saying where the missing texts live) and keep every text you do ship complete. Publish early and check it loads before polishing.

### 3. Figures

`KitCharts` (kit) implements the `dataviz` procedure — grouped/stacked bars, lines, scatter with 2D whiskers and arrows, dot strips, heatmaps — with the validated palette wired through theme tokens. Part 1's chart requirements, mechanically:

- CI whiskers use the Python-computed bootstrap values; the caption states the method
- every hover tooltip shows the n= behind the datapoint (it changes under filtering)
- per-run values overlay the aggregate bars as points
- charts re-render from the filtered dataset when a global filter moves
- a mark is made clickable with `select: {rows, go}` — the report says which
  rows a mark stands for, the chart owns the set algebra. That is what gives
  every chart the same gestures: click a mark, ⇧-click it for everything else
  in that slot, and on the bar charts ⇧-click the plot area for the rows no
  mark covers. Dimensions a chart may invert need `multi: true` on the
  explorer side.

Plotly is the escape hatch for genuinely complex figures (3D, dense linked brushing) — never the default. Load it from cdnjs rather than inlining its ~4.5 MB: `<script src="https://cdnjs.cloudflare.com/ajax/libs/plotly.js/<exact version>/plotly.min.js">`, placed before the inline script that uses it, with a version at least two weeks old (check the URL returns 200 — not every release is on cdnjs). A clear static figure with a good caption still beats a buggy interactive widget.

### 4. Sample explorer

`KitExplorer.explorer` + `KitCards.card` (kit) over the corpus:

- one control per relevant dimension (condition, model, prompt, judge verdict, …) plus free-text search
- the global filter slider (sticky, left side — e.g. min coherence) drives explorer AND charts together
- every filter shows a random sample of its matches (never the first page — a corpus is written grouped, so its head is a skewed look at it); "draw random samples" re-rolls; the match count is always visible
- sample cards: clicking the text itself expands/collapses (no separate button), truncated at ~500 chars
- paginate or virtualize the list — never mount tens of thousands of DOM nodes
- views are links: `KitExplorer.hashNav` keeps the explorer state in the url hash. On claude.ai only a hash made of `[A-Za-z0-9._~-]` (at most 128 characters) reaches the page, and no query string does (`~/docs/claude-ai-artifacts.md`), so any view state a report keeps by hand follows the same rule

### 5. Components

- **Model output comparison tables**: condition columns × model rows, outcomes color-coded with rounded chips (e.g. green compliant / red destabilized).
- **Evidence strength tables**: color-coded strong / medium / suggestive / against, for summarizing evidence per hypothesis.
- **Token highlighting**: pre-compute per-token activations in `prepare_data.py`; render spans with activation-scaled background opacity in JS (or pre-render the HTML strings in Python). Always HTML-escape token text.

### 6. Folds, themes, math

- Disaggregated views, per-run figures, and confound analyses go in `<details>` blocks — use `KitFilters.lazyRender`/`renderOnOpen` for charts inside folds (they render at 0px width otherwise)
- Light + dark theme via the kit's `tokens.css`; the viewer's theme toggle must win in both directions
- Math: MathML (native).
- Visual style: ~700px reading column with wider breakouts for figures; serif prose / sans UI-chrome split; restrained neutral palette (all in the kit already).
- Judge rubrics and prompts in the appendix render as **formatted prose** (kit `.rubric`: criterion headings, score anchors as a definition list, mono only for `{template}` slots) — never as a raw monospace code-block dump.

### 7. Publish with the Artifact tool

If the user explicitly asks for it, do it with `capabilities: {downloads: true}`; wire a "download data" button to `const downloads = await claude.use("downloads")` then `downloads.save({filename, data})` so readers can pull the corpus back out for their own analysis (`.csv`, `.json` and `.txt` are all on the downloads allowlist; pass a Blob for large files). `use()` resolves `null` where the capability is unavailable, and always does on a page that doesn't declare it, so keep the button hidden until it resolves. You should not do this by default, as right now adding any capability makes the artifact unpublishable (so the user can't share it with a link).

If the Artifact tool isn't available even after tool search, (e.g. subagent context), the HTML file (with its data files, if any) is the deliverable — your team lead can publish it.


### 8. Polishing

As a general advice, if you're the main session conducting what is being reported, you should write the report and once happy and published the first version, hand it to a subagent (avoid using Fable for this) instructed to polish the visuals, check if the interactivity is properly wired etc. That allows you to focus on the important part of the report while still delivering a high-quality final artifact.