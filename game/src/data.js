// data.js — the mountain's vocabulary: nine regions, five pieces of gear, three
// quests, the beasts of the pass, and every tile glyph. Pure data, no logic, so
// balancing the game means editing this file alone.

export const MAP_W = 40;
export const MAP_H = 23;

/** The nine connected regions, trailhead to summit. `dark` caps sight radius
 *  unless the storm lantern is carried; hazard counts shape each climb. */
export const REGIONS = [
  { name: 'Trailhead Pines',  sub: 'the village bell fades below',   pines: 26, rock: 10, ice: 0,  scree: 0,  thorn: 4,  dark: 0 },
  { name: 'Goat Ledges',      sub: 'hooves have polished the stone', pines: 12, rock: 22, ice: 0,  scree: 6,  thorn: 8,  dark: 0 },
  { name: 'Meltwater Steps',  sub: 'the stream runs under thin ice', pines: 10, rock: 14, ice: 26, scree: 0,  thorn: 4,  dark: 0 },
  { name: 'Lantern Hollow',   sub: 'old shrine lamps, long cold',    pines: 20, rock: 18, ice: 6,  scree: 4,  thorn: 6,  dark: 5 },
  { name: 'Bell Cairns',      sub: 'a cairn for every lost climber', pines: 6,  rock: 26, ice: 8,  scree: 10, thorn: 4,  dark: 6 },
  { name: 'Scree Fields',     sub: 'the slope moves when you do',    pines: 2,  rock: 16, ice: 4,  scree: 34, thorn: 2,  dark: 0 },
  { name: 'The Icefall',      sub: 'a frozen waterfall, still falling', pines: 0, rock: 14, ice: 44, scree: 6, thorn: 0, dark: 6 },
  { name: 'Storm Shoulder',   sub: 'wind with hands',                pines: 0,  rock: 24, ice: 16, scree: 16, thorn: 0,  dark: 0 },
  { name: 'Summit Shrine',    sub: 'the mountain is listening',      pines: 4,  rock: 20, ice: 10, scree: 8,  thorn: 6,  dark: 0 },
];

/** Gear found in the pass. Each piece gates a danger: without it a stretch of
 *  the climb wounds or blinds you; with it, that stretch is a choice. */
export const GEAR = {
  crampons: { glyph: 'k', name: 'Crampons',     region: 2, use: 'ice ~ safe; brace holds vs charges' },
  lantern:  { glyph: '!', name: 'Storm Lantern', region: 3, use: 'full sight in dark; [F] flare blinds' },
  rope:     { glyph: 'r', name: 'Climbing Rope', region: 4, use: 'scree ^ safe, no sliding falls' },
  bell:     { glyph: 'b', name: 'Ward Bell',     region: 5, use: '[G] toll stuns; breaks curse, cows beast' },
  pick:     { glyph: 'p', name: 'Silver Pick',   region: 6, use: 'strike +2; pries relic from ice' },
};
export const GEAR_ORDER = Object.keys(GEAR);

/** Exactly one quest per seed, always at the summit (region 9), always with a
 *  true clue carved at the trailhead naming the place and the gear it needs. */
export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    target: 'the Sun Relic, frozen in the summit shrine',
    needs: 'pick',
    clue: '“The Sun Relic sleeps in ice at the Summit Shrine (region 9). Only a silver pick can pry it free — one was left in the Scree Fields.”',
    done: 'You pry the Sun Relic from the ice. It is warm as a held hand.',
    win: 'The Sun Relic comes home. Bells ring themselves, once, politely.',
  },
  curse: {
    title: 'Break the Hollow Curse',
    target: 'the curse-stone at the Summit Shrine',
    needs: 'bell',
    clue: '“A curse-stone blackens the Summit Shrine (region 9). Ring a ward bell against it — the cairn-keepers left one among the Bell Cairns.”',
    done: 'The ward bell tolls and the curse-stone splits like river ice.',
    win: 'The curse is broken. The pass feels wider on the way down.',
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    target: 'the pass beast lairing at the Summit Shrine',
    needs: 'bell',
    clue: '“Something with too many teeth lairs at the Summit Shrine (region 9). It fears a ward bell’s toll — find one among the Bell Cairns, then face it.”',
    done: 'Bell-shaken and bleeding, the pass beast flees over the far ridge.',
    win: 'The beast is gone. Goats reclaim the ledges by evening.',
  },
};

/** Ordinary beasts. Each has a readable intent, so every fight is a decision:
 *  step out of the lane, brace and counter, knock it into thorns, or spend a
 *  stone / a toll / a flare to change the terms. */
export const BEASTS = {
  g: { name: 'ledge goat',  hp: 7,  dmg: 4, note: 'telegraphs a charge lane — sidestep it into rock or thorns' },
  w: { name: 'pass wolf',   hp: 6,  dmg: 2, note: 'bites harder when a packmate also touches you' },
  c: { name: 'thief crow',  hp: 3,  dmg: 1, note: 'steals a stone or ration, then flees' },
  W: { name: 'stone warden', hp: 14, dmg: 3, note: 'slow, armoured; tolls and flares stagger it' },
  B: { name: 'PASS BEAST',  hp: 22, dmg: 5, note: 'charges like a goat, bites like a wolf; fears the bell' },
};

/** Tile glyphs and what they do to an unprepared climber. */
export const TILES = {
  '#': 'rock wall', 'T': 'pine (cover: beasts hit softer beside it)',
  '.': 'path', ',': 'snow grass', '"': 'tall grass (cover)',
  '~': 'thin ice (slides + wounds without crampons)',
  '^': 'scree (slides + wounds without rope)',
  '*': 'thorn scrub (wounds anything knocked in)',
  ':': 'avalanche rubble', 'o': 'new crack (shortcut the changed pass opened)',
  '<': 'gate back', '>': 'gate onward', 'H': 'home gate',
};
