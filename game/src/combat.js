// combat.js — turns and tactical choices. Every ordinary beast telegraphs its
// intent one turn ahead (a goat's charge lane is drawn on the map), so the
// player always chooses: sidestep the lane, brace and counter, strike it into
// thorns, spend a stone, flare the lantern, toll the bell — or run for a gate.

import { GEAR } from './data.js';
import { tileAt, walkable, changeThePass } from './world.js';

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const regionOf = (run) => run.regions[run.regionIndex];
export const livingBeasts = (run) => regionOf(run).beasts.filter((b) => b.hp > 0 && !b.fled);
export const beastAt = (run, x, y) => livingBeasts(run).find((b) => b.x === x && b.y === y);

export function log(run, text) {
  run.log.push(text);
  if (run.log.length > 40) run.log.splice(0, run.log.length - 40);
}

function hurtPlayer(run, amount, why) {
  const p = run.player;
  let dmg = amount;
  if (p.braced) dmg = Math.min(dmg, 1);
  if (tileAt(regionOf(run), p.x, p.y) === '"') dmg = Math.max(0, dmg - 1); // tall-grass cover
  p.hp -= dmg;
  log(run, `${why} — you take ${dmg} damage (${Math.max(0, p.hp)}/${p.maxHp} HP).`);
  if (p.hp <= 0) endRun(run, false, `Death in region ${run.regionIndex + 1}, ${regionOf(run).name}. The mountain keeps the pass.`);
  return dmg;
}

export function endRun(run, won, text) {
  if (run.phase === 'end') return;
  run.phase = 'end';
  run.outcome = { won, text, turns: run.turn, regions: run.player.visitedCount,
                  gear: [...run.player.gear], kills: run.player.kills, quest: run.quest.title };
}

/** Knock a beast one step; thorns and walls punish the landing. This is the
 *  heart of an ordinary fight: where you stand decides where it ends up. */
function knockback(run, beast, dx, dy) {
  const nx = beast.x + dx, ny = beast.y + dy;
  const tile = tileAt(regionOf(run), nx, ny);
  if (!walkable(regionOf(run), nx, ny) || beastAt(run, nx, ny)) {
    beast.hp -= 2;
    log(run, `The ${beast.name} slams into rock (+2 damage).`);
  } else {
    beast.x = nx; beast.y = ny;
    if (tile === '*') { beast.hp -= 3; log(run, `The ${beast.name} is knocked into thorn scrub (+3 damage).`); }
    if (tile === '~' || tile === '^') { beast.hp -= 1; log(run, `The ${beast.name} skids on ${tile === '~' ? 'ice' : 'scree'} (+1).`); }
  }
  checkBeastDown(run, beast);
}

function checkBeastDown(run, beast) {
  if (beast.hp > 0 || beast.counted) return;
  beast.counted = true;
  run.player.kills++;
  if (beast.kind === 'B') {
    run.questDone = true;
    log(run, run.quest.done);
    changeThePass(run);
    log(run, 'THE PASS HAS CHANGED: flood, avalanche rubble, storm wargs. Get home west.');
  } else {
    log(run, `The ${beast.name} goes down. The pass is quieter.`);
    if (run.rng.chance(0.4)) { run.player.stones++; log(run, 'You pocket a good throwing stone (+1 stone).'); }
  }
}

