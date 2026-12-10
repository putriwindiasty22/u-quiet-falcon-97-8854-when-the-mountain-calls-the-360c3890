// input.js — keyboard turns. Arrows, WASD and vi-keys move (moving into a
// beast strikes it); single letters spend the turn on brace, stone, ration,
// lantern flare or bell toll. R retries the seed, Enter deals a new mountain.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

export function bindKeys({ onAction, onRetry, onNewSeed }) {
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === 'r' || key === 'R') { onRetry(); return; }
    if (key === 'Enter') { onNewSeed(); return; }
    // Diagonal vi-keys share letters with commands; commands win when shifted
    // or when the plain letter is a command key (b = brace, not down-left).
    const commands = { B: 'brace', T: 'stone', E: 'ration', L: 'flare', G: 'toll' };
    if (commands[key]) { onAction({ type: commands[key] }); event.preventDefault(); return; }
    if (key === 'b') { onAction({ type: 'brace' }); return; }
    if (key === 't') { onAction({ type: 'stone' }); return; }
    if (key === 'e') { onAction({ type: 'ration' }); return; }
    if (key === 'f') { onAction({ type: 'flare' }); return; } // plain f, not only shifted L
    if (key === 'g') { onAction({ type: 'toll' }); return; }
    if (key === '.' || key === ' ') { onAction({ type: 'wait' }); event.preventDefault(); return; }
    const move = MOVES[key];
    if (move) {
      onAction({ type: 'move', dx: move[0], dy: move[1] });
      event.preventDefault();
    }
  });
}
