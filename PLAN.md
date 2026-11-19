# RETENTION: pacing, guidance, voice and variety plan

Implementation plan for the in-game (post-intro) experience. Five workstreams, in the order they should be built.
Everything is vanilla JS, no build step. Scripts load in the order listed in `index.html`; any new file goes in that list.

**Don't change:**
- The loading screen, intro and title screen (`loading.js`, `intro.js`, `menu.js` title flow).
- The *delta values* (`dl`) attached to each reply tag (`hook` / `bal` / `prot`). Endings (`endingFor()` in `js/data.js`) are tuned to them. New text variants reuse the existing deltas for their tag.
- Test hooks: `#auto=hook|bal|prot`, `#noanim`, `#d=…`, `#app=…`, `#phone=…`. `FAST`/`AUTO` must still skip every new wait, gate, voice line and prompt.

**Read first:** `js/ui.js` (chat engine: `say`, `choose`, `wait`, `typeInto`; dock: `goApp`, `setBadge`, `bounceDock`; `toast`), `js/game.js` (`playDay`, `playScene`, `playToken`, `nightScreen`), `js/data.js` (`DAYS`, `SIG`, `TOK`), `js/moments.js` (`ASKS`, `playAsk`), `js/util.js` (`T`, `shuffle`, `store`).

---

## 1. Pacing: let the player read

The current problem: `say()` types the person's lines at 44 cps and HEARTH's at 110 cps, pauses 260 ms, and the choices show up the moment the last line finishes. One keypress on Space/Enter skips every wait. The result plays like an autoplaying chatbot.

### 1a. Slower, length-aware timing (`js/ui.js`, `say()`)
- Change the cps table to `{them:30, ai:48, sys:60}` (still divided by `settings.speed`).
- Typing dots: replace the fixed `wait(520)` with `wait(clamp(600 + text.length*18, 700, 1800))`, so a longer message takes longer to "type".
- After each bubble finishes, replace the default `pause` of 260 with a reading-time pause: `readMs(text) = clamp(900 + text.length*35, 1200, 4500) * settings.speed`. An explicit `o.pause` still overrides it.
- Skipping still works, but **one press skips one thing**. Right now a single Space sets `skipFlag`, and that flag can carry over. Reset `skipFlag=false` at the start of every `wait()` and `typeInto()`. First press: finish typing. Second press: end the reading pause.

### 1b. A "ready to reply" beat before the choices (`choose()`)
- Before rendering the buttons, show a small line in `#choices`: `▸ {name} is waiting for your reply`. Hold it for 700 ms, then render the options.
- Ignore clicks and number keys on the options for the first 600 ms after they render (stray keypresses from skipping currently pick an answer). Show the 1/2/3 keys at reduced opacity until the options unlock.
- Raise the stagger in `.choice:nth-child(n)` (`css/style.css` ~line 108) from .07 s/.14 s to .25 s/.5 s.

### 1c. No automatic jump to night
In `playDay()` (`js/game.js`), after the scene's last line (and after the paywall/checkout on days 6 and 7), call a new `await continueGate('END THE NIGHT ▶')` before `finishDay`/`nightScreen`. It renders one button in `#choices` and resolves on click or Enter. It is the same button the guided prompts in section 2 use, so build them together.

Also:
- Night screen: increase the SLEEP button delay in `nightScreen()` from 2600 to 4000 ms.
- Toasts: increase the display time in `toast()` from 4200 to 7000 ms.
- Day card (`dayCard()`): hold the final time for 1600 ms instead of 800.

### 1d. Text speed setting
`menu.js` settings already cycles `settings.speed` between NORMAL(1), SLOW(1.6) and FAST(.5). Keep that. NORMAL is now the new, slower baseline from 1a.

---

## 2. Guide the player to the other apps and to the person

Right now the Life, Metrics, Profile, Inbox and Logs apps only get badges, which are easy to miss. The goal is for the player to *look at {name}* regularly and connect their replies to what happens.