/** One player action = one turn. Returns true if the turn was spent. */
export function playerAct(run, action) {
  if (run.phase !== 'play') return false;
  const p = run.player, region = regionOf(run);
  p.braced = false;
  let spent = true;

  if (action.type === 'move') {
    const nx = p.x + action.dx, ny = p.y + action.dy;
    const beast = beastAt(run, nx, ny);
    if (beast) { strike(run, beast, action.dx, action.dy); }
    else if (!walkable(region, nx, ny)) { log(run, 'Rock and pine say no.'); return false; }
    else {
      p.x = nx; p.y = ny;
      stepOnTile(run);
      if (run.phase !== 'play') return true;
      pickUp(run);
      if (tryGate(run)) return true; // crossing a gate spends the turn safely
    }
  } else if (action.type === 'brace') {
    p.braced = true;
    log(run, p.gear.has('crampons')
      ? 'You brace, crampons biting: damage capped at 1, attackers eat a counter.'
      : 'You brace: damage capped at 1, and you counter whatever hits you.');
  } else if (action.type === 'stone') {
    const targets = livingBeasts(run).filter((b) => dist(b, p) <= 5 && b.awake)
      .sort((a, b) => dist(a, p) - dist(b, p));
    if (p.stones <= 0) { log(run, 'No stones left.'); return false; }
    if (!targets.length) { log(run, 'No beast in stone range (5).'); return false; }
    p.stones--;
    const t = targets[0];
    t.hp -= 2;
    if (t.intent) { t.intent = null; log(run, `Stone cracks the ${t.name} mid-telegraph — its charge is spoiled (+2).`); }
    else log(run, `Your stone thumps the ${t.name} (+2 damage).`);
    t.awake = true;
    checkBeastDown(run, t);
  } else if (action.type === 'ration') {
    if (p.rations <= 0) { log(run, 'No rations left.'); return false; }
    if (p.hp >= p.maxHp) { log(run, 'You are unhurt; save the ration.'); return false; }
    p.rations--;
    p.hp = Math.min(p.maxHp, p.hp + 6);
    log(run, `You eat walking. +6 HP (${p.hp}/${p.maxHp}) — but the turn is theirs.`);
  } else if (action.type === 'flare') {
    if (!p.gear.has('lantern')) { log(run, 'You carry no storm lantern yet (region 3).'); return false; }
    if (p.flareCd > 0) { log(run, `The lantern needs ${p.flareCd} more turns to recover.`); return false; }
    p.flareCd = 6;
    let hit = 0;
    for (const b of livingBeasts(run)) if (dist(b, p) <= 2) { b.blind = 2; b.intent = null; b.awake = true; hit++; }
    log(run, hit ? `Lantern flare! ${hit} beast(s) blinded for 2 turns.` : 'The flare lights only snow.');
  } else if (action.type === 'toll') {
    if (!p.gear.has('bell')) { log(run, 'You carry no ward bell yet (region 5).'); return false; }
    if (p.tollCd > 0) { log(run, `The bell needs ${p.tollCd} more turns to settle.`); return false; }
    p.tollCd = 6;
    let hit = 0;
    for (const b of livingBeasts(run)) if (dist(b, p) <= 3) { b.stunned = Math.max(b.stunned, 1); b.intent = null; b.awake = true; hit++; }
    log(run, hit ? `The ward bell tolls — ${hit} beast(s) stunned, telegraphs broken.` : 'The bell tolls over empty stone.');
  } else if (action.type === 'wait') {
    log(run, 'You watch the pass breathe.');
  } else spent = false;

  if (!spent) return false;
  run.turn++;
  if (p.flareCd > 0) p.flareCd--;
  if (p.tollCd > 0) p.tollCd--;
  enemyTurn(run);
  return true;
}

function strike(run, beast, dx, dy) {
  const p = run.player;
  const dmg = 3 + (p.gear.has('pick') ? 2 : 0);
  beast.hp -= dmg;
  beast.awake = true;
  log(run, `You strike the ${beast.name} for ${dmg}${p.gear.has('pick') ? ' (silver pick)' : ''}. It has ${Math.max(0, beast.hp)} HP.`);
  if (beast.hp > 0) knockback(run, beast, dx, dy);
  else checkBeastDown(run, beast);
}

function stepOnTile(run) {
  const p = run.player, region = regionOf(run);
  const tile = tileAt(region, p.x, p.y);
  if (tile === '~' && !p.gear.has('crampons')) {
    hurtPlayer(run, 1, 'Thin ice cracks and slides you');
    slide(run, 1, 0);
  } else if (tile === '^' && !p.gear.has('rope')) {
    hurtPlayer(run, 1, 'Scree gives way under you');
    slide(run, -1, 0);
  } else if (tile === '*') {
    hurtPlayer(run, 1, 'Thorn scrub rakes your legs');
  } else if (tile === '~' && p.gear.has('crampons')) {
    log(run, 'Crampons bite the ice. Safe crossing.');
  } else if (tile === '^' && p.gear.has('rope')) {
    log(run, 'Rope taut, you cross the scree safely.');
  }
}

function slide(run, dx, dy) {
  const p = run.player, region = regionOf(run);
  const nx = p.x + dx, ny = p.y + dy;
  if (walkable(region, nx, ny) && !beastAt(run, nx, ny)) { p.x = nx; p.y = ny; }
}

