import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summarizeTickets } from './tickets.mjs';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));

for (const item of cases) {
  test(item.name, () => {
    assert.deepEqual(summarizeTickets(item.rows), item.expected);
  });
}

test('边界：重复 id 仅最后一次状态生效，特殊 id 值', () => {
  assert.deepEqual(
    summarizeTickets([
      { id: 'A-001', status: 'open' },
      { id: 'A-001', status: 'done' },
      { id: '', status: 'doing' },
    ]),
    { open: 0, doing: 1, done: 1 }
  );
});