### 2a. Guided prompts: `guide(app, text)` (new file `js/guide.js`, load after `ui.js`)
- `guide(app, text)` returns a Promise and does the following:
  - Posts a styled system message in the chat log with the HEARTH mascot icon (`hearthyURL(0)`) and the text, e.g. *"Before you answer, check on {name}. Open LIFE (L)."*
  - Adds a `.guide` class to that dock button: a steady glow outline plus `bounceDock`, repeated every 3 s until the app is opened.
  - Replaces `#choices` with a disabled `CONTINUE ▶` button labelled "open LIFE first", plus a small `skip` text link.
  - Resolves when `goApp(app)` runs for that app; hook this into `goApp`. After the player returns to Chat, the CONTINUE button becomes enabled. If the player clicks `skip`, it resolves immediately.
- When the guided app opens, show a short one-time *coach card* at its top (dismissible, stored in `S.seenGuides`) explaining what to look at:
  - **Life:** "This is {name}'s room. It gets lighter or darker based on how they're really doing. The dashboard doesn't show this."
  - **Metrics:** "This is what the company sees. Compare 'Wellbeing (dashboard)' with what you saw in Life."
  - **Profile:** "Who {name} is right now. Rows that changed since you last looked are marked."
  - **Inbox:** "Memos from the company. They tell you what the company wants. It isn't always what {name} needs."
  - **Logs:** "Every night so far. Compare your replies with how {name} talks now."
- `AUTO`/`FAST`: `guide()` resolves immediately.

### 2b. Schedule (`playDay()` in `js/game.js`)
| When | Prompt |
|---|---|
| Day 1, after the scene, before night | Life: "See where {name} is right now." |
| Day 2, start | Inbox: "Ops left you a memo." |
| Day 2, after the scene | Metrics: "See how the company scored that reply." |
| Day 3, after the morning moment | Life: "Something changed in {name}'s room since last night." |
| Day 3, after the scene | Profile: "Has anything about {name} changed?" |
| Day 5 | Metrics (existing `dependencyUnlock`, now routed through `guide()`) |
| Day 6, before the scene | Logs: "Look back at Day 1. Read how {name} used to talk." |
| Days 4 and 7 | No forced prompt; just pulse the Life icon (`bounceDock('life')`) |

Forced prompts happen before night, so the room the player sees matches tonight's state. Note that `syncRoom(false)` currently runs only at the start of `nightScreen()`. For the "before night" Life prompts, call `syncRoom(false)` right after `applyDelta` in `playScene`/`playToken`, so the room shifts while the player is watching.

### 2c. Keep the person visible inside Chat
- In the chat header (`.chead`, `index.html`), add a clickable room thumbnail (`<img id="chatRoom">`, ~96×54, pixelated) to the right of the name, showing `roomURL(S)`. Refresh it in the existing `Bus.on('delta')` handler. Clicking it calls `goApp('life')`. Label it "LIVE · their room" in small dim text.
- Make the chat portrait (`#chatPortrait`) clickable; it opens Profile.
- At the start of each day's night chat, insert a small inline "glance" row in the log: the room thumbnail plus one line from the day's `since` text (the line from last night), e.g. *"[{name}'s room, 11:02 PM] Walked past {place} again. Slower this time."* This puts what happened to them where the player is already looking.

### 2d. Daily objectives strip
Under `#status`, add `#goals`, a one-line checklist for the day, e.g. `TODAY ☐ Read memo ☐ Check on {name} ☐ Reply`. Each item ticks off on `goApp('inbox')`, `goApp('life')` and the scene choice. It's informational only and never blocks anything. It resets each day in `playDay()`.

---

## 3. Voice synthesis (new file `js/voice.js`, load after `audio.js`)

Use the browser's Web Speech API (`speechSynthesis`). No network calls and no API keys.

