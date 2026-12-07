# System Dossier — Ishaan Kumar

Portfolio site for **Ishaan Kumar**, AI Systems Engineer. Built as a static site with no
framework, no build step and no runtime dependencies.

**Live:** [https://ik123a.github.io/](https://ik123a.github.io/)

---

## Design

The site is built as a *technical dossier*: warm bone typography on near-black, cut through
with a machine-annotation layer of monospace labels, section indices, edge tick rulers and
data-dense spec tables.

| Token | Value | Role |
| --- | --- | --- |
| `--ink` | `#0A0A0C` | Page substrate |
| `--paper` | `#F2EEE6` | Primary type — warm bone, not pure white |
| `--signal` | `#FF4A1C` | Single accent, used sparingly |
| `--amber` / `--mint` | `#F5B841` / `#5EE6C4` | Data-only secondary states |
| Display | Archivo (variable) | Uses the `wdth` axis for the large hero setting |
| Annotation | JetBrains Mono | All labels, indices, metadata |
| Editorial | Instrument Serif | One pull-quote only |

Signature elements: a graph-paper substrate, fixed edge rails with a live scroll readout, a
canvas **signal bus** (a sparse orthogonal schematic with travelling pulses — a dependency
graph, not a particle field), a pausable marquee, and a film-grain overlay.

A **paper theme** (masthead toggle, persisted in `localStorage`) inverts the same system to
bone-on-ink for readers who prefer it light. `prefers-color-scheme` is intentionally not
auto-applied — the dossier opens dark, by design.

Reference direction was gathered with the
[Awwwards MCP](https://github.com/INSANE0777/Awwwards-mcp) server by INSANE0777
(`search_sites` / `get_site_details` / `create_design_brief`): clean, minimal portfolio
references (e.g. Siman Li, The Lonely Pixel, kyh.io) translated into this dossier system —
live readouts in the hero, a spotlight that follows the pointer on work cards, and one
clear action per section. No reference code, assets or copy were used.

## Structure

Single page, seven numbered sections:

```
00 / INDEX      hero, live stat readout, signal bus, live IST clock
01 / MANIFESTO  positioning + identity plate with facts
02 / WORK       four featured projects (VaultMind, TruePlumb, AMOS, CA-HE)
03 / INDEX      all 30 repositories — filter by domain, free-text search, sort
04 / STACK      spec tables grouped by discipline
05 / SERVICES   four buildable services with pre-filled email CTAs
06 / SIGNAL     contribution graph + stats + "Currently"
07 / CONTACT    email (copy button), GitHub, LinkedIn
```

Interactive extras: `Ctrl/Cmd-K` command palette (sections, featured repos, actions),
`/` focuses repository search, pointer spotlight on work cards, paper theme toggle,
pausable marquee, print stylesheet, and a dossier-styled `404.html`.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Whole page. All 30 repositories are inline, so the site renders fully without JavaScript |
| `styles.css` | Design system, layout, motion, paper theme, print |
| `app.js` | Preloader, reveals, signal bus, filters/search/sort, counters, scroll chrome, palette, theme, clocks |
| `avatar.png` | `IK` monogram used as the identity plate |
| `404.html` | GitHub Pages not-found page in the same system |

Asset paths are relative, so the site works from any subpath.

## Accessibility and resilience

- Semantic landmarks, skip link, visible focus rings, `aria-pressed` filter state
- Command palette is a labelled dialog: focus moves in on open, returns on close, `Esc` closes,
  arrow keys + `Enter` operate it; the marquee has a pause control
- `prefers-reduced-motion` fully honoured — no marquee, no `requestAnimationFrame`, all
  reveal content forced visible
- Content is visible with JavaScript disabled; reveal animations are gated behind a `js`
  class set in `<head>`
- Every DOM lookup in `app.js` is null-guarded, so a markup change cannot throw
- The contribution-graph image is third-party and degrades to a CSS dot-matrix on error

## Refreshing the repository data

Repository metadata is **curated into the markup** rather than fetched at runtime. The
unauthenticated GitHub API allows only 60 requests per hour per IP, so a static site would
start returning `403` for most visitors and the headline numbers would flip between live and
fallback values.

To refresh, update in `index.html`:

- headline counts — the `data-count` attributes on `#stat-repos`, `#stat-stars`, `#stat-langs`
- filter counts — the `.filter__n` numbers, and the “Showing all N repositories” status text
- per-repository stars — the `.repo__stars` label text
- per-repository language — the `.repo__lang` text and the `--p` values on `.langbar`
- per-repository freshness — the `data-updated="YYYY-MM-DD"` attribute (powers the
  “Recently updated” sort; omit it and the card sorts last in that view)

New repositories get one `.repo` card in the right domain group, matching the existing
markup exactly — no JavaScript changes needed.

## Local preview

```bash
python -m http.server 8123
# open http://localhost:8123/
```