function pickUp(run) {
  const p = run.player, region = regionOf(run);
  const i = region.items.findIndex((it) => it.x === p.x && it.y === p.y);
  if (i < 0) return;
  const item = region.items[i];
  if (item.kind === 'gear') {
    region.items.splice(i, 1);
    p.gear.add(item.id);
    log(run, `GEAR: ${GEAR[item.id].name} — ${GEAR[item.id].use}.`);
  } else if (item.kind === 'ration') {
    region.items.splice(i, 1); p.rations++;
    log(run, 'A climber’s ration cache (+1 ration, [E] eats).');
  } else if (item.kind === 'stones') {
    region.items.splice(i, 1); p.stones += 2;
    log(run, 'Good throwing stones (+2, [T] throws).');
  } else if (item.kind === 'quest') {
    if (!p.gear.has(run.quest.needs)) {
      log(run, `It will not yield: you need the ${GEAR[run.quest.needs].name}. The clue said so.`);
      return;
    }
    region.items.splice(i, 1);
    run.questDone = true;
    log(run, run.quest.done);
    changeThePass(run);
    log(run, 'THE PASS HAS CHANGED: flood, avalanche rubble, storm wargs. Get home west.');
  }
}

function tryGate(run) {
  const p = run.player, region = regionOf(run);
  const tile = tileAt(region, p.x, p.y);
  if (tile === '>' && run.regionIndex < 8) {
    run.regionIndex++;
    const next = regionOf(run);
    p.x = next.west.x + 1; p.y = next.west.y;
    arrive(run);
    return true;
  }
  if (tile === '<' && run.regionIndex > 0) {
    run.regionIndex--;
    const prev = regionOf(run);
    p.x = prev.east.x - 1; p.y = prev.east.y;
    arrive(run);
    return true;
  }
  if (tile === 'H') {
    if (run.questDone) endRun(run, true, run.quest.win);
    else endRun(run, false, 'You walk home with the quest undone. The mountain calls again tomorrow.');
    return true;
  }
  return false;
}

function arrive(run) {
  const region = regionOf(run), p = run.player;
  if (!region.visited) { region.visited = true; p.visitedCount++; }
  log(run, `Region ${run.regionIndex + 1}/9 — ${region.name}: ${region.sub}.`);
  if (region.dark && !p.gear.has('lantern')) log(run, 'Dark here. Without a storm lantern you see only a few steps.');
  if (run.passChanged && region.changed) log(run, 'Changed since you passed: floodwater, rubble, new thorns, a crack shortcut.');
}

/** Cells a telegraphed charge will sweep — drawn on the map as the lane. */
export function chargeLane(run, beast) {
  if (!beast.intent || beast.intent.type !== 'charge') return [];
  const cells = [];
  let x = beast.x, y = beast.y;
  for (let i = 0; i < 6; i++) {
    x += beast.intent.dx; y += beast.intent.dy;
    if (!walkable(regionOf(run), x, y)) break;
    cells.push({ x, y });
  }
  return cells;
}

function enemyTurn(run) {
  if (run.phase !== 'play') return;
  const p = run.player, region = regionOf(run);
  // Storm wind on the shoulder — and everywhere once the pass has changed.
  if ((run.regionIndex === 7 || run.passChanged) && run.turn % 5 === 0) {
    const dx = run.rng.chance(0.5) ? 1 : -1;
    if (walkable(region, p.x + dx, p.y) && !beastAt(run, p.x + dx, p.y)) {
      p.x += dx;
      log(run, `A gust shoves you ${dx > 0 ? 'east' : 'west'}.`);
      pickUp(run);
    }
  }
  for (const beast of livingBeasts(run)) {
    if (run.phase !== 'play') return;
    if (dist(beast, p) <= 7) beast.awake = true;
    if (!beast.awake) continue;
    if (beast.stunned > 0) { beast.stunned--; log(run, `The ${beast.name} is stunned and loses its turn.`); continue; }
    if (beast.blind > 0) {
      beast.blind--;
      const dx = run.rng.int(-1, 1), dy = run.rng.int(-1, 1);
      if (walkable(region, beast.x + dx, beast.y + dy) && !beastAt(run, beast.x + dx, beast.y + dy)
          && !(beast.x + dx === p.x && beast.y + dy === p.y)) { beast.x += dx; beast.y += dy; }
      log(run, `The ${beast.name} blunders blindly.`);
      continue;
    }
    if (beast.intent?.type === 'charge') { resolveCharge(run, beast); continue; }

    const aligned = (beast.x === p.x || beast.y === p.y) && dist(beast, p) >= 2 && dist(beast, p) <= 5;
    if ((beast.kind === 'g' || beast.kind === 'B') && aligned && clearLine(run, beast, p)) {
      beast.intent = { type: 'charge', dx: Math.sign(p.x - beast.x), dy: Math.sign(p.y - beast.y) };
      log(run, `The ${beast.name} paws the stone — CHARGE telegraphed. Sidestep, brace [B], stone [T], or knock it aside!`);
      continue;
    }
    if (dist(beast, p) === 1) { beastAttack(run, beast); continue; }
    stepToward(run, beast);
    if (beast.kind === 'c' && dist(beast, p) === 1) beastAttack(run, beast);
  }
}

