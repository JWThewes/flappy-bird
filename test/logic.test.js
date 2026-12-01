const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/logic.js');

test('pickGapCenter stays within bounds at both extremes', () => {
  const c = L.CONFIG;
  const lo = L.pickGapCenter(() => 0);
  const hi = L.pickGapCenter(() => 1);
  assert.strictEqual(lo, c.gapMargin + c.gapSize / 2);
  assert.strictEqual(hi, c.height - c.groundHeight - c.gapMargin - c.gapSize / 2);
});

test('pickGapCenter throws when gap cannot fit', () => {
  assert.throws(() => L.pickGapCenter(() => 0.5, { ...L.CONFIG, gapSize: 900 }));
});

test('hasPassedPipe scores once only', () => {
  assert.strictEqual(L.hasPassedPipe(60, 64, 100, false), true);
  assert.strictEqual(L.hasPassedPipe(60, 64, 100, true), false);
  assert.strictEqual(L.hasPassedPipe(80, 64, 100, false), false);
});

test('nextBest handles invalid stored value', () => {
  assert.strictEqual(L.nextBest(NaN, 3), 3);
  assert.strictEqual(L.nextBest(5, 3), 5);
});

test('medalFor thresholds', () => {
  assert.strictEqual(L.medalFor(9), null);
  assert.strictEqual(L.medalFor(10), 'bronze');
  assert.strictEqual(L.medalFor(20), 'silver');
  assert.strictEqual(L.medalFor(30), 'gold');
});
