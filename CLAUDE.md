# CLAUDE.md

Guidance for AI assistants working in this repository.

## What this project is

**The Glass Hour** is a self-contained, browser-playable 3D murder-mystery
investigation game built with Three.js r160 and vanilla JavaScript ES modules.
There is **no build step, no bundler, no framework, and no runtime backend** —
the game runs directly from static files. Production is served by a Cloudflare
Worker at `ramiefathy.com/murder-mystery/`.

The case is a dense 20–40 minute experience: four spaces, three suspects,
scene investigation, a deduction notebook, branching interrogation, and an
accusation requiring evidence for motive, means, and opportunity.

> **Spoilers:** `DESIGN.md` contains the full solution graph, culprit
> variants, evidence logic, and endings. Consult it when changing narrative or
> gate logic; don't leak its contents into player-facing surfaces.

## Repository layout

```
index.html          Entry point and accessible application shell
styles.css          Geometric-noir UI and responsive layout
core.js             Narrative/state core: case data, solution graph, state,
                    act gates, deductions, endings. PURE ES module — no DOM,
                    no Three.js. Unit-testable in Node.
game.js             Everything browser-side: Three.js scenes, renderer, input,
                    UI/modals, save system, adaptive quality. Imports core.js.
vendor/             Bundled Three.js r160 module + MIT license (offline-first;
                    two pinned CDN URLs are contingency fallbacks only)

src/worker.js       Cloudflare Worker: routes /murder-mystery*, maps the root
                    to index.html, sets CSP/security headers and cache policy
wrangler.jsonc      Worker config (assets dir ./public, run_worker_first)
public/murder-mystery/  The EXACT published runtime — a synced copy of the
                    root source assets. Never edit by hand (see below).
scripts/sync-public.mjs Copies the six deployable assets from root → public/

tests/              Node + Python test suite (see Testing)
DESIGN.md           Full design doc + spoiler solution graph
QA_REPORT.md        Delivery verification record and acceptance matrix
KNOWN_ISSUES.md     Non-blocking limitations of the delivery build
THIRD_PARTY_NOTICES.md  Attribution (Three.js MIT)
MANIFEST.sha256     Checksums of the delivery build
```

## Critical convention: source vs. published assets

Game source lives at the **repository root**. The published runtime is
`public/murder-mystery/`, which must be a **byte-for-byte copy** of six assets:
`index.html`, `styles.css`, `game.js`, `core.js`,
`vendor/three.module.min.js`, `vendor/THREE-LICENSE.txt`.

- **Always edit the root files, never `public/murder-mystery/` directly.**
- After editing any deployable asset, run `npm run sync:public`.
- `tests/public-assets.test.mjs` fails the build if the copies diverge, and
  `npm run deploy` enforces sync + parity + tests before Wrangler runs.

## Architecture rules

- **`core.js` must stay pure.** No DOM, `window`, Three.js, or browser API
  references — it is imported by Node unit tests directly. All game logic
  (evidence, testimony, deductions, act gates `act1Ready`/`act2Ready`/…,
  interrogation outcomes, endings) belongs here as exported pure functions
  operating on a state object.
- **`game.js` owns all side effects**: rendering, input, persistence
  (`localStorage` key `the-glass-hour-save-v1`, `GAME_VERSION = 1` in
  core.js), modals, focus trapping, announcements.
- **Save compatibility:** `normalizeState()` in core.js sanitizes loaded
  saves. If you change the state shape, update `normalizeState`, bump
  handling deliberately, and keep old saves loading or failing safely.
- **No external assets.** No model, texture, audio, font, or animation files —
  environments and characters are procedural primitive compositions.
  No new network requests: the Worker's CSP is `default-src 'self'` with
  `script-src 'self'`, so inline scripts and third-party origins will break
  production even if they work locally.
- **Accessibility is a delivery requirement.** All 2D UI (notebook, dialogue,
  settings, evidence presentation, accusation) must remain fully
  keyboard-operable with focus trapping in modals; UI colors are audited for
  WCAG contrast by `tests/contrast_audit.py`.
- **Adaptive quality:** Auto/High/Balanced/Low tiers exist in `game.js`
  (`applyQuality`). Rendering changes should respect the 60 FPS target and
  the degradation path (pixel ratio, shadows).

## Development workflow

Run locally (ES modules won't load from `file://`):

```bash
python3 -m http.server 8080   # or: npx serve .
```

### Testing

```bash
npm test            # worker tests + asset-parity tests + static delivery audit
bash tests/run_all.sh   # full 7-step verification suite
```

The full suite, in order: static delivery audit (Python), `node --check` on
both JS files, `tests/core.test.mjs` (branch/gate/ending/red-herring unit
tests), `tests/solution_graph_audit.mjs` (24-path solution-graph and
proof-redundancy audit), contrast audit, Playwright browser UI smoke test,
and a real-WebGL smoke test (uses `xvfb-run` when available; reported as
**skipped**, never silently passed, without a display).

Browser tests need Python, Playwright, Chromium, and Pillow; the Node tests
need only Node ≥ 18 (they use `node --test`). `tests/three-stub.mjs` stubs
Three.js for non-browser tests.

**Any change to case data, gates, evidence tags, or endings must keep
`core.test.mjs` and `solution_graph_audit.mjs` green** — these prove every
solution path is reachable and no branch soft-locks.

### Deployment

```bash
npx wrangler whoami   # authenticate first
npm run deploy        # sync:public → npm test → wrangler deploy
```

The Worker owns only `/murder-mystery` and `/murder-mystery/*` on
`ramiefathy.com`; the portfolio's GitHub Pages deployment is untouched. The
Worker 308-redirects the slashless route, rejects non-GET/HEAD with 405,
404s outside its prefix, and stamps security headers plus `no-cache` for
HTML / `max-age=300` for other assets. Changes to routing or headers go in
`src/worker.js` and must be covered in `tests/worker.test.mjs`.

## Conventions

- Vanilla JS ES modules (`"type": "module"`), no TypeScript, no dependencies
  (`package.json` has none — Wrangler is invoked via `npx`).
- Two-space indentation; root game files use single quotes, `src/worker.js`
  and tests use double quotes — match the file you're editing.
- Commit messages in this repo follow an `agent(<tool>): imperative summary`
  style (e.g. `agent(claude): tighten act 2 gate`).
- Update `README.md`, `QA_REPORT.md`, or `KNOWN_ISSUES.md` when a change
  invalidates what they state; `DESIGN.md` is the narrative source of truth.
- Keep spoilers (culprit logic, endings) out of player-visible strings, code
  comments in shipped files are fine but the solution graph belongs in
  `DESIGN.md` and `core.js` data, not the UI layer.
