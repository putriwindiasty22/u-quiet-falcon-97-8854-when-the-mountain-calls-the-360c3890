// main.js — wiring: read the seed from the URL, generate the run, bind the
// keyboard, and repaint after every turn. Screenshot scenes (?shot=...) stage
// a real run state through shots.js and then hand control to the same loop.

import { generateRun } from './world.js';
import { playerAct } from './combat.js';
import { render } from './render.js';
import { bindKeys } from './input.js';
import { stageShot } from './shots.js';
import { randomSeed } from './random.js';

const els = {
  map: document.getElementById('map'),
  title: document.getElementById('title'),
  meta: document.getElementById('meta'),
  region: document.getElementById('region'),
  vitals: document.getElementById('vitals'),
  quest: document.getElementById('quest'),
  gear: document.getElementById('gear'),
  incoming: document.getElementById('incoming'),
  log: document.getElementById('log'),
  overlay: document.getElementById('overlay'),
};

const params = new URLSearchParams(location.search);
let seed = params.get('seed') || randomSeed();
let run = generateRun(seed);
if (params.get('shot')) run = stageShot(run, params.get('shot'));
render(run, els);

function restart(newSeed) {
  seed = newSeed;
  const url = new URL(location.href);
  url.searchParams.set('seed', seed);
  url.searchParams.delete('shot');
  history.replaceState(null, '', url);
  run = generateRun(seed);
  render(run, els);
}

bindKeys({
  onAction(action) {
    if (playerAct(run, action)) render(run, els);
    else render(run, els); // refused actions still explain themselves in the log
  },
  onRetry() { restart(seed); },
  onNewSeed() { restart(randomSeed()); },
});
