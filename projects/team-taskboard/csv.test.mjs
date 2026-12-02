/**
 * 离线任务看板 · CSV 导出单元测试（Node 内置 test runner）
 * 运行：node --test domain.test.mjs csv.test.mjs
 *
 * 依据：CSV-SPEC.zh-CN.md 第 3 节接口契约与第 5 节验收项。
 * 覆盖：BOM、固定 7 列表头、CRLF 行尾、RFC 4180 转义、公式注入防护、
 * 空数组、非法输入整体失败、入参不变、枚举原值与行序。
 *
 * 注意：本文件只测 exportTasksCsv 的规格行为，不改业务实现。
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError, exportTasksCsv } from './domain.mjs';

const BOM = '\uFEFF';
const CRLF = '\r\n';
const HEADER = 'id,title,description,status,priority,createdAt,updatedAt';

function makeTask(overrides = {}) {
  return {
    id: 't-1',
    title: '修复登录',
    description: '登录页错误提示',
    status: 'todo',
    priority: 'medium',
    createdAt: '2026-01-02T03:04:05.000Z',
    updatedAt: '2026-01-02T03:04:05.000Z',
    ...overrides,
  };
}

/** 只用于无引号内嵌换行的简单记录：去掉 BOM 后按 CRLF 切分，末项为尾随空串。 */
function splitSimpleRows(csv) {
  return csv.slice(BOM.length).split(CRLF);
}

function isValidationError(error, field) {
  return (
    error instanceof ValidationError &&
    error.name === 'ValidationError' &&
    (field === undefined || error.field === field)
  );
}

/* ------------------------------------------------------------------ */
/* 1. 返回值与空数组                                                   */
/* ------------------------------------------------------------------ */

test('exportTasksCsv：返回值以单个 U+FEFF BOM 开头', () => {
  const csv = exportTasksCsv([]);

  assert.equal(typeof csv, 'string');
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv[0], BOM);
  assert.notEqual(csv[1], BOM, 'BOM 不应重复');
});

test('exportTasksCsv([])：只导出表头行 + CRLF', () => {
  const csv = exportTasksCsv([]);

  assert.equal(csv, `${BOM}${HEADER}${CRLF}`);
});

test('exportTasksCsv：表头固定为 7 列且不随界面语言本地化', () => {
  const csv = exportTasksCsv([]);
  const header = splitSimpleRows(csv)[0];

  assert.deepEqual(header.split(','), [
    'id',
    'title',
    'description',
    'status',
    'priority',
    'createdAt',
    'updatedAt',
  ]);
  assert.equal(header.split(',').length, 7);
  assert.ok(!csv.includes('标题'), '表头不应出现中文标签');
  assert.ok(!csv.includes('优先级'));
});

/* ------------------------------------------------------------------ */
/* 2. 列顺序、枚举原值、行序                                           */
/* ------------------------------------------------------------------ */

test('exportTasksCsv：单条任务的列顺序与字段值完全一致', () => {
  const csv = exportTasksCsv([makeTask()]);

  assert.equal(
    csv,
    `${BOM}${HEADER}${CRLF}` +
      't-1,修复登录,登录页错误提示,todo,medium,' +
      `2026-01-02T03:04:05.000Z,2026-01-02T03:04:05.000Z${CRLF}`,
  );
});

test('exportTasksCsv：status/priority 导出枚举原值而非中文标签', () => {
  const csv = exportTasksCsv([
    makeTask({ id: 'a', title: '任务甲', status: 'todo', priority: 'low' }),
    makeTask({ id: 'b', title: '任务乙', status: 'doing', priority: 'medium' }),
    makeTask({ id: 'c', title: '任务丙', status: 'done', priority: 'high' }),
  ]);

  assert.ok(csv.includes(',todo,low,'));
  assert.ok(csv.includes(',doing,medium,'));
  assert.ok(csv.includes(',done,high,'));
  assert.ok(!csv.includes('待办'), '不应把 todo 翻译成中文');
  assert.ok(!csv.includes('进行中'));
  assert.ok(!csv.includes('已完成'));
});

test('exportTasksCsv：多条任务按入参顺序逐条输出，不重排', () => {
  const csv = exportTasksCsv([
    makeTask({ id: 'first', title: '第一条', priority: 'high' }),
    makeTask({ id: 'second', title: '第二条', status: 'done' }),
  ]);
  const rows = splitSimpleRows(csv);

  assert.equal(rows.length, 4, '表头 + 2 条记录 + 尾随空串');
  assert.ok(rows[1].startsWith('first,第一条,'));
  assert.ok(rows[2].startsWith('second,第二条,'));
});

/* ------------------------------------------------------------------ */
/* 3. CRLF 行尾                                                       */
/* ------------------------------------------------------------------ */

