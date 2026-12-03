import test from 'node:test';
import assert from 'node:assert/strict';
import { retryDelay } from './retry-delay.mjs';

for (const [attempt, expected] of [[1, 100], [2, 200], [3, 400], [4, 800], [5, 1000], [6, 1000]]) {
  test(`attempt ${attempt} returns ${expected} ms`, () => {
    assert.equal(retryDelay(attempt), expected);
  });
}

for (const attempt of [1024, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1, 1e100, Number.MAX_VALUE]) {
  test(`large integer ${attempt} is capped`, () => {
    assert.equal(retryDelay(attempt), 1000);
  });
}

const invalidInputs = [
  ['zero', 0], ['negative zero', -0], ['negative integer', -1],
  ['positive fraction', 1.5], ['negative fraction', -0.5],
  ['smallest positive number', Number.MIN_VALUE], ['NaN', NaN],
  ['positive infinity', Infinity], ['negative infinity', -Infinity],
  ['numeric string', '1'], ['empty string', ''], ['null', null],
  ['undefined', undefined], ['true', true], ['false', false],
  ['BigInt', 1n], ['symbol', Symbol('attempt')], ['object', {}],
  ['array', [1]], ['boxed Number', new Number(1)],
  ['function', () => 1],
  ['coercible object', { valueOf() { throw new Error('must not coerce'); } }],
];

for (const [label, attempt] of invalidInputs) {
  test(`rejects ${label} with RangeError`, () => {
    assert.throws(() => retryDelay(attempt), RangeError);
  });
}

test('missing argument throws RangeError', () => {
  assert.throws(() => retryDelay(), RangeError);
});
