Original prompt: Compare with `/Users/ramiefathy/Downloads/the-glass-hour-enhanced-browser-game (1).zip` and incorporate the worthwhile enhancements after validating and correcting them as needed.

## 2026-07-22

- Started from clean `main` at `a0652aa` on branch `codex/incorporate-enhanced-version-20260722`.
- Archive contains 38 entries under one safe top-level directory; no absolute or parent-traversal paths were found.
- Extracted to `/tmp/glass-hour-enhanced-compare.6tyREn/glass-hour-enhanced`; the archive SHA-256 is `8dc4dec1e56d8d7f070e0aa6d2eebf4806e3f4c2f558b06e69d8fc7c49799894` and its internal manifest verifies.
- Candidate static, syntax, core, graph, and contrast stages pass independently.
- Candidate aggregate browser QA does **not** reproduce: `browser_smoke.py`, `standalone_smoke.py`, and `browser_webgl_smoke.py` emit uncaught Pointer Lock errors under the available Playwright document harness; one browser run also missed the accusation-draft keyboard selection assertion. The bundled all-green report is therefore not accepted as current evidence.
- Visual inspection confirms that articulated suspect rigs, dialogue/accusation framing, and ending tableaux are materially better than the current mannequin presentation.
- Decision: retain the hosted modular architecture and current canonical metadata; do not import the candidate's 0.9 MB inline standalone HTML because the production route already supplies HTTP and a strict external-script CSP.
- Ported branch-aware evidence metadata, save normalization, articulated rigs, cinematics, focus/blur/shadow/resource fixes, and the stronger tests into the hosted modular source.
- Corrected the candidate's Pointer Lock failures by making explicit QA mode pointer-lock-free while preserving the production pointer-lock path and error handling.
- Added deterministic `render_game_to_text()` and `advanceTime()` inspection hooks, plus an `F` fullscreen control, so automated and keyboard-only checks can exercise the enhanced runtime.
- Rebuilt save choice history from validated canonical fields and filtered inspected evidence by branch instead of trusting serialized arrays.
- Fast syntax, core, solution-graph, contrast, and static-delivery gates pass.
- Browser UI smoke passes repeatedly, including the candidate's previously failing Pointer Lock and accusation-selection paths.
- Real WebGL pass succeeds at 1440x900: 0.56 s cold start, 120 FPS minimum scene telemetry, 161 maximum draw calls, and 23,488 maximum triangles.
- Visually inspected current Act III, dialogue, accusation, proved, weak-case, and wrong-door/escape screenshots; staging is legible and consistent with the tested actor focus.
- Dedicated web-game client entered the Glasshouse over local HTTP, moved the player left from x=0.012 to x=-1.982, captured current visual/text state, and produced no error artifact.
- Source and `public/murder-mystery/` runtime assets are byte-for-byte synchronized; Worker routing/security and public-asset parity tests pass.
- Complete 7-stage aggregate suite passes, including the real WebGL pass on macOS; exact output recorded in `tests/LAST_RUN.txt`.
- Refreshed `MANIFEST.sha256` for all delivery documents, runtime sources, automated checks, and current screenshot artifacts.
- Final diff inspection found no unexpected network, backend, or deployment changes. Dynamic HTML inputs remain canonical catalogue/UI strings; hostile serialized fields are normalized before rendering.
- Accepted from the candidate: branch-aware evidence semantics, save hardening, articulated performances, cinematic dialogue/accusation/endings, focus and key-state safety, shadow/resource lifecycle fixes, adaptive-quality recovery, and stronger browser/WebGL regression coverage.
- Corrected beyond the candidate: QA-safe Pointer Lock, canonical save choice reconstruction, branch-filtered inspected items, deterministic text/time hooks, fullscreen control/coverage, hosted-entry test paths, and local-only renderer documentation consistent with the Cloudflare CSP.
- Rejected from the candidate: the 0.9 MB monolithic inline standalone build and its unreproducible all-green QA claim.
- Ready to package as a draft PR; production deployment remains intentionally unchanged.
- Exact-commit behavioral suites passed in a detached worktree. A post-run manifest check showed that animated screenshot bytes vary when tests overwrite their review artifacts; added `GLASS_HOUR_ARTIFACT_DIR` so exact-tree verification can isolate generated PNGs and documented that these are visual artifacts rather than deterministic goldens.
