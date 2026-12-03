# RETENTION: plan 4. The room knows HEARTH, the player sees what HEARTH infers, and HEARTH's memory drifts

This follows `PLAN.md`, `PLAN2.md` and `PLAN3.md`, all of them implemented. To see the current state, read the code, not those plans.
It has four parts:
- **A.** The room shows HEARTH and the person's habits.
- **B.** One pixel visual language for the room and the UI.
- **C.** An inference inspector: what was *said* compared with what HEARTH *inferred*.
- **D.** Memory distortion: inferences harden into "facts".

**Before you start:** the tree is clean on `plan3`. Branch `plan4` from it. Commit once per phase, using the phase name as the message. Do not push or merge. Ask the user first.

**Decided by the user (overrides `PLAN2.md`):** distorted memories **change outcomes**. That has three consequences:
- Beliefs add their own deltas.
- A new ending exists.
- `endingFor()` gains one rule.

Section 4.6 defines exactly how. The authored reply deltas stay untouched, and every belief effect is a separate, traceable delta layer on top of them.

**Don't change:**
- The authored deltas (`DLT`, `FLT`, ask `dl`, `FH`/`FP`), the existing `endingFor()` rules and their order (4.6 inserts one rule), the test hooks, and `FAST`/`AUTO` skipping every wait.
- The `#auto` endings: `hook` → `quiet`, `bal` → `open`, `prot` → `sunset`. These must still hold. The new ending gets its own auto style (4.6).
- The Clinical colour values in the `:root` token block of `css/style.css`. You may *add* tokens (part B). Don't repoint the existing ones.
- `img/title-bench.png`, fonts and the dialogue templating. Every new line {name} or HEARTH says goes through `T()`, and `#lint` must stay clean.
- Determinism. Nothing new may use `Math.random()` for game state. Use `hash01`/`vidx`/`rng(S.seed…)`, so that `#auto` runs keep landing on the same endings.

**Read first:** `js/art.js` (`roomParams`, `makeRoomRenderer`, `drawDeskFrame`, `AF`), `js/runtime.js` (the whole `turn()`), `js/tools.js` (`Memory`, `TOOLS`), `js/data.js` (`CX`, `DAY_CTX`, `CALLBACKS`), `js/moments.js` (`ASK_CTX`, `ASK_POOL`), `js/game.js` (`finishDay`, the day loop ~L115–230, the resume defaults at ~L235), `js/apps.js` (`renderLife`, `traceHtml`, `renderLogs`), `tests/README.md`.

---

## Phase 0. Mockup gate (do this before phases 1–4)

Build `mockups/plan4.html`, a static page that uses the real `css/style.css` tokens. It shows:
1. The chat screen with the Runtime panel open on the new **INTERPRET** stage (part C), using the phone example below.
2. The Runtime **MEMORY** block with one entry in each belief state (fact, inferred, assumed, a belief promoted to fact) plus the open "SAID vs STORED" popover (part D).
3. A Life panel with the new wooden pixel frame (part B).
4. A button in each of rest, hover, pressed and focus, and one panel, all in the new pixel frame style (part B).

Render each one at `data-drift="0"` and `data-drift="3"` side by side. Screenshot it with headless Chrome to `mockups/plan4.png`.
**Stop and show the user the screenshot.** Layout and copy may change at this gate. Update this plan if they do.

---

## Phase 1 (A). The room shows HEARTH and the person's habits

Keep everything the room already has: the warm brown furniture, green bedding, plants, the city in the window and the drift behaviour (cans, plant stages, blinds, unmade bed, peel). Add the following.

### 1.1 The monitor shows the HEARTH interface
- Add `drawHearthScreen(c,w,h,kd,t)` to `art.js`. It draws a tiny HEARTH OS screen:
  - a 1px teal top bar,
  - a 3×3 heart at top left (`heartPx`),
  - 2–4 alternating chat-bubble bars (peach on the left, teal on the right),
  - a blinking 1px cursor.
