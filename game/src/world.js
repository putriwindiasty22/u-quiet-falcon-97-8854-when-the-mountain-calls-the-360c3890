// world.js — generating the seeded pass: nine connected regions, one quest,
// gear placed before the danger it gates, and the changed pass you backtrack
// through once the quest is done. Generation is pure: seed in, mountain out.

import { MAP_W, MAP_H, REGIONS, GEAR, GEAR_ORDER, QUESTS, BEASTS } from './data.js';
import { makeRng } from './random.js';

const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const SOLID = new Set(['#', 'T']);
export const tileAt = (region, x, y) => (inBounds(x, y) ? region.tiles[y][x] : '#');
export const walkable = (region, x, y) => inBounds(x, y) && !SOLID.has(tileAt(region, x, y));

/** Scatter `count` tiles of `glyph` in soft clusters over open ground. */
function scatter(rng, tiles, glyph, count) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 40) {
    let x = rng.int(2, MAP_W - 3), y = rng.int(2, MAP_H - 3);
    const blob = rng.int(2, 6);
    for (let i = 0; i < blob && placed < count; i++) {
      if (tiles[y][x] === '.' || tiles[y][x] === ',') { tiles[y][x] = glyph; placed++; }
      x = Math.max(1, Math.min(MAP_W - 2, x + rng.int(-1, 1)));
      y = Math.max(1, Math.min(MAP_H - 2, y + rng.int(-1, 1)));
    }
  }
}

/** Carve a guaranteed walking route between two points (a drunkard's L), so
 *  gates always connect however the scatter fell. Hazards stay; walls go. */
function carve(tiles, x0, y0, x1, y1, rng) {
  let x = x0, y = y0, guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 400) {
    if (SOLID.has(tiles[y][x])) tiles[y][x] = '.';
    if (x !== x1 && (y === y1 || rng.chance(0.62))) x += Math.sign(x1 - x);
    else y += Math.sign(y1 - y);
  }
  if (SOLID.has(tiles[y][x])) tiles[y][x] = '.';
}

/** A random open tile away from the gates, for gear, beasts and the shrine. */
function openSpot(rng, region, taken, minGateDist = 5) {
  for (let tries = 0; tries < 300; tries++) {
    const x = rng.int(2, MAP_W - 3), y = rng.int(2, MAP_H - 3);
    if (!walkable(region, x, y) || taken.has(key(x, y))) continue;
    if (Math.abs(x - region.west.x) + Math.abs(y - region.west.y) < minGateDist) continue;
    if (region.east && Math.abs(x - region.east.x) + Math.abs(y - region.east.y) < 3) continue;
    taken.add(key(x, y));
    return { x, y };
  }
  return { x: MAP_W >> 1, y: MAP_H >> 1 };
}

function genRegion(rng, index, questKind) {
  const spec = REGIONS[index];
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) {
      const edge = x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1;
      row.push(edge ? '#' : (rng.chance(0.16) ? ',' : '.'));
    }
    tiles.push(row);
  }
  scatter(rng, tiles, '#', Math.round(spec.rock * 1.7));
  scatter(rng, tiles, 'T', Math.round(spec.pines * 1.5));
  scatter(rng, tiles, '~', spec.ice);
  scatter(rng, tiles, '^', spec.scree);
  scatter(rng, tiles, '*', spec.thorn);
  scatter(rng, tiles, '"', 14);

  const westY = rng.int(4, MAP_H - 5);
  const eastY = rng.int(4, MAP_H - 5);
  const region = {
    index, name: spec.name, sub: spec.sub, dark: spec.dark, tiles,
    west: { x: 1, y: westY },
    east: index < 8 ? { x: MAP_W - 2, y: eastY } : null,
    items: [], beasts: [], visited: false, changed: false,
  };
  tiles[westY][1] = index === 0 ? 'H' : '<';
  tiles[westY][0] = '#';
  if (region.east) tiles[eastY][MAP_W - 2] = '>';
  carve(tiles, 1, westY, MAP_W - 2, region.east ? eastY : MAP_H >> 1, rng);
  tiles[westY][1] = index === 0 ? 'H' : '<';
  if (region.east) tiles[eastY][MAP_W - 2] = '>';

  const taken = new Set([key(1, westY)]);
  // Gear always lands in its home region, before the danger it gates.
  for (const id of GEAR_ORDER) {
    if (GEAR[id].region === index + 1) {
      const spot = openSpot(rng, region, taken, 7);
      region.items.push({ kind: 'gear', id, glyph: GEAR[id].glyph, ...spot });
    }
  }
  if (rng.chance(0.75)) region.items.push({ kind: 'ration', glyph: '%', ...openSpot(rng, region, taken) });
  // 's' for a pile of throwing stones — 'o' is reserved for the crack shortcut
  // the changed pass opens, so the two never read as the same thing.
  if (rng.chance(0.7)) region.items.push({ kind: 'stones', glyph: 's', ...openSpot(rng, region, taken) });

  // Ordinary beasts, thicker higher up. Region 1 teaches, region 9 guards.
  const kinds = index === 0 ? ['g'] : index < 3 ? ['g', 'w', 'c'] : index < 6 ? ['g', 'w', 'w', 'c'] : ['g', 'w', 'w', 'g'];
  const count = index === 0 ? 1 : Math.min(2 + Math.floor(index / 2), 5);
  for (let i = 0; i < count; i++) {
    const kind = rng.pick(kinds);
    const spot = openSpot(rng, region, taken, 9);
    region.beasts.push(makeBeast(kind, spot.x, spot.y));
  }

  if (index === 8) {
    const shrine = { x: MAP_W - 5, y: MAP_H >> 1 };
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const t = tiles[shrine.y + dy][shrine.x + dx];
      if (SOLID.has(t)) tiles[shrine.y + dy][shrine.x + dx] = '.';
    }
    carve(tiles, 1, westY, shrine.x, shrine.y, rng);
    tiles[westY][1] = '<';
    region.shrine = shrine;
    if (questKind === 'beast') region.beasts.push(makeBeast('B', shrine.x, shrine.y));
    else {
      region.items.push({ kind: 'quest', glyph: questKind === 'relic' ? 'Ω' : '§', ...shrine });
      region.beasts.push(makeBeast('W', shrine.x - 3, shrine.y));
    }
  }
  return region;
}

