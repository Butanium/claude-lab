"""Figure numbering smoke (figures.js): auto count, overrides, legacy prefixes, refs, idempotence.

    uv run --no-project --with playwright python small-smokes/smoke_kit_figures.py
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

js = (Path(__file__).resolve().parent.parent / "figures.js").read_text()
html = """<p>See <a href="#c3" data-figref></a> and <a href="#f2" data-figref>custom</a>.</p>
<figure><div></div><figcaption>Plain one.</figcaption></figure>
<figure id="f2"><figcaption>Fig. 7 — legacy dash.</figcaption></figure>
<figure><figcaption>Next after legacy.</figcaption></figure>
<figure><figcaption data-fig="8b">Sub.</figcaption></figure>
<figure><figcaption data-fig="">Unnumbered.</figcaption></figure>
<figure><figcaption> <strong>Figure 12:</strong> bold legacy.</figcaption></figure>
<figure><div id="c3"></div><figcaption>Figures shows <i>x</i>.</figcaption></figure>
<figure><div>no caption</div></figure>
<script>""" + js + "</script><script>KitFigures.number()</script>"
want = ["Fig 1. Plain one.", "Fig 7. legacy dash.", "Fig 8. Next after legacy.", "Fig 8b. Sub.",
        "Unnumbered.", "Fig 12. bold legacy.", "Fig 13. Figures shows x."]
with sync_playwright() as pw:
    pg = pw.chromium.launch().new_page()
    pg.set_content(html)
    got = [c.inner_text().strip() for c in pg.locator("figcaption").all()]
    refs = pg.locator("p").inner_text()
fails = [f"{g!r} != {w!r}" for g, w in zip(got, want) if g != w]
if refs != "See Fig 13 and custom.":
    fails.append(f"refs: {refs!r}")
print("\n".join(fails) or "ALL PASS")
sys.exit(bool(fails))
