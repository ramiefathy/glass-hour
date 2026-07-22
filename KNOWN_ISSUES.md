# Known Issues — Delivery Build

**Build date:** July 21, 2026  
**Blocking issues:** none known.

## Non-blocking limitations

1. **Physical target-hardware profiling was not performed in this delivery environment.** The real-render automated pass used Chromium under Xvfb at 1440×900 and exceeded the 60 FPS target in all four scenes, but it is not a substitute for measurement on an actual M-series MacBook or representative integrated-GPU Windows laptop.

2. **Human playtime has not been formally timed.** The interaction and content budget is designed for approximately 20–40 minutes on a first, reading-intensive playthrough. Automated tests verify reachability and branch depth, not human pacing.

3. **Pointer Lock behavior depends on browser policy.** A user gesture is required before mouse-look can engage. `Escape` releases the pointer; clicking the scene resumes it. This is expected browser behavior, not a game-state failure.

4. **Automated local-HTTP browser navigation was blocked by the delivery sandbox’s administrator policy.** Static path/status checks and inline real-module WebGL tests passed. The documented `python3 -m http.server` launch pattern should still receive a manual smoke check on the final target machine.

5. **CDN fallbacks are contingency-only.** The game normally loads the bundled Three.js module offline. If that local file is removed or corrupted and the browser is offline, the renderer error screen appears rather than silently substituting a different version.

## Defects not observed in delivery tests

- No known progression soft lock.
- No known required-but-missable evidence item.
- No known contradictory branch fact visible before branch lock.
- No known save payload that prevents a compatible case from resuming.
- No known keyboard trap in notebook, settings, interrogation, or accusation dialogs.
- No known blocking JavaScript or WebGL error in the tested Chromium environment.
