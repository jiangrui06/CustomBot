/**
 * 离线任务看板 · 领域逻辑单元测试（Node 内置 test runner）
 * 运行：node --test domain.test.mjs
 *
 * 覆盖接口契约：createTask / updateTask / filterTasks / getStats /
 * parseImport / serializeTasks，含成功路径、边界与失败路径。
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PRIORITIES,
  STATUSES,
  ValidationError,
  createTask,
  filterTasks,
  getStats,
  parseImport,
  serializeTasks,
  updateTask,
} from './domain.mjs';

const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function isValidIso(value) {
  return typeof value === 'string' && ISO_PATTERN.test(value) && !Number.isNaN(Date.parse(value));
}

function makeTask(overrides = {}) {
  return {
    id: 'task-001',
    title: '示例任务',
    description: '示例描述',
    status: 'todo',
    priority: 'medium',
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z',
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/* createTask                                                          */
/* ------------------------------------------------------------------ */

test('createTask：生成默认字段、UUID 与合法时间戳', () => {
  const task = createTask({ title: '  写测试  ' });

  assert.equal(task.title, '写测试');
  assert.equal(task.description, '');
  assert.equal(task.status, 'todo');
  assert.equal(task.priority, 'medium');
  assert.equal(typeof task.id, 'string');
  assert.ok(task.id.length > 0);
  assert.ok(isValidIso(task.createdAt), `createdAt 非法：${task.createdAt}`);
  assert.ok(isValidIso(task.updatedAt), `updatedAt 非法：${task.updatedAt}`);
  assert.equal(task.createdAt, task.updatedAt);
  assert.deepEqual(Object.keys(task).sort(), [
    'createdAt',
    'description',
    'id',
    'priority',
    'status',
    'title',
    'updatedAt',
  ]);
});

test('createTask：每次生成不同 id', () => {
  const ids = new Set(Array.from({ length: 50 }, (_, i) => createTask({ title: `任务 ${i}` }).id));
  assert.equal(ids.size, 50);
});

test('createTask：接受显式状态与优先级', () => {
  const task = createTask({ title: '进行中的高优任务', status: 'doing', priority: 'high' });
  assert.equal(task.status, 'doing');
  assert.equal(task.priority, 'high');
});

test('createTask：忽略输入中的 id 与时间字段', () => {
  const task = createTask({
    title: '伪造 id',
    id: 'hack',
    createdAt: '2000-01-01T00:00:00.000Z',
    updatedAt: '2000-01-01T00:00:00.000Z',
  });
  assert.notEqual(task.id, 'hack');
  assert.notEqual(task.createdAt, '2000-01-01T00:00:00.000Z');
  assert.notEqual(task.updatedAt, '2000-01-01T00:00:00.000Z');
});

test('createTask：标题 trim 后 1–100 字边界', () => {
  assert.equal(createTask({ title: 'a' }).title, 'a');
  assert.equal(createTask({ title: 'a'.repeat(100) }).title.length, 100);
  assert.throws(() => createTask({ title: 'a'.repeat(101) }), ValidationError);
  assert.throws(() => createTask({ title: '' }), ValidationError);
  assert.throws(() => createTask({ title: '    ' }), ValidationError);
  assert.throws(() => createTask({ title: '\n\t' }), ValidationError);
});

test('createTask：按 Unicode 码点计数（100 个 emoji 合法）', () => {
  const emoji = '😀';
  assert.equal(createTask({ title: emoji.repeat(100) }).title, emoji.repeat(100));
  assert.throws(() => createTask({ title: emoji.repeat(101) }), ValidationError);
});

test('createTask：非法标题类型与非法枚举均抛 ValidationError', () => {
  assert.throws(() => createTask({}), ValidationError);
  assert.throws(() => createTask({ title: 123 }), ValidationError);
  assert.throws(() => createTask({ title: null }), ValidationError);
  assert.throws(() => createTask({ title: 'ok', status: 'blocked' }), ValidationError);
  assert.throws(() => createTask({ title: 'ok', priority: 'urgent' }), ValidationError);
  assert.throws(() => createTask(null), ValidationError);
  assert.throws(() => createTask('不是对象'), ValidationError);
});

