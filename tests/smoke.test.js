// Dependency-free static smoke tests for index.html. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const code = scripts.join('\n');

function constant(name) {
  const m = code.match(new RegExp('const ' + name + '\\s*=\\s*(-?[\\d.]+)'));
  assert.ok(m, 'constant ' + name + ' missing');
  return Number(m[1]);
}

test('inline game script parses', () => {
  assert.ok(scripts.length >= 1);
  assert.doesNotThrow(() => new Function(code));
});

test('loads pinned Phaser 3 from CDN', () => {
  assert.match(html, /phaser@3\.\d+\.\d+\/dist\/phaser\.min\.js/);
});

test('physics constants are sane (gravity down, flap up, gap fits in play area)', () => {
  assert.ok(constant('BIRD_GRAVITY') > 0);
  assert.ok(constant('FLAP_VELOCITY') < 0);
  const playable = constant('GAME_HEIGHT') - constant('GROUND_HEIGHT');
  assert.ok(constant('PIPE_GAP') + 2 * constant('PIPE_GAP_MARGIN') < playable);
});

test('best score persistence is guarded against storage failure', () => {
  assert.match(code, /try\s*{[\s\S]*localStorage[\s\S]*}\s*catch/);
});

test('game defines core scene lifecycle and input', () => {
  assert.match(code, /new Phaser\.Game/);
  assert.match(code, /create\s*\(/);
  assert.match(code, /update\s*\(/);
  assert.match(code, /pointerdown|SPACE/);
});
