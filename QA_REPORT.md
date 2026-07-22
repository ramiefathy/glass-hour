# The Glass Hour — QA and Delivery Report

**Delivery date:** July 22, 2026

**Entry point:** `index.html`

**Build system:** none

**Backend:** none

**Primary automated viewport:** 1440×900

## 1. Delivery verdict

No blocking gameplay defect is known. The solution graph, both culprit branches, all four decision dimensions, all three ending classes, red-herring resolution, hostile-save normalization, keyboard UI flow, deterministic inspection hooks, articulated character layer, semantic text contrast, and all four real Three.js scene builders passed their automated delivery checks.

The principal remaining validation limitations are physical target-hardware profiling and timed human playtesting. They are documented in `KNOWN_ISSUES.md` rather than represented as completed tests.

## 2. QA protocol results

### 2.1 Static delivery audit — PASS

Automated file: `tests/static_delivery_audit.py`

Verified that the entry point, stylesheet, core module, game module, bundled Three.js module, and license file all exist, are non-empty, and return HTTP 200 from a temporary local static server. The audit also verifies the exact relative references used by `index.html` and `game.js`.

### 2.2 Solution-graph audit — PASS

Automated file: `tests/solution_graph_audit.mjs`

Verified:

- three suspects with explicit motive/means/opportunity tags;
- Mara never acquires a complete means node or direct culprit fact;
- two mutually exclusive forensic variants;
- no opposite-branch forensic report can enter the active case file;
- all 24 combinations of forensic priority × search priority × first interview × confrontation tone reach Act IV;
- each completed path records exactly four consequential choices;
- both red herrings have substantive explanations and resolve into case logic;
- all three ending classes are reachable in both culprit branches;
- each branch has at least 50 sufficient three-item proof sets even on an intentionally unfavourable optional route;
- no single collected item appears in every sufficient proof set.

Delivery output:

```text
Solution-graph audit passed: 24 decision combinations, two culprit variants,
three ending classes, red-herring payoff, and redundant proof chains.
```

### 2.3 Full branch and ending tests — PASS

Automated file: `tests/core.test.mjs`

Verified both canonical paths:

- Toxicology → Sloane → correct-sufficient, correct-insufficient, incorrect.
- Mechanism → Cross → correct-sufficient, correct-insufficient, incorrect.
- Act I, II, and III progression gates are reachable.
- Branch-specific switchboard interpretation is correct.
- Culprit contradiction creation and confrontation evidence work.
- Mara’s muddy print resolves to an earlier visit.

### 2.4 Red-herring test — PASS

Verified:

- the muddy print can initially support opportunity against Mara;
- dust stratigraphy or the terrace negative dates it before the fatal window;
- presenting the print produces Mara’s admission rather than a dead end;
- trust conflict plus the admission forms a “private reason” deduction;
- Mara remains a plausible liar with motive but lacks fatal means and opportunity.

### 2.5 Browser UI / cold-state / save test — PASS

Automated file: `tests/browser_smoke.py`

Verified in Chromium:

- fresh title state with no false Continue option;
- new-case entry flow;
- case-file modal;
- settings changes and save writes;
- reconstruction of the exact persisted payload in a fresh document;
- Continue activation from the keyboard and act restoration;
- keyboard selection of a suspect;
- keyboard citation of three evidence items;
- keyboard submission of a sufficient accusation;
- dialogue option activation with `Enter`;
- notebook opening by `N` and modal closure by `Escape`;
- both culprit branches and all three ending titles.
- branch-aware save normalization, including rejection of unknown and opposite-branch items;
- held movement-key cleanup on window blur;
- focus restoration after dialogue, evidence, and accusation rerenders;
- public `render_game_to_text()` and deterministic `advanceTime()` hooks;
- keyboard activation of the `F` fullscreen control;
- accusation-draft reset between cases and idempotent closed-case resume;
- articulated suspect creation and evidence-reactive dialogue state.

The browser UI test uses an in-page storage implementation to isolate reload behavior: it passes the exact saved JSON into a fresh document, exercising serialization, normalization, Continue state, settings restoration, and resume logic. A separate local-HTTP player-client pass verifies hosted navigation, scene entry, movement, visual capture, and text-state output.

### 2.6 Real WebGL and scene-budget pass — PASS

Automated file: `tests/browser_webgl_smoke.py`

The test injects the actual bundled `vendor/three.module.min.js`, creates a real WebGL context, renders each procedural act, captures screenshots, verifies central image variance, and samples in-game telemetry. It also exercises articulated actor reactions and mouth/head motion, dialogue and accusation camera framing, all three ending tableaux, incorrect-ending culprit escape staging, synchronous shadow-map reallocation, and Low-quality pixel-ratio/shadow behavior.

Measured delivery run:

| Metric | Result |
|---|---:|
| Cold start to interactive title | 0.56 s |
| Minimum scene telemetry | 120 FPS |
| Maximum draw calls | 161 |
| Maximum triangles | 23,488 |
| Context | WebGL 2.0 / OpenGL ES 3.0 Chromium |
| Drawing buffer | 1440×900 |
| Scenes instantiated | 4 / 4 |
| Fatal renderer screen | Not triggered |
| Relevant page/console errors | 0 |