test('createTask：描述可选、会 trim、非字符串报错', () => {
  assert.equal(createTask({ title: 'x' }).description, '');
  assert.equal(createTask({ title: 'x', description: '  说明  ' }).description, '说明');
  assert.equal(createTask({ title: 'x', description: null }).description, '');
  assert.throws(() => createTask({ title: 'x', description: 42 }), ValidationError);
});

/* ------------------------------------------------------------------ */
/* updateTask                                                          */
/* ------------------------------------------------------------------ */

test('updateTask：只更新 patch 字段并返回新对象，不改入参', () => {
  const original = makeTask();
  const snapshot = structuredClone(original);

  const next = updateTask(original, { title: '新标题', priority: 'high' });

  assert.notEqual(next, original);
  assert.equal(next.title, '新标题');
  assert.equal(next.priority, 'high');
  assert.equal(next.status, original.status);
  assert.equal(next.description, original.description);
  assert.deepEqual(original, snapshot);
});

test('updateTask：id 与 createdAt 恒定，updatedAt 被刷新', async () => {
  const original = makeTask();
  await new Promise((resolve) => setTimeout(resolve, 5));
  const next = updateTask(original, { status: 'doing' });

  assert.equal(next.id, original.id);
  assert.equal(next.createdAt, original.createdAt);
  assert.notEqual(next.updatedAt, original.updatedAt);
  assert.ok(Date.parse(next.updatedAt) >= Date.parse(original.updatedAt));
  assert.ok(isValidIso(next.updatedAt));
});

test('updateTask：patch 中的 id/createdAt/未知字段被忽略', () => {
  const original = makeTask();
  const next = updateTask(original, {
    id: 'hijack',
    createdAt: '1999-01-01T00:00:00.000Z',
    updatedAt: '1999-01-01T00:00:00.000Z',
    unknown: true,
  });

  assert.equal(next.id, original.id);
  assert.equal(next.createdAt, original.createdAt);
  assert.equal('unknown' in next, false);
  assert.ok(Date.parse(next.updatedAt) > Date.parse('2020-01-01T00:00:00.000Z'));
});

test('updateTask：非法 patch 抛错且不产生半更新对象', () => {
  const original = makeTask();
  assert.throws(() => updateTask(original, { title: '   ' }), ValidationError);
  assert.throws(() => updateTask(original, { title: 'a'.repeat(101) }), ValidationError);
  assert.throws(() => updateTask(original, { status: '' }), ValidationError);
  assert.throws(() => updateTask(original, { status: 'all' }), ValidationError);
  assert.throws(() => updateTask(original, { priority: 'urgent' }), ValidationError);
  assert.throws(() => updateTask(original, null), ValidationError);
  assert.throws(() => updateTask(null, {}), ValidationError);
  assert.throws(() => updateTask({ ...original, status: 'bad' }, {}), ValidationError);
});

test('updateTask：空 patch 保持业务字段，仅刷新 updatedAt', () => {
  const original = makeTask();
  const next = updateTask(original, {});
  assert.deepEqual(
    { ...next, updatedAt: null },
    { ...original, updatedAt: null },
  );
});

/* ------------------------------------------------------------------ */
/* filterTasks                                                         */
/* ------------------------------------------------------------------ */

// a 的描述同时含中文与字面量 login：中文查询由 a 命中，英文查询分别由
// a 的描述、d 的标题命中。这里不使用跨语言语义匹配，只验证字符串包含与大小写不敏感。
const filterFixture = [
  makeTask({ id: 'a', title: '修复登录 Bug', description: '登录页 login 错误提示', status: 'todo', priority: 'high' }),
  makeTask({ id: 'b', title: '编写 README', description: '中英文文档', status: 'doing', priority: 'medium' }),
  makeTask({ id: 'c', title: '发布 v1', description: '打包并验证', status: 'done', priority: 'low' }),
  makeTask({ id: 'd', title: 'LOGIN 回归', description: '', status: 'done', priority: 'high' }),
];