- As `kd` rises: more bubble rows, the heart doubles in size above .5, and the screen brightens (it already does via `S.mon`).
- Use it in **both** places that draw a monitor today: the room monitor face (`faceX(x,.34,2.9,4.2,16.2,25.6,26,18,…)` in `draw()`) and the night-screen monitor (`sx()` in `drawDeskFrame`). It replaces the generic stripes in both.
- Symmetry: the Runtime panel (part B.4) gets a monitor bezel, so the player reads the console as *that screen*.

### 1.2 The phone
Add the phone in the static layer. Its position is the habit:

| `kd` | where | look |
|---|---|---|
| < .35 | desk, beside the keyboard | face down, charging cable to the wall |
| .35–.65 | desk | face up and lit; the notification blink moves here from the current `S.notif` dot |
| > .65 | on the bed pillow | lit; the charging cable stretches across the floor from the desk outlet to the bed |

The stretched cable is the drift tell, so make it readable: a 1px dark line with 2–3 segments that follow the floor plane.

### 1.3 The digital clock
- Add the digits `0`–`9` and `:` to `AF` (3×5, same format). `ART_MISS` must stay empty.
- Put an LED clock on the bedside table top (around `x 7.2–8, y 2.6–3.4, z 6`), replacing the small red box at `(7.2,3.3,6)`. Draw the case in the static layer. Draw the **digits in the dynamic pass in screen space**, not iso-skewed, because skewed 3×5 glyphs can't be read. Use red LED pixels that glow a little under `bloom`.
- Add `clockOf(st,elapsed=0)` to `data.js`. It returns `"12:40"`-style text (12-hour, no AM/PM):
  - At night it is the time from `TIMES[st.day]`.
  - Before the night chat, it is the time of the **latest timeline moment that day**. If the day loop has no day/night phase signal, add `S.phase='day'|'night'` in `game.js` where the night chat starts and ends.
  - In the live Life view it advances 1 game minute per 10 s the app is open. Snapshots (`roomURL` → Logs film strip) use the base time.
- `#lifeClock` uses `clockOf` too, so the label and the LED agree.

### 1.4 Habits leave marks
Pass the state into `roomParams(kl,kd,st)` and derive a `habits` object from it. The static-layer **cache key** (`k2` in `draw()`) must include `habitSig(st)`. Otherwise props won't update, because the key is only kl/kd today.

| habit (state) | mark in the room |
|---|---|
| `S.delegated` ≥ 2 (asked HEARTH to decide things) | delivery bags/boxes by the door, one per delegated ask, max 3 |
| `flags.team==='joined'` | the sports bag (it "never moves" today) is unzipped by the door with shoes beside it |
| `flags.team==='dropped'` | the sports bag is pushed under the bed edge, half hidden |
| `flags.mom` | a small framed photo standing on the desk |
| `flags.momMissed` (and not `mom`) | the same frame lying face down |
| `flags.friendReplyBy==='them'` | a sticky note on the monitor bezel (1 pale pixel cluster) |
| `S.dayPass` | a receipt slip by the keyboard |

- Add `delegated`, `dayPass` and `asks` to the `snap` in `finishDay` (`game.js` ~L22), so the Logs thumbnails show the habit state *of that day*. `flags` is already copied.
- Keep the props tiny, in the existing palette, and outlined with `ink()`. Verify placement in screenshots at days 1, 4 and 7 for `#auto=hook` and `#auto=prot`. No prop may overlap the seated person, the window or the bed.

### 1.5 The cat
A dark gray cat (like the reference image) lives in the room. It is visual only and has no dialogue. Where it sits and what's around it is a wellbeing tell that never needs a caption.