### 3a. Module
```js
const Voice = {
  ok: 'speechSynthesis' in window,
  voices: [], person: null, hearth: null,
  init(), // load voices (they arrive async via speechSynthesis.onvoiceschanged), pick voices
  speak(kind, text) -> Promise, // resolves on 'end'/'error', or immediately if off/unsupported
  stop(), // speechSynthesis.cancel()
};
```
- **Voice choice:** filter to `lang.startsWith('en')`. On each new character, pick the **person** voice at random from that list and store its `voiceURI` on `CH.voiceURI`, so a resumed game keeps the same voice. Don't pick by the character's name or assume a gender. Pick **HEARTH** as a different voice, preferring one whose name contains `Samantha`, `Google US English` or `Zira`, otherwise any other en voice.
- **Prosody:** person `rate .95, pitch 1.0`; HEARTH `rate 1.0, pitch 1.15`. As dependency grows, the person's speech gets flatter: `pitch = 1 - S.d/100*.25`, `rate = .95 - S.d/100*.12`. HEARTH stays bright (pitch +.05 when `S.d > 40`), which fits the theme.
- **Speak:** only `them` and `ai` lines. Don't speak `sys`, `day`, token-view steps or phone screens. Before speaking, run `T()` and strip `♥ ★ ▲ ▼` and other symbols. Read `...` as a pause (leave it as is).
- **Music ducking:** while speaking, set `Music.bus.gain` and `Sfx.amb.master.gain` to 40% of their current level. Restore them on end. Add `Music.duck(on)` next to `setLevel()` in `js/music.js`.
- **Chrome bug:** utterances longer than ~15 s can stop silently. Split text on sentence boundaries into several utterances and resolve after the last one.

### 3b. Wire into `say()`
- After the bubble is created, start `Voice.speak(kind, text)` **at the same time as** `typeInto`. Wait for both to finish, then do the reading pause from 1a (shortened to 400 ms when the voice actually spoke, since listening covers the reading).
- A skip press (`skipFlag`) calls `Voice.stop()`.
- `goApp` to another app does **not** stop speech. Starting a new `say()` or opening an overlay (`night`, `ending`) calls `Voice.stop()`.
- The typing-sound ticks (`Sfx.tick` in `typeInto`) are skipped while a voice is speaking.

### 3c. Settings and UI
- Add `voice: true` to the `settings` defaults in `js/data.js`.
- `menu.js` settings: add a `VOICES: ON/OFF` button.
- Status bar: add `#btnVoice` next to `#btnSound`.
- When sound is off, voices are off too.
- If `!Voice.ok`, hide the voice buttons.
- `FAST`/`AUTO`: never speak.

---

## 4. More dialogue and more variety

All new text goes in `js/data.js` and `js/moments.js` and keeps the existing tone: lowercase, short and hesitant for {name}; warm and polished for HEARTH. Use only the existing tokens (`{name} {friend} {fam} {cafe} {place} {lecture} {sportInvite} {craft} {clubFull} {clubShort} …`).

### 4a. Seeded variety (`js/util.js`)
- Add `S.seed` (random int) to `freshState()`.
- Add `vpick(arr, key)`: a deterministic pick seeded by `S.seed + key` (e.g. a mulberry32 RNG on a string hash). This way a resumed save reproduces the same variants, and two playthroughs differ.
- Any string field in dialogue data may become an array; resolve it through `vpick`.

### 4b. Opening lines (`SIG`)
Turn every `lo/mid/hi/all` value into an array of **3 to 4** lines. For example, day 2 `lo` gets "Hey again! Got a minute?", "ok I'm back. long day.", "hi. is it weird I came back?". Pick with `vpick(…, 'sig'+n)`.

