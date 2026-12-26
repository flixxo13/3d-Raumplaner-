import test from 'node:test';
import assert from 'node:assert/strict';
import { percentile } from '../src/core/percentile.js';

test('95 % von 20 Messungen ist die zweitlängste', () => {
  const values = Array.from({ length: 20 }, (_, i) => 20 - i);
  assert.equal(percentile(values, 0.95), 19);
  assert.equal(percentile(values, 1), 20);
  assert.equal(percentile([7], 0.5), 7);
  assert.throws(() => percentile([], 0.5));
});