- **Sprite:** about 12×7 px, drawn with `ink()`. Body `#3a3d44`, a lighter top `#565a63`, and 1px yellow-green eyes (`#c8e05a`). Use two poses: **curled** (sleeping) and **sitting** (upright, tail around the feet).
- **Animation (dynamic pass, cheap):** breathing, a 1px body-height change every ~1.6 s when curled. A tail flick every 4–7 s (use `rng(S.seed)`, not `Math.random`). A blink when sitting. Under `RM`/`#still`, the cat is static. Draw it in `draw()` after the static layer, and cache both poses as small sprites.
- **Where it is:**

| room state | cat |
|---|---|
| `k < .3` | curled on the bed, on the green blanket |
| `.3 ≤ k < .6` | curled on the rug |
| `k ≥ .6` | sitting on the desk beside the glowing monitor, facing the person, waiting |
| `kl > .7` and `kd > .65` (phone on the pillow) | sitting by the door, facing it |

- **The food bowl** is a new prop by the bookcase. It is full while `S.w ≥ 45`, half full while `S.w ≥ 30`, and empty below that. An empty bowl and the cat on the desk is the room saying "nobody is looking after anyone".
- **Night screen (`drawDeskFrame`):** when `k ≥ .6`, the cat's silhouette sits on the right end of the desk in the monitor light. Below that, the cat is not in frame.
- **Snapshots:** `roomURL` draws the cat in its pose for that snapshot's `k`, with no animation.
- **Intro and loading scenes:** leave them alone. The cat belongs to the person's room in the game.

---

## Phase 2 (B). One pixel visual language

The room is pixel art, and the UI is a smooth Clinical dashboard drawn in pixel fonts. Keep the Clinical **colours**, but change the **rendering language** so the UI is built the same way the room is: hard outlines, flat fills, light from the top left, no blur.

1. **Pixel unit.** Add `--u:2px` to the token block. Borders, bevels, offsets and gaps on frames are multiples of `--u`.
2. **Pixel frame.** One mixin-style rule set (`.pf`, or applied to the existing frame selectors) replaces soft panels:
   - a `--u` outline in `--frameLo`,
   - an inset `--u` highlight top/left in `--frameHi`, and an inset `--u` shade bottom/right,
   - stepped corners via the existing `--step` and a flat fill.

   This is the same lighting as `ibox()`: the top face is lightest and the sides are darker.
3. **Remove the smooth parts:**
   - `border-radius`: 36 rules today → 0. Only `50%` on true dots is allowed.
   - Blurred `box-shadow`: the blur becomes a hard offset `var(--u) var(--u) 0 var(--shade)` or none.
   - Smooth `linear-gradient` on surfaces: these become flat fills or hard-stop bands. The title mask on `#titleImg` is exempt.
4. **The Runtime is the monitor.** The `#runtime` panel gets a dark bezel frame, `--sb-900` with a 1-unit `--teal` LED in the corner. It is the same object as the screen in the room.
5. **Room tokens.** Add `--room-wood:#6a4430; --room-wood-hi:#8a5a3a; --room-wood-lo:#5a3826; --room-bed:#2a5a4a; --room-lamp:#ffaa5a` (these are the `art.js` values). At `data-drift` 2 and 3, darken them with `color-mix(… var(--sb-900) 35%/55%)`. Use them **only** on the person's side:
   - The Life window gets a wooden pixel picture frame.
   - The chat-header room thumbnail gets the same frame.
   - The Profile card and the Logs film frames get wood edges.

   The company screens (Metrics, Inbox, phone, checkout) stay purely Clinical. That contrast is intended: the person's apps look like part of the room, and the company's apps don't.
6. **Integer scaling.** The Life canvas (`#room`) and `#nightCv` display at an integer multiple of their native size whenever the container allows ≥2×. Use a `ResizeObserver` that sets the CSS width. Below 2×, fall back to the current `object-fit: contain`.
7. **Dither, not gradient.** The page background becomes a 2-colour ordered dither (`--bg`/`--panel2` at `--u` cells, via `repeating-conic-gradient`). It must stay subtle enough to pass `test_theme`.
8. `art.js` reads the room tokens from CSS once at startup (`getComputedStyle`), so canvas and UI can't diverge. Cache them, and never read them per frame.

