import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summarize } from './summary.mjs';
import { decide } from './decision.mjs';
import { report } from './report.mjs';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
for (const { statuses, decision } of cases) {
  test(JSON.stringify(statuses) + ' => ' + decision, () => {
    const counts = summarize(statuses);
    const expected = Object.fromEntries(['pass', 'fail', 'skip'].map(key => [key, statuses.filter(x => x === key).length]));
    assert.deepEqual(counts, expected);
    assert.equal(decide(counts), decision);
    const lines = report('v0.8', counts, decision).split('\n');
    assert.equal(lines[0], '## v0.8');
    assert.ok(lines.includes('decision: ' + decision));
    for (const [key, value] of Object.entries(expected)) assert.ok(lines.includes(key + ': ' + value));
  });
}
test('rejects an unknown status', () => assert.throws(() => summarize(['pending']), TypeError));
test('requires an array', () => assert.throws(() => summarize('pass'), TypeError));
test('rejects negative counts', () => assert.throws(() => decide({ pass: 2, fail: -1, skip: 0 }), TypeError));
test('rejects a nested array that looks like a valid status', () => {
  assert.throws(() => summarize([['pass']]), TypeError);
});
