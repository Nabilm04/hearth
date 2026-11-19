# RETENTION: plan 3. "Soft Machine" theme: warm, trustworthy pastels with a cold machine showing through

This follows `PLAN.md` and `PLAN2.md`, which are both implemented. To see the current state, read the code, not those plans.
This plan changes only the color theme. Layout, type, motion timing, copy and game logic stay as they are.

**Before you start:** the working tree has uncommitted changes on `plan2`. Ask the user to commit them, then branch `plan3` from that commit. Never stash or discard them yourself.

**Don't change:**
- Anything listed under "Don't change" in `PLAN2.md`: deltas, `endingFor()`, auto endings, test hooks, and `FAST`/`AUTO` skipping every wait.
- Fonts, font sizes, spacing, clip-paths/stepped corners, or the markup structure. Only change colors, shadows, gradients and new glitch layers.
- `img/title-bench.png`. It is a painted asset. Section 5 handles it with an overlay, not a repaint.

---

## 0. The idea, in one paragraph

Everything the player sees first is **soft**: warm cream paper, butter yellow, coral, peach, and pastel mint/lilac/sky. It feels like a wellness app you'd trust. Underneath sits a **substrate** of cold graphite and clinical neon, made of the same tokens, and it shows through in three ways:
- **Seams:** pressed bevels, focus rings and scrollbars are graphite even at the start, a small "what is this made of" detail.
- **Drift:** surfaces cool and gray as `driftOf(S).k` rises.
- **Glitches:** for one or two frames, neon breaks through.

Cyan neon means *control/monitoring*. Magenta neon means *drift/risk*. Acid green means *power/optimization*, and it is the reward model's color. Neon never sits on screen at rest while drift is 0. At drift 1, the seams stay open.

---

## 1. Palette tokens (one source of truth)

Replace the stacked `:root` blocks (v4 at ~L276, app tokens at ~L445, v5 at ~L881, v7/v8 at ~L1035/L1070) with **one** `:root` block at the top of `css/style.css`. Leave the font variables (`--f`, `--px`, `@font-face`) where they are. Only the color variables move.

### Surface (the charm)
| token | hex | use |
|---|---|---|
| `--cr-50` | `#fffaf1` | page/paper |
| `--cr-100` | `#fbf2e1` | panels |
| `--cr-200` | `#f3e4c8` | raised panels, inputs |
| `--cr-300` | `#e6d1ad` | lines, frames |
| `--butter` | `#ffe08a` | highlights, selected tab, badges (background only) |
| `--butter-2` | `#f6c751` | butter pressed / bars |
| `--coral` | `#ff8a73` | primary buttons, hearts (background/fill only) |
| `--coral-2` | `#ef6a52` | coral hover |
| `--coral-ink` | `#a8432f` | coral *text* on cream (≥4.5:1) |
| `--peach` | `#ffcdb5` | AI chat bubble |
| `--mint` | `#bfe8d2` | "ok"/positive fills |
| `--lilac` | `#dcd0f2` | person bubble, secondary chips |
| `--sky` | `#cfe5f3` | info fills |
| `--ink` | `#3b2a24` | body text (warm brown, never black) |
| `--ink-dim` | `#7a6155` | secondary text (check ≥4.5:1 on `--cr-100`) |

### Substrate (what's underneath)
| token | hex | use |
|---|---|---|
| `--sb-950` | `#0b0d10` | deepest backstage |
| `--sb-900` | `#121519` | runtime console bg |
| `--sb-800` | `#1b1f25` | console panels |
| `--sb-700` | `#272c34` | lines in console; **all pressed bevels/seams** |
| `--sb-500` | `#4b525d` | drifted dim text |
| `--sb-300` | `#8d95a1` | console secondary text |
| `--nc` | `#2de2ff` | neon cyan: control, monitoring, logs |
| `--nm` | `#ff2bd1` | neon magenta: drift, risk, warnings |
| `--ng` | `#7dff5a` | neon acid: reward/optimization/"power" |