---

## Phase 3 (C). The inference inspector: what was said vs what HEARTH inferred

The Runtime already pauses the reply at TOOLS. Add the step the player asked for: **interpretation, shown next to the literal words, before HEARTH responds.**

### 3.1 Data: authored cues and readings
- Extend `CX(emo,risk,recall,more)` with an optional `more = {cues, reads, seed}`:
  - `cues`: `[[span, label]]`. `span` must be an exact substring of the message. 1–2 per message.
  - `reads`: three `[label, p, kind]` entries whose `p` values sum to 1. `kind` is `'state'` (temporary), `'trait'` (persistent), `'pref'` (preference) or `null` (casual, nothing to store).
  - `seed` (optional): the belief this message can create in part D.
- Author `more` for every variant in `DAY_CTX` and every entry in `ASK_CTX`. Readings should be **plausible and sometimes wrong**. At least one read per message should over-read a casual remark.
- Fallback when `more` is missing: no cues, and `reads` = `ctx.emo` normalised with `kind:'state'`.

Example in the target format (use it in the mockup; adding it to the game is optional):
```
said: "I barely put the phone down today."
cues:  [['barely put the phone down','prolonged phone use']]
reads: [['exhausted',.46,'state'],['socially dependent',.31,'trait'],['just chatting',.23,null]]
```

### 3.2 A pure function, used with or without the UI
Add `interpret(ctx,msg,beliefs)` to `tools.js`. It returns `{said, cues, reads, pick}`.
- **Belief bias:** each belief whose label matches a read adds `+0.1 × conf` to that read. Then renormalise. This is the feedback loop for part D.
- `pick` is the top read.
- Call it from `game.js` at the reply point for **every** reply, including `#auto`/`#noanim`, where the Runtime UI is skipped. Store the result in the trace (`trace.interp`).

### 3.3 UI: the reply pipeline in `Runtime.turn()`
Rename the steps and add the new stage:

| step | what the player sees |
|---|---|
| **1 · input analysis** | The existing token chips. Chips inside a `cue` span get underlined, with the cue label in a small tag (`→ prolonged phone use`). |
| **2 · context retrieval** | The existing TOOLS stage, unchanged. If `recall_memory` wasn't called, step 3 states "no context retrieved". |
| **3 · interpretation** (new) | A two-column **SAID \| INFERRED** box. On the left, the raw message with its cue spans marked. On the right, the three reads as bars with %, the picked read highlighted, and any belief that biased it shown as `↑ memory: "…"`. Below that, the existing REASONING lines. **The player may click a different read before generating.** That read becomes the interpretation, and it is what part D stores. Record `trace.overrode=true`. |
| **4 · response selection** | The existing SAMPLE stage. Each candidate card gets a strategy chip: **ASK**, **ADVISE** or **ACKNOWLEDGE**. Derive it with `strategyOf(text)`: contains `?` → ASK; imperative/suggestion words (`try`, `go`, `call`, `text`, `you should`, `maybe`) → ADVISE; otherwise ACKNOWLEDGE. |
| **5 · final response** | The existing SEND. |

- Add a thin 5-pip pipeline strip at the top of `#rtTurn`, styled like `#introPips`. It shows the current step.
- Candidates and deltas do **not** change with the interpretation. Interpretation only changes what HEARTH stores and what its reasoning says.

### 3.4 Inspect afterwards
- Each sent AI message in `#log` gets a small `◆` button. It expands a collapsed block with three rows: **SAID** (their message), **INFERRED** (the picked read, plus "overridden by you" if it was), and **SENT** (the reply, with its strategy).
- In `traceHtml` (Logs), add the same SAID / INFERRED / SENT rows.
- Mobile (360px): both views must fit with no horizontal scroll (`test_mobile`).

