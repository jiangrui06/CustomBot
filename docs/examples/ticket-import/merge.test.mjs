import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeTickets } from './merge.mjs';

test('重复上传更新标题、保留首次顺序且不修改输入', () => {
  const current = [
    { id: '2', title: '旧标题' },
    { id: '1', title: '原有工单' },
  ];
  const incoming = [
    { id: '1', title: '更新原有工单' },
    { id: '3', title: '新增工单' },
    { id: '2', title: '新标题' },
    { id: '3', title: '新增工单最终标题' },
  ];
  const before = structuredClone({ current, incoming });
  const expected = [
    { id: '2', title: '新标题' },
    { id: '1', title: '更新原有工单' },
    { id: '3', title: '新增工单最终标题' },
  ];

  const merged = mergeTickets(current, incoming);
  assert.deepEqual(merged, expected);
  assert.deepEqual(mergeTickets(merged, incoming), expected);
  assert.deepEqual({ current, incoming }, before);
});
