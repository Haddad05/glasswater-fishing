# GLASSWATER — design & judging strategy

Bounty: make.fun "Make the best fishing game" (`best-fishing-game-20261213-1200`),
$100, 50 paid places, free entry (verified: `entryFeeUsd` null, RULES.txt has no
entry fee). Built after the 2026-12-13T12:00Z opening; deadline 2026-12-14T12:00Z.

## Formula applied (selective-sniper playbook)

1. **Branded name + strong theme** — GLASSWATER: a mountain lake so clear the
   cross-section shows sky, peaks, boat and the whole underwater world at once.
   Deliberately avoids lantern/duskline themes competitors already use.
2. **One signature mechanic** — RELEASE OR REEL: releasing a fish raises lake
   fertility ×1.0→×3.0 (bigger/rarer/richer next catches, visible in the lake
   itself); keeping banks coins but fertility falls. Every catch is bank-it-or-grow-it.
3. **Concrete depth in the title** — 36 species, 5 waters, 12 lures, 8 rigs,
   18 feats, 7-day season. All counts verified by importing the data modules.
4. **Visual ambition** — dawn→dusk palette by the clock, layered snow peaks,
   god rays, sun glitter, weather (rain/mist/wind), procedural per-species fish,
   fertility made visible (plant growth, blooms, bubbles).
5. **Complete loop** — menu/waters → cast (charge+aim) → jig → bite timing →
   tension fight (6 styles, line can snap) → release/keep decision → logbook/shop
   → day summary (contract verdict) → 7-day season win/lose → score → replay.

## Judge criteria mapping

1. *Complete fishing game in screenshots* — cover: water cross-section, line to a
   leaping legendary, "Caught 7 today", fertility ×2.4, tension meter, contract.
   Shot 2: trophy catch + release/keep card. Shot 3: logbook "DAY 3 WORTH 238c" (contract 238/240c on the cover)
   + shop. Shot 4: waters menu with 5 waters and bosses.
2. *Fun and depth* — spots/times matter (depth bands, dawn/day/dusk feeders,
   weather), gear changes the cast (lure depth/appetite, rig power/line/reel),
   fights must be read (surge easing, sweet-zone tension, jumper slack risk).
3. *Feel and polish* — "!" bite with splash and plip, perfect-hook window,
   bending rod, red-lining tension, splash/bubble particles, procedural audio.
4. *Look and originality* — original names/art/sounds; fish drawn from species
   body plans; HUD pills keep the water clear.
5. *Structure* — one job per file, named for it (species/waters/tackle/fight/
   fishart/render/logbook/feats/audio/ui/util/main).

## Verification done

- `?autotest=1&seed=7` blind bot plays the full loop (cast→bite→hook→fight→
  release/keep→shop→day end→season end): **PASS** (see revision report for the
  exact run), meeting only a minority of contracts.
- `?autotest=smart&seed=7` deliberate bot (release first 3 catches daily, then
  keep; tackle ladder; best unlocked water): **PASS with ≥5/7 contracts and
  the season won** — PASS also requires both. Across seeds 1/3/7/42/99 the
  smart bot met 5–7/7 contracts in the calibration runs.
- Contract curve softened in revision round 2: 110/160/240/340/460/580/700c
  with 2/2/3/3/3/3/3 releases (was up to 2,100c + 6 releases, unreachable in a
  ~2.5-minute day; human clock rate raised 2.8→5.6 game-min/s to match).
  A longer cast now genuinely lifts rare-tier bite weight, as the UI hint
  always claimed.
- 4 screenshots re-rendered headless from the real game at 1280×720, JPEG
  <256 KiB, contact sheet (cover 768 wide + 3 small) inspected: fertility
  ×2.4, "Caught 7 today", legendary on the line, tension + contract readable.
- Key icons (fertility sprout, coin, tension warning, hook/book/cart/map,
  trophy, lock) are vector-drawn in `ui.js` — no emoji dependency in HUD,
  catch card, logbook/shop, menu or summaries.
- `MAKEFUN_OUTPUT_DIR` dossier run: see revision report (must be refusal-free).
- Vendor `makefun-game.ts` byte-identical to the kit (sha256 checked).

## Known weaknesses / revision candidates

- Earn variance is jackpot-driven (rare/epic fish worth 10–30× a common), so
  contract difficulty swings by seed even for smart play; the curve is set so
  deliberate play usually wins, blind play usually does not.
- Feat icons in the logbook grid are still emoji (decorative; names are in
  toasts). All load-bearing icons are vector shapes.
- Ambient fish are small at contact-sheet size; the hooked legendary and the
  enlarged shallow fish carry the cover.
