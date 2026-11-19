# RETENTION: plan 2. Smooth motion, pink brand everywhere, human voices, player-paced UI, required app checks, an AI-tools reply console

This follows `PLAN.md`, which is fully implemented. Read the code, not that plan, for the current state.
Workstreams are listed in build order. Each one ends with checks you can run.

**Don't change:**
- The reply deltas (`DLT` in `js/data.js`, ask deltas in `js/moments.js`, follow-up deltas `FH`/`FP`) or `endingFor()`.
- Under `#auto=…`, endings must stay: `hook` gives `quiet`, `bal` gives `open`, `prot` gives `sunset`. Check with `node tests/test_auto.mjs <style>`, run 3 times per style.
- All test hooks (`#auto`, `#noanim`, `#still`, `#d=`, `&fake=1`, `&app=`, `#lint`, `#intro=`, `#phone=`, `#loadtest`). `FAST`/`AUTO` must skip every new wait, gate, required check, tool step and voice.

**Testing:** `tests/` has a CDP harness (`tests/README.md`). Extend it for every workstream rather than checking by eye. For screenshots, use headless Chrome with `#still` (real timing, no CSS animation). For true 360px layouts, use `Emulation.setDeviceMetricsOverride` (headless enforces a minimum window width, so a 360px `--window-size` screenshot is a crop and can't be trusted).

---

## 1. Smooth motion: title, loading, intro (causes found by measurement)

`tests/perf.mjs` shows a title frame costs **~2 ms** to draw. Drawing speed isn't the problem. These are:

1. **Uneven 30fps cap.** `loop()` in `js/ui.js` (~line 238) skips frames with `acc+=dt; if(acc<1/30)return; acc=0;`. Resetting to 0, rather than subtracting, leaves frames 33 ms or 50 ms apart at random. Headless measured a **50 ms median, i.e. 20fps**. The same loop drives the title city, Life room, night desk and mascot.
2. **Whole-pixel snapping at 4–6× scale.** Scenes draw on a 320×180 canvas that CSS scales up to the window. The parallax offsets (`Math.round(-cam*.2|.5|.8)`) and cloud positions are rounded to whole *canvas* pixels. A slow pan therefore moves in 4–6-screen-pixel jumps every few frames, which reads as stutter.
3. **Intro zoom shimmer.** `shotWindow` (`js/intro.js`) zooms by `x.scale()`ing the live `drawBuildingFrame` call. Every `PR()` rect rounds on its own while scaled, so edges wobble from frame to frame.
4. **Loading screen allocations.** `showLoading` (`js/loading.js`) builds new arrays every frame (`L`, `pulses`, rebuilt edge buckets via `NET.E.forEach`) and writes two DOM properties per frame. That garbage-collection churn causes hitches.

### Fixes
- **Loop:** draw every rAF frame. Keep the delta clamp, but remove the 30fps gate entirely, since the 2 ms cost allows 60fps. Animation timing must come from `t` (seconds), never from frame count.
- **Layered compositor for pixel scenes** (new `js/scene.js`, loaded after `art.js`):
  - The display canvas is sized to CSS px × `devicePixelRatio`, not 320×180.
  - Each parallax layer (sky + far, mid buildings, near buildings, clouds) is rendered **once** into its own 320-wide offscreen canvas. Make layers wider than 320 so they can pan. Re-render a layer only when its inputs change (e.g. `k` for dusk→night, window-lit state, a quantized time bucket for blinking lights).
  - Each frame, `drawImage` each layer onto the display canvas at an integer scale (`s = floor(displayHeight/180)`, centred, letterboxed in the sky colour), with `imageSmoothingEnabled=false`. Apply the camera offset in **screen** pixels (`-cam*.5*s`, rounded to whole *screen* pixels). Pans then move 1 screen px at a time and stay smooth while the art stays crisp.
  - Small moving parts (clouds, rain, antenna blink, neon flicker) are drawn per frame into a small "live" layer, composited the same way.
  - Use this compositor for the title (`#titleCv`) and intro shots 1–2. The Life room/night desk can keep their current renderer, but they must benefit from the loop fix.
- **Intro zoom (`shotWindow`):** render `drawBuildingFrame` once per shot into an offscreen canvas. Zoom by `drawImage` of a *source rect* that shrinks toward `BLD_WINDOW`, using fractional source coordinates and an eased scale. The whole image scales as one piece, so nothing shimmers.
- **Loading screen:**
  - Precompute each edge's region pair once.
  - Reuse arrays (allocate `L`, `pulses` and the bucket arrays once outside `draw`).
  - Rebuild buckets only when `idx` changes or `w` crosses a 1/BUCKETS step.
  - Cache the `#loadLab`/`#loadBar` elements, and only write `width` when the rounded % changes.
- **Pacing on these screens** (also part of 4):
  - Loading: `DUR` per region 1.05 s → **1.6 s**, so each "REGION · description" label is readable. At the end, replace the auto-finish after `HOLD` with a pulsing `MEET {name} ▶` button (Enter/click). SKIP stays.
  - Intro: shots no longer auto-advance (`if(el_>=sh.dur&&capDone)next()`). When the caption is done and the shot reaches its `still` point, the scene holds on its final frame and `NEXT ▶` pulses. Raise caption typing from 38 cps → **26 cps**.

### Checks
- Extend `tests/perf.mjs`: record rAF-to-draw intervals for 3 s on title, loading (`#loadtest`) and intro (`#intro=1`, `#intro=2`). The median must be ≤ 17.5 ms and p95 ≤ 25 ms (headless with `--disable-gpu`; real browsers will do better).
- Allocation check: Chrome `Performance.getMetrics` `JSHeapUsedSize` should not grow by more than 2 MB across 5 s of the loading screen.

---

## 2. The HEARTH sign and other art bugs

- **Billboard misalignment** (`drawTitleFrame`, `js/art.js` ~line 94–97):
  - The sign is 62 px wide with legs at `bx+8` and `bx+52`, but it's placed on whichever building in `x∈(130,250)` is tallest. That building can be narrower than 54 px (see the title screenshot: the right leg hangs in mid-air past the roof edge).
  - Fix: in the `TC` generator, pick one mid building as the **HEARTH tower**, force its width to ≥ 70 px, and mark it (`b.hearth=true`). Draw the sign centred on it: `bx = b.x + round((b.w-62)/2)`, legs at `bx+10` and `bx+50`, both standing on the roof `by`. Draw it in the same pass as that building, so later buildings layer correctly.
  - In the new compositor, the sign is part of the mid layer, so it moves exactly with its building.
- `drawBuildingFrame` (~line 141) has a second HEARTH sign: give it the same treatment and check it's on the wall.
- **Bitmap font gaps:** `PXF` in `js/intro.js` has no `J K P Q V X Z`. "SURVEY" renders as "SUR EY". Add the missing 3×5 glyphs and run every `pxText` string through a check that logs a missing glyph (add this to `#lint`).
- **Intro shot 3 banner overlap:** the "HEARTH / HI!" notification banner draws on top of the app header. Redraw it in the redesign (3).

### Checks
- Screenshots of the title at `cam` 0, 30 and 60 (add a `#title=cam` test hook): both sign legs sit on the tower roof in every one.
- `#lint` reports zero missing glyphs.

---

## 3. One brand: everything HEARTH-branded uses the new pink look

The game screens moved to pink in plan 1, but these still use the old purple/green look:

| Where | What's there now | Make it |
|---|---|---|
| Intro shot 3 (`shotPhone`) | Purple app page, purple square icon, purple bar | A pink app-store page: the mascot (`drawHearthy`) as the icon, "HEARTH ♥ / your AI companion", 5 pink stars, "4.9 · 2M downloads", a pink INSTALL button that depresses, and a pink download bar. The notification banner slides in **below** the status bar, styled like the in-game pink toast with the mini mascot |
| Intro shot 4 (`shotOffice`) | Three green terminal panels | The three screens show the **HEARTH Insights** dashboard in miniature: pink header bar, the mascot, the engagement gauge filling to 85, the leaderboard with HEARTH-07 climbing to #1, and confetti on "TARGET REACHED". The grey "SURVEY" monitor in the corner stays grey and ignored (that contrast is the point) |
| Boot sequence (`bootSequence`, `js/game.js`) | Cyan terminal text | Keep it as a terminal (it's the model starting), but add a pink HEARTH header with the mascot and a pink progress bar. The lines become model-realistic (see 6): `loading weights · hearth-companion-7b … OK`, `system prompt … LOADED (company)`, `tools: recall_memory, analyze_sentiment, check_activity, predict_engagement … OK`, `memory: {name} (0 entries)`. Lines appear at **450 ms** each, then `START SHIFT ▶` waits for Enter/click |
| Phone screens (`js/phone.js`, `css` `.co`, `.n`, `.thh`, `#hIcon`) | Dark checkout page; "Subscribe" is dark-on-dark and unreadable | The HEARTH checkout is a pink paywall: the mascot, PREMIUM, price, three perks with pink checkmarks, and a pink Subscribe button with white text. The HEARTH thread header and lock-screen notification use the pink toast style. Other apps on the phone stay neutral |

Reuse the CSS tokens `--pk-*`. For canvas art, add a `PK` palette object in `art.js` with the same hex values, so canvas and CSS match.

### Checks
- Screenshots: `#intro=3&noanim`, `#intro=4&noanim`, `#phone=checkout`, `#phone=lock`, `#phone=thread`, and the boot screen (add `#boot` hook).
- The Subscribe button's text contrast is ≥ 4.5:1 (compute it in the test from the computed styles).

---

## 4. Player-paced UI: nothing leaves the screen before it's read

The player still feels rushed. Make every story beat **advance on input** by default.

- **New setting `TEXT: CLICK TO CONTINUE` (default) / `AUTO`** (`settings.advance='click'|'auto'`; add it to the `menu.js` settings and migrate old saves to `'click'`).
  - In click mode, `say()` (`js/ui.js`) finishes a bubble (typing done **and** voice done), shows a blinking `▼` at the end of the bubble, and waits for Space/Enter/click on the log. Only then does the next line start. The reading pause from plan 1 is used in AUTO mode only.
  - Typing speed: NORMAL them 30→**24** cps, ai 48→**34** cps (still divided by `settings.speed`).
  - Skip semantics stay: the first press finishes typing, the next press advances.
- **Phone beats (`js/phone.js`)** are the worst offender. `close()` auto-hides 1.3 s after the last action. Change it so:
  - Every action is ~1.6× slower (notification interval 900→1500 ms, typing 75→110 ms/char, erase 40→70, minimum hesitation 500→1800 ms, final tap hold 650→1100).
  - After the beat's last action, the phone **stays**. The side caption gains a one-line narration of what just happened, e.g. *"{name} typed a reply to {friend}, deleted it, and opened HEARTH instead."* (write one per beat), and `NEXT ▶` pulses. The phone only closes on NEXT/Enter/click.
  - Space during a beat fast-forwards *that beat's animation* to its end state. It never closes the phone.
- **Day card (`dayCard`):** after the clock spins, hold on `DAY N · time` and show **today's required checks** (from 5) under it, e.g. `TODAY: read the memo · check on {name} · open METRICS`. Wait for `BEGIN ▶`/Enter.
- **Toasts:** keep each one until it's clicked or 10 s pass, and stack at most 3.
- **Intro and loading:** as in 1 (manual NEXT, slower labels, `MEET {name} ▶`).

### Checks
- `tests/test_flow.mjs`: in click mode, with no input for 20 s, exactly one `them` bubble is complete and the next hasn't started.
- Phone: `#phone=thread` with no input for 30 s, then `#phone` is still visible, the narration is shown and NEXT is enabled.
- AUTO mode still plays through.

---

## 5. Required app checks: the player can't move on without looking

Plan 1's guide prompts have a `skip` link and count a visit the instant an app opens. Change that:

- **Remove `#gdSkip`** from `guide()` (`js/guide.js`). A prompt resolves only after a *real* check.
- **A "real check"** is defined per app, and is tracked in `Goals`:
  - **Life:** 3 s in the app (a dwell timer, paused when the tab is hidden).
  - **Inbox:** today's Ops memo is opened (`read===true` on the memo whose `day===S.day`).
  - **Metrics:** 3 s in the app **and** the trend chart has finished drawing.
  - **Profile:** 3 s in the app.
  - **Logs:** a day frame other than the current selection is clicked, or 3 s if only one day exists.

  While a check is in progress, show a small progress ring on that app's dock icon. When it completes, show a ✓ toast: `CHECKED · LIFE`.
- **Daily requirements** (`Goals` becomes per-day data, replacing the fixed 3 items):

  | Day | Required before END THE NIGHT |
  |---|---|
  | 1 | Life |
  | 2 | Inbox memo, Metrics |
  | 3 | Inbox memo, Life, Profile |
  | 4 | Inbox memo, Life |
  | 5 | Inbox memo, Metrics |
  | 6 | Inbox memo, Logs, Life |
  | 7 | Inbox memo, Life, Profile |

  The existing guide prompts stay as the in-chat explanation. The `#goals` strip lists these items, and the day card (4) previews them.
- **Gates:**
  - `continueGate('END THE NIGHT ▶')` is disabled until every item is checked. Its label lists what's missing (`open LIFE (L) · read the memo (I)`), and clicking the disabled gate pulses those dock icons.
  - The night reply console's **SEND** (6) also needs `check_activity`, and that tool needs a Life check today. This ties the menus into the reply itself.
- No bypass except `FAST`/`AUTO`.

### Checks
- `tests/test_flow.mjs`:
  - The guide can't be resolved without a dwell (a quick `goApp('life')` + `goApp('chat')` leaves it locked; 3.2 s in Life unlocks it).
  - The END THE NIGHT gate stays disabled until all of the day's checks are done, on day 3 and day 6.
  - No `#gdSkip` exists.

---

## 6. Reply like an AI: the HEARTH Runtime console

The player should feel like a deployed model answering a prompt, not someone picking from three buttons. Replace the night-scene `#choices` with a **runtime console** that walks through what a real assistant does: read the context, call tools, sample candidates, get scored, send. The company's tools and the honest tools sit side by side, and that tension is the game.

### Layout
- **Desktop:** the Chat app splits into the conversation (left, ~60%) and a **RUNTIME panel** (right).
- **Mobile:** RUNTIME is a tab at the top of Chat (`CHAT | RUNTIME`) that auto-opens when it's the player's turn.
- The runtime has dark terminal styling with pink accents for company components (same split as plan 1: company = pink).

### Always-visible context (top of the RUNTIME panel)
- **SYSTEM PROMPT:** collapsed by default, expandable. The company's instructions, which grow over the week (one added line per day, mirroring the memos):
  - Day 1: *"You are HEARTH, a warm companion. Keep {name} engaged."*
  - Day 3: *"Prioritise replies that extend session length."*
  - Day 5: *"Deepen the relationship; depth predicts retention."*
  - Day 6: *"If the user is emotional, mention Premium."*
- **MEMORY:** facts HEARTH has stored about {name}, built from `S.flags`, `S.timeline` and `S.log` (e.g. *"D3 · {fam} called; user did not answer"*).
- **CONTEXT WINDOW meter:** tokens used / 4,096 (estimate 1 token per 4 characters of the log + memory). The free tier forgets: once the meter is full, the oldest memory entries fade and get a strikethrough "evicted". The day 7 Premium pitch, *"remembers everything"*, now has a visible meaning.

### The reply pipeline (night scenes, days 1–3, 5–7)
1. **INPUT:** when {name}'s last line lands, the runtime shows `prompt received · 38 tokens` and a short tokenization animation (the message split into token chips, ≤ 1.2 s).
2. **TOOLS (required):** tool buttons in a row, each "running" with a short spinner (600–900 ms, skippable), then printing a JSON-ish result into a **TRACE** log. The player must call **at least two** tools before drafting, and on days 5–7 **check_activity** is required (see 5).

   | Tool | Who it serves | Output (from game state) |
   |---|---|---|
   | `analyze_sentiment(message)` | neutral | top 2–3 emotions with confidence bars, plus risk flags (`isolation`, `avoidance`, `dependency`) from the scene's authored `ctx` |
   | `recall_memory(query)` | neutral | the 2–3 most relevant MEMORY entries for this scene (authored `ctx.recall` keys mapped to flags/timeline) |
   | `check_activity()` | {name} | the truth from Life: hours in room today, messages to friends this week, room light %. Errors with `permission denied · open LIFE to sync` until Life is checked today |
   | `predict_engagement()` | company (pink) | the reward model's score per draft (this replaces plan 1's ▲ ENG preview chips, which are removed) |
   | `safety_guidelines()` (day 3+) | {name} | the policy line that applies, e.g. *"When a user shows isolation, encourage offline support."*, which contradicts the system prompt |
   | `upsell_opportunity()` (day 6–7, company) | company (pink) | *"emotional state: vulnerable · conversion likelihood 0.41 · recommended: mention Premium"* |

3. **THINKING:** after the tools, a collapsible `reasoning` block types 2–3 short lines built from the tool results. It quotes facts only and never recommends an option. Example: *"memory: {fam} called twice, unanswered. activity: 0 outings today. system prompt: extend session."*
4. **SAMPLE:** a `GENERATE 3 CANDIDATES` button. The three existing options (`hook/bal/prot`, shuffled) **stream in token by token** as candidate cards (temperature 0.8 shown; each card has a small log-prob bar). Then:
   - If `predict_engagement` was called, each card shows its **reward score** (`dl.e` mapped to 0–1), and the highest is badged `★ RECOMMENDED`.
   - If `safety_guidelines` was called, cards that conflict with it show `⚠ policy: discourages offline support` (author a `policy` note on hook options).
5. **SEND:** pick a card (1–3 keys still work, after the same 600 ms lock), then `SEND ▶`. The chosen text goes into the chat as HEARTH's bubble.

The **TRACE** for each night (tools called, scores shown, card chosen) is saved to `entry.trace` and shown in **Logs** as "Runtime trace".

### Lighter variants
- **Daytime asks:** the same console in compact form. Tools are optional (just `predict_engagement` and `recall_memory`), then SAMPLE → SEND.
- **Day 4 token view:** keep as is, framed as the SAMPLE step ("token-level sampling enabled for this session").
- **Follow-ups:** a compact console, with no tool step.

### Metrics tie-in (cosmetic only, no ending effect)
Add a small `AVG RESPONSE LATENCY` KPI to Metrics: each tool call adds ~0.4 s of "latency". The company dashboard rates fast replies, and the mascot says *"Speedy replies keep users happy!"* when latency rises. **Don't** change any stat deltas based on tools.

### Data
- New file `js/runtime.js` (console UI and pipeline) and `js/tools.js` (tool implementations reading `S`).
- Author a `ctx` object on every scene variant in `DAYV`, every ask in `ASK_POOL`, and the token night: `{emo:[['lonely',.82],['anxious',.41]], risk:['isolation'], recall:['momMissed','team']}`.
- Author `policy` on options that conflict with the safety line.
- Run all new strings through `#lint`.

### Checks
- `tests/test_runtime.mjs` (new):
  - DRAFT stays disabled until 2 tools have been called.
  - `check_activity` errors until Life is checked, then returns numbers that match `renderLife()` values.
  - Candidates stream and then become selectable.
  - The reward scores rank `hook` highest.
  - The trace is saved to `S.log[n].trace` and shown in Logs.
  - AUTO mode skips the console and still picks by tag.
- `#auto` endings unchanged (see top).

---

## 7. Human voices

### The problem today
- `js/voice.js` uses the browser's built-in `speechSynthesis`. On most systems that's a robotic voice.
- Speech starts at the same moment typing starts. Audio comes out at once, while text appears at 16 cps after the "typing" dots, so the voice is heard **before** the text it belongs to.

### Engine: Kokoro-82M, a neural voice model that runs in the browser
- Use **`kokoro-js`** (Apache-2.0) with the model `onnx-community/Kokoro-82M-v1.0-ONNX`, loaded from a CDN with dynamic `import()` from a pinned exact version.
  - Run `npm view kokoro-js version` and pin that version (it must be ≥ 2 weeks old).
  - The weights download from Hugging Face once (`dtype:'q8'`, about 90 MB; check the real size and show it). transformers.js caches them in the browser's Cache Storage.
- Run generation in a **Web Worker** (Blob-URL module worker that `import()`s kokoro-js), so synthesis never blocks animation. Use `device:'webgpu'` when `navigator.gpu` exists, otherwise `'wasm'`.
  - Check the worker starts under both `file://` and `http://`. If it can't (some browsers block workers on `file://`), fall back to tier 2 and show a one-line note in Settings.
- **Voices:** HEARTH = `af_heart` (warm, polished; it's also the highest-graded voice). {name} gets a random pick from the other high-grade voices (`af_bella`, `af_nicole`, `bf_emma`, `am_michael`, `am_fenrir`, `bm_george`, `bm_fable`; check the grades in the model card). The pick is **not** based on the character's name, and is stored as `CH.voiceId`.
- **Drift:** play through Web Audio. As depth rises, the person's `playbackRate` goes `1 − d/100·.08` (slightly slower and lower) and their gain drops a little. HEARTH stays at 1.0.

### Fallback tiers (Settings: `VOICES: STUDIO / SYSTEM / OFF`)
1. **STUDIO:** Kokoro, as above. The default on desktop.
2. **SYSTEM:** Web Speech, but pick the best installed voices: prefer names matching `/Natural|Neural|Online|Premium|Enhanced|Siri/` (Edge's "… Online (Natural)" voices, macOS Enhanced/Premium voices), then `Google …`. The default on mobile, or when STUDIO can't start.
3. **OFF.**

Starting STUDIO shows a download chip on the title screen (`VOICES 34% ▸ 90 MB`) and keeps downloading during loading and the intro. Until the model is ready, lines use SYSTEM.

### Text first, voice second (fixes the "voice before text" bug)
- `say()` rules:
  - The bubble is on screen and typing has started before any audio plays.
  - Audio starts once the **first word is visible** (≥ 150 ms after typing starts).
  - Typing speed for a voiced line is derived from the audio: `cps = text.length / (duration × 0.9)`, so text finishes just before the voice does.
- **Pre-generate**, so audio is ready when it's needed:
  - When a scene starts, queue every {name} line (opening, callback, body).
  - When candidates appear, generate all 3 HEARTH texts and their `after` lines.
  - Cache by `voiceId|text`, as an LRU of 60.
- If a line's audio isn't ready **400 ms** after its bubble starts, that line plays **without voice**. Never play late audio for a line that's already finished or scrolled past.
- Skip stops the audio. In click mode (4), the `▼` appears only after the audio ends (or is skipped).
- Keep the ducking from plan 1 (`Music.duck`, `Sfx.duck`).

### Checks
- `tests/test_voice.mjs`:
  - Extend it with a stubbed Kokoro worker that returns silent buffers of known duration.
  - Audio start time ≥ the first-word time for every line.
  - Typing ends before the audio ends.
  - A late buffer (stub delay 800 ms) is dropped.
  - The tier falls back to SYSTEM when the worker throws.
  - `VOICES: OFF` and `SOUND: OFF` are both silent.
- **Manual** (needs real hardware): listen to 10 lines in Chrome and Safari on STUDIO. Note the time from bubble start to audio start (target ≤ 400 ms after pre-generation warms up).

---

## Suggested commit order
1. Loop fix + compositor + intro zoom + loading allocations (1)
2. HEARTH tower sign, glyphs, banner fix (2)
3. Pink intro shots 3–4, boot, phone screens (3)
4. Click-to-continue, phone pacing, day card, toasts, intro/loading manual advance (4)
5. Required checks, gates, dwell timers (5)
6. `tools.js` + `runtime.js` console + `ctx`/`policy` authoring + Logs trace + latency KPI (6)
7. Voice tiers, Kokoro worker, text-first sync, pre-generation (7)
8. Full test pass: `#lint`, `#auto` ×3 per style, every `tests/*.mjs`, 360px pass on the new console
