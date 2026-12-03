# Headless tests

Drive the game in headless Chrome over the DevTools protocol. Needs Node 22+ and Google Chrome at the macOS default path (edit `CHROME` in `drive.mjs` otherwise).

```
node tests/test_flow.mjs      # guided prompts, locked choices, end-of-night gate
node tests/test_voice.mjs     # voice layer against a stubbed speech engine
node tests/test_metrics.mjs   # Metrics, Inbox, Profile, Logs, Life behaviour
node tests/test_mobile.mjs    # 360px: no horizontal scroll in any app
node tests/test_resume.mjs    # save / continue
node tests/test_auto.mjs hook # full auto playthrough; prints the ending key. Styles: hook (quiet), bal (open), prot (sunset), blind (stranger).
                                # Pass the expected ending as a 2nd argument to assert it: node tests/test_auto.mjs blind stranger
node tests/test_title.mjs     # HEARTH tower/billboard geometry, pixel-font glyphs (#lint)
node tests/test_brand.mjs     # pink phone/boot screens, contrast ratios
node tests/test_pacing.mjs    # click-to-continue, phone stays up, day card waits
node tests/test_checks.mjs    # required app checks and the locked end-of-night gate
node tests/test_runtime.mjs   # the HEARTH Runtime reply console
node tests/test_room.mjs      # LED clock, habit props, phone positions, cat and bowl, #still, Life label
node tests/test_memory.mjs    # beliefs: hardening, recall order, LRU eviction, MARK UNVERIFIED, contradictions, outcomes, THE STRANGER, memory UI
node tests/test_interp.mjs    # SAID vs INFERRED: authored cues/readings for every message, interpret(), strategy chips, the ◆ inspector, #auto
node tests/test_hookfacts.mjs # three full #auto=hook runs: each builds 5+ beliefs, at least one hardened past a hunch (prints facts per run)
node tests/shots4.mjs [outdir] # PLAN4 review screenshots into mockups/plan4 (interpretation panel, life d1/d4/d7, memory audit, THE STRANGER, phone)
node tests/perf.mjs           # frame cadence on title, loading and intro shots
```

Hash test hooks: `#auto=hook|bal|prot`, `#noanim`, `#still` (no CSS animation, real timing), `#d=N` (start on day N), `&fake=1` (fill earlier days), `&app=metrics` (open an app), `#lint` (all dialogue through T()), `#intro=N`, `#phone=lock|home|thread|decide|checkout`, `#loadtest`.

## Voices
`test_voice.mjs` covers the SYSTEM tier (stubbed `speechSynthesis`) and the STUDIO tier (a fake worker injected as `window.__TEST_WORKER`
returns silent buffers of known length), including text-first timing, the 400 ms drop rule, the generation queue and the fallback to SYSTEM.
It does **not** load the real Kokoro model. To try the real thing, serve the folder over http (`python3 -m http.server`), because a
module worker built from a Blob URL cannot start from `file://` (the game falls back to SYSTEM voices there). Synthesis is single-threaded
WASM unless the page is cross-origin isolated (serve with `Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: credentialless`), which roughly doubles speed. Measured on a loaded 8-core Mac: about 2.8x real time
without isolation, 1.4x with it. Lines whose audio isn't ready within 400 ms play without a voice, by design.

The harness launches Chrome with a throwaway profile and deletes it on exit; if a run is killed, remove `cdp-*` from your temp dir.
