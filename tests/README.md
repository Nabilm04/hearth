# Headless tests

Drive the game in headless Chrome over the DevTools protocol. Needs Node 22+ and Google Chrome at the macOS default path (edit `CHROME` in `drive.mjs` otherwise).

```
node tests/test_flow.mjs      # guided prompts, locked choices, end-of-night gate
node tests/test_voice.mjs     # voice layer against a stubbed speech engine
node tests/test_metrics.mjs   # Metrics, Inbox, Profile, Logs, Life behaviour
node tests/test_mobile.mjs    # 360px: no horizontal scroll in any app
node tests/test_resume.mjs    # save / continue
node tests/test_auto.mjs hook # full auto playthrough; prints the ending key
node tests/perf.mjs           # draw cost + frame cadence of the title scene
```

Hash test hooks: `#auto=hook|bal|prot`, `#noanim`, `#still` (no CSS animation, real timing), `#d=N` (start on day N), `&fake=1` (fill earlier days), `&app=metrics` (open an app), `#lint` (all dialogue through T()), `#intro=N`, `#phone=lock|home|thread|decide|checkout`, `#loadtest`.
