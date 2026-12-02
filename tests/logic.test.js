// Run: node --test tests/logic.test.js
// Loads the inline game script from index.html in a vm with stubbed Phaser/DOM
// and tests the pure logic (no browser required).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

function load(storage) {
  class Scene { constructor() {} }
  const sandbox = {
    console: { warn() {}, log() {} },
    document: { body: {} },
    window: { localStorage: storage },
    Phaser: {
      Scene, AUTO: 0, Scale: { FIT: 1, CENTER_BOTH: 2 },
      Textures: { FilterMode: { NEAREST: 0 } },
      Math: { Between: (a, b) => a, Clamp: (v, a, b) => Math.min(b, Math.max(a, v)) },
      Game: function () {},
    },
  };
  vm.createContext(sandbox);
  // const/class are not exposed on the global; append an export shim.
  vm.runInContext(scripts[0] + '\n;globalThis.__x = { loadBestScore, saveBestScore, PALETTE, BIRD_BODY, BIRD_WINGS, GRAVITY, FLAP_VELOCITY, PIPE_GAP, HEIGHT, GROUND_HEIGHT, PIPE_MIN_MARGIN, PIPE_WIDTH_PX, PIPE_SPEED, PIPE_INTERVAL_MS, WIDTH, BEST_SCORE_KEY };', sandbox);
  return sandbox.__x;
}
const memStore = (init) => {
  const d = { ...init };
  return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = v; }, d };
};

test('index.html loads Phaser 3 from CDN and has an inline game script', () => {
  assert.match(html, /phaser@3\.\d+\.\d+/);
  assert.strictEqual(scripts.length, 1);
});

test('best score: round trip', () => {
  const s = memStore();
  const g = load(s);
  assert.strictEqual(g.loadBestScore(), 0);
  g.saveBestScore(7);
  assert.strictEqual(g.loadBestScore(), 7);
});

test('best score: corrupt/negative values fall back to 0', () => {
  for (const bad of ['abc', '-3', '']) {
    const g = load(memStore({ pixelFlappyBest: bad }));
    assert.strictEqual(g.loadBestScore(), 0, bad);
  }
});

test('best score: throwing storage does not crash read or write', () => {
  const boom = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const g = load(boom);
  assert.strictEqual(g.loadBestScore(), 0);
  assert.doesNotThrow(() => g.saveBestScore(5));
});

test('every art-map character resolves to a palette colour (or is transparent)', () => {
  const g = load(memStore());
  for (const row of g.BIRD_BODY) {
    for (const ch of row) assert.ok(ch === '.' || g.PALETTE[ch], `unknown char ${ch}`);
  }
  g.BIRD_BODY.forEach((r) => assert.strictEqual(r.length, 14));
});

test('wing frames stay inside the bird sprite', () => {
  const g = load(memStore());
  for (const wing of g.BIRD_WINGS) {
    for (const [x, y] of wing) {
      assert.ok(x >= 0 && x < 14 && y >= 0 && y < g.BIRD_BODY.length);
    }
  }
});

test('a single flap can climb less than the gap, and gap fits the playfield', () => {
  const g = load(memStore());
  const apex = (g.FLAP_VELOCITY ** 2) / (2 * g.GRAVITY);
  assert.ok(apex > 20 && apex < g.PIPE_GAP, `apex ${apex}`);
  const playHeight = g.HEIGHT - g.GROUND_HEIGHT;
  assert.ok(playHeight - 2 * g.PIPE_MIN_MARGIN - g.PIPE_GAP > 0, 'random gap range must be non-empty');
});

test('pipe spacing is passable: horizontal gap between pipes exceeds pipe width', () => {
  const g = load(memStore());
  const spacing = (g.PIPE_SPEED * g.PIPE_INTERVAL_MS) / 1000;
  assert.ok(spacing > g.PIPE_WIDTH_PX * 3);
});