function clearLine(run, a, b) {
  const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
  let x = a.x + dx, y = a.y + dy;
  while (x !== b.x || y !== b.y) {
    if (!walkable(regionOf(run), x, y) || beastAt(run, x, y)) return false;
    x += dx; y += dy;
  }
  return true;
}

function resolveCharge(run, beast) {
  const p = run.player, region = regionOf(run);
  const { dx, dy } = beast.intent;
  beast.intent = null;
  for (let i = 0; i < 6; i++) {
    const nx = beast.x + dx, ny = beast.y + dy;
    if (nx === p.x && ny === p.y) {
      const dealt = hurtPlayer(run, beast.dmg, `The ${beast.name}’s charge connects`);
      if (p.braced) {
        beast.hp -= 2;
        log(run, `Braced! You counter for 2${p.gear.has('crampons') ? ' and crampons hold your ground' : ''}.`);
        checkBeastDown(run, beast);
      } else if (walkable(region, p.x + dx, p.y + dy) && !beastAt(run, p.x + dx, p.y + dy)) {
        p.x += dx; p.y += dy;
        log(run, 'You are knocked back a step.');
        if (tileAt(region, p.x, p.y) === '*') hurtPlayer(run, 2, 'Knocked into thorns');
      }
      void dealt;
      return;
    }
    if (!walkable(region, nx, ny) || beastAt(run, nx, ny)) {
      beast.hp -= 3; beast.stunned = 1;
      log(run, `The ${beast.name} charges past and crashes (+3, stunned). Sidestepping works.`);
      checkBeastDown(run, beast);
      return;
    }
    beast.x = nx; beast.y = ny;
    if (tileAt(region, nx, ny) === '*') {
      beast.hp -= 3;
      log(run, `The ${beast.name} charges into thorn scrub (+3).`);
      checkBeastDown(run, beast);
      return;
    }
  }
}

function beastAttack(run, beast) {
  const p = run.player;
  if (beast.kind === 'c') {
    if (p.stones > 0 && run.rng.chance(0.6)) { p.stones--; log(run, 'The thief crow snatches a stone and flaps off!'); }
    else if (p.rations > 0 && run.rng.chance(0.5)) { p.rations--; log(run, 'The thief crow steals a ration and flaps off!'); }
    else hurtPlayer(run, 1, 'The crow pecks');
    beast.fled = true;
    return;
  }
  let dmg = beast.dmg;
  if (beast.kind === 'w') {
    const pack = livingBeasts(run).some((b) => b !== beast && b.kind === 'w' && dist(b, p) === 1);
    if (pack) { dmg += 2; log(run, 'Pack flank! The second wolf makes this bite worse.'); }
  }
  hurtPlayer(run, dmg, `The ${beast.name} ${beast.kind === 'w' ? 'bites' : 'hits'}`);
  if (p.braced && run.phase === 'play') {
    beast.hp -= 2;
    log(run, 'Braced counter for 2.');
    checkBeastDown(run, beast);
  }
}

function stepToward(run, beast) {
  const p = run.player, region = regionOf(run);
  const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: beast.x + dx, y: beast.y + dy }))
    .filter((c) => walkable(region, c.x, c.y) && !beastAt(run, c.x, c.y) && !(c.x === p.x && c.y === p.y))
    .sort((a, b) => dist(a, p) - dist(b, p));
  // Wolves prefer a flanking cell beside the player over the direct line.
  if (beast.kind === 'w' && options.length > 1 && run.rng.chance(0.5)) {
    const flank = options.find((c) => dist(c, p) === 1);
    if (flank) { beast.x = flank.x; beast.y = flank.y; return; }
  }
  if (options.length && dist(options[0], p) < dist(beast, p)) {
    beast.x = options[0].x; beast.y = options[0].y;
  }
}