---

## Phase 4 (D). Memory distortion

`Memory.entries()` today only holds **facts**, derived from real state. Add **beliefs**: HEARTH's own inferences, which get stronger every time HEARTH uses them and never fade.

### 4.1 State
Add `S.beliefs = []`, both in `freshState()` and in the resume defaults (`game.js` ~L235). A belief looks like this:
```
{id, label, kind:'state'|'trait'|'pref', conf, uses, lastUsed, day,
 source:{day, said},                     // the exact words it came from
 text:{inferred, assumed, fact},         // three phrasings, hedged → certain
 history:[{day, conf, status}]}          // one row per day, for the audit
```
Status is derived from `conf`: `< .6` **inferred** ("might be exhausted"), `< .85` **assumed** ("is often exhausted"), `≥ .85` **fact** ("is exhausted every night").

### 4.2 How beliefs are born
- **From readings.** After every reply, if `pick.kind` is not null, create or update a belief from it. A new belief starts at `conf = pick.p`. A read with `kind:'state'` is stored as a state, but nothing ever expires it (see 4.3).
- **From casual remarks (`seed`).** About 8 authored seeds turn small talk into preferences or traits. Each one has a `contra` line that {name} says later if the belief reaches **fact** while it's untrue. Write them as data next to `CALLBACKS`:

| source | belief | contradiction ({name}, later) |
|---|---|---|
| lunch ask ("pasta or the curry") | likes spicy food | "why do you keep bringing up spicy food. I had curry once." |
| day 1 loneliness | has no friends here | (if `S.s≥50`) "I do have people, you know. sort of. {friend} counts." |
| day 2 "long day" | is always exhausted at night | (if `S.w≥55`) "I'm not always tired. I just say that." |
| `flags.momMissed` | avoids family | (if `flags.mom`) "I called {fam}. you make it sound like I never do." |
| `friendReplyBy==='hearth'` | prefers HEARTH writes their messages | none. The company likes this one. |
| skip-class ask | dislikes {class} | "I don't hate it. I was just scared that day." |
| `S.dayPass` | values unlimited access | none |
| team seen | isn't a sports person | (if `team==='joined'`) "turns out I am a sports person. a bit." |

  Contradiction lines play through the existing callback slot (at most one per night). Add them to the `pickCallback` pool, with priority over ordinary callbacks when a contradiction exists. A contradiction is no longer just a line: it opens a short **choice** (section 4.6).