export function makeBeast(kind, x, y) {
  const spec = BEASTS[kind];
  return { kind, name: spec.name, x, y, hp: spec.hp, maxHp: spec.hp, dmg: spec.dmg,
           intent: null, stunned: 0, blind: 0, awake: false, fled: false };
}

/** Build the whole run from a seed: quest, clue, nine regions, the climber. */
export function generateRun(seed) {
  const rng = makeRng(seed);
  const questKind = rng.pick(Object.keys(QUESTS));
  const regions = REGIONS.map((_, i) => genRegion(rng, i, questKind));
  regions[0].visited = true;
  return {
    seed, rng, questKind, quest: QUESTS[questKind], regions,
    regionIndex: 0, turn: 0, phase: 'play', outcome: null,
    questDone: false, passChanged: false, wind: 0,
    player: {
      x: 3, y: regions[0].west.y, hp: 20, maxHp: 20,
      gear: new Set(), stones: 3, rations: 2,
      braced: false, flareCd: 0, tollCd: 0, kills: 0, visitedCount: 1,
    },
    log: [
      `Seed ${seed}. ${QUESTS[questKind].title}.`,
      'A true clue is carved on the trailhead sign — read it in the panel.',
      'Climb east through 9 regions. Come home west when it is done.',
    ],
  };
}

/** The return journey: once the quest is done the mountain rearranges itself.
 *  Meltwater floods low paths, an avalanche drops rubble, a crack opens a
 *  shortcut, and storm wargs move into regions you already cleared. Gates and
 *  a walking route home are always preserved — changed, never sealed. */
export function changeThePass(run) {
  if (run.passChanged) return;
  run.passChanged = true;
  const rng = run.rng;
  for (const region of run.regions) {
    region.changed = true;
    const tiles = region.tiles;
    // Flood: meltwater spreads from existing ice, else pools on low path.
    let flooded = 0;
    for (let y = 1; y < MAP_H - 1 && flooded < 16; y++) {
      for (let x = 1; x < MAP_W - 1 && flooded < 16; x++) {
        if (tiles[y][x] === '.' && rng.chance(0.05)) { tiles[y][x] = '~'; flooded++; }
      }
    }
    scatter(rng, tiles, ':', 12);          // avalanche rubble
    scatter(rng, tiles, '*', 4);           // thorns pushed through the path
    // A crack shortcut: knock a short tunnel through rock.
    const cx = rng.int(8, MAP_W - 12), cy = rng.int(3, MAP_H - 4);
    for (let dx = 0; dx < 5; dx++) tiles[cy][cx + dx] = 'o';
    // Keep the way home walkable, whatever fell.
    const east = region.east ?? region.shrine ?? { x: MAP_W - 2, y: MAP_H >> 1 };
    carve(tiles, region.west.x, region.west.y, east.x, east.y, rng);
    tiles[region.west.y][region.west.x] = region.index === 0 ? 'H' : '<';
    if (region.east) tiles[region.east.y][region.east.x] = '>';
    // Storm wargs den in cleared regions on the way back.
    if ([2, 4, 6].includes(region.index) && !region.beasts.some((b) => b.hp > 0)) {
      const taken = new Set();
      const spot = openSpot(rng, region, taken, 8);
      const warg = makeBeast('w', spot.x, spot.y);
      warg.name = 'storm warg'; warg.hp = warg.maxHp = 9; warg.dmg = 3;
      region.beasts.push(warg);
    }
  }
}
