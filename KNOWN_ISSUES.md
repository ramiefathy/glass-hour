# Known Issues — Delivery Build

**Build date:** July 22, 2026

**Blocking issues:** none known.

## Non-blocking limitations

1. **Representative cross-device profiling was not performed in this delivery environment.** The real-render automated pass used desktop Chromium at 1440×900 and exceeded the 60 FPS target in all four scenes, but it is not a substitute for measurements on a range of physical integrated-GPU laptops and browsers.

2. **Human playtime has not been formally timed.** The interaction and content budget is designed for approximately 20–40 minutes on a first, reading-intensive playthrough. Automated tests verify reachability and branch depth, not human pacing.

3. **Pointer Lock behavior depends on browser policy.** A user gesture is required before mouse-look can engage. `Escape` releases the pointer; clicking the scene resumes it. This is expected browser behavior, not a game-state failure.

4. **Automated checks use Chromium.** Firefox and Safari have not received the same end-to-end branch, fullscreen, Pointer Lock, and WebGL coverage in this delivery pass.

5. **The bundled renderer is required.** The strict production content-security policy intentionally permits only same-origin scripts. If the local Three.js asset is removed or corrupted, the renderer error screen appears rather than importing third-party code at runtime.

## Defects not observed in delivery tests

- No known progression soft lock.
- No known required-but-missable evidence item.
- No known contradictory branch fact visible before branch lock.
- No known save payload that prevents a compatible case from resuming.
- No known keyboard trap in notebook, settings, interrogation, or accusation dialogs.
- No known blocking JavaScript or WebGL error in the tested Chromium environment.
