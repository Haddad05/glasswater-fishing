# 🌱 GLASSWATER — release it and the lake pays you back

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Haddad05/glasswater-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Haddad05/glasswater-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

**A cross-section mountain-lake fishing game.** Dawn gold on the peaks, a wooden
boat on glass-still water — and the whole underwater world visible beneath the
surface: fish cruising their depth bands, plants swaying, god rays slanting down.

Entry for the make.fun bounty
[Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200).

## The one mechanic: release it, and the lake pays you back

Every fish you land asks one question:

| Choice | Now | Later |
|---|---|---|
| 🪙 **KEEP** | Bank its coin value | Lake fertility falls toward ×1.0 |
| 🌱 **RELEASE** | Earn nothing | Fertility rises toward **×3.0** — bigger, rarer, richer fish |

Fertility is not a hidden number: it is the big green meter over the lake, the
plants grow taller and bloom, bubbles rise faster, ambient fish thicken, and the
rare tiers (and each water's legendary boss) only show themselves to a thriving
lake. Bank it, or grow it — every catch is that decision.

## Content (counted from the code)

- **36 named species** — 10 Common, 9 Uncommon, 8 Rare, 4 Epic, and **5 Legendary
  bosses**, one per water (*Solmere, First Light* … *Aurora, Mother of Glass*).
  Each has a depth band, a feeding time (dawn/day/dusk), a fight style and a
  procedural body plan, so a Sunspangle never looks like a Basalt Sturgeon.
- **5 waters** — Dawnmere Shallows (8 m) to Mirrordeep Basin (16 m) and Aurora
  Tarn, unlocked progressively, each with its own palette and boss.
- **12 lures** that swim different depths and appetites, **8 rod-and-reel rigs**
  that change cast distance, line strength and reel speed — all in the shop.
- **18 feats**, a **7-day season** of daily contracts (earn coins *and* release
  fish — the contract teaches the mechanic), 5 weathers, and a dawn→dusk clock
  that repaints sky and water and changes what is feeding.
- **6 fight styles** — dasher, diver, jumper, bulldog, spinner, steady — read the
  tension meter, ease off on surges, or the line snaps in the red.

## How to play

Hold **SPACE / mouse** to charge the cast, release to throw. Click to jig the
lure; when **“!”** shows, click fast to hook (perfect hooks start in your favour).
**Hold** to reel, **release** when it surges. Then choose: 🌱 release or 🪙 keep.
`Tab` logbook + shop · `Q/E` change lure · `←/→` trim the cast · `M` waters menu ·
`R`/`K` release/keep. Meet at least 5 of 7 daily contracts to win the season.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?autotest=1` plays the whole 7-day loop with a blind alternating bot and
reports PASS/FAIL in the page title; `?autotest=smart` plays deliberately
(release the first 3 catches each day to raise fertility, then keep) and must
meet at least 5 of 7 contracts and win the season to PASS. Screenshots in `screenshots/` are real renders of the game
(`?shot=cover|catch|logbook|menu&seed=7`, see `shots.json`).

## Structure

`game/src/` is split one job per file: `species.js` (36 fish + bite model),
`waters.js` (5 waters, clock, weather, contracts), `tackle.js` (12 lures, 8 rigs,
fertility rules), `fight.js` (bite timing + tension fights), `fishart.js`
(procedural fish), `render.js` (cross-section scene + HUD), `logbook.js`
(release/keep card, logbook/shop, menus, summaries), `feats.js` (18 feats),
`audio.js` (procedural WebAudio), `ui.js`, `util.js`, `main.js` (state + loop).

MIT © 2026 NASRUL HADAD. All art, names and sounds are original and procedural.
