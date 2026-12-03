/**
 * 离线统计工单状态。
 * 同一 id 仅最后一次出现的状态生效（允许回退）；
 * 固定返回 { open, doing, done } 三个计数，未出现的状态为 0。
 * 不依赖网络，不修改传入的数组。
 */
export function summarizeTickets(rows) {
  const lastStatusById = new Map();
  for (const row of rows) {
    lastStatusById.set(row.id, row.status);
  }

  const result = { open: 0, doing: 0, done: 0 };
  for (const status of lastStatusById.values()) {
    result[status] += 1;
  }
  return result;
}