test('exportTasksCsv：每行以 CRLF 结尾，且无裸 LF / 裸 CR 行分隔', () => {
  const csv = exportTasksCsv([makeTask(), makeTask({ id: 't-2' })]);
  const crlfCount = csv.split(CRLF).length - 1;

  assert.ok(csv.endsWith(CRLF), '最后一条记录也必须以 CRLF 结尾');
  assert.equal(crlfCount, 3, '表头 + 2 条记录共 3 个 CRLF');
  assert.doesNotMatch(csv, /(^|[^\r])\n/, '不应出现裸 LF 行分隔');
  assert.doesNotMatch(csv, /\r(?!\n)/, '不应出现裸 CR');
});

/* ------------------------------------------------------------------ */
/* 4. RFC 4180 转义                                                    */
/* ------------------------------------------------------------------ */

test('exportTasksCsv：含逗号的字段整体加双引号', () => {
  const csv = exportTasksCsv([makeTask({ title: '修复登录, 并补测试' })]);

  assert.ok(csv.includes(`t-1,"修复登录, 并补测试",`));
});

test('exportTasksCsv：字段内双引号双写并整体加引号', () => {
  const csv = exportTasksCsv([makeTask({ title: '报价"最终"版' })]);

  assert.ok(csv.includes(`t-1,"报价""最终""版",`));
});

test('exportTasksCsv：逗号与双引号同时出现时先包裹再双写', () => {
  const csv = exportTasksCsv([makeTask({ title: 'a,"b"' })]);

  assert.ok(csv.includes(`t-1,"a,""b""",`));
});

test('exportTasksCsv：中文全角逗号不是分隔符，不触发加引号', () => {
  const csv = exportTasksCsv([makeTask({ title: '修复登录，补测试' })]);

  assert.ok(csv.includes('t-1,修复登录，补测试,'));
  assert.ok(!csv.includes('"修复登录，补测试"'));
});

test('exportTasksCsv：描述内 LF 被包裹且原样保留', () => {
  const csv = exportTasksCsv([makeTask({ description: '第一行\n第二行' })]);

  assert.ok(csv.includes(`t-1,修复登录,"第一行\n第二行",todo,`));
  assert.equal(csv.split(CRLF).length - 1, 2, '表头 + 1 条记录，内嵌 LF 不产生 CRLF');
});

test('exportTasksCsv：描述内 CRLF 被包裹且原样保留', () => {
  const csv = exportTasksCsv([makeTask({ description: '第一行\r\n第二行' })]);

  assert.ok(csv.includes(`t-1,修复登录,"第一行\r\n第二行",todo,`));
  assert.ok(csv.endsWith(`${CRLF}`), '记录行仍以 CRLF 结束');
});

/* ------------------------------------------------------------------ */
/* 5. 公式注入防护                                                     */
/* ------------------------------------------------------------------ */

test('exportTasksCsv：= 开头加 ASCII 单引号', () => {
  const csv = exportTasksCsv([makeTask({ title: '=1+1' })]);

  assert.ok(csv.includes("t-1,'=1+1,"));
});

test('exportTasksCsv：+ 开头加 ASCII 单引号', () => {
  const csv = exportTasksCsv([makeTask({ title: '+86 13800000000' })]);

  assert.ok(csv.includes("t-1,'+86 13800000000,"));
});

test('exportTasksCsv：- 开头加 ASCII 单引号', () => {
  const csv = exportTasksCsv([makeTask({ title: '- 待跟进' })]);

  assert.ok(csv.includes("t-1,'- 待跟进,"));
});

test('exportTasksCsv：@ 开头加 ASCII 单引号', () => {
  const csv = exportTasksCsv([makeTask({ title: '@SUM(A1:A2)' })]);

  assert.ok(csv.includes("t-1,'@SUM(A1:A2),"));
});

test('exportTasksCsv：前导空格后的公式字符同样防护，前缀加在原值最前', () => {
  const csv = exportTasksCsv([makeTask({ title: '   =1+1' })]);

  assert.ok(csv.includes("t-1,'   =1+1,"), '单引号必须在两个空格之前');
});

test('exportTasksCsv：制表符开头的值加单引号', () => {
  const csv = exportTasksCsv([makeTask({ description: '\t=cmd' })]);

  assert.ok(csv.includes("t-1,修复登录,'\t=cmd,"));
});

test('exportTasksCsv：换行开头的值加单引号并按换行规则包裹', () => {
  const csv = exportTasksCsv([makeTask({ description: '\n=cmd' })]);

  assert.ok(csv.includes(`,"'\n=cmd",`));
});

test('exportTasksCsv：回车开头的值加单引号并按回车规则包裹', () => {
  const csv = exportTasksCsv([makeTask({ description: '\r=cmd' })]);

  assert.ok(csv.includes(`,"'\r=cmd",`));
});

test('exportTasksCsv：公式防护先于转义（危险值含逗号时先加前缀再包裹）', () => {
  const csv = exportTasksCsv([makeTask({ title: '=SUM(A1,A2)' })]);

  assert.ok(csv.includes(`t-1,"'=SUM(A1,A2)",`));
});

test('exportTasksCsv：普通中文与普通文本不误加单引号', () => {
  const csv = exportTasksCsv([makeTask({ title: '修复登录', description: '登录页错误提示' })]);

  assert.ok(csv.includes('t-1,修复登录,登录页错误提示,'));
  assert.ok(!csv.includes("'修复登录"));
  assert.ok(!csv.includes("'登录页"));
});

