# The Glass Hour

**The Glass Hour** is a self-contained, browser-playable 3D murder-mystery investigation built with Three.js and vanilla JavaScript. It uses procedural geometry, primitive-composed environments, CSS/SVG-style interface elements, local client-side state, and no backend or build step.

The game is designed as a dense 20–40 minute case rather than a broad open world. A complete branch contains four distinct spaces, three suspects, direct scene investigation, a persistent deduction notebook, branching interrogation, and an accusation that requires the player to cite evidence for motive, means, and opportunity.

> **Spoiler warning:** `DESIGN.md` contains the complete solution graph, culprit variants, evidence logic, and endings.

## Run locally

A browser security model normally prevents ES modules from loading correctly when `index.html` is opened directly as a `file://` URL. Serve the folder with any static web server instead.

### Python

```bash
cd glass-hour
python3 -m http.server 8080
```

Open `http://localhost:8080` in a current desktop browser.

### Node

```bash
cd glass-hour
npx serve .
```

No package installation, compilation, bundling, or backend service is required for gameplay.

## Public deployment

The production game is served independently by a Cloudflare Worker with static
assets at [ramiefathy.com/murder-mystery/](https://ramiefathy.com/murder-mystery/).
The portfolio's main GitHub Pages deployment is not modified by this Worker;
the Worker owns only `/murder-mystery` and `/murder-mystery/*`.

Before deploying, authenticate with `npx wrangler whoami`, then run:

```bash
npm run deploy
```

The source game files remain at the repository root for local QA. The exact
published runtime is in `public/murder-mystery/`. `npm run deploy` first
synchronizes that directory from the source assets, then enforces byte-for-byte
parity and static-delivery tests before Cloudflare accepts a deployment.

## Controls

| Action | Input |
|---|---|
| Move | `W`, `A`, `S`, `D` |
| Look | Mouse after clicking the 3D scene |
| Inspect / interact | `E` or left click while mouse look is active |
| Move faster | `Shift` |
| Open case file | `N` |
| Open controls | `C` |
| Toggle fullscreen | `F` |
| Release mouse / close a dialog | `Escape` |
| Navigate interface | `Tab`, `Shift+Tab`, arrow keys where applicable |
| Activate focused control | `Enter` or `Space` |

The 3D movement layer requires keyboard and mouse. The notebook, dialogue, settings, evidence-presentation, and accusation interfaces are fully keyboard-operable.

## Technical profile

- **Renderer:** Three.js r160, bundled locally in `vendor/three.module.min.js`.
- **Renderer loading:** the version-pinned local bundle is the sole renderer source, matching the deployed route's strict `script-src 'self'` policy.
- **Normal network requirement:** none after the folder is downloaded.
- **Persistence:** `localStorage`, key `the-glass-hour-save-v1`.
- **Rendering:** WebGL2 when available, WebGL fallback through Three.js, ACES filmic tone mapping, fog, composed spot/point/hemisphere lighting, and quality-adaptive shadows.
- **Adaptive quality:** Auto mode selects a conservative tier from hardware hints and can reduce pixel ratio or shadows after a sustained low-frame-rate window. Manual High, Balanced, and Low modes are also available.
- **Performance layer:** articulated procedural suspects use blinking, breathing, gaze, personality fidgets, dialogue reactions, and cinematic accusation/ending staging without external character assets.
- **Asset policy:** no external model, texture, audio, font, or animation files. Environments and characters are procedural primitive compositions.

## Project layout

```text
index.html                       Entry point and accessible application shell
styles.css                       Geometric-noir interface and responsive layout
core.js                          Case data, solution graph, state, gates, deductions, endings
game.js                          Three.js worlds, interaction, UI, save system, adaptive quality
vendor/three.module.min.js       Bundled Three.js r160 module
vendor/THREE-LICENSE.txt         Three.js MIT license
DESIGN.md                        Full design document and spoiler solution graph
QA_REPORT.md                     Verification record and acceptance matrix
KNOWN_ISSUES.md                  Delivery issue list and validation limitations
THIRD_PARTY_NOTICES.md           Third-party attribution

tests/static_delivery_audit.py  Local HTTP path and module-reference audit
tests/core.test.mjs              Branch, gate, ending, and red-herring unit tests
tests/solution_graph_audit.mjs   24-path solution-graph and proof-redundancy audit
tests/browser_smoke.py           Keyboard UI, save restoration, and ending smoke test
tests/browser_webgl_smoke.py     Real bundled-Three WebGL scene and budget smoke test
tests/contrast_audit.py          WCAG contrast calculations for semantic UI colors
tests/run_all.sh                 Aggregate verification command
tests/LAST_RUN.txt               Exact console output from the delivery QA run
```

## Verification

Gameplay itself has no development dependencies. The supplied automated tests use Node.js and Python; browser tests additionally use Playwright, Chromium, and Pillow. In an environment with those dependencies:

```bash
cd glass-hour
bash tests/run_all.sh
```

The WebGL test runs directly in a macOS graphical session, uses `xvfb-run` when available on Linux, and otherwise reports the stage as skipped rather than silently treating it as passed. See `QA_REPORT.md` for the delivery run, measurements, and test limitations.

Browser tests write current screenshots to `tests/` by default. For a clean-tree verification, set `GLASS_HOUR_ARTIFACT_DIR` to a temporary directory; animated frame timing means regenerated PNG bytes are review artifacts, not deterministic golden snapshots.

## Resetting a case

Use **Begin new case** on the title screen. To erase the save manually, remove the `the-glass-hour-save-v1` entry from the browser’s local storage for the served origin.

## License and third-party material

The original game code, narrative, interface, and procedural scene compositions are delivered as project source. Three.js is distributed under the MIT License; the exact license text is included in `vendor/THREE-LICENSE.txt`. See `THIRD_PARTY_NOTICES.md`.
