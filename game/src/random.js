// random.js — deterministic seeded randomness. One seed string builds the whole
// pass: region layouts, the one quest, gear placement and every enemy. The same
// seed always deals the same mountain, so a run can be retried or shared.

/** Hash a seed string ("falcon-97") into a 32-bit integer. */
export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: a tiny fast PRNG with a full 2^32 period. */
export function makeRng(seedText) {
  let a = hashSeed(String(seedText));
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Integer in [lo, hi] inclusive. */
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    /** True with probability p. */
    chance(p) { return next() < p; },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    shuffle(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

/** A fresh readable seed for a new run, e.g. "ember-4821". */
export function randomSeed(rng = Math.random) {
  const words = ['falcon', 'ember', 'summit', 'glacier', 'pine', 'storm', 'cairn', 'echo'];
  return `${words[Math.floor(rng() * words.length)]}-${1000 + Math.floor(rng() * 9000)}`;
}