Interpretation: this pass comfortably clears the requested 60 FPS floor in the automated environment and shows substantial geometry/draw-call headroom. It does **not** constitute a physical integrated-GPU benchmark; see the known-issues report.

### 2.7 Accessibility pass — PASS with stated scope

Automated file: `tests/contrast_audit.py`

Eleven semantic foreground/background combinations meet or exceed WCAG 2.x AA’s 4.5:1 normal-text threshold. Lowest measured combination: muted metadata on the soft panel at 7.35:1.

Browser smoke testing additionally verifies keyboard paths through settings, notebook, dialogue, and accusation. Structural inspection confirms native controls, a skip link, modal focus trapping, ARIA dialog/tab/state semantics, status live regions, reduced-motion and larger-text settings, and non-color-only clue state.

Scope boundary: free-look 3D movement is keyboard-plus-mouse by specification; full keyboard completion is required for the UI, not for pointer-look navigation.

### 2.8 Cold-start and delivery-path test — PASS

- Bundled renderer load: passed through the real-module WebGL test.
- Interactive title under five seconds: 0.56 s measured.
- Static entry point and relative asset structure: checked.
- Normal gameplay requires no external network request.
- The game was also launched from local HTTP with the dedicated player-input client; it entered the Glasshouse, advanced simulated time, moved the player from x=0.012 to x=-1.982, produced a current screenshot and state record, and emitted no page/console error artifact.

### 2.9 Dead-end / soft-lock test — PASS

Verified by the 24-combination graph audit:

- every decision combination reaches Act IV;
- Act I requires categories, not one optional clue;
- Act II accepts six of eight room items plus any two valid deductions;
- Act III accepts any two topics per suspect plus any contradiction;
- both confrontation tones produce direct evidence;
- both search sides and all first-interview choices preserve a sufficient proof route;
- an accusation can be correct-sufficient without any one universally mandatory clue.

## 3. Acceptance matrix

| Criterion | Threshold | Delivery result | Status |
|---|---:|---|---|
| Frame rate | ≥60 FPS target; ≥30 fallback | 120 FPS minimum automated real-WebGL telemetry; adaptive lower tiers implemented | PASS* |
| Load-to-interactive | ≤5 s | 0.56 s automated real-module cold start | PASS |
| Full playthrough | 20–40 min | Designed content budget; not human-timed | NOT FORMALLY MEASURED |
| Distinct suspects | ≥3 | 3 | PASS |
| Evidence items | ≥12; ≥2 red herrings | 18 direct evidence items available per exhaustive branch, plus testimony/deductions; 2 primary red herrings | PASS |
| Branch-affecting decisions | ≥4 | 4 recorded dimensions; 24 combinations audited | PASS |
| Endings | ≥3 | 3 classes, branch-specific resolution text | PASS |
| Accessibility | AA UI contrast; keyboard UI | 11/11 palette checks ≥4.5:1; principal UI paths automated | PASS |
| Blocking bugs | 0 | 0 known | PASS |

`*` Performance passed in the automated environment but still warrants physical target-hardware confirmation.

## 4. Quantitative content inventory

| Content type | Count / range |
|---|---:|
| Distinct suspects | 3 |
| Acts / procedural spaces | 4 |
| Culprit variants | 2 |
| Consequential decision dimensions | 4 |
| Audited decision combinations | 24 |
| Direct evidence available on an exhaustive branch | 18 |
| Ask topics | 12 total / 4 per suspect |
| Defined deductions | 11 |
| Deductions reachable per exhaustive branch | 7–8 |
| Primary red herrings | 2 |
| Ending classes | 3 |
| Total defined case-item records | 52 |

## 5. Regression command

```bash
cd glass-hour
bash tests/run_all.sh
```

The aggregate command performs syntax, core, solution-graph, contrast, browser UI, and—when a virtual display is available—real WebGL tests.

For an exact-tree check that does not overwrite the committed visual review artifacts:

```bash
GLASS_HOUR_ARTIFACT_DIR="$(mktemp -d)" bash tests/run_all.sh
```

The browser assertions validate scene variance, actor/camera state, budgets, and errors. PNG bytes are intentionally not treated as deterministic goldens because animation and capture frame timing vary between runs.

## 6. Delivery rubric self-assessment

| Dimension | Score | Basis |
|---|---:|---|
| Narrative logic | 5 / 5 | Explicit two-variant graph, branch-exclusive facts, red-herring payoff, 24-path audit, redundant proof chains |
| Visual identity | 4 / 5 | Coherent geometric-noir language, articulated character performances, and cinematic dialogue/ending staging across four procedural spaces; no external art pack |
| Mechanic depth | 5 / 5 | Free exploration, evidence collection, notebook connections, ask/present interrogation, contradictions, and evidence-cited accusation interact materially |
| Performance | 4 / 5 | Strong automated real-WebGL headroom and adaptive quality; no physical target-laptop benchmark in delivery environment |
| Replayability | 5 / 5 | Culprit/cause branch, search lead, first-interview lead, confrontation keystone, proof-quality ending, and branch-specific resolution |

Narrative Logic and Performance are not scored below 4; neither is treated as a blocking issue.
