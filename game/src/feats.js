// feats.js — GLASSWATER's 18 feats (medals): the long game behind the 7-day season.
// Each feat is a pure test over the season stats object main.js maintains.

export const FEATS = [
  { id: 'first-cast',    name: 'First Cast',        icon: '🎣', blurb: 'Cast once',                    test: (s) => s.casts >= 1 },
  { id: 'first-catch',   name: 'First Catch',       icon: '🐟', blurb: 'Land any fish',                test: (s) => s.caught >= 1 },
  { id: 'kind-hand',     name: 'Kind Hand',         icon: '🌱', blurb: 'Release 5 fish',               test: (s) => s.released >= 5 },
  { id: 'lake-keeper',   name: 'Lake Keeper',       icon: '🌿', blurb: 'Release 25 fish',              test: (s) => s.released >= 25 },
  { id: 'full-bloom',    name: 'Full Bloom',        icon: '🌸', blurb: 'Reach fertility ×3.0',         test: (s) => s.bestFertility >= 2.99 },
  { id: 'half-bloom',    name: 'Half Bloom',        icon: '🍃', blurb: 'Reach fertility ×2.0',         test: (s) => s.bestFertility >= 2.0 },
  { id: 'perfect-hook',  name: 'Perfect Hook',      icon: '⚡', blurb: 'Hook 5 bites perfectly',       test: (s) => s.perfectHooks >= 5 },
  { id: 'no-snap',       name: 'Unbroken',          icon: '🧵', blurb: 'Land 10 fish, snap no line',   test: (s) => s.caught >= 10 && s.snaps === 0 },
  { id: 'rare-find',     name: 'Rare Find',         icon: '💎', blurb: 'Land a Rare fish',             test: (s) => s.bestTier >= 2 },
  { id: 'epic-find',     name: 'Epic Find',         icon: '👑', blurb: 'Land an Epic fish',            test: (s) => s.bestTier >= 3 },
  { id: 'legend',        name: 'Legend Touched',    icon: '✨', blurb: 'Land a Legendary boss',        test: (s) => s.bestTier >= 4 },
  { id: 'heavyweight',   name: 'Heavyweight',       icon: '🏋', blurb: 'Land a fish over 10 kg',       test: (s) => s.heaviestKg >= 10 },
  { id: 'trophy-wall',   name: 'Trophy Wall',       icon: '🏆', blurb: 'Land 3 trophy fish',           test: (s) => s.trophies >= 3 },
  { id: 'rich-day',      name: 'Rich Day',          icon: '🪙', blurb: 'Earn 500c in one day',         test: (s) => s.bestDayEarned >= 500 },
  { id: 'contract-pro',  name: 'Contract Pro',      icon: '📜', blurb: 'Meet 4 daily contracts',       test: (s) => s.contractsMet >= 4 },
  { id: 'five-waters',   name: 'Five Waters',       icon: '🗺', blurb: 'Fish all 5 waters',            test: (s) => s.watersFished >= 5 },
  { id: 'collector',     name: 'Collector',         icon: '📖', blurb: 'Log 20 different species',      test: (s) => s.speciesLogged >= 20 },
  { id: 'season-hero',   name: 'Season Hero',       icon: '🌅', blurb: 'Win the 7-day season',         test: (s) => s.seasonWon === true },
];

// Returns feats newly earned since the last check; main.js toasts them and the logbook lists all 18.
export function checkFeats(stats, earnedIds) {
  const fresh = [];
  for (const feat of FEATS) {
    if (!earnedIds.has(feat.id) && feat.test(stats)) { earnedIds.add(feat.id); fresh.push(feat); }
  }
  return fresh;
}
export const featById = (id) => FEATS.find((f) => f.id === id);