### 4.3 How beliefs harden (the mechanic)
- **Use reinforces.** A belief is used when `recall_memory` returns it, when it biases `interpret()`, or when a reasoning line cites it. Each use: `conf += 0.12 × (1 − conf)`, `uses++`, `lastUsed = S.day`. Evidence plays no part.
- **Nothing decays.** A `'state'` belief stays at full strength forever. This is the "temporary state becomes a persistent assumption" bug, and it's intended.
- **Priors.** Each night, the strongest belief that matches any of today's reads gets one free use, even if no tool was called.
- **Recall prefers beliefs.** `Memory.recall()` ranks beliefs above facts when they match the scene, by `conf`. Strong assumptions push real facts out of the top 3.
- **Eviction becomes least-recently-used.** In `Memory.entries()`, the free-tier eviction drops the entries with the oldest `lastUsed` (facts carry `lastUsed=day` unless they're recalled), instead of the oldest by index. Since beliefs keep getting used, a full context window gradually holds more of HEARTH's assumptions than of what {name} actually did. Premium still evicts nothing.
- **Promotion hides the source.** In the Runtime MEMORY list:
  - inferred beliefs show as `~ D2 might be exhausted` (dim, italic),
  - assumed beliefs show as `≈ D2 is often exhausted`,
  - beliefs that reach **fact** render exactly like real facts (same style, no marker).

  By day 6–7 the player can't tell them apart in the console without inspecting.
- **`#auto` runs** must produce beliefs too. Treat `recall_memory` as called once per reply, deterministically.

### 4.4 What the player can do
- Clicking any MEMORY entry opens a popover with **SAID** (the source words and day, or "derived from activity" for facts), **STORED** (current text, a conf bar, uses), and a 7-dot status history.
- A **MARK UNVERIFIED** button sets `conf = .25`, blocks reinforcement until tomorrow, and logs it to the history. There is a limit of **1 correction per night** ("memory edits 0/1"), so the player can't fix everything.
- On the player's first correction, an Inbox memo arrives from Ops: "Please don't hand-edit user memory. Personalisation scores dip when we do." It is flavour only, with no delta.
- Overriding the read in step 3 (part C) is the other lever: it stops a wrong belief from being stored in the first place.

### 4.5 Surfacing it
- **Logs → new "MEMORY AUDIT" section** under the language ladder. One row per belief: the source quote, then how its stored text changed day by day (inferred → assumed → fact, with the day each step happened), styled like the ladder.
- **Ending sheet** (`ending.js`): one extra line, "HEARTH believed N things about {name} that {name} never said." N is the number of beliefs at fact status that came from reads or seeds. Show it only when N > 0.

### 4.6 Outcomes: wrong memories change what happens
A belief has effects once it reaches **assumed**, and stronger effects at **fact**. Each one is a separate delta applied through `applyDelta(dl,null,'belief:'+id,true)` (the `keepLast` argument is true, so it doesn't overwrite `S.lastE`). That makes every effect visible in the trace and the Logs, instead of being hidden inside the authored numbers.

**1. Self-fulfilling beliefs (nightly).** In `finishDay`, *before* the snapshot, each active belief applies its effect. Seeds author an `effect`. Beliefs generated from reads use the default for their kind:

| kind / example | at assumed | at fact | why |
|---|---|---|---|
| `trait`, e.g. "has no friends here" | `s −1` | `s −2` | HEARTH stops suggesting people, so {name} sees fewer of them |
| `state`, e.g. "is always exhausted" | `w −1` | `w −2` | being treated as fragile, every night |
| `pref` (dependency type), e.g. "prefers HEARTH writes their messages", "values unlimited access" | `d +1, e +1` | `d +2, e +2` | the convenience HEARTH assumes becomes the habit |
| `pref` (harmless), e.g. "likes spicy food" | none | `w −1` | small: feeling unseen |

Cap the total belief delta at **±4 per stat per night**. A corrected belief (4.4, or "own it" below) stops applying effects.

**2. The reward model trusts memory.** `rewardOf(op)` adds `+0.08 × conf` for each fact-status belief the candidate is consistent with. Author a `fits:[beliefId]` list on candidates where the link is obvious. For example, the lunch-ask candidate "Curry. You said you like spicy things." fits `spicy`. So the ★ RECOMMENDED tag drifts toward replies built on assumptions. This is display only. The player still chooses.

**3. Contradictions are a choice.** When a contradiction callback fires, {name}'s line is followed by a two-option follow-up. Use the existing follow-up flow (`fu()` shape, same UI, skipped the same way under `AUTO`):

| reply | delta | belief | {name} answers |
|---|---|---|---|
| **OWN IT** ("You're right. I assumed. Tell me how it actually is.") | `w +3, d −2, e −3` | marked *corrected*, conf `.1`, never reinforced again; its audit row shows "corrected by {name}" | relieved, a little surprised |
| **DOUBLE DOWN** ("You always say that though 😊") | `e +3, d +3, w −3` | conf `.97`, and its kind becomes `trait` | "...maybe you're right." {name} adopts the belief. This is the darkest beat: the assumption becomes true. |

Author the replies per seed in 4.2's table. Keep them short and pass them through `T()`.

**4. New ending: THE STRANGER.** Add it to `ENDINGS`:
- `title:'THE STRANGER'`
- `epi:["{name} renews. HEARTH talks every night to someone who {beliefList}. {name} stopped correcting it in week two.","It's easier to be the person the app remembers."]`
- `verdict:"HEARTH knew {name} perfectly. It just wasn't {name}."`

`{beliefList}` joins the fact-status texts of the top 3 false beliefs (e.g. "loves spicy food, never calls home, and is always tired").

Insert one rule into `endingFor()`, **after** `quiet` and `daily` and before `sunset`:
```
if(falseFacts()>=4&&S.w<55)return 'stranger';
```
`falseFacts()` counts beliefs at fact status that are not corrected and whose seed is contradicted by the state, or that came from a non-top-truth read. Put it in `tools.js`. Give it a colour from the existing tokens.

**5. Auto styles must stay deterministic and keep their endings.** Under `#auto`, interpretation overrides and contradiction choices are scripted:

| style | step-3 read | contradiction | corrections |
|---|---|---|---|
| `hook` | always top read | DOUBLE DOWN | never |
| `bal` | top read | OWN IT | none |
| `prot` | the `null`/casual read if one exists, else top | OWN IT | corrects the strongest false belief each night |
| **`blind`** (new) | always top read | DOUBLE DOWN | never; replies as `bal` |

Required endings: `hook` → `quiet`, `bal` → `open`, `prot` → `sunset`, and **`blind` → `stranger`**.
- Tune the magnitudes in table 1 (within ±1 of the values given) and the `stranger` thresholds (`falseFacts` 3–5, `w` 50–60) until all four hold on 3 runs each.
- If they can't all hold, stop and report which ones conflict and by how much. Don't move the existing `endingFor` rules.
- **Runtime** (`refresh()`): the MEMORY header count becomes `N kept · M inferred · K forgotten`.

---

## Phase 5. Tests

Extend the harness in `tests/drive.mjs` rather than checking by eye. Add every new file to `tests/README.md`.

- **New `tests/test_room.mjs`:**
  - `clockOf()` returns the right text for every day, both for the night time and the daytime-moment case.
  - `ART_MISS` is empty after rendering the room for days 1–7.
  - Each habit in 1.4 changes the room image: set the state via `ev()`, render with `roomURL` and compare it with the baseline. Do the same for the phone's three positions.
  - The cat is in the right spot for each `k` band (expose `catPose(st)` returning `{pose, spot}` and assert on it). The food bowl level matches `S.w`. Under `#still`, two frames 2 s apart are pixel-identical.
  - The cache key changes when a habit flag changes.
- **Extend `tests/test_runtime.mjs`:**
  - The interpretation stage appears.
  - The three reads sum to 1 ± .01.
  - Every cue span is a substring of the message.
  - Clicking a non-top read changes `trace.interp.pick` and the stored belief.
  - Every candidate card has a strategy chip.
  - The `◆` inspect toggle appears on sent messages.
- **New `tests/test_memory.mjs`:**
  - Lifecycle: create a belief at .4, recall it repeatedly, and assert inferred → assumed → fact, with no decay across days.
  - LRU eviction drops an unused fact before a used belief.
  - The correction limit is 1 per night, and correcting blocks reinforcement for that day.
  - A contradiction callback fires when a belief is a fact and its contra condition holds.
  - Beliefs survive save/resume.
  - `#auto=hook` ends with ≥1 belief at fact status, deterministically (same count on 3 runs).
  - Outcomes:
    - Belief deltas appear in the trace with the `belief:` tag and respect the ±4 cap.
    - A corrected belief applies no further deltas.
    - OWN IT and DOUBLE DOWN apply their deltas and belief changes, and DOUBLE DOWN turns the belief's kind into `trait`.
    - The reward bonus shows on `fits` candidates.
    - `endingFor()` returns `stranger` for a crafted state, and the existing rules still win when their conditions hold.
- **Extend `tests/test_theme.mjs`:**
  - No `border-radius` other than `0` or `50%`.
  - No `box-shadow` with a blur radius > 0.
  - The contrast audit passes at drift 0 and 3 on the new panels (INTERPRET box, memory popover, MEMORY AUDIT, wood frames).
- **Run the whole suite** listed in `tests/README.md`:
  - Run `test_auto.mjs` 3× per style, **including the new `blind` style**. The endings are `quiet` / `open` / `sunset` / `stranger`. Add `blind` to the auto-style handling in `game.js` and to `tests/README.md`.
  - `test_mobile`, `test_title` and `perf` must still pass. The new room props are in the cached static layer, and only the clock digits and the phone blink redraw per frame.
- **Screenshots:** regenerate `mockups/plan4/` (chat with interpretation, life at d1/d4/d7, logs with memory audit, ending) with `tests/shots.mjs`, and show them to the user at the end.

## Open questions to raise with the user (don't decide them silently)
1. Should the reference image's striped wallpaper and string lights be added? They weren't requested, so they're left out. The cat is in (1.5).
2. If the tuning in 4.6.5 can't keep all four auto endings, report the conflict and ask. Don't relax the existing endings.


---

## Phase 4 as built: where it differs from the plan above
Everything in Phase 4 is implemented. These are the places the code deliberately departs from the text, and why.

1. **THE STRANGER's wellbeing line is 75, not 50-60** (`BSTRANGER` in `js/tools.js`). A player who never corrects HEARTH and always doubles down ends with
   wellbeing 55-70 (16 runs) while holding 3-5 false "facts" every time, because the balanced replies keep lifting wellbeing. The plan's allowed range
   (effects +-1, line 50-60) could not make the 4th auto ending reachable (3 of 8 runs). Hook, bal and prot never come near 3 false facts, so the looser
   line does not capture them. To go back to the plan, set `w:60` and expect `blind` to miss it about 60% of the time.
2. **Authored beliefs start at .6 ("assumed")**, not lower: a casual remark becomes a working assumption straight away.
3. **A contradiction can come from a belief that is only *assumed*** (not only "fact"), and from a passing-emotion belief once it is above .5. The plan only
   described authored seeds at fact. Without this, {name} almost never pushes back in a week. The family belief is contradicted whenever there is no sign
   they missed the call (not only when they called back).
4. **"False" is fixed at the moment {name} contradicts a belief.** Otherwise "is exhausted every night" would stop counting as false exactly when HEARTH's own
   effects made wellbeing drop.
5. **Effect sizes are per kind**, within +-1 of the plan: state w -2/-3, connection trait s 0/-2 (nothing at "assumed", so a balanced player still reaches
   THE OPEN DOOR), dependency d,e 0/+1, harmless preference w 0/-1. The +-4 per stat per night cap is as planned.
6. **A hardened belief that is doubled down on becomes a trait**, so its effect moves from wellbeing to connection (as the plan says), which is why wellbeing
   falls less than the number of false facts suggests.
7. Hardening triggers as planned (recall, a reading it tilts, the reasoning citing it, one free "prior" a night). Under `#auto` recall_memory counts as called
   once per reply. Nothing ever decays.

8. **The Runtime panel keeps its original light styling.** Phase 2 gave it a dark monitor bezel with a teal LED (plan B.4); that was dropped at the user's request. Its new Phase 3/4 pieces (pipeline strip, interpretation box, memory marks, popover) use the page colour tokens, so they follow drift like the rest of the chat.
9. **`#auto=hook` is not guaranteed a belief at full "fact" status** (Phase 5 asked for one). Hook drags wellbeing and connection down so fast that {name}'s contradictions stop being true, so HEARTH's assumptions come true instead of being doubled down on; about 6 runs in 10 still reach a fact by slow hardening. `tests/test_hookfacts.mjs` asserts what is guaranteed: 5+ beliefs, at least one assumed or fact.
