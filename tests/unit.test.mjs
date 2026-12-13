// Run: node --test tests/
// Extracts the inline game script from index.html and exercises its pure logic
// (constants, best-score persistence) in a vm sandbox, no browser or Phaser needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const src = scripts[0];

function load(localStorage) {
  const warnings = [];
  const ctx = {
    window: { localStorage },
    document: { body: {} },
    console: { warn: (...a) => warnings.push(a), log() {} },
    Phaser: { Scene: class {}, AUTO: 0, Scale: {}, Game: class {} },
  };
  vm.createContext(ctx);
  // Expose const/let bindings (script-scoped) via an accessor appended to the script.
  const probe = `;globalThis.__api={loadBest,saveBest,GAP_SIZE,GAP_MIN_CENTER,GAP_MAX_CENTER,GROUND_Y,H,BEST_KEY};`;
  const stripped = src.replace(/const game = new Phaser\.Game\([\s\S]*$/, '');
  vm.runInContext(stripped + probe, ctx);
  return { api: ctx.__api, warnings };
}

const memStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), m };
};

test('inline script is present and syntactically valid', () => {
  assert.ok(src && src.length > 100);
  new vm.Script(src);
});

test('loads Phaser 3.60.0 from CDN', () => {
  assert.match(html, /phaser@3\.60\.0\/dist\/phaser\.min\.js/);
});

test('saveBest then loadBest round-trips through localStorage', () => {
  const store = memStore();
  const { api } = load(store);
  api.saveBest(12);
  assert.equal(store.m.get(api.BEST_KEY), '12');
  assert.equal(api.loadBest(), 12);
});

test('loadBest defaults to 0 when storage is empty or corrupt', () => {
  const store = memStore();
  const { api } = load(store);
  assert.equal(api.loadBest(), 0);
  store.setItem(api.BEST_KEY, 'garbage');
  assert.equal(api.loadBest(), 0);
});

test('best score falls back to session memory and warns when storage throws', () => {
  const boom = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const { api, warnings } = load(boom);
  api.saveBest(7);
  assert.equal(api.loadBest(), 7);
  assert.ok(warnings.length >= 2);
});

test('gap centers keep the whole gap on screen above the ground', () => {
  const { api } = load(memStore());
  assert.ok(api.GAP_MIN_CENTER - api.GAP_SIZE / 2 > 0);
  assert.ok(api.GAP_MAX_CENTER + api.GAP_SIZE / 2 < api.GROUND_Y);
  assert.ok(api.GAP_MIN_CENTER < api.GAP_MAX_CENTER);
});