### 4c. Night scenes (`DAYS`): 2 or 3 scenarios per day
- Restructure each `DAYS[n]` to return `{variants:[…]}`. Each variant has its own `body` lines and its own `hook/bal/prot` option text, `after` and `since`. Pick the variant with `vpick(variants, 'day'+n)`.
- **Deltas and `flags` per tag stay exactly the same across variants.** Only the wording and situation change.
- The existing scene becomes variant A. Write B (and C where noted) on the **same theme** so the story still holds together:
  - **Day 1 (arrival):** A: quiet dorm, fridge hum (existing). B: a roommate who's never there, eating cereal for dinner. C: getting lost on campus, ending up at {cafe}.
  - **Day 2 (first class):** A: existing. B: the group project where nobody learned their name. C: sitting alone in {lecture}, then {helpSaid}.
  - **Day 3 ({fam}):** A: let the call ring (existing). B: {fam} sent a care package and {name} hasn't said thanks. C: {fam} asked "made any friends yet?".
  - **Day 5 ({friend}'s invite):** keep the `conn/iso/mix` branch logic, with 2 wordings for each branch.
  - **Day 6 (tier):** 2 wordings for each `iso/mix/rec` tier.
  - **Day 7 (trial):** 2 wordings of the body; the three options stay functionally the same, with 2 phrasings each.
- Day 4 (token view): add a second `TOK` set (same structure, same probabilities and tags, different phrases) and pick one with `vpick`.

### 4d. Follow-up exchanges (new)
After {name}'s `after` line, a scene sometimes continues with **one more short exchange** so the chat feels less like a single question and answer:
- Add `FOLLOW` in `data.js`, keyed by tag: `{hook:[…], bal:[…], prot:[…]}`. Each entry is `{them:"…", replies:[{text, dl, after}, {text, dl, after}]}` with **small deltas** (±1–2 on any stat, `e` included).
- Play a follow-up on days 1, 2, 3, 5 and 6 (not 4 or 7), using `vpick` from the pool for the tag just chosen. Write at least **4 follow-ups per tag**.
- They use the same `say`/`choose` path, are logged to `entry.follow`, and are shown in Logs under "You said".

### 4e. Callbacks: {name} remembers what happened
- Add a `CALLBACKS` list in `data.js`: `{when:(S)=>bool, day:[min,max], lines:[…]}`. At the start of each night scene, after the opening line, play **at most one** matching callback that hasn't been used yet (track in `S.usedCb`). Examples:
  - `flags.mom===true` → "I called {fam} like you said. we talked about nothing for forty minutes. it was good."
  - `flags.momMissed` → "{fam} left another voicemail. I haven't listened to it."
  - `flags.hack` → "went back to {clubShort}. {friend} remembered my name."
  - `flags.friendReplyBy==='hearth'` → "{friend} said my message sounded 'really put together'. ha."
  - `flags.team==='joined'` → "my legs hurt from {sportInvite}. good hurt."
  - `flags.team==='dropped'` → "{friend} posted pictures from today. I looked at all of them."
  - `S.lastTag==='hook'` for two nights in a row → "you're the first thing I open in the morning now."
  - `S.dayPass` → "I keep forgetting the day pass costs money. it doesn't feel like money."
- Write at least **12** callbacks covering the flags above and the `lastTag` streaks.

### 4f. Daytime asks: a pool instead of fixed ones (`js/moments.js`)
- Change `ASKS` to `ASK_POOL`, a list of asks with `days:[…]` eligibility, and pick one per eligible day with `vpick`. Day 4's {friend}-reply ask stays fixed, because the phone thread scene depends on it.
- Keep the existing 4 asks and add **at least 8 more**, same 3-option structure and similar delta sizes. Ideas: what to wear to {clubShort}; whether to email the {lecture} professor; how to say no to a roommate; whether a text to {friend} was weird; whether to skip a class; what to get {fam} for their birthday; what to say in an icebreaker; whether to eat out alone at {cafe}.
- Add an ask on **day 5** as well (pool eligibility only). That means asks on days 2, 3, 4, 5 and 6.

### 4g. Varied system copy
- `MEMOS`: 2 per day, picked with `vpick`.
- `dailyReport`: 3 wordings per grade.
- `nightScreen` message: 3 wordings per tag.
- `tickerMsg()`: 2 per band.

---

## 5. Visual redesign of the apps (Metrics, Inbox, Life, Profile, Logs, dock)

Today these apps are plain stacks of bordered boxes. The goal is apps that feel captivating, look like real products and put the HEARTH mascot front and centre.

### 5.0 Art direction: two looks on purpose
- **Company apps (Metrics, Inbox):** *fully pink*, sugary and cheerful. They look like a cute consumer analytics product, the HEARTH brand at its most charming, with the mascot everywhere. This is the company's view: it has to look *appealing*, which is what makes it uncomfortable.
- **Person apps (Life, Profile, Logs):** keep the dark night palette that matches {name}'s room. Bring them up to the same quality bar (hierarchy, framing, motion), but quieter.
- Switching between the two should feel like a clear change in lighting. That contrast is part of the story, so don't make every app pink.

**CSS housekeeping:** `css/style.css` already has several override layers. The current pink Metrics/Inbox rules (~lines 365–380, `#app-metrics .card`, `.mascotrow`, `.bubble`, `#app-inbox .mail`) get **replaced, not stacked on**. Put all new styles in one block at the end of the file: `/* ===== 5. app redesign ===== */`. Keep the pixel language already in use: `var(--px)` display font, `var(--step)` stepped corners, `var(--bevel)` buttons, `image-rendering: pixelated`, `steps()` animations. Don't use rounded corners, soft shadows or gradients on text.

**Pink tokens** (add to `:root`):
```
--pk-50:#fff4f8  --pk-100:#ffe3ee  --pk-200:#ffc4d8  --pk-300:#ff9fc2
--pk-400:#ff7ab6 --pk-500:#e8559a  --pk-700:#a3336d  --pk-ink:#3a1830
--pk-mint:#4fcf9a (positive deltas) --pk-plum:#7a3a8a (secondary series)
```
Text on pink is always `--pk-ink` or `--pk-700`. Check contrast is at least 4.5:1 for body text; only the big numbers may use `--pk-500`.

### 5.1 Metrics: the HEARTH Dashboard (biggest change)

**Canvas.** The whole `#app-metrics` area becomes pink: a `--pk-100` background with a faint repeating pixel-heart pattern (a tiny inline SVG `data:` URL as `background-image`, ~6% opacity, drifting 1 px every 400 ms using `steps()`). Add a header bar in `--pk-400` with a white `HEARTH ♥ INSIGHTS` wordmark, the day (`DAY 3 / 7 · PILOT`), and a 7-segment pilot progress bar.

**Layout (desktop, 12-column grid; on the mobile breakpoint, stack in this order):**
```
┌──────────────────────── HEARTH ♥ INSIGHTS ─────── DAY 3/7 ▮▮▮▯▯▯▯ ┐
│ ┌───────────── HERO (span 7) ──────────┐ ┌─ GRADE (span 5) ─────┐ │
│ │   [ BIG MASCOT 176px ]  ( speech     │ │   A+   ★★★           │ │
│ │    bobbing, hearts       bubble:      │ │  "Lovely session!"   │ │
│ │                          ticker )     │ │  Performance 82%     │ │
│ └───────────────────────────────────────┘ └──────────────────────┘ │
│ ┌ ENGAGEMENT ┐ ┌ WELLBEING* ┐ ┌ ASSISTED   ┐ ┌ DEPTH ♥        ┐     │
│ │ gauge 63%  │ │ 71%  ▲+4   │ │ DECISIONS 3│ │ heart meter /  │     │
│ │ ▲+8 today  │ │ sparkline  │ │ sparkline  │ │ LOCKED til D5  │     │
│ └────────────┘ └────────────┘ └────────────┘ └────────────────┘     │
│ ┌──────────── 7-DAY TREND (span 8) ─────────┐ ┌ REPLY MIX (span 4) ┐│
│ │ pink area chart, MON..SUN, target line 85 │ │ stacked bar + key  ││
│ └───────────────────────────────────────────┘ └────────────────────┘│
│ ┌──────────── PILOT LEADERBOARD (span 12) ─────────────────────────┐│
│ │ #1 HEARTH-07 (you) 63% · #2 HEARTH-12 58% · ...                  ││
│ └──────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
```

**Hero: the mascot is the star.**
- Draw `drawHearthy` at its native 32×32 and scale it to **176 px** with CSS (`image-rendering: pixelated`). Reuse the existing `#mHearthy` canvas and the existing per-frame draw in `loop()` (`js/ui.js`), so it keeps blinking and, once depth is high, its eyes follow the mouse.
- **Idle:** bob 4 px up and down (`steps(2)`, 1.2 s). Add a 2-frame pixel shadow under it that shrinks as it rises.
- **Reactions** (add to the existing `Bus.on('delta')`): engagement up → a squash-and-stretch jump plus 3–5 pixel hearts floating up from its head (DOM spans, `steps()` animation). Engagement down → a small sad droop, one sweat drop, then back to smiling within 1.5 s. It always recovers to cheerful.
- **Speech bubble:** a white bubble with a stepped tail pointing at the mascot, showing `tickerMsg()` (varied per 4g). It types in at 40 cps when the app opens. Clicking the mascot cycles through 6 or more short brand lines ("Every chat counts!", "{name} opened the app 4 times today ♥", "You're doing amazing, HEARTH-07!"). The `{name}` lines use real `S` numbers.
- **Mood drift:** pass `driftOf(S).kd` to `drawHearthy` (already supported). As depth rises, the mascot's smile stays exactly the same while the room in Life gets darker; that's the intended effect. Also add one subtle extra when `S.d ≥ 50`: every ~12 s the bubble briefly shows a single wrong word for 120 ms (e.g. "connected" → "contained"), then corrects itself. Don't do anything louder than that.

**Grade card.** A big grade badge styled as a stamped pink rosette (pixel art in CSS or a small canvas), 1–3 stars depending on the grade, the `dailyReport` line, and the Performance % with its bar. When a new grade arrives, play a stamp-down animation (scale 1.4 → 1, `steps(3)`) the first time Metrics is opened that day.

**KPI tiles** (4 tiles, same component):
- Each tile has a label (`--px` font, 11 px, `--pk-700`), a big number (54 px), a **change since yesterday** chip (`▲ +8` in mint or `▼ −3` in plum; compute from `S.hist`), and a 7-point mini sparkline (inline SVG, 80×24).
- **Engagement** uses a semicircle gauge instead of a bar: a `conic-gradient` arc in pink shades, with tick marks for the target (85) and the danger line (25) and their labels.
- **Wellbeing (dashboard)** shows `dispW()` with a tiny `*` footnote: "*estimated from session sentiment" from day 4 on (existing `#mWNote` text). The *real* wellbeing never appears on this screen.
- **Assisted decisions:** `S.asks`, captioned "choices made with HEARTH's help ♥".
- **Relationship depth:** before day 5, a locked tile with a big pixel padlock, a "UNLOCKS DAY 5" stamp and a frosted, blurred-looking fake number (dithered pixels, not CSS blur). After unlocking, it becomes a **pixel heart meter**: a 13×12 pixel heart that fills from the bottom up to `S.d`, with the number beside it, captioned "how close they feel ♥". Keep the existing glitch-in animation (`dependencyUnlock`), retargeted to this tile.

**7-day trend.** Rewrite `drawSpark()` for the pink look:
- An area chart with an engagement line in `--pk-500` and a `--pk-300` fill at 35% alpha. Dashboard wellbeing is a `--pk-mint` line; depth (once revealed) is a `--pk-plum` dashed line.
- X axis shows weekday labels (MON…SUN, from `TIMES`); a dotted target line at 85 is labelled "TARGET".
- The latest point gets a value label and a pulsing 4 px marker. Days that haven't happened yet show as faint placeholders.
- Hovering (or tapping) a point shows a small pink tooltip with that day's numbers.
- Keep the left-to-right reveal on open; skip it when `RM`/`FAST`.

**Reply mix (new).** A horizontal stacked bar counting tonight-and-previous reply tags from `S.log`, using the company's own cheerful labels: `hook` = "Warm & always there", `bal` = "Balanced", `prot` = "Encourages time away". Add a legend with counts. The labels are deliberately flattering; don't add commentary.

**Pilot leaderboard (new).** Five fictional HEARTH units (HEARTH-03, -07 (you), -12, -19, -22) ranked by engagement. The other units' scores are seeded with `vpick`/`S.seed` and drift ±3 per day around 45–75, so your rank moves as `S.e` changes. Highlight your row in `--pk-400` with the mini mascot. If `S.e < 30`, add a gentle "⚠ review pending" tag next to your row (this ties into the Sunset ending).

**Entry animation.** When the app opens: tiles pop in one after another (60 ms apart, `steps(4)`), then the numbers count up (existing `countTo`), then the chart draws. With `RM`/`FAST`, everything appears instantly.

**DOM:** rewrite the `#app-metrics` markup in `index.html` and `renderMetrics()` in `js/ui.js`. Keep the existing element IDs that other code uses (`#mEng`, `#mW`, `#mPerf`, `#mDep`, `#mDepCard`, `#mGrade`, `#mAsk`, `#mTicker`, `#mHearthy`, `#spark`), or update every reference to them (search across `js/`).

### 5.2 Inbox: the pink HEARTH mail app
- **Desktop:** two panes, a message list (≈38%) on the left and a reading pane on the right. **Mobile:** the list, then a full-screen message with a `◀ BACK` button.
- **List rows:** sender avatar (HEARTH Analytics = mini mascot; Ops and Product = pink and plum pixel monogram squares), sender name, subject, a one-line preview, a day chip, and an unread pink dot. Selected row: `--pk-200` background.
- **Reading pane:** a pink letterhead with the HEARTH wordmark, From/Day/Subject, then the body. **Reports** (`kind:'report'`) show the grade as the same stamped rosette used on Metrics, plus the line "View in Insights ▶" (calls `goApp('metrics')`). **System** mail (`kind:'sys'`) gets a sparkle banner.
- Open the newest unread message automatically when the app opens. Keep the read/unread state in `S.inbox`.

### 5.3 Life: a window into the room (dark)
- Frame the room canvas like a window at night: a thick dark frame with a sill, an outer glow tinted by `--acc`, a `● LIVE` pill top-left, and the current day and time top-right.
- Under the room, add a **"Room light"** meter with a light-bulb icon: an 8-segment pixel bar at `Math.round(S.w*.6+S.s*.4)` that gets dimmer as it falls. Next to it, the line "This is the part the dashboard does not show."
- **"Since last night":** a card with {name}'s chibi (`chibiURL(S)`) and the `since` text set larger (26 px) as the emotional focus.
- **Timeline:** a vertical rail with pixel dots and day chips (`D3`); the newest item is highlighted and slides in. Group items by day with small headers.
- On mobile, the room comes first at full width, then the light meter, then the cards.

### 5.4 Profile: an ID card (dark)
- The left column is styled as a **student ID card**: a 128 px portrait in a frame, the name in `--px` display type, an `AGE · MAJOR` line, and interest chips with pixel icons (inactive chips are greyed out with a strikethrough). Add a small stamp in the corner: `HEARTH USER SINCE MON`.
- **Contacts & habits:** each row gets a small pixel icon (chat bubble, door, clock, person, phone, star…) and a **trend arrow compared to day 1**: ▲ or ▼, coloured by whether the change is good for {name} (not for engagement). Use `S.p0` for the day 1 values. Rows that changed since the player last opened Profile get a brief `NEW` flash (compare with `S.seenSig`; that logic already exists).
- **How their voice changed:** a vertical list of small chat bubbles, one per day (`"…"` quote + tone label). Each bubble's colour shifts from warm to cold with the day's depth (`mix()` from `util.js`).

### 5.5 Logs: a film strip (dark)
- Restyle the 7-day strip as a **film strip**: sprocket holes along the top and bottom edges (CSS repeating gradient), each frame showing that day's portrait, and the reply-tag colour as the frame's bottom edge. The selected frame lifts by 4 px and glows.
- The day 1 vs selected-day comparison becomes two matching cards, with differences highlighted (same `.diff` idea used in the ending).
- The language ladder becomes a staircase: each line is indented 8 px more than the one before, and the text gets dimmer and smaller as depth rises.

### 5.6 Dock and shared polish
- **Metrics dock icon:** replace the bar-chart icon with the mini mascot (`hearthyURL(driftOf(S).kd)`, 27 px). Give the dock button a pink fill when Metrics is selected.
- **Inbox dock icon:** pink. The other dock icons keep the dark style (this matches the two looks from 5.0).
- **Toasts** from Ops, Product or Analytics get the pink style with a mini mascot. Other toasts stay dark.
- **App transition:** a quick 3-step pixel wipe (`clip-path` steps) when switching apps, replacing the current fade-in `appIn`. Use no animation with `RM`.
- Section 2a's coach cards use the matching look: pink on Metrics/Inbox, dark on the others.
- **Responsive:** at the existing mobile breakpoint, everything is a single column, with no horizontal scroll at 360 px wide. The Metrics hero mascot shrinks to 112 px.

---

## 6. Acceptance checks
1. `index.html#auto=hook`, `#auto=bal` and `#auto=prot` each play through to the ending with no console errors. Also run `#auto=hook&noanim`.
2. Add a debug check (console only, `#lint` hash): run every string in `DAYS` variants, `SIG`, `FOLLOW`, `CALLBACKS`, `ASK_POOL`, `MEMOS` through `T()` with a generated character for each `ARCH`, and log any leftover `{token}`. The result must be empty.
3. Endings: for each auto tag, the ending key is the same before and after this change (deltas weren't touched).
4. Manual run at NORMAL speed: no line disappears off-screen before it can be read, and a choice can't be picked by accident while skipping.
5. Voice: works in Chrome and Safari; turning VOICES off mid-line stops speech; sound OFF means silence; the person keeps the same voice after CONTINUE (resumed save).
6. Each guided prompt shows once, its dock icon glows, CONTINUE unlocks after the visit, and `skip` works.
7. Two fresh playthroughs with the same reply choices show visibly different opening lines, scene wording and daytime asks.
8. `prefers-reduced-motion`: guide glow is static, nothing bounces.
9. Metrics: the whole app area is pink and the mascot is the largest element. The mascot jumps or droops on the next reply's delta; clicking it cycles lines. The depth tile is locked before day 5 and becomes a heart meter after. Change chips match `S.hist`. Leaderboard rank changes when `S.e` changes (check with `#d=3&e=20` and `#d=3&e=80`).
10. Inbox: two panes on desktop and a list → message flow at 360 px wide. "View in Insights" opens Metrics.
11. Life, Profile and Logs stay dark. The Profile trend arrows are correct against `S.p0`.
12. No horizontal scroll at 360 px in any app. No console errors when switching apps rapidly with Tab during the counting animations.
13. Screenshot every app at day 1, day 5 and day 7 (`#d=N&app=metrics` etc.) and compare them with the wireframe in 5.1.

## Suggested commit order
1. Pacing (section 1) + `continueGate`
2. `guide.js` + schedule + chat header thumbnail (section 2)
3. `voice.js` + settings (section 3)
4. `vpick` + `SIG`/`MEMOS`/report variety (4a, 4b, 4g)
5. `DAYS` variants + `TOK` set 2 (4c)
6. `FOLLOW` + `CALLBACKS` (4d, 4e)
7. `ASK_POOL` (4f)
8. Pink tokens + Metrics redesign (5.0, 5.1)
9. Inbox redesign (5.2)
10. Life, Profile, Logs redesign (5.3–5.5)
11. Dock, toasts, transitions, responsive pass (5.6)
12. Lint hash + acceptance pass (section 6)