test('filterTasks：无筛选返回全部任务且不修改原数组', () => {
  const snapshot = structuredClone(filterFixture);
  const result = filterTasks(filterFixture, {});
  assert.equal(result.length, 4);
  assert.deepEqual(filterFixture, snapshot);
  assert.notEqual(result, filterFixture);
});

test('filterTasks：空字符串/all/null/undefined 视为不筛选', () => {
  for (const value of ['', 'all', null, undefined]) {
    assert.equal(filterTasks(filterFixture, { status: value }).length, 4);
    assert.equal(filterTasks(filterFixture, { priority: value }).length, 4);
  }
  assert.equal(filterTasks(filterFixture).length, 4);
});

test('filterTasks：query 不区分大小写匹配标题与描述', () => {
  assert.deepEqual(filterTasks(filterFixture, { query: 'login' }).map((t) => t.id), ['a', 'd']);
  assert.deepEqual(filterTasks(filterFixture, { query: 'LOGIN' }).map((t) => t.id), ['a', 'd']);
  assert.deepEqual(filterTasks(filterFixture, { query: '错误' }).map((t) => t.id), ['a']);
  assert.deepEqual(filterTasks(filterFixture, { query: '  登录  ' }).map((t) => t.id), ['a']);
  assert.equal(filterTasks(filterFixture, { query: '不存在的关键词' }).length, 0);
});

test('filterTasks：按状态与优先级筛选', () => {
  assert.deepEqual(filterTasks(filterFixture, { status: 'done' }).map((t) => t.id), ['c', 'd']);
  assert.deepEqual(filterTasks(filterFixture, { priority: 'high' }).map((t) => t.id), ['a', 'd']);
  assert.deepEqual(
    filterTasks(filterFixture, { status: 'done', priority: 'high' }).map((t) => t.id),
    ['d'],
  );
});

test('filterTasks：query 与状态、优先级组合', () => {
  assert.deepEqual(
    filterTasks(filterFixture, { query: 'login', status: 'done', priority: 'high' }).map((t) => t.id),
    ['d'],
  );
  assert.equal(
    filterTasks(filterFixture, { query: 'login', status: 'todo', priority: 'low' }).length,
    0,
  );
});

test('filterTasks：非法枚举与非法任务数组抛 ValidationError', () => {
  assert.throws(() => filterTasks(filterFixture, { status: 'blocked' }), ValidationError);
  assert.throws(() => filterTasks(filterFixture, { priority: 'urgent' }), ValidationError);
  assert.throws(() => filterTasks(null), ValidationError);
  assert.throws(() => filterTasks('nope'), ValidationError);
});

/* ------------------------------------------------------------------ */
/* getStats                                                            */
/* ------------------------------------------------------------------ */

test('getStats：空数组全为 0', () => {
  assert.deepEqual(getStats([]), { total: 0, todo: 0, doing: 0, done: 0, completionRate: 0 });
});

test('getStats：统计三列数量并计算完成率', () => {
  const stats = getStats(filterFixture);
  assert.deepEqual(stats, { total: 4, todo: 1, doing: 1, done: 2, completionRate: 50 });
});

test('getStats：完成率四舍五入为 0–100 整数', () => {
  const three = getStats([
    makeTask({ id: '1', status: 'done' }),
    makeTask({ id: '2', status: 'todo' }),
    makeTask({ id: '3', status: 'todo' }),
  ]);
  assert.equal(three.total, 3);
  assert.equal(three.done, 1);
  assert.equal(three.completionRate, 33);
  assert.ok(Number.isInteger(three.completionRate));

  const allDone = getStats([makeTask({ id: '1', status: 'done' })]);
  assert.equal(allDone.completionRate, 100);
});

test('getStats：非法参数抛 ValidationError', () => {
  assert.throws(() => getStats(null), ValidationError);
  assert.throws(() => getStats({}), ValidationError);
});

/* ------------------------------------------------------------------ */
/* parseImport / serializeTasks                                        */
/* ------------------------------------------------------------------ */