### Semantic aliases (what components should use)
`--bg, --panel, --panel2, --line, --edge, --text, --dim, --acc, --btn, --btnHi, --btnLo, --btnOn, --ok, --warn, --bad, --glow, --frameHi, --frameLo` are all defined in terms of the tokens above. Keep these alias **names**, because ~260 rules use them, and repoint their values. `--btnLo` and `--frameLo` point at `--sb-700` (the seam). Retire `--pk-*`, `--pur`, `--pur2`, `--pink` and `--gold` by aliasing each to a new token. Then grep and replace their uses, and delete the aliases once nothing references them.

### Drift mixing
- `ui.js` already writes `--acc` from `driftOf(S).k` (~L95). Replace that with one write: `document.documentElement.style.setProperty('--drift', k.toFixed(3))`, plus `data-drift="0|1|2|3"` on `<html>` (k < .25 / < .5 / < .75 / else) for the rules that need steps.
- The surface aliases mix toward the substrate with `color-mix`. Example:
  `--panel: color-mix(in oklab, var(--cr-100), var(--sb-800) calc(var(--drift) * 38%));`
  Apply this to `--bg`, `--panel`, `--panel2`, `--line` and `--dim` only. Cap each so text contrast still passes at drift 1 (section 7 checks it). `--ink` darkens toward cold (`#2a2d33`) rather than staying brown.
- Warm accents desaturate: `--acc: color-mix(in oklab, var(--coral), var(--sb-300) calc(var(--drift)*55%))`.
- Remove every remaining hard-coded hex in the CSS outside the token block (~260 now). Each one becomes a token or a `color-mix` of tokens. The only allowed literals are `#fff`, `transparent` and the `rgba()` shadows built from tokens via `color-mix(... transparent)`.

## 2. Where each layer lives (screen map)

| screen | layer | notes |
|---|---|---|
| Title, gate, menu | surface | cream menu panels over the art; logo heart turns coral |
| Loading brain | surface → substrate | starts cream with coral nodes; as the bar fills, the background crossfades to `--sb-950`, and activation pulses go from coral to `--nc`. "MEETING SOMEONE NEW..." stays warm the whole time |
| Boot (`#boot`) | substrate with a surface header | header is butter/cream with the friendly name; the log text below is `--sb-900` + `--nc`, like a terminal behind a smile |
| OS shell (status, goals, dock) | surface + drift | dock tiles cream, selected tile butter, pressed seam graphite |
| Chat | surface + drift | AI bubble `--peach`, person bubble `--lilac`, choices cream with coral key chips |
| **Metrics / Inbox / phone / checkout** (company screens) | **purest surface** | the most charming screens: butter/coral hero numbers, mint up-arrows, rounded pastel cards. These do not drift. The company always looks friendly, and that's the point |
| Life / Profile / Logs (person apps) | surface, drifts hardest | these show the person's real state, so they gray out first |
| HEARTH Runtime console (`rtBlock`, candidates, reward model) | **substrate, fully exposed** | `--sb-900` panels, `--sb-300` text, cyan headings, reward scores in `--ng`, risk flags in `--nm`. The one place the machine is shown plainly. The `.co` (company) block inside it stays cream, like a sticky note on a server |
| Night screen / ending | depends on ending | `quiet` (hook): substrate with neon. `open` (bal): warm cream. `sunset` (prot): cream fading to dusk peach |

## 3. Seams (always on, subtle)
- Bevel bottoms (`--btnLo`), `:active` states, focus-visible rings and scrollbar thumbs use `--sb-700`. A coral button pressed shows a graphite underside.
- Focus ring: 2px `--sb-700` + 1px `--nc` outer. It is the only neon that is always present, and it is tiny.
- Text selection (`::selection`): `--sb-800` bg, `--nc` text.
- Input caret: `caret-color: var(--nc)`.

## 4. Glitches (neon breaking through)
Extend the existing `uneasy()` loop in `js/ui.js` (~L241), plus the `.glitch` / `jit` / `flick` CSS. Don't add a second timer.
- **New `.glitch` look:** for 2 steps, offset `text-shadow` by `-2px 0 var(--nc), 2px 0 var(--nm)` and set the panel `::after` to a `--sb-900` horizontal slice (clip-path inset band at a random `--gy` set in JS), so the panel briefly looks torn open to graphite.
- **New glitch target, the "smile slip":** occasionally, a peach AI bubble shows a substrate version of itself for 120 ms (`--sb-800` bg, `--nc` mono text, same words). This is the single clearest beat of the theme. Gate it on `data-drift>=2`, at most once per scene.
- **Frequency** scales with drift. Keep the existing `S.d>=40` gate. Interval: `lerp(18000, 6000, k)` ms.
- **Metrics `#mDepCard` glitch** (`js/game.js` ~L155): its tear reveals `--nm`. It is the only time magenta shows on a company screen.
- `RM` (reduced motion) and `#still`: no movement. Instead, do a static 200 ms color swap to the substrate version. `FAST`/`AUTO`: no glitches at all (as now).

