import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeTickets } from './merge.mjs';

test('incoming 同一批次内出现两条相同 id：取最后一条、只保留一次，且输入数组不变', () => {
  const current = [
    { id: '1', title: '登录失败' },
    { id: '2', title: '导出报表报错' },
  ];
  const incoming = [
    { id: '4', title: '新工单：页面白屏' },
    { id: '3', title: '打印卡顿（草稿）' },
    { id: '2', title: '导出报表报错（已复现）' },
    { id: '3', title: '打印卡顿（最终）' },
  ];
  const before = structuredClone({ current, incoming });

  const merged = mergeTickets(current, incoming);

  // id 为 3 的工单只出现一次，位置按首次出现（在 4 之后），标题取最后一条
  assert.deepEqual(merged, [
    { id: '1', title: '登录失败' },
    { id: '2', title: '导出报表报错（已复现）' },
    { id: '4', title: '新工单：页面白屏' },
    { id: '3', title: '打印卡顿（最终）' },
  ]);
  assert.deepEqual({ current, incoming }, before);
});

test('current 同一批次内已有两条相同 id：合并后去重、保留首次位置，且输入数组不变', () => {
  const current = [
    { id: '1', title: '登录失败' },
    { id: '3', title: '打印卡顿（历史副本）' },
    { id: '2', title: '导出报表报错' },
    { id: '3', title: '打印卡顿（历史覆盖）' },
  ];
  const incoming = [
    { id: '4', title: '新工单：页面白屏' },
  ];
  const before = structuredClone({ current, incoming });

  const merged = mergeTickets(current, incoming);

  // 旧实现遗留的重复记录同样要合并：id 为 3 的工单保留首次位置，标题取最后一条
  assert.deepEqual(merged, [
    { id: '1', title: '登录失败' },
    { id: '3', title: '打印卡顿（历史覆盖）' },
    { id: '2', title: '导出报表报错' },
    { id: '4', title: '新工单：页面白屏' },
  ]);
  assert.deepEqual({ current, incoming }, before);
});