/* ------------------------------------------------------------------ */
/* 6. description 空值语义（修订后的 3.6）                             */
/* ------------------------------------------------------------------ */

test('exportTasksCsv：空字符串 description 导出空单元格', () => {
  const csv = exportTasksCsv([makeTask({ description: '' })]);

  assert.ok(csv.includes('t-1,修复登录,,todo,medium,'));
});

test('exportTasksCsv：description 为 null 时导出空单元格且不抛错', () => {
  const csv = exportTasksCsv([makeTask({ description: null })]);

  assert.ok(csv.includes('t-1,修复登录,,todo,medium,'));
});

test('exportTasksCsv：description 为 undefined 时导出空单元格且不抛错', () => {
  const csv = exportTasksCsv([makeTask({ description: undefined })]);

  assert.ok(csv.includes('t-1,修复登录,,todo,medium,'));
});

test('exportTasksCsv：description 为其它非字符串类型时整体抛 ValidationError', () => {
  for (const description of [1, 0, true, false, {}, ['文本']]) {
    assert.throws(
      () => exportTasksCsv([makeTask({ description })]),
      (error) => isValidationError(error, 'description'),
      `description=${JSON.stringify(description)} 应被拒绝`,
    );
  }
});

/* ------------------------------------------------------------------ */
/* 7. 非法输入整体失败                                                 */
/* ------------------------------------------------------------------ */

test('exportTasksCsv：非数组入参抛 ValidationError', () => {
  for (const input of [undefined, null, '任务', 42, {}, new Set()]) {
    assert.throws(
      () => exportTasksCsv(input),
      (error) => isValidationError(error) && error.message === 'exportTasksCsv 需要任务数组',
      `入参 ${Object.prototype.toString.call(input)} 应被拒绝`,
    );
  }
});

test('exportTasksCsv：数组中含非对象元素时整体抛 ValidationError', () => {
  for (const element of [null, '任务', 42, [], undefined]) {
    assert.throws(
      () => exportTasksCsv([makeTask(), element]),
      (error) => isValidationError(error),
      `元素 ${JSON.stringify(element)} 应被拒绝`,
    );
  }
});

test('exportTasksCsv：缺少 id、空白 id 或非字符串 id 时抛 ValidationError', () => {
  for (const id of [undefined, null, '', '   ', 123]) {
    assert.throws(
      () => exportTasksCsv([makeTask({ id })]),
      (error) => isValidationError(error, 'id'),
      `id=${JSON.stringify(id)} 应被拒绝`,
    );
  }
});

test('exportTasksCsv：title 为 null/undefined 或非字符串时抛 ValidationError', () => {
  for (const title of [undefined, null, 1, true, {}, ['标题']]) {
    assert.throws(
      () => exportTasksCsv([makeTask({ title })]),
      (error) => isValidationError(error, 'title'),
      `title=${JSON.stringify(title)} 应被拒绝`,
    );
  }
});

test('exportTasksCsv：非法 status 抛 ValidationError', () => {
  for (const status of [undefined, null, '', 'TODO', 'pending', 1]) {
    assert.throws(
      () => exportTasksCsv([makeTask({ status })]),
      (error) => isValidationError(error, 'status'),
      `status=${JSON.stringify(status)} 应被拒绝`,
    );
  }
});

test('exportTasksCsv：非法 priority 抛 ValidationError', () => {
  for (const priority of [undefined, null, '', 'urgent', 'HIGH', 1]) {
    assert.throws(
      () => exportTasksCsv([makeTask({ priority })]),
      (error) => isValidationError(error, 'priority'),
      `priority=${JSON.stringify(priority)} 应被拒绝`,
    );
  }
});

test('exportTasksCsv：任一条非法即整体失败，不返回部分结果', () => {
  const tasks = [
    makeTask({ id: 'ok-1' }),
    makeTask({ id: 'bad-1', status: 'archived' }),
    makeTask({ id: 'ok-2' }),
  ];

  assert.throws(
    () => exportTasksCsv(tasks),
    (error) => isValidationError(error, 'status'),
    '不能跳过坏记录只返回好记录',
  );
});

/* ------------------------------------------------------------------ */
/* 8. 入参不变                                                         */
/* ------------------------------------------------------------------ */

test('exportTasksCsv：不修改入参数组与任务对象', () => {
  const original = [
    makeTask({ id: 'a', title: '=公式', description: '含,逗号' }),
    makeTask({ id: 'b', title: '普通', status: 'done', priority: 'high' }),
  ];
  const snapshot = JSON.parse(JSON.stringify(original));

  exportTasksCsv(original);

  assert.deepEqual(original, snapshot);
});

test('exportTasksCsv：冻结的数组与任务对象也可安全导出', () => {
  const frozenTask = Object.freeze(makeTask());
  const frozenTasks = Object.freeze([frozenTask]);

  assert.doesNotThrow(() => exportTasksCsv(frozenTasks));
  assert.equal(frozenTask.title, '修复登录');
  assert.equal(frozenTask.status, 'todo');
});