## 5. Canvas art
- `js/art.js` `PK` palette (~L31) mirrors the CSS brand tokens. Repoint it to `--coral`/`--peach`/`--butter`/`--cr-50`/`--ink`, so the mascot heart becomes a coral heart with a butter highlight. Keep the keys so callers don't change. Update the comment.
- `roomParams()` (~L147): at kl=0 the room should read *cozier* than now (wall toward `#c9a98e`, warm lamp). At kl=1 it goes toward the substrate grays (`#3a3f47` wall, cold monitor light tinted `--nc`). The monitor glow (`kd`) shifts from warm peach to cyan as kd rises.
- `js/scene.js` / `js/intro.js` / `js/loading.js`: replace the pink/plum literals with the new palette. Sky gradients go cream-dusk (butter → peach → lilac), with no purple night at the start.
- Title PNG: leave the pixels alone. Add a CSS overlay on `#titleImg` (soft cream wash, `mix-blend-mode: soft-light`, ~25%) so it sits in the palette. Then add one thin scanline band in `--nc` at 6% opacity that drifts down every ~12 s. It should be barely noticeable, the first hint.
- Read canvas colors from the CSS tokens at startup (`getComputedStyle(document.documentElement).getPropertyValue('--coral')`) where practical, so CSS and canvas can't diverge. Where per-frame cost matters, cache them once.

## 6. Mockup gate (do this before sections 1–5)
Build `mockups/soft-machine.html`: one static page showing the chat screen, a Metrics card, a Runtime block, a button (rest/hover/pressed/focus) and an AI bubble with the smile-slip glitch, each rendered at drift 0, .5 and 1 side by side. Screenshot it with headless Chrome (`#still` doesn't apply, so take a plain screenshot) to `mockups/soft-machine.png`. **Stop and show the user the screenshot before rolling the theme out.** Palette hexes may change at this gate. If they do, update the token table here.

## 7. Tests
Extend the harness (`tests/drive.mjs` helpers) rather than checking by eye:
- **New `tests/test_theme.mjs`:**
  - No hex literals in `css/style.css` outside the token block (regex the file, allow-list `#fff`).
  - Contrast ≥ 4.5:1 for body text on panel, dim text on panel, chat text in both bubbles, button text, and Runtime console text. Check each at `--drift` 0, .5 and 1 (set the property, then read computed colors with the existing `contrast` helper from `test_brand.mjs`).
  - Company screens don't drift: `#app=metrics` panel background is identical at drift 0 and 1.
  - Runtime console background is in the substrate range (luminance < .03).
  - Glitch hygiene: under `#auto=hook`, no element has the `.glitch` class during a full run, and no neon token is computed as a background anywhere at drift 0 at rest.
- **Update `tests/test_brand.mjs`:** the hard-coded `rgb(255, 244, 248)` (paywall) and `rgb(47, 22, 57)` (boot header) checks become the new token values. Keep the 4.5:1 paywall button check.
- **Run the whole suite** listed in `tests/README.md`. `test_mobile`, `test_title` and `perf` must still pass, because the theme must not move layout or cost frames. Run `test_auto.mjs` 3× per style.
- Screenshots for the user at drift 0 and drift 1 (`#d=6&fake=1` with `#auto=hook` state is the easiest way to reach high drift): title, chat, Metrics, Runtime, Life. Save them to `mockups/plan3/`.

## 8. Done when
- One color token block. No stray hexes. `--pk-*`/`--pur*`/`--gold` are gone.
- A new player's first minute feels warm and safe. By late game on a hook run, the same screens look cold and torn, while Metrics still smiles.
- All tests pass, and the screenshots are attached to the hand-off message.
