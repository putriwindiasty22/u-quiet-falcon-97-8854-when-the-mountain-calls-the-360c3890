// shots.js — deterministic screenshot scenes (?shot=cover|encounter|return|end).
// Each scene stages a real run state — same generation, same rules, same
// renderer as play — at a moment worth photographing: the quest panel, an
// ordinary telegraphed encounter, the changed pass, and the run's outcome.

import { makeBeast, changeThePass } from './world.js';
import { log, endRun } from './combat.js';

function clearArea(region, cx, cy, r = 3) {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x > 0 && y > 0 && x < 39 && y < 22 && !'< >H'.includes(region.tiles[y][x])) {
        region.tiles[y][x] = '.';
      }
    }
  }
  region.beasts = region.beasts.filter((b) => Math.abs(b.x - cx) > r + 2 || Math.abs(b.y - cy) > r + 2);
  region.items = region.items.filter((it) => Math.abs(it.x - cx) > r || Math.abs(it.y - cy) > r);
}

function visit(run, upto) {
  run.regions.forEach((r, i) => { r.visited = i <= upto; });
  run.player.visitedCount = upto + 1;
}

function dropCarriedGearItems(run) {
  for (const region of run.regions) {
    region.items = region.items.filter((it) => it.kind !== 'gear' || !run.player.gear.has(it.id));
  }
}

export function stageShot(run, shot) {
  const p = run.player;
  if (shot === 'cover') {
    run.regionIndex = 1; visit(run, 1);
    const region = run.regions[1];
    clearArea(region, 18, 11, 4);
    p.x = 16; p.y = 11; p.hp = 20;
    p.gear = new Set(['crampons']);
    const goat = makeBeast('g', 24, 8); goat.awake = true;
    const crow = makeBeast('c', 12, 6); crow.awake = true;
    region.beasts.push(goat, crow);
    region.tiles[11][22] = '*'; region.tiles[12][22] = '*';
    run.turn = 34;
    run.log = [
      `Seed ${run.seed}. ${run.quest.title}.`,
      'GEAR: Crampons — cross ice ~ safely; brace holds against charges.',
      'Region 2/9 — Goat Ledges: hooves have polished the stone.',
      'A ledge goat watches you. Its charge will be telegraphed — read it, then choose.',
    ];
  } else if (shot === 'encounter') {
    run.regionIndex = 3; visit(run, 3);
    const region = run.regions[3];
    clearArea(region, 19, 11, 5);
    p.x = 21; p.y = 11; p.hp = 14; p.stones = 2; p.rations = 1;
    p.gear = new Set(['crampons', 'lantern', 'rope']);
    const goat = makeBeast('g', 17, 11); goat.awake = true; goat.hp = 5;
    goat.intent = { type: 'charge', dx: 1, dy: 0 };
    const wolf = makeBeast('w', 21, 13); wolf.awake = true;
    region.beasts.push(goat, wolf);
    region.tiles[11][15] = '*'; region.tiles[10][15] = '*'; region.tiles[12][15] = '*';
    region.tiles[13][23] = '"'; region.tiles[13][24] = '"';
    run.turn = 96;
    run.log = [
      'Region 4/9 — Lantern Hollow: old shrine lamps, long cold.',
      'Your storm lantern pushes the dark back.',
      'The ledge goat paws the stone — CHARGE telegraphed. Sidestep, brace [B], stone [T], or knock it aside!',
      'A pass wolf circles below. One ordinary turn, four real answers.',
    ];
  } else if (shot === 'return') {
    p.gear = new Set(['crampons', 'lantern', 'rope', 'bell', 'pick']);
    run.questDone = true;
    changeThePass(run);
    run.regionIndex = 4; visit(run, 8);
    const region = run.regions[4];
    clearArea(region, 18, 11, 3);
    // Re-show the change around the climber: flood, rubble, thorns, crack.
    region.tiles[9][14] = '~'; region.tiles[9][15] = '~'; region.tiles[10][14] = '~';
    region.tiles[13][22] = ':'; region.tiles[13][23] = ':'; region.tiles[12][23] = ':';
    region.tiles[8][21] = '*'; region.tiles[14][15] = '*';
    region.tiles[11][26] = 'o'; region.tiles[11][27] = 'o'; region.tiles[11][28] = 'o';
    p.x = 18; p.y = 11; p.hp = 11; p.stones = 1; p.rations = 1;
    const warg = makeBeast('w', 25, 9);
    warg.name = 'storm warg'; warg.hp = warg.maxHp = 9; warg.dmg = 3; warg.awake = true;
    region.beasts = [warg]; // the changed pass has one new tenant here
    run.turn = 212;
    run.log = [
      run.quest.done,
      'THE PASS HAS CHANGED: flood, avalanche rubble, storm wargs. Get home west.',
      'Region 5/9 — Bell Cairns, changed since you passed: meltwater ~, rubble :, a crack o shortcut.',
      'A storm warg dens where you cleared wolves this morning.',
    ];
  } else if (shot === 'end') {
    p.gear = new Set(['crampons', 'lantern', 'rope', 'bell', 'pick']);
    run.questDone = true;
    changeThePass(run);
    run.regionIndex = 0; visit(run, 8);
    const region = run.regions[0];
    p.x = region.west.x + 1; p.y = region.west.y; p.hp = 9; p.kills = 7;
    run.turn = 248;
    log(run, 'You step through the home gate, quest done.');
    endRun(run, true, run.quest.win);
  }
  dropCarriedGearItems(run);
  return run;
}
