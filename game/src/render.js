// render.js — painting the pass. The map is real ASCII text in a <pre>, one
// coloured span per cell; the side panel carries everything a glance needs:
// seed, region 1–9, quest, the true clue, gear, and incoming intents.

import { MAP_W, MAP_H, REGIONS, GEAR, GEAR_ORDER } from './data.js';
import { regionOf, livingBeasts, chargeLane } from './combat.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const TILE_CLASS = {
  '#': 'rock', 'T': 'pine', '.': 'path', ',': 'grass', '"': 'tall',
  '~': 'ice', '^': 'scree', '*': 'thorn', ':': 'rubble', 'o': 'crack',
  '<': 'gate', '>': 'gate', 'H': 'home',
};

function sightRadius(run) {
  const region = regionOf(run);
  if (!region.dark) return 99;
  return run.player.gear.has('lantern') ? 99 : region.dark; // the lantern earns full sight
}

function mapHtml(run) {
  const region = regionOf(run), p = run.player;
  const radius = sightRadius(run);
  const lanes = new Set();
  for (const b of livingBeasts(run)) for (const c of chargeLane(run, b)) lanes.add(`${c.x},${c.y}`);
  const items = new Map(region.items.map((it) => [`${it.x},${it.y}`, it]));
  const beasts = new Map(livingBeasts(run).map((b) => [`${b.x},${b.y}`, b]));
  let html = '';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d > radius) { html += '<span class="dark"> </span>'; continue; }
      let glyph = region.tiles[y][x];
      let cls = TILE_CLASS[glyph] ?? 'path';
      const item = items.get(`${x},${y}`);
      const beast = beasts.get(`${x},${y}`);
      if (item) { glyph = item.glyph; cls = item.kind === 'quest' ? 'quest-item' : 'item'; }
      if (beast && d <= radius) {
        glyph = beast.kind;
        cls = beast.intent ? 'beast telegraph' : beast.stunned > 0 || beast.blind > 0 ? 'beast stunned' : 'beast';
      }
      if (x === p.x && y === p.y) { glyph = '@'; cls = 'player'; }
      if (lanes.has(`${x},${y}`) && !(x === p.x && y === p.y)) cls += ' lane';
      if (d > radius - 2.5 && radius < 90) cls += ' dim';
      html += `<span class="${cls}">${esc(glyph)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function progressHtml(run) {
  return REGIONS.map((r, i) => {
    const cls = i === run.regionIndex ? 'here' : run.regions[i].visited ? 'seen' : 'unseen';
    return `<span class="pip ${cls}" title="${esc(r.name)}">${i + 1}</span>`;
  }).join('<span class="pip-link">─</span>');
}

function gearHtml(run) {
  return GEAR_ORDER.map((id) => {
    const g = GEAR[id], has = run.player.gear.has(id);
    return `<div class="gear ${has ? 'has' : 'missing'}"><span class="glyph">${g.glyph}</span> ` +
      `<b>${g.name}</b> <span class="where">${has ? '✓' : `r${g.region}`}</span> ` +
      `<span class="use">— ${g.use}</span></div>`;
  }).join('');
}

function incomingHtml(run) {
  const beasts = livingBeasts(run).filter((b) => b.awake);
  if (!beasts.length) return '<div class="calm">No beast has your scent. Climb on.</div>';
  const lines = beasts.map((b) => {
    const state = b.intent ? '<b class="warn">CHARGE next turn — the red lane!</b>'
      : b.stunned > 0 ? 'stunned' : b.blind > 0 ? 'blinded' : `${b.hp}/${b.maxHp} HP`;
    return `<div><span class="beast-glyph">${b.kind}</span> ${esc(b.name)} — ${state}</div>`;
  }).join('');
  const telegraphed = beasts.some((b) => b.intent);
  const choice = telegraphed
    ? `<div class="choice"><b>Your choice:</b> step out of the lane (it crashes) · ` +
      `[B] brace + counter · [T] stone spoils the charge · strike it into thorns *</div>`
    : `<div class="choice"><b>Your choice:</b> strike (move into it, knockback) · [B] brace · ` +
      `[T] stone · [F] flare · [G] bell · fall back to a gate</div>`;
  return lines + choice;
}

export function render(run, els) {
  const region = regionOf(run), p = run.player;
  els.map.innerHTML = mapHtml(run);
  els.title.textContent = 'WHEN THE MOUNTAIN CALLS';
  els.meta.innerHTML =
    `Seed <b>${esc(run.seed)}</b> · Turn ${run.turn}` +
    (run.passChanged ? ' · <b class="warn">PASS CHANGED — get home</b>' : '');
  els.region.innerHTML =
    `<div class="region-name">Region ${run.regionIndex + 1}/9 — ${esc(region.name)}</div>` +
    `<div class="region-sub">${esc(region.sub)}</div><div class="pips">${progressHtml(run)}</div>`;
  const hpBar = '█'.repeat(Math.max(0, Math.round(p.hp / 2))) + '░'.repeat(Math.max(0, 10 - Math.round(p.hp / 2)));
  els.vitals.innerHTML =
    `<span class="hp">HP ${Math.max(0, p.hp)}/${p.maxHp} ${hpBar}</span>` +
    `<span>🪨 stones ${p.stones} [T]</span><span>🍞 rations ${p.rations} [E]</span>`;
  els.quest.innerHTML =
    `<div class="quest-title">QUEST: ${esc(run.quest.title)} ${run.questDone ? '— DONE, return home (H)' : ''}</div>` +
    `<div>Goal: ${esc(run.quest.target)}. Needs: <b>${GEAR[run.quest.needs].name}</b>.</div>` +
    `<div class="clue">True clue (trailhead sign): ${esc(run.quest.clue)}</div>`;
  els.gear.innerHTML = gearHtml(run);
  els.incoming.innerHTML = incomingHtml(run);
  els.log.innerHTML = run.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('');
  if (run.phase === 'end' && run.outcome) {
    const o = run.outcome;
    els.overlay.innerHTML =
      `<div class="end-card ${o.won ? 'won' : 'lost'}">` +
      `<div class="end-title">${o.won ? '★ THE MOUNTAIN ANSWERED ★' : '✚ THE RUN ENDS ✚'}</div>` +
      `<p>${esc(o.text)}</p>` +
      `<p>Quest: ${esc(o.quest)} · Seed ${esc(run.seed)}<br>` +
      `Turns ${o.turns} · Regions visited ${o.regions}/9 · Beasts down ${o.kills}<br>` +
      `Gear carried: ${o.gear.length ? o.gear.map((id) => GEAR[id].name).join(', ') : 'none'}</p>` +
      `<p class="end-keys">[R] retry this seed &nbsp; [Enter] new seed</p></div>`;
    els.overlay.style.display = 'flex';
  } else {
    els.overlay.style.display = 'none';
  }
}