test('serializeTasks：输出格式化 JSON，可被 parseImport 原样导回', () => {
  const tasks = [makeTask(), makeTask({ id: 'task-002', title: '第二条', status: 'doing', priority: 'high' })];
  const json = serializeTasks(tasks);

  assert.equal(typeof json, 'string');
  assert.ok(json.includes('\n'), '应为格式化 JSON');
  assert.deepEqual(JSON.parse(json), tasks);
  assert.deepEqual(parseImport(json), tasks);
});

test('serializeTasks：描述缺省补空字符串；非数组抛错', () => {
  const [task] = JSON.parse(serializeTasks([{ ...makeTask(), description: undefined }]));
  assert.equal(task.description, '');
  assert.throws(() => serializeTasks(null), ValidationError);
  assert.throws(() => serializeTasks('[]'), ValidationError);
});

test('parseImport：接受合法数组并保留 id/时间', () => {
  const raw = JSON.stringify([makeTask()]);
  const [task] = parseImport(raw);
  assert.deepEqual(task, makeTask());
});

test('parseImport：必须为数组', () => {
  assert.throws(() => parseImport('{}'), ValidationError);
  assert.throws(() => parseImport('"文本"'), ValidationError);
  assert.throws(() => parseImport('null'), ValidationError);
  assert.throws(() => parseImport(''), ValidationError);
  assert.throws(() => parseImport('   '), ValidationError);
  assert.throws(() => parseImport('{ 坏 JSON'), ValidationError);
});

test('parseImport：六字段缺失或类型错误整体拒绝', () => {
  const cases = [
    { id: undefined },
    { id: '' },
    { id: '   ' },
    { id: 123 },
    { title: undefined },
    { title: '   ' },
    { title: 'a'.repeat(101) },
    { title: 42 },
    { status: undefined },
    { status: 'blocked' },
    { priority: undefined },
    { priority: 'urgent' },
    { createdAt: undefined },
    { createdAt: '不是时间' },
    { updatedAt: undefined },
    { updatedAt: '2026-13-40' },
  ];
  for (const overrides of cases) {
    assert.throws(
      () => parseImport(JSON.stringify([makeTask(overrides)])),
      ValidationError,
      `应拒绝：${JSON.stringify(overrides)}`,
    );
  }
});

test('parseImport：拒绝重复 id（含 trim 后重复）', () => {
  assert.throws(
    () => parseImport(JSON.stringify([makeTask({ id: 'same' }), makeTask({ id: 'same' })])),
    ValidationError,
  );
  assert.throws(
    () => parseImport(JSON.stringify([makeTask({ id: 'same' }), makeTask({ id: ' same ' })])),
    ValidationError,
  );
});

test('parseImport：拒绝非对象条目与空数组以外的非法结构', () => {
  assert.throws(() => parseImport(JSON.stringify([null])), ValidationError);
  assert.throws(() => parseImport(JSON.stringify(['task'])), ValidationError);
  assert.throws(() => parseImport(JSON.stringify([[]])), ValidationError);
});

test('parseImport：一条非法则整体失败，不返回部分结果', () => {
  const payload = [makeTask({ id: 'ok-1' }), makeTask({ id: 'bad', title: '' })];
  assert.throws(() => parseImport(JSON.stringify(payload)), ValidationError);
});

test('parseImport：接受已解析的数组对象（非字符串输入）', () => {
  assert.deepEqual(parseImport([makeTask()]), [makeTask()]);
});

test('parseImport：空数组合法（清空后导入空列表）', () => {
  assert.deepEqual(parseImport('[]'), []);
});

test('领域常量与错误类型导出完整', () => {
  assert.deepEqual(STATUSES, ['todo', 'doing', 'done']);
  assert.deepEqual(PRIORITIES, ['low', 'medium', 'high']);
  const error = new ValidationError('坏数据', 'title');
  assert.ok(error instanceof Error);
  assert.equal(error.name, 'ValidationError');
  assert.equal(error.field, 'title');
});
